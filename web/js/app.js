// Mighty (마이티) — Main Game Controller (Go WASM Worker + WebGL2 + SVG Cards + Bilingual Guide)

import { TableGL } from './webgl/table-gl.js?v=20261229e';
import { sound } from './audio/sound.js?v=20261229e';
import { bgm } from './audio/bgm.js?v=20261229e';
import {
  SUIT_SPADES,
  SUIT_DIAMONDS,
  SUIT_HEARTS,
  SUIT_CLUBS,
  SUIT_NO_TRUMP,
  SUIT_SYMBOLS,
  RANK_LABELS,
  JOKER_ID,
  cardSuit,
  cardRank,
  suitColorClass,
  suitPixelSvg,
  isPointCard,
  getMightyCard,
  getJokerCallCard,
  formatCardText,
  createCardElement,
} from './ui/cards-svg.js?v=20261229e';
import { GuideController, renderCardTracker } from './ui/guide.js?v=20261229e';
import { pickMightyBanter } from './ui/banter.js?v=20261229e';
import { SUIT_NAMES, BOT_NAMES, t } from './i18n.js?v=20261229e';

const STORAGE_KEY = 'mighty_prefs_v1';
const SESSION_KEY = 'mighty_session_v1';
const SEAT_AVATARS = [
  null,
  './assets/avatar-mina-px.png',
  './assets/avatar-junho-px.png',
  './assets/avatar-sora-px.png',
  './assets/avatar-taehyun-px.png',
];
const SEAT_GL_COORDS = [
  [0.5, 0.82],
  [0.14, 0.50],
  [0.28, 0.16],
  [0.72, 0.16],
  [0.86, 0.50],
];

const PACE_MS = {
  relaxed: { bid: 900, play: 820, trickPause: 1800 },
  normal:  { bid: 620, play: 560, trickPause: 1350 },
  brisk:   { bid: 340, play: 300, trickPause: 850 },
};

// ==================== WASM WORKER RPC CLIENT ====================
class WasmEngineClient {
  constructor() {
    this.worker = new Worker('./js/wasm-worker.js?v=20261229e');
    this.nextId = 1;
    this.pending = new Map();
    this.fatalError = null;
    this.readyPromise = new Promise((resolve, reject) => {
      this._resolveReady = resolve;
      this._rejectReady = reject;
    });

    const failAll = (err) => {
      this.fatalError = err;
      this._rejectReady(err);
      for (const [, entry] of this.pending) {
        entry.reject(err);
      }
      this.pending.clear();
    };

    this.worker.onmessage = (e) => {
      const msg = e.data;
      if (msg.type === 'ready') {
        this._resolveReady();
        return;
      }
      if (msg.type === 'fatal') {
        failAll(new Error(msg.error || 'WASM fatal error'));
        return;
      }
      const entry = this.pending.get(msg.id);
      if (entry) {
        this.pending.delete(msg.id);
        entry.resolve(msg);
      }
    };
    this.worker.onerror = (err) => {
      failAll(new Error(err.message || 'Worker error'));
    };
    this.worker.onmessageerror = () => {
      failAll(new Error('Worker message deserialization error'));
    };
  }

  async waitReady() {
    return this.readyPromise;
  }

  async call(req) {
    if (this.fatalError) throw this.fatalError;
    const id = this.nextId++;
    const msg = await new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.worker.postMessage({ id, req });
    });
    if (!msg.resp || !msg.resp.ok) {
      throw new Error(msg.resp?.error || 'Go engine error');
    }
    return msg.resp;
  }
}

// ==================== APPLICATION CONTROLLER ====================
class MightyApp {
  constructor() {
    this.prefs = this.loadPrefs();
    this.engine = new WasmEngineClient();
    this.tableGL = new TableGL(document.getElementById('table-canvas'));

    this.state = null;
    this.legal = { legalCards: [], reasons: {} };
    this.progress = { rulingPublic: 0, oppositionPublic: 0, kittyPoints: 0, capturedByPlayer: [0, 0, 0, 0, 0] };
    this.dealMissEligible = false;

    this.tutorialMode = false;
    this.botBusy = false;
    this.actionBusy = false;
    this.redealPending = false;
    this.roundCommitted = false;
    this.trickFreeze = null; // Frozen completed trick snapshot while animating sweep
    this.freezeDisplayState = null;
    this.freezeDisplayProgress = null;
    this.runToken = 0; // Incremented on reset/new-hand to cancel stale async bot sleeps

    // Transient interactive UI state
    this.bidSuit = SUIT_SPADES;
    this.bidAmt = 13;
    this.kittySelected = new Set();
    this.kittyNewCards = new Set();
    this.kittyGiruda = SUIT_SPADES;
    this.friendSelection = null; // { type, card }
    this.humanTouchedPhaseInput = false;
    this.pendingJokerCard = null;
    this.pendingJokerCallCard = null;
    this.coachHighlightCards = new Set();
    this.stagedCard = null;
    this.renderedStagedCard = null;
    this.coachTurnKey = '';
    this.coachPending = false;
    this.coachRequestId = 0;
    this.coachRevealed = false;
    this.coachDismissedTurnKey = '';
    this.seatBubbles = ['', '', '', '', ''];
    this.bubbleTimers = [0, 0, 0, 0, 0];
    this.banterTexts = ['', '', '', '', ''];
    this.banterTimers = [0, 0, 0, 0, 0];
    this.banterLastLine = ['', '', '', '', ''];
    this.banterPokeCount = [0, 0, 0, 0, 0];
    this.banterPokeResetTimers = [0, 0, 0, 0, 0];
    this.bannerTimer = 0;
    this.lastAiAdaptation = null;
    this.renderedTrickCards = new Map();
    this.modalReturnFocus = null;

    this.guide = new GuideController(
      document.getElementById('guide-modal'),
      document.getElementById('guide-body'),
      document.getElementById('guide-tabs'),
      {
        getLang: () => this.prefs.lang,
        getFourColor: () => this.prefs.fourColor,
        onStartTutorial: () => {
          this.syncViewToUrl(null, null, { push: false });
          this.startTutorial();
        },
        onTabChange: (tab) => {
          if (this.guide.isOpen()) {
            this.syncViewToUrl('guide', tab, { push: false });
          }
        },
        onClose: () => {
          if (!document.getElementById('welcome-modal').classList.contains('open')) {
            this.advanceBotsIfNeeded();
            this.maybeAutoCoach();
          }
        },
      }
    );

    this.bindUI();
    this.syncLangToUrl(this.prefs.lang);
    this.applyPrefsToUI();
    this.boot();
  }

  getUrlLang() {
    try {
      const raw = new URLSearchParams(window.location.search).get('lang');
      if (!raw) return null;
      const norm = raw.toLowerCase().trim();
      if (norm === 'ko' || norm === 'kr') return 'ko';
      if (norm === 'en') return 'en';
      return null;
    } catch {
      return null;
    }
  }

  syncLangToUrl(lang) {
    try {
      const url = new URL(window.location.href);
      if (lang === 'ko') {
        url.searchParams.set('lang', 'ko');
      } else {
        url.searchParams.delete('lang');
      }
      const next = url.toString();
      if (next !== window.location.href) {
        window.history.replaceState(window.history.state, '', next);
      }
    } catch {}
  }

  getUrlView() {
    try {
      const sp = new URLSearchParams(window.location.search);
      const raw = (sp.get('view') || '').toLowerCase().trim();
      const tab = (sp.get('tab') || '').toLowerCase().trim() || null;
      if (raw === 'guide' || raw === 'settings') return { view: raw, tab };
      return { view: null, tab: null };
    } catch {
      return { view: null, tab: null };
    }
  }

  syncViewToUrl(view, tab = null, { push = false } = {}) {
    try {
      const url = new URL(window.location.href);
      if (view === 'guide' || view === 'settings') {
        url.searchParams.set('view', view);
        if (view === 'guide' && tab && tab !== 'basics') {
          url.searchParams.set('tab', tab);
        } else {
          url.searchParams.delete('tab');
        }
      } else {
        url.searchParams.delete('view');
        url.searchParams.delete('tab');
      }
      const next = url.toString();
      const pushed = push ? true : !!window.history.state?.pushed;
      const stateObj = view ? { appView: view, tab: tab || null, pushed } : null;
      if (push && next !== window.location.href) {
        window.history.pushState(stateObj, '', next);
      } else if (next !== window.location.href || (view && window.history.state?.appView !== view)) {
        window.history.replaceState(stateObj, '', next);
      }
    } catch {}
  }

  isAnyPageViewOpen() {
    return (
      this.guide.isOpen() ||
      document.getElementById('settings-modal').classList.contains('open')
    );
  }

  isOverlayBlockingGameplay() {
    return (
      this.isAnyPageViewOpen() ||
      document.getElementById('welcome-modal').classList.contains('open')
    );
  }

  isAnyDialogOpen() {
    if (this.isOverlayBlockingGameplay()) return true;
    return document.getElementById('result-modal').classList.contains('open');
  }

  syncAppInert() {
    const appEl = document.getElementById('app');
    if (appEl) appEl.inert = this.isAnyDialogOpen();
  }

  focusModalContainer(containerEl) {
    if (!containerEl) return;
    const focusable = containerEl.querySelector(
      'button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])'
    );
    if (focusable && typeof focusable.focus === 'function') {
      requestAnimationFrame(() => focusable.focus({ preventScroll: true }));
    }
  }

  restoreFocusIfClosed() {
    this.syncAppInert();
    if (!this.isAnyDialogOpen() && this.modalReturnFocus) {
      const target = this.modalReturnFocus;
      this.modalReturnFocus = null;
      if (target.isConnected && typeof target.focus === 'function') {
        requestAnimationFrame(() => target.focus({ preventScroll: true }));
      }
    }
  }

  openPageView(view, tab = null, { fromHistory = false } = {}) {
    const wasOpen = this.isAnyPageViewOpen();
    if (!this.isAnyDialogOpen() && document.activeElement instanceof HTMLElement) {
      this.modalReturnFocus = document.activeElement;
    }
    if (view === 'guide') {
      document.getElementById('settings-modal').classList.remove('open');
      this.guide.open(tab || 'basics');
      if (!fromHistory) {
        this.syncViewToUrl('guide', this.guide.activeTab, { push: !wasOpen });
      }
      this.syncAppInert();
      this.focusModalContainer(document.getElementById('guide-modal'));
    } else if (view === 'settings') {
      this.guide.close({ silent: true });
      const el = document.getElementById('settings-modal');
      el.classList.add('open');
      el.scrollTop = 0;
      if (!fromHistory) {
        this.syncViewToUrl('settings', null, { push: !wasOpen });
      }
      this.syncAppInert();
      this.focusModalContainer(el);
    }
  }

  closePageView({ fromHistory = false, replaceOnly = false } = {}) {
    const hadSettings = document.getElementById('settings-modal').classList.contains('open');
    const hadGuide = this.guide.isOpen();
    document.getElementById('settings-modal').classList.remove('open');
    if (hadGuide) this.guide.close();
    this.restoreFocusIfClosed();
    if (!hadSettings && !hadGuide) return;
    if (!fromHistory) {
      if (!replaceOnly && window.history.state?.pushed === true) {
        window.history.back();
      } else {
        this.syncViewToUrl(null, null, { push: false });
      }
    }
    if (hadSettings && !this.isOverlayBlockingGameplay()) {
      this.advanceBotsIfNeeded();
      this.maybeAutoCoach();
    }
  }

  applyUrlView({ fromHistory = false } = {}) {
    const { view, tab } = this.getUrlView();
    if (view === 'guide' || view === 'settings') {
      this.openPageView(view, tab, { fromHistory });
    } else {
      this.closePageView({ fromHistory });
    }
  }

  loadPrefs() {
    const defaults = {
      lang: 'en',
      difficulty: 'adaptive',
      aiLevel: 50,
      autoCoach: false,
      fourColor: false,
      showBadges: true,
      showHints: true,
      twoTapPlay: false,
      crtOn: false,
      bgmOn: true,
      soundOn: true,
      speed: 'normal',
      minSuitedBid: 13,
      noFirstTrickMighty: false,
      hasVisited: false,
      cumulativeScores: [0, 0, 0, 0, 0],
      roundNumber: 1,
      dealer: 0,
    };
    const urlLang = this.getUrlLang();
    const asInt = (v, fallback, min, max) => {
      const n = Number(v);
      if (!Number.isFinite(n)) return fallback;
      return Math.max(min, Math.min(max, Math.trunc(n)));
    };
    const sanitizeScores = (arr) => {
      if (!Array.isArray(arr) || arr.length !== 5) return [...defaults.cumulativeScores];
      return arr.map((v) => asInt(v, 0, -99999, 99999));
    };
    const sanitize = (raw) => {
      const s = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
      return {
        lang: s.lang === 'ko' ? 'ko' : 'en',
        difficulty: ['adaptive', 'casual', 'club', 'master'].includes(s.difficulty) ? s.difficulty : defaults.difficulty,
        aiLevel: asInt(s.aiLevel, defaults.aiLevel, 0, 100),
        autoCoach: Boolean(s.autoCoach),
        fourColor: Boolean(s.fourColor),
        showBadges: typeof s.showBadges === 'boolean' ? s.showBadges : defaults.showBadges,
        showHints: typeof s.showHints === 'boolean' ? s.showHints : defaults.showHints,
        twoTapPlay: Boolean(s.twoTapPlay),
        crtOn: Boolean(s.crtOn),
        bgmOn: typeof s.bgmOn === 'boolean' ? s.bgmOn : defaults.bgmOn,
        soundOn: typeof s.soundOn === 'boolean' ? s.soundOn : defaults.soundOn,
        speed: ['relaxed', 'normal', 'brisk'].includes(s.speed) ? s.speed : defaults.speed,
        minSuitedBid: Number(s.minSuitedBid) === 14 ? 14 : 13,
        noFirstTrickMighty: Boolean(s.noFirstTrickMighty),
        hasVisited: Boolean(s.hasVisited),
        cumulativeScores: sanitizeScores(s.cumulativeScores),
        roundNumber: asInt(s.roundNumber, defaults.roundNumber, 1, 99999),
        dealer: asInt(s.dealer, defaults.dealer, 0, 4),
      };
    };
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      const merged = sanitize(saved);
      if (urlLang) {
        merged.lang = urlLang;
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
        } catch {}
      }
      return merged;
    } catch {
      try { localStorage.removeItem(STORAGE_KEY); } catch {}
      if (urlLang) defaults.lang = urlLang;
      return defaults;
    }
  }

  savePrefs() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.prefs));
    } catch {
      // Ignore storage quota / private mode
    }
  }

  saveSession() {
    if (!this.state) return;
    try {
      localStorage.setItem(
        SESSION_KEY,
        JSON.stringify({
          v: 1,
          state: this.state,
          tutorialMode: !!this.tutorialMode,
          roundCommitted: !!this.roundCommitted,
          kittyNewCards: [...this.kittyNewCards],
          lastAiAdaptation: this.lastAiAdaptation,
          savedAt: Date.now(),
        })
      );
    } catch {}
  }

  loadSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      const st = parsed?.state;
      const validPhases = ['bidding', 'kitty', 'friend', 'playing', 'round_end'];
      if (
        parsed?.v !== 1 ||
        !st ||
        typeof st !== 'object' ||
        !validPhases.includes(st.phase) ||
        !Array.isArray(st.hands) ||
        st.hands.length !== 5 ||
        !Array.isArray(st.cumulativeScores) ||
        st.cumulativeScores.length !== 5 ||
        !Array.isArray(st.tricksWonCount) ||
        st.tricksWonCount.length !== 5
      ) {
        return null;
      }
      if (st.phase === 'round_end' && !st.result) return null;
      for (const h of st.hands) {
        if (!Array.isArray(h) || h.some((c) => !Number.isInteger(c) || c < 0 || c >= 53)) {
          return null;
        }
      }
      return parsed;
    } catch {
      return null;
    }
  }

  clearSession() {
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {}
  }

  getDisplayState() {
    return this.freezeDisplayState || this.state;
  }

  getDisplayProgress() {
    return this.freezeDisplayProgress || this.progress;
  }

  async boot() {
    const overlay = document.getElementById('loading-overlay');
    try {
      await this.engine.waitReady();

      if (!this.prefs.hasVisited) {
        this.openModal('welcome-modal');
        await this.startNewRound({ silent: true, pauseBots: true });
        this.applyUrlView({ fromHistory: true });
        overlay.classList.add('fade-out');
        return;
      }

      // Apply deep-linked URL view BEFORE bots start so bots pause while Guide/Settings is open
      this.applyUrlView({ fromHistory: true });

      // Restore exact in-progress hand (or round-end summary) after reload / close & reopen
      const saved = this.loadSession();
      if (saved) {
        try {
          const resp = await this.engine.call({ op: 'analyzeHuman', state: saved.state });
          this.tutorialMode = !!saved.tutorialMode;
          this.roundCommitted =
            saved.state.phase === 'round_end'
              ? saved.roundCommitted !== false
              : false;
          this.kittyNewCards = new Set(Array.isArray(saved.kittyNewCards) ? saved.kittyNewCards : []);
          this.lastAiAdaptation = saved.lastAiAdaptation || null;
          this.ingestResponse({ ...resp, state: saved.state });
          this.initBidDefaults();
          this.kittyGiruda = this.state.giruda >= 0 ? this.state.giruda : SUIT_SPADES;
          if (this.state.phase === 'round_end' && !this.roundCommitted) {
            this.commitRoundEndStats();
          }
          this.render();
          if (this.state.phase === 'round_end') {
            this.renderResultModal();
            this.openModal('result-modal');
          } else {
            this.showBanner(
              t(this.prefs.lang, 'bannerResumed', { round: this.state.roundNumber }),
              'jade',
              2200
            );
            this.advanceBotsIfNeeded();
            this.maybeAutoCoach();
          }
          overlay.classList.add('fade-out');
          return;
        } catch {
          this.clearSession();
        }
      }

      await this.startNewRound({ silent: true, pauseBots: this.isOverlayBlockingGameplay() });
      overlay.classList.add('fade-out');
    } catch (err) {
      overlay.classList.remove('fade-out');
      document.getElementById('loading-text').textContent = t(this.prefs.lang, 'bannerEngineError', {
        msg: err.message,
      });
    }
  }

  bindUI() {
    window.addEventListener('resize', () => this.tableGL.resize());
    window.addEventListener('pointermove', (e) => {
      this.tableGL.setPointer(e.clientX / Math.max(window.innerWidth, 1), e.clientY / Math.max(window.innerHeight, 1));
    });

    // Unlock shared Web Audio (SFX + Public Domain BGM) on trusted iOS Safari gestures (touchend / click)
    const unlockEvents = ['touchend', 'click', 'keydown'];
    const unlockAudio = () => {
      sound.unlock(true);
      if (this.prefs.bgmOn) bgm.unlock();
      if (sound.ctx?.state === 'running' && sound.iosSessionPrimed) {
        for (const ev of unlockEvents) {
          window.removeEventListener(ev, unlockAudio, { capture: true });
        }
      }
    };
    for (const ev of unlockEvents) {
      window.addEventListener(ev, unlockAudio, { capture: true, passive: true });
    }

    // Top HUD controls
    document.getElementById('btn-brand').addEventListener('click', () => this.openModal('welcome-modal'));
    document.getElementById('btn-guide').addEventListener('click', () => this.openPageView('guide', 'basics'));
    document.getElementById('btn-guide-close').addEventListener('click', () => this.closePageView());
    document.getElementById('btn-tracker').addEventListener('click', () => this.toggleTracker());
    document.getElementById('btn-coach').addEventListener('click', () => {
      this.toggleTurnCoach();
    });
    document.getElementById('btn-coach-close').addEventListener('click', () => {
      this.dismissTurnCoach();
    });
    document.getElementById('btn-lang').addEventListener('click', () => {
      this.setLanguage(this.prefs.lang === 'en' ? 'ko' : 'en');
    });
    document.getElementById('btn-bgm').addEventListener('click', () => {
      this.prefs.bgmOn = !this.prefs.bgmOn;
      bgm.setEnabled(this.prefs.bgmOn);
      if (this.prefs.bgmOn) bgm.unlock();
      this.savePrefs();
      this.applyPrefsToUI();
    });
    document.getElementById('btn-mute').addEventListener('click', () => {
      this.prefs.soundOn = !this.prefs.soundOn;
      sound.setMuted(!this.prefs.soundOn);
      if (this.prefs.soundOn) {
        sound.unlock(true);
        sound.bidClick();
      }
      this.savePrefs();
      this.applyPrefsToUI();
    });
    document.getElementById('btn-settings').addEventListener('click', () => this.openPageView('settings'));
    document.getElementById('btn-settings-close').addEventListener('click', () => this.closePageView());
    window.addEventListener('popstate', () => this.applyUrlView({ fromHistory: true }));

    // Welcome modal actions
    document.querySelectorAll('[data-set-lang]').forEach((btn) => {
      btn.addEventListener('click', () => this.setLanguage(btn.dataset.setLang));
    });
    document.querySelectorAll('#welcome-diff-seg button, #settings-diff-seg button').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.prefs.difficulty = btn.dataset.diff;
        this.savePrefs();
        this.applyPrefsToUI();
        if (this.state) this.renderHud();
      });
    });
    document.getElementById('btn-start-tutorial').addEventListener('click', () => {
      this.prefs.hasVisited = true;
      this.savePrefs();
      this.closeModal('welcome-modal');
      this.startTutorial();
    });
    document.getElementById('btn-start-quick').addEventListener('click', () => {
      this.prefs.hasVisited = true;
      this.savePrefs();
      this.closeModal('welcome-modal');
      const wasTutorial = this.tutorialMode;
      this.tutorialMode = false;
      this.updateTutorialBanner();
      if (wasTutorial || !this.state || this.state.phase === 'round_end') {
        this.startNewRound();
      } else {
        this.advanceBotsIfNeeded();
        this.maybeAutoCoach();
      }
    });
    document.getElementById('btn-start-guide').addEventListener('click', () => {
      this.prefs.hasVisited = true;
      this.savePrefs();
      this.closeModal('welcome-modal');
      this.openPageView('guide', 'basics');
    });

    // Tutorial exit
    document.getElementById('btn-tut-exit').addEventListener('click', () => {
      this.tutorialMode = false;
      this.updateTutorialBanner();
      this.startNewRound();
    });

    // Settings controls
    document.querySelectorAll('#settings-lang-seg button').forEach((btn) => {
      btn.addEventListener('click', () => this.setLanguage(btn.dataset.lang));
    });
    document.querySelectorAll('#settings-speed-seg button').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.prefs.speed = btn.dataset.speed;
        this.savePrefs();
        this.applyPrefsToUI();
      });
    });
    document.querySelectorAll('#settings-minbid-seg button').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = Number(btn.dataset.minbid) === 14 ? 14 : 13;
        this.prefs.minSuitedBid = val;
        this.savePrefs();
        if (this.state && !this.tutorialMode && this.state.phase === 'bidding' && !this.state.highestBid) {
          this.state.rules = { ...(this.state.rules || {}), minSuitedBid: val };
          this.initBidDefaults();
          this.saveSession();
          this.render();
        }
        this.applyPrefsToUI();
      });
    });
    document.getElementById('chk-no-t1-mighty').addEventListener('change', async (e) => {
      this.prefs.noFirstTrickMighty = e.target.checked;
      this.savePrefs();
      if (this.state && !this.tutorialMode && (this.state.phase !== 'playing' || (this.state.trickNumber === 1 && (this.state.currentTrick || []).length === 0))) {
        this.state.rules = { ...(this.state.rules || {}), noFirstTrickMighty: !!e.target.checked };
        this.saveSession();
        try {
          const resp = await this.engine.call({ op: 'analyzeHuman', state: this.state });
          if (resp?.ok) {
            this.legal = resp.legal || this.legal;
            this.progress = resp.progress || this.progress;
            this.dealMissEligible = !!resp.dealMissEligible;
          }
        } catch (err) {
          this.showBanner(t(this.prefs.lang, 'bannerEngineError', { msg: err.message }), 'crimson', 2400);
        }
        this.render();
      }
      this.applyPrefsToUI();
    });
    document.getElementById('chk-four-color').addEventListener('change', (e) => {
      this.prefs.fourColor = e.target.checked;
      this.savePrefs();
      this.render();
    });
    document.getElementById('chk-badges').addEventListener('change', (e) => {
      this.prefs.showBadges = e.target.checked;
      this.savePrefs();
      this.render();
    });
    document.getElementById('chk-coach').addEventListener('change', (e) => {
      this.setCoachEnabled(e.target.checked, { userTriggered: true });
    });
    document.getElementById('chk-hints').addEventListener('change', (e) => {
      this.prefs.showHints = e.target.checked;
      this.savePrefs();
      this.render();
    });
    document.getElementById('chk-two-tap').addEventListener('change', (e) => {
      this.prefs.twoTapPlay = e.target.checked;
      this.savePrefs();
      this.setStagedCard(null);
      this.render();
    });
    document.getElementById('table-stage').addEventListener('click', (e) => {
      if (
        this.stagedCard !== null &&
        !e.target.closest('.playing-card, .trick-slot.is-staged, .coach-popover, .phase-panel, .seat-card, button')
      ) {
        sound.bidClick();
        this.setStagedCard(null);
      }
    });
    const seatsLayer = document.querySelector('.seats-layer');
    seatsLayer?.addEventListener('click', (e) => {
      const card = e.target.closest('.seat-card');
      if (!card) return;
      const seatEl = card.closest('.seat');
      const seat = Number(seatEl?.dataset.seat);
      if (seat >= 1 && seat <= 4) {
        e.stopPropagation();
        this.handleBotAvatarPoke(seat);
      }
    });
    seatsLayer?.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const avatar = e.target.closest('.seat-avatar-wrap');
      if (!avatar) return;
      const seatEl = avatar.closest('.seat');
      const seat = Number(seatEl?.dataset.seat);
      if (seat >= 1 && seat <= 4) {
        e.preventDefault();
        this.handleBotAvatarPoke(seat);
      }
    });
    document.getElementById('chk-crt').addEventListener('change', (e) => {
      this.prefs.crtOn = e.target.checked;
      this.tableGL.setCrt(this.prefs.crtOn);
      this.savePrefs();
    });
    document.getElementById('chk-bgm').addEventListener('change', (e) => {
      this.prefs.bgmOn = e.target.checked;
      bgm.setEnabled(this.prefs.bgmOn);
      if (this.prefs.bgmOn) bgm.unlock();
      this.savePrefs();
      this.applyPrefsToUI();
    });
    document.getElementById('btn-bgm-next').addEventListener('click', () => {
      if (!this.prefs.bgmOn) {
        this.prefs.bgmOn = true;
        bgm.setEnabled(true);
        this.savePrefs();
      }
      bgm.unlock();
      bgm.nextTrack();
      sound.bidClick();
      this.applyPrefsToUI();
    });
    bgm.onTrackChange(() => this.updateBgmTrackLabel());
    document.getElementById('chk-sound').addEventListener('change', (e) => {
      this.prefs.soundOn = e.target.checked;
      sound.setMuted(!this.prefs.soundOn);
      this.savePrefs();
      this.applyPrefsToUI();
    });
    document.getElementById('btn-settings-tutorial').addEventListener('click', () => {
      this.closePageView({ replaceOnly: true });
      this.startTutorial();
    });
    document.getElementById('btn-settings-reset').addEventListener('click', async () => {
      this.prefs.cumulativeScores = [0, 0, 0, 0, 0];
      this.prefs.roundNumber = 1;
      this.prefs.dealer = 0;
      this.prefs.aiLevel = 50;
      this.lastAiAdaptation = null;
      this.clearSession();
      this.savePrefs();
      this.closePageView({ replaceOnly: true });
      this.closeModal('result-modal');
      this.closeModal('welcome-modal');
      this.tutorialMode = false;
      this.applyPrefsToUI();
      await this.startNewRound({ silent: true });
      sound.cardDeal();
      this.showBanner(t(this.prefs.lang, 'bannerReset'), 'jade', 2400);
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (this.isAnyPageViewOpen()) {
          this.closePageView();
          return;
        }
        if (this.prefs.hasVisited && document.getElementById('welcome-modal').classList.contains('open')) {
          this.closeModal('welcome-modal');
          this.advanceBotsIfNeeded();
          this.maybeAutoCoach();
        }
        const tracker = document.getElementById('tracker-drawer');
        if (tracker && !tracker.classList.contains('hidden')) {
          tracker.classList.add('hidden');
          const tBtn = document.getElementById('btn-tracker');
          tBtn?.classList.remove('active');
          tBtn?.setAttribute('aria-expanded', 'false');
        }
        if (this.pendingJokerCard !== null || this.pendingJokerCallCard !== null) {
          this.pendingJokerCard = null;
          this.pendingJokerCallCard = null;
          this.renderPhasePanel();
        }
        if (this.stagedCard !== null) {
          this.setStagedCard(null);
        }
      }
    });
  }

  openModal(id) {
    if (!this.isAnyDialogOpen() && document.activeElement instanceof HTMLElement) {
      this.modalReturnFocus = document.activeElement;
    }
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.add('open');
    this.syncAppInert();
    this.focusModalContainer(el);
  }

  updateBgmTrackLabel() {
    const el = document.getElementById('s-bgm-track');
    if (!el) return;
    const tr = bgm.getCurrentTrack();
    const isKo = this.prefs.lang === 'ko';
    el.textContent = `♪ ${isKo ? tr.titleKo : tr.titleEn} · ${isKo ? tr.composerKo : tr.composerEn}`;
  }

  closeModal(id) {
    document.getElementById(id)?.classList.remove('open');
    this.restoreFocusIfClosed();
  }

  setLanguage(lang) {
    this.prefs.lang = lang === 'ko' ? 'ko' : 'en';
    document.documentElement.lang = this.prefs.lang;
    this.savePrefs();
    this.syncLangToUrl(this.prefs.lang);
    this.hideCoach();
    this.clearSeatBanters();
    this.applyPrefsToUI();
    if (this.guide.isOpen()) this.guide.render();
    if (document.getElementById('result-modal').classList.contains('open')) {
      this.renderResultModal();
    }
    this.render();
  }

  applyPrefsToUI() {
    const L = this.prefs.lang;
    document.documentElement.lang = L;
    sound.setMuted(!this.prefs.soundOn);
    bgm.setEnabled(!!this.prefs.bgmOn);
    this.tableGL.setCrt(!!this.prefs.crtOn);

    // HUD labels (browser tab title & splash remain English-only for zero-flash static load)
    document.getElementById('btn-brand').title = t(L, 'titleBrand');
    document.getElementById('lbl-coach').textContent = t(L, 'btnCoach');
    document.getElementById('lbl-tracker').textContent = t(L, 'btnTracker');
    document.getElementById('lbl-guide').textContent = t(L, 'btnGuide');
    const langBtn = document.getElementById('btn-lang');
    langBtn.textContent = L === 'en' ? '한국어' : 'English';
    langBtn.title = t(L, 'titleLang');
    const icoSoundOn = `<svg class="px-svg" viewBox="0 0 14 14" width="16" height="16" shape-rendering="crispEdges" aria-hidden="true"><rect x="1" y="5" width="3" height="4" fill="currentColor"/><rect x="4" y="4" width="1" height="6" fill="currentColor"/><rect x="5" y="3" width="1" height="8" fill="currentColor"/><rect x="6" y="2" width="2" height="10" fill="currentColor"/><rect x="9" y="5" width="1" height="4" fill="currentColor"/><rect x="11" y="3" width="1" height="2" fill="currentColor"/><rect x="12" y="5" width="1" height="4" fill="currentColor"/><rect x="11" y="9" width="1" height="2" fill="currentColor"/></svg>`;
    const icoSoundOff = `<svg class="px-svg" viewBox="0 0 14 14" width="16" height="16" shape-rendering="crispEdges" aria-hidden="true"><rect x="1" y="5" width="3" height="4" fill="currentColor"/><rect x="4" y="4" width="1" height="6" fill="currentColor"/><rect x="5" y="3" width="1" height="8" fill="currentColor"/><rect x="6" y="2" width="2" height="10" fill="currentColor"/><rect x="9" y="5" width="1" height="1" fill="#fe5f55"/><rect x="10" y="6" width="1" height="2" fill="#fe5f55"/><rect x="11" y="5" width="1" height="1" fill="#fe5f55"/><rect x="9" y="8" width="1" height="1" fill="#fe5f55"/><rect x="11" y="8" width="1" height="1" fill="#fe5f55"/></svg>`;
    const icoBgmOn = `<svg class="px-svg" viewBox="0 0 14 14" width="16" height="16" shape-rendering="crispEdges" aria-hidden="true"><rect x="5" y="2" width="7" height="2" fill="currentColor"/><rect x="5" y="4" width="2" height="7" fill="currentColor"/><rect x="10" y="4" width="2" height="6" fill="currentColor"/><rect x="2" y="9" width="4" height="3" fill="currentColor"/><rect x="8" y="8" width="4" height="3" fill="currentColor"/></svg>`;
    const icoBgmOff = `<svg class="px-svg" viewBox="0 0 14 14" width="16" height="16" shape-rendering="crispEdges" aria-hidden="true"><rect x="5" y="2" width="7" height="2" fill="currentColor"/><rect x="5" y="4" width="2" height="7" fill="currentColor"/><rect x="10" y="4" width="2" height="6" fill="currentColor"/><rect x="2" y="9" width="4" height="3" fill="currentColor"/><rect x="8" y="8" width="4" height="3" fill="currentColor"/><rect x="2" y="2" width="2" height="2" fill="#fe5f55"/><rect x="4" y="4" width="2" height="2" fill="#fe5f55"/><rect x="6" y="6" width="2" height="2" fill="#fe5f55"/><rect x="8" y="8" width="2" height="2" fill="#fe5f55"/><rect x="10" y="10" width="2" height="2" fill="#fe5f55"/></svg>`;
    const bgmBtn = document.getElementById('btn-bgm');
    bgmBtn.innerHTML = this.prefs.bgmOn ? icoBgmOn : icoBgmOff;
    bgmBtn.classList.toggle('is-muted', !this.prefs.bgmOn);
    bgmBtn.title = t(L, 'titleBgm');
    bgmBtn.setAttribute('aria-label', t(L, 'titleBgm'));

    const muteBtn = document.getElementById('btn-mute');
    muteBtn.innerHTML = this.prefs.soundOn ? icoSoundOn : icoSoundOff;
    muteBtn.classList.toggle('is-muted', !this.prefs.soundOn);
    muteBtn.title = t(L, 'titleSound');
    muteBtn.setAttribute('aria-label', t(L, 'titleSound'));
    const settingsBtn = document.getElementById('btn-settings');
    settingsBtn.title = t(L, 'titleSettings');
    settingsBtn.setAttribute('aria-label', t(L, 'titleSettings'));

    // Welcome text
    document.getElementById('w-eyebrow').textContent = t(L, 'welcomeEyebrow');
    document.getElementById('w-title').textContent = t(L, 'welcomeTitle');
    document.getElementById('w-lead').textContent = t(L, 'welcomeLead');
    document.getElementById('w-diff-label').textContent = t(L, 'welcomeDifficulty');
    document.getElementById('w-c1-title').textContent = t(L, 'welcomeCard1Title');
    document.getElementById('w-c1-desc').textContent = t(L, 'welcomeCard1Desc');
    document.getElementById('w-c2-title').textContent = t(L, 'welcomeCard2Title');
    document.getElementById('w-c2-desc').textContent = t(L, 'welcomeCard2Desc');
    document.getElementById('w-c3-title').textContent = t(L, 'welcomeCard3Title');
    document.getElementById('w-c3-desc').textContent = t(L, 'welcomeCard3Desc');

    document.querySelectorAll('[data-set-lang]').forEach((b) => {
      b.classList.toggle('active', b.dataset.setLang === L);
    });

    // Difficulty segmented labels
    const diffNames = {
      adaptive: t(L, 'diffAdaptive'),
      casual: t(L, 'diffCasual'),
      club: t(L, 'diffClub'),
      master: t(L, 'diffMaster'),
    };
    document.querySelectorAll('#welcome-diff-seg button, #settings-diff-seg button').forEach((b) => {
      b.textContent = diffNames[b.dataset.diff];
      b.classList.toggle('active', b.dataset.diff === this.prefs.difficulty);
    });

    // Settings text
    document.getElementById('s-title').textContent = t(L, 'settingsTitle');
    document.getElementById('s-diff-lbl').textContent = t(L, 'settingDifficulty');
    document.getElementById('s-lang-lbl').textContent = t(L, 'settingLanguage');
    document.getElementById('s-speed-lbl').textContent = t(L, 'settingSpeed');
    document.getElementById('s-minbid-lbl').textContent = t(L, 'settingMinBid');
    document.getElementById('s-no-t1-mighty-lbl').textContent = t(L, 'settingNoT1Mighty');
    document.getElementById('s-4c-lbl').textContent = t(L, 'settingFourColor');
    document.getElementById('s-badges-lbl').textContent = t(L, 'settingBadges');
    document.getElementById('s-coach-lbl').textContent = t(L, 'settingCoach');
    document.getElementById('s-hints-lbl').textContent = t(L, 'settingHintStrip');
    document.getElementById('s-two-tap-lbl').textContent = t(L, 'settingTwoTap');
    document.getElementById('s-crt-lbl').textContent = t(L, 'settingCrt');
    document.getElementById('s-bgm-lbl').textContent = t(L, 'settingBgm');
    document.getElementById('btn-bgm-next').textContent = t(L, 'btnNextTrack');
    this.updateBgmTrackLabel();
    document.getElementById('s-sound-lbl').textContent = t(L, 'settingSound');
    const pdfHref = L === 'ko' ? './assets/mighty-offline-kit-ko.pdf' : './assets/mighty-offline-kit-en.pdf';
    const pdfFile = L === 'ko' ? 'mighty-offline-kit-ko.pdf' : 'mighty-offline-kit-en.pdf';
    const guidePdfBtn = document.getElementById('btn-guide-pdf');
    if (guidePdfBtn) {
      guidePdfBtn.textContent = t(L, 'btnPrintPdf');
      guidePdfBtn.setAttribute('href', pdfHref);
    }
    const sPdfLbl = document.getElementById('s-pdf-lbl');
    if (sPdfLbl) sPdfLbl.textContent = t(L, 'settingOfflinePdf');
    const sPdfSub = document.getElementById('s-pdf-sub');
    if (sPdfSub) sPdfSub.textContent = t(L, 'settingOfflinePdfSub');
    const sPdfView = document.getElementById('btn-settings-pdf-view');
    if (sPdfView) {
      sPdfView.textContent = t(L, 'btnPrintShort');
      sPdfView.setAttribute('href', pdfHref);
    }
    const sPdfDl = document.getElementById('btn-settings-pdf-dl');
    if (sPdfDl) {
      sPdfDl.textContent = t(L, 'btnPdfShort');
      sPdfDl.setAttribute('href', pdfHref);
      sPdfDl.setAttribute('download', pdfFile);
    }
    document.getElementById('s-music-credit').textContent = t(L, 'musicCredit');
    document.getElementById('btn-settings-tutorial').textContent = t(L, 'btnReplayTutorial');
    document.getElementById('btn-settings-reset').textContent = t(L, 'btnResetScores');
    document.getElementById('s-author-link').textContent = t(L, 'footerAuthor');
    document.getElementById('s-oss-link').textContent = t(L, 'footerOpenSource');
    const wAuthor = document.getElementById('w-author-link');
    if (wAuthor) wAuthor.textContent = t(L, 'footerAuthor');
    const wOss = document.getElementById('w-oss-link');
    if (wOss) wOss.textContent = t(L, 'footerOpenSource');

    const speedNames = { relaxed: t(L, 'speedRelaxed'), normal: t(L, 'speedNormal'), brisk: t(L, 'speedBrisk') };
    document.querySelectorAll('#settings-speed-seg button').forEach((b) => {
      const active = b.dataset.speed === this.prefs.speed;
      b.textContent = speedNames[b.dataset.speed];
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    const minBidPref = this.prefs.minSuitedBid === 14 ? 14 : 13;
    document.querySelectorAll('#settings-minbid-seg button').forEach((b) => {
      const active = Number(b.dataset.minbid) === minBidPref;
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    document.getElementById('chk-no-t1-mighty').checked = !!this.prefs.noFirstTrickMighty;
    document.querySelectorAll('#settings-lang-seg button').forEach((b) => {
      const active = b.dataset.lang === L;
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    document.querySelectorAll('#welcome-diff-seg button, #settings-diff-seg button').forEach((b) => {
      b.setAttribute('aria-pressed', b.classList.contains('active') ? 'true' : 'false');
    });
    document.getElementById('btn-bgm')?.setAttribute('aria-pressed', this.prefs.bgmOn ? 'true' : 'false');
    document.getElementById('btn-mute')?.setAttribute('aria-pressed', this.prefs.soundOn ? 'true' : 'false');
    document.getElementById('gauge-pips')?.setAttribute('aria-label', t(L, 'ariaPointsGauge'));
    document.getElementById('gauge-trick-dots')?.setAttribute('aria-label', t(L, 'ariaTricksBar'));
    document.getElementById('match-standings')?.setAttribute('aria-label', t(L, 'ariaMatchStandings'));
    document.getElementById('mobile-team-strip')?.setAttribute('aria-label', t(L, 'ariaTeamScoreboard'));
    document.getElementById('player-hand')?.setAttribute('aria-label', t(L, 'ariaYourHand'));
    document.getElementById('guide-tabs')?.setAttribute('aria-label', t(L, 'ariaGuideSections'));
    document.getElementById('result-modal')?.setAttribute('aria-label', t(L, 'ariaRoundSummary'));

    document.getElementById('chk-four-color').checked = this.prefs.fourColor;
    document.getElementById('chk-badges').checked = this.prefs.showBadges;
    document.getElementById('chk-coach').checked = !!this.prefs.autoCoach;
    document.getElementById('chk-hints').checked = this.prefs.showHints;
    document.getElementById('chk-two-tap').checked = this.isTwoTapActive();

    const coachBtn = document.getElementById('btn-coach');
    if (coachBtn) coachBtn.title = t(L, 'coachTitle');
    this.syncCoachButtonState();
    document.getElementById('chk-crt').checked = !!this.prefs.crtOn;
    document.getElementById('chk-bgm').checked = !!this.prefs.bgmOn;
    document.getElementById('chk-sound').checked = this.prefs.soundOn;
    document.getElementById('guide-modal-title').textContent = t(L, 'guideModalTitle');
    document.getElementById('tut-pill').textContent = t(L, 'tutBadge');
    document.getElementById('btn-tut-exit').textContent = t(L, 'tutExit');
    const backLbl = t(L, 'btnBack');
    for (const id of ['btn-guide-close', 'btn-settings-close']) {
      const el = document.getElementById(id);
      if (el) {
        el.textContent = backLbl;
        el.setAttribute('aria-label', backLbl);
      }
    }
    document.getElementById('btn-coach-close')?.setAttribute('aria-label', t(L, 'btnClose'));
  }

  toggleTracker() {
    const el = document.getElementById('tracker-drawer');
    const btn = document.getElementById('btn-tracker');
    const open = el.classList.toggle('hidden') === false;
    btn.classList.toggle('active', open);
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) renderCardTracker(el, this.state, this.prefs.lang, this.prefs.fourColor);
  }

  showBanner(text, variant = 'gold', durationMs = 2200) {
    const el = document.getElementById('table-banner');
    el.textContent = text;
    el.className = `table-banner banner-${variant}`;
    clearTimeout(this.bannerTimer);
    if (durationMs > 0) {
      this.bannerTimer = setTimeout(() => {
        el.classList.add('hidden');
      }, durationMs);
    }
  }

  clearBanner() {
    clearTimeout(this.bannerTimer);
    document.getElementById('table-banner').classList.add('hidden');
    const layer = document.getElementById('impact-layer');
    if (layer) layer.innerHTML = '';
  }

  clearSeatBanter(seat) {
    clearTimeout(this.banterTimers[seat]);
    this.banterTimers[seat] = 0;
    this.banterTexts[seat] = '';
    const seatEl = document.getElementById(`seat-${seat}`);
    if (!seatEl) return;
    seatEl.classList.remove('has-banter');
    seatEl.querySelector(':scope > .seat-banter')?.remove();
  }

  clearSeatBanters() {
    for (let p = 1; p < 5; p++) {
      this.clearSeatBanter(p);
      clearTimeout(this.banterPokeResetTimers[p]);
      this.banterPokeResetTimers[p] = 0;
      this.banterPokeCount[p] = 0;
    }
  }

  handleBotAvatarPoke(seat) {
    if (!this.state || seat < 1 || seat > 4) return;
    const s = this.getDisplayState();
    const prog = this.getDisplayProgress();
    const curTrick = s.currentTrick || [];
    const currentTrickWinner =
      s.phase === 'playing' && curTrick.length > 0
        ? this.computePartialWinnerSeat(
            curTrick,
            s.giruda,
            s.trickNumber,
            s.trickLeadSuit,
            s.trickJokerCallActive
          )
        : -1;

    this.banterPokeCount[seat] = (this.banterPokeCount[seat] || 0) + 1;
    clearTimeout(this.banterPokeResetTimers[seat]);
    this.banterPokeResetTimers[seat] = setTimeout(() => {
      this.banterPokeCount[seat] = 0;
    }, 7500);

    const line = pickMightyBanter(
      seat,
      {
        state: s,
        progress: prog,
        aiLevel: this.getEffectiveAiLevel(),
        currentTrickWinner,
        pokeCount: this.banterPokeCount[seat],
        lastText: this.banterLastLine[seat],
      },
      this.prefs.lang
    );
    if (!line) return;

    this.banterLastLine[seat] = line;
    sound.avatarPoke(this.banterPokeCount[seat]);

    if (window.innerWidth <= 640) {
      for (let p = 1; p < 5; p++) {
        if (p !== seat) this.clearSeatBanter(p);
      }
    }

    const seatEl = document.getElementById(`seat-${seat}`);
    if (!seatEl) return;
    const av = seatEl.querySelector('.seat-avatar-wrap');
    if (av) {
      av.classList.remove('is-poked');
      void av.offsetWidth;
      av.classList.add('is-poked');
    }

    this.banterTexts[seat] = line;
    seatEl.classList.add('has-banter');
    seatEl.querySelector(':scope > .seat-banter')?.remove();
    const bubble = document.createElement('div');
    bubble.className = `seat-banter${this.banterPokeCount[seat] >= 3 ? ' is-egg' : ''}`;
    bubble.setAttribute('role', 'status');
    bubble.textContent = line;
    seatEl.appendChild(bubble);

    clearTimeout(this.banterTimers[seat]);
    this.banterTimers[seat] = setTimeout(() => {
      this.clearSeatBanter(seat);
    }, 3400);
  }

  triggerScreenShake(size = 'sm') {
    const col = document.querySelector('.playfield-col');
    if (!col) return;
    col.classList.remove('shake-sm', 'shake-lg');
    void col.offsetWidth;
    col.classList.add(size === 'lg' ? 'shake-lg' : 'shake-sm');
  }

  spawnImpactPopup(text, style = 'gold', leftPct = 50, topPct = 44) {
    const layer = document.getElementById('impact-layer');
    if (!layer) return;
    const el = document.createElement('div');
    el.className = `impact-popup impact-${style}`;
    el.style.left = `${leftPct}%`;
    el.style.top = `${topPct}%`;
    el.textContent = text;
    layer.appendChild(el);
    setTimeout(() => el.remove(), 1400);
  }

  pulseScoreTile(tileId) {
    const el = document.getElementById(tileId);
    if (!el) return;
    el.classList.remove('tile-pop');
    void el.offsetWidth;
    el.classList.add('tile-pop');
  }

  syncTableMood() {
    if (!this.state) return;
    const ph = this.state.phase;
    if (ph === 'bidding') this.tableGL.setMood('bidding');
    else if (ph === 'kitty' || ph === 'friend') this.tableGL.setMood('kitty');
    else if (ph === 'playing') {
      if (this.state.trickJokerCallActive) this.tableGL.setMood('joker_call');
      else this.tableGL.setMood('playing');
    } else if (ph === 'round_end') {
      this.tableGL.setMood(this.state.result?.rulingWon ? 'victory' : 'bidding');
    }
  }

  isCoachTurnReady() {
    if (!this.state || this.state.currentPlayer !== 0 || this.state.phase === 'round_end') return false;
    if (this.botBusy || this.trickFreeze || this.redealPending) return false;
    return true;
  }

  isCoachVisible() {
    const el = document.getElementById('coach-popover');
    return !!el && !el.classList.contains('hidden');
  }

  syncCoachButtonState() {
    const coachBtn = document.getElementById('btn-coach');
    if (!coachBtn) return;
    const ready = this.isCoachTurnReady();
    const active = ready && (this.isCoachVisible() || this.coachPending);
    coachBtn.disabled = !ready;
    coachBtn.classList.toggle('active', active);
    coachBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
  }

  hideCoach() {
    this.coachRequestId++;
    this.coachPending = false;
    this.coachRevealed = false;
    document.getElementById('coach-popover').classList.add('hidden');
    this.coachHighlightCards.clear();
    this.coachTurnKey = '';
    this.syncCoachButtonState();
    if (this.state) this.renderPlayerHand();
  }

  toggleTurnCoach() {
    if (!this.isCoachTurnReady() || this.coachPending) return;
    if (this.isCoachVisible()) {
      this.dismissTurnCoach();
      return;
    }
    this.coachDismissedTurnKey = '';
    this.coachRevealed = true;
    this.syncCoachButtonState();
    this.requestCoachHint({ silent: false });
  }

  dismissTurnCoach() {
    this.coachDismissedTurnKey = this.getCoachTurnKey();
    this.hideCoach();
    sound.bidClick();
  }

  setCoachEnabled(enabled, { userTriggered = false } = {}) {
    this.prefs.autoCoach = !!enabled;
    this.savePrefs();
    this.applyPrefsToUI();
    if (!this.prefs.autoCoach) {
      this.hideCoach();
      if (userTriggered) sound.bidClick();
    } else {
      this.coachDismissedTurnKey = '';
      this.coachTurnKey = '';
      if (userTriggered) sound.bidClick();
      this.maybeAutoCoach();
    }
  }

  getCoachStateSignature() {
    const s = this.state;
    if (!s) return '';
    const hand = [...(s.hands?.[0] || [])].sort((a, b) => a - b).join(',');
    const cur = (s.currentTrick || []).map((p) => `${p.player}:${p.card}`).join(',');
    const done = (s.completedTricks || []).map((tr) => (tr.plays || []).map((p) => p.card).join('.')).join('/');
    const bids = (s.bidHistory || []).map((b) => `${b.player}:${b.type}:${b.amount || 0}:${b.suit ?? -1}`).join(',');
    const kitty = (s.discardedKitty || []).join(',');
    const rules = `${s.rules?.minSuitedBid || 13}:${s.rules?.noFirstTrickMighty ? 1 : 0}`;
    const fr = s.friendSpec ? `${s.friendSpec.type}:${s.friendSpec.card ?? -1}:${s.friendRevealed ? s.friendPlayer : -1}` : '';
    return `m|${s.roundNumber}|${s.dealer}|${s.phase}|${s.giruda}|${s.contract}|${s.declarer}|${fr}|${rules}|${s.trickNumber}|${hand}|${kitty}|${bids}|${cur}|${done}`;
  }

  hashCoachSeed(sig) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < sig.length; i++) {
      h ^= sig.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h === 0 ? 1 : h;
  }

  getCoachTurnKey() {
    const sig = this.getCoachStateSignature();
    return sig ? `${sig}|${this.prefs.lang}` : '';
  }

  maybeAutoCoach() {
    this.syncCoachButtonState();
    if (!this.prefs.autoCoach && !this.tutorialMode) return;
    if (!this.isCoachTurnReady()) return;
    if (this.isOverlayBlockingGameplay()) return;
    const key = this.getCoachTurnKey();
    if (!key || this.coachTurnKey === key || this.coachDismissedTurnKey === key || this.coachPending) return;
    this.coachRevealed = true;
    this.requestCoachHint({ silent: true, turnKey: key });
  }

  // ==================== ROUND LIFECYCLE ====================
  async startNewRound({ silent = false, pauseBots = false } = {}) {
    this.runToken++;
    this.coachRequestId++;
    this.coachPending = false;
    this.botBusy = false;
    this.actionBusy = false;
    this.redealPending = false;
    this.roundCommitted = false;
    this.trickFreeze = null;
    this.freezeDisplayState = null;
    this.freezeDisplayProgress = null;
    this.bubbleTimers.forEach((id) => clearTimeout(id));
    this.bubbleTimers = [0, 0, 0, 0, 0];
    this.seatBubbles = ['', '', '', '', ''];
    const slots = document.getElementById('trick-slots');
    if (slots) slots.className = 'trick-slots';
    this.kittySelected.clear();
    this.kittyNewCards.clear();
    this.friendSelection = null;
    this.pendingJokerCard = null;
    this.pendingJokerCallCard = null;
    this.clearBanner();
    this.clearSeatBanters();
    this.hideCoach();
    this.closeModal('result-modal');

    const tok = this.runToken;
    let resp;
    try {
      resp = await this.engine.call({
        op: 'newRound',
        dealer: this.prefs.dealer,
        roundNumber: this.prefs.roundNumber,
        cumulativeScores: this.prefs.cumulativeScores,
        rules: {
          minSuitedBid: this.prefs.minSuitedBid === 14 ? 14 : 13,
          noFirstTrickMighty: !!this.prefs.noFirstTrickMighty,
        },
      });
    } catch (err) {
      if (tok === this.runToken) {
        this.showBanner(t(this.prefs.lang, 'bannerEngineError', { msg: err.message }), 'crimson', 3200);
      }
      return;
    }
    if (tok !== this.runToken) return;
    this.ingestResponse(resp);
    this.initBidDefaults();
    if (!silent) sound.cardDeal();
    this.render();
    if (!pauseBots) {
      this.advanceBotsIfNeeded();
    }
  }

  async startTutorial() {
    this.runToken++;
    this.coachRequestId++;
    this.coachPending = false;
    this.tutorialMode = true;
    this.botBusy = false;
    this.actionBusy = false;
    this.redealPending = false;
    this.roundCommitted = false;
    this.trickFreeze = null;
    this.freezeDisplayState = null;
    this.freezeDisplayProgress = null;
    this.bubbleTimers.forEach((id) => clearTimeout(id));
    this.bubbleTimers = [0, 0, 0, 0, 0];
    this.seatBubbles = ['', '', '', '', ''];
    const slots = document.getElementById('trick-slots');
    if (slots) slots.className = 'trick-slots';
    this.kittySelected.clear();
    this.kittyNewCards.clear();
    this.friendSelection = null;
    this.pendingJokerCard = null;
    this.pendingJokerCallCard = null;
    this.clearBanner();
    this.clearSeatBanters();
    this.hideCoach();
    this.closeModal('result-modal');

    const tok = this.runToken;
    let resp;
    try {
      resp = await this.engine.call({ op: 'newTutorial' });
    } catch (err) {
      if (tok === this.runToken) {
        this.showBanner(t(this.prefs.lang, 'bannerEngineError', { msg: err.message }), 'crimson', 3200);
      }
      return;
    }
    if (tok !== this.runToken) return;
    this.ingestResponse(resp);
    this.bidSuit = SUIT_HEARTS;
    this.bidAmt = 14;
    sound.cardDeal();
    this.render();
  }

  getStagedCard() {
    if (this.stagedCard === null || !this.state || this.botBusy || this.actionBusy || this.trickFreeze) return null;
    if (this.state.phase !== 'playing' || this.state.currentPlayer !== 0) return null;
    if (this.pendingJokerCard !== null || this.pendingJokerCallCard !== null) return null;
    if (!this.isTwoTapActive() || this.legal.legalCards.length <= 1) return null;
    if (!this.legal.legalCards.includes(this.stagedCard)) return null;
    return this.stagedCard;
  }

  setStagedCard(card) {
    if (this.stagedCard === card) return;
    this.stagedCard = card;
    if (card === null) this.renderedStagedCard = null;
    if (this.state) {
      this.renderPlayerHand();
      this.renderTrickArena();
      this.renderHintStrip();
    }
  }

  ingestResponse(resp, { persist = true } = {}) {
    const prevPhase = this.state?.phase;
    this.state = resp.state;
    if (prevPhase !== this.state?.phase) {
      this.humanTouchedPhaseInput = false;
    }
    this.stagedCard = null;
    this.renderedStagedCard = null;
    this.legal = resp.legal || { legalCards: [], reasons: {} };
    this.progress = resp.progress || { rulingPublic: 0, oppositionPublic: 0, kittyPoints: 0, capturedByPlayer: [0, 0, 0, 0, 0] };
    this.dealMissEligible = !!resp.dealMissEligible;
    if (persist) this.saveSession();
  }

  initBidDefaults() {
    if (!this.state) return;
    const hb = this.state.highestBid;
    // Choose strongest default suit in human hand (most cards) that can still legally bid
    const hand = this.state.hands[0] || [];
    const counts = [0, 0, 0, 0];
    for (const c of hand) {
      if (c !== JOKER_ID) counts[cardSuit(c)]++;
    }
    const orderedSuits = [0, 1, 2, 3].sort((a, b) => counts[b] - counts[a]);
    orderedSuits.push(SUIT_NO_TRUMP);
    let chosenSuit = this.tutorialMode ? SUIT_HEARTS : orderedSuits[0];
    let minAmt = this.minBidForSuit(chosenSuit, hb);
    if (minAmt === null) {
      for (const su of orderedSuits) {
        const m = this.minBidForSuit(su, hb);
        if (m !== null) {
          chosenSuit = su;
          minAmt = m;
          break;
        }
      }
    }
    this.bidSuit = chosenSuit;
    this.bidAmt = minAmt || 13;
  }

  getStateMinSuitedBid() {
    return this.state?.rules?.minSuitedBid === 14 ? 14 : 13;
  }

  minBidForSuit(suit, hb) {
    const minSuited = this.getStateMinSuitedBid();
    const minAmt = suit === SUIT_NO_TRUMP ? minSuited - 1 : minSuited;
    if (!hb) return minAmt;
    const curRank = hb.suit === SUIT_NO_TRUMP ? hb.amount * 2 : hb.amount * 2 - 1;
    for (let a = minAmt; a <= 20; a++) {
      const r = suit === SUIT_NO_TRUMP ? a * 2 : a * 2 - 1;
      if (r > curRank) return a;
    }
    return null;
  }

  // ==================== HUMAN ACTIONS ====================
  async submitHumanBid(action) {
    if (this.botBusy || this.actionBusy || this.redealPending || !this.state || this.state.phase !== 'bidding' || this.state.currentPlayer !== 0) return;
    this.actionBusy = true;
    const tok = this.runToken;
    this.hideCoach();
    sound.bidClick();

    let resp;
    try {
      resp = await this.engine.call({
        op: 'applyBid',
        state: this.state,
        player: 0,
        bid: action,
      });
    } catch (err) {
      if (tok === this.runToken) {
        this.actionBusy = false;
        this.showBanner(err.message || 'Bid error', 'crimson', 2200);
      }
      return;
    }
    if (tok === this.runToken) this.actionBusy = false;
    if (tok !== this.runToken) return;
    await this.handleBidTransition(resp, 0, action);
  }

  async handleBidTransition(resp, actor, action, { deferBotAdvance = false } = {}) {
    const L = this.prefs.lang;
    const name = BOT_NAMES[L][actor];

    if (resp.redealReason) {
      this.redealPending = true;
      this.ingestResponse(resp, { persist: false });
      this.clearSession();
      const msg =
        resp.redealReason === 'deal_miss'
          ? t(L, 'bidDealMissBanner', { name })
          : t(L, 'bidAllPassBanner');
      this.showBanner(msg, 'crimson', 2000);
      this.render();
      const tok = this.runToken;
      await this.sleep(1600);
      if (tok !== this.runToken) return;
      this.redealPending = false;
      if (this.tutorialMode) {
        await this.startTutorial();
      } else {
        await this.startNewRound();
      }
      return;
    }

    if (action.type === 'bid') {
      const suitIdx = action.suit ?? 0;
      if (suitIdx >= 0 && suitIdx <= 3) {
        const sc = suitColorClass(suitIdx, this.prefs.fourColor);
        this.seatBubbles[actor] = `<span class="bid-bubble-inner"><span>${action.amount}</span><span class="bid-suit-inline ${sc}" aria-hidden="true">${suitPixelSvg(suitIdx, 11)}</span></span>`;
      } else {
        this.seatBubbles[actor] = `${action.amount} NT`;
      }
    } else if (action.type === 'pass') {
      this.seatBubbles[actor] = t(L, 'rolePassed');
    }

    const prevPhase = this.state.phase;
    this.ingestResponse(resp);

    // Did auction just finish?
    if (prevPhase === 'bidding' && this.state.phase === 'kitty') {
      this.seatBubbles = ['', '', '', '', ''];
      this.kittySelected.clear();
      this.kittyNewCards = new Set(this.state.kitty || []);
      this.kittyGiruda = this.state.giruda;
      this.tableGL.triggerEffect('trick_win', 0.5, 0.48);
      sound.cardDeal();
    } else if (this.state.phase === 'bidding' && this.state.currentPlayer === 0) {
      // Ensure selected bid amount stays >= min legal for current suit
      const minA = this.minBidForSuit(this.bidSuit, this.state.highestBid);
      if (minA !== null && this.bidAmt < minA) this.bidAmt = minA;
      else if (minA === null) {
        // Current suit maxed out; switch to NT if available
        const ntMin = this.minBidForSuit(SUIT_NO_TRUMP, this.state.highestBid);
        if (ntMin !== null) {
          this.bidSuit = SUIT_NO_TRUMP;
          this.bidAmt = ntMin;
        }
      }
    }

    this.render();
    if (!deferBotAdvance) {
      this.advanceBotsIfNeeded();
    }
  }

  toggleKittyCard(card) {
    if (this.kittySelected.has(card)) {
      this.kittySelected.delete(card);
    } else if (this.kittySelected.size < 3) {
      this.kittySelected.add(card);
    }
    sound.bidClick();
    this.render();
  }

  async confirmHumanKitty() {
    if (this.actionBusy || this.kittySelected.size !== 3 || !this.state || this.state.phase !== 'kitty') return;
    this.actionBusy = true;
    const tok = this.runToken;
    this.hideCoach();
    const discards = [...this.kittySelected];
    let resp;
    try {
      resp = await this.engine.call({
        op: 'applyKitty',
        state: this.state,
        discards,
        newGiruda: this.kittyGiruda,
      });
    } catch (err) {
      if (tok === this.runToken) {
        this.actionBusy = false;
        this.showBanner(err.message || 'Kitty error', 'crimson', 2200);
      }
      return;
    }
    if (tok === this.runToken) this.actionBusy = false;
    if (tok !== this.runToken) return;
    this.kittySelected.clear();
    this.kittyNewCards.clear();
    this.ingestResponse(resp);
    this.initDefaultFriendSelection();
    sound.cardSnap();
    this.render();
  }

  initDefaultFriendSelection() {
    const g = this.state.giruda;
    const mighty = getMightyCard(g);
    const hand = this.state.hands[0] || [];
    const buried = this.state.discardedKitty || [];
    const own = (c) => hand.includes(c) || buried.includes(c);

    if (!own(mighty)) {
      this.friendSelection = { type: 'card', card: mighty };
    } else if (!own(JOKER_ID)) {
      this.friendSelection = { type: 'card', card: JOKER_ID };
    } else if (g !== SUIT_NO_TRUMP && !own(g * 13 + 12)) {
      this.friendSelection = { type: 'card', card: g * 13 + 12 };
    } else {
      this.friendSelection = { type: 'first_trick', card: -1 };
    }
  }

  async confirmHumanFriend() {
    if (this.actionBusy || !this.friendSelection || !this.state || this.state.phase !== 'friend') return;
    this.actionBusy = true;
    const tok = this.runToken;
    this.hideCoach();
    let resp;
    try {
      resp = await this.engine.call({
        op: 'applyFriend',
        state: this.state,
        friend: this.friendSelection,
      });
    } catch (err) {
      if (tok === this.runToken) {
        this.actionBusy = false;
        this.showBanner(err.message || 'Friend error', 'crimson', 2200);
      }
      return;
    }
    if (tok === this.runToken) this.actionBusy = false;
    if (tok !== this.runToken) return;
    this.ingestResponse(resp);
    sound.friendReveal();
    this.render();
    this.advanceBotsIfNeeded();
  }

  isTwoTapActive() {
    return this.prefs.twoTapPlay === true;
  }

  handleHumanCardClick(card) {
    if (!this.state || this.botBusy || this.actionBusy || this.trickFreeze || this.redealPending) return;
    if (this.pendingJokerCard !== null || this.pendingJokerCallCard !== null) return;

    if (this.state.phase === 'kitty' && this.state.declarer === 0) {
      this.toggleKittyCard(card);
      return;
    }

    if (this.state.phase !== 'playing' || this.state.currentPlayer !== 0) return;

    if (!this.legal.legalCards.includes(card)) {
      if (this.stagedCard !== null) this.setStagedCard(null);
      const reasonCode = this.legal.reasons[card];
      if (reasonCode) {
        this.showBanner(t(this.prefs.lang, `reason_${reasonCode}`), 'crimson', 1900);
      }
      return;
    }

    if (this.isTwoTapActive() && this.legal.legalCards.length > 1) {
      if (this.getStagedCard() === card) {
        sound.bidClick();
        this.setStagedCard(null);
        return;
      }
      sound.cardHover();
      this.setStagedCard(card);
      return;
    }

    this.stagedCard = null;
    this.renderedStagedCard = null;
    this.dispatchHumanPlayCard(card);
  }

  commitStagedCard() {
    const card = this.getStagedCard();
    if (card === null) return;
    this.stagedCard = null;
    this.renderedStagedCard = null;
    this.dispatchHumanPlayCard(card);
  }

  dispatchHumanPlayCard(card) {
    const isLeader = (this.state.currentTrick || []).length === 0;
    // Leading Joker on Tricks 1..9 -> prompt for declared follow suit!
    // On Trick 10, Joker has 0 power and cannot declare a suit.
    if (isLeader && card === JOKER_ID && this.state.trickNumber < 10) {
      this.pendingJokerCard = card;
      this.pendingJokerCallCard = null;
      this.renderPlayerHand();
      this.renderTrickArena();
      this.renderPhasePanel();
      return;
    }

    // Leading Joker Call card on Tricks 2..9 -> prompt Activate Joker Call vs Normal!
    if (
      isLeader &&
      this.state.trickNumber >= 2 &&
      this.state.trickNumber <= 9 &&
      card === getJokerCallCard(this.state.giruda)
    ) {
      this.pendingJokerCallCard = card;
      this.pendingJokerCard = null;
      this.renderPlayerHand();
      this.renderTrickArena();
      this.renderPhasePanel();
      return;
    }

    this.executePlayMove(0, { card, jokerSuit: -1, jokerCall: false });
  }

  async executePlayMove(player, move, { deferBotAdvance = false } = {}) {
    if (player === 0) {
      if (this.actionBusy) return;
      this.actionBusy = true;
      this.hideCoach();
    }
    this.stagedCard = null;
    this.renderedStagedCard = null;
    this.pendingJokerCard = null;
    this.pendingJokerCallCard = null;

    const tok = this.runToken;
    const prevTrickLen = (this.state.currentTrick || []).length;
    let resp;
    try {
      resp = await this.engine.call({
        op: 'applyPlay',
        state: this.state,
        player,
        move,
      });
    } catch (err) {
      if (tok === this.runToken) {
        if (player === 0) this.actionBusy = false;
        this.showBanner(err.message || 'Play error', 'crimson', 2200);
      }
      return;
    }
    if (player === 0 && tok === this.runToken) this.actionBusy = false;
    if (tok !== this.runToken) return;

    const nextState = resp.state;
    const ev = nextState.lastEvent;
    const [gx, gy] = SEAT_GL_COORDS[player] || [0.5, 0.5];
    const L = this.prefs.lang;
    const actorName = BOT_NAMES[L][player];

    // Trigger WebGL2, Screen Shake, Floating Arcade Popups & Web Audio feedback!
    if (ev?.type === 'mighty_play') {
      sound.mightyChord();
      this.triggerScreenShake('lg');
      this.tableGL.triggerEffect('mighty', 0.56, 0.46);
      this.spawnImpactPopup(L === 'ko' ? '마이티!' : 'MIGHTY!', 'gold', 50, 42);
      this.showBanner(t(L, 'bannerMighty', { name: actorName, card: move.card }), 'gold', 2400);
    } else if (ev?.type === 'joker_sniped') {
      sound.jokerCallAlert();
      this.triggerScreenShake('lg');
      this.tableGL.triggerEffect('joker_call', 0.56, 0.46);
      this.spawnImpactPopup(L === 'ko' ? '조커 저격!' : 'SNIPED!', 'crimson', 50, 42);
      this.showBanner(t(L, 'bannerJokerSniped'), 'crimson', 2400);
    } else if (ev?.type === 'joker_call') {
      sound.jokerCallAlert();
      this.triggerScreenShake('sm');
      this.tableGL.triggerEffect('joker_call', gx, gy);
      this.spawnImpactPopup(L === 'ko' ? '조커콜!' : 'JOKER CALL!', 'crimson', 50, 38);
    } else if (ev?.type === 'joker_lead' || ev?.type === 'joker_play') {
      sound.jokerShimmer();
      this.triggerScreenShake('sm');
      this.tableGL.triggerEffect('joker', 0.56, 0.46);
      this.spawnImpactPopup(L === 'ko' ? '조커!' : 'JOKER!', 'violet', 50, 42);
    } else if (
      nextState.giruda >= 0 &&
      nextState.giruda <= 3 &&
      prevTrickLen > 0 &&
      cardSuit(move.card) === nextState.giruda &&
      this.state.trickLeadSuit !== nextState.giruda
    ) {
      sound.trumpThud();
      this.triggerScreenShake('sm');
    } else {
      sound.cardSnap();
    }

    if (ev?.friendJustRevealed && nextState.friendPlayer >= 0) {
      const fName = BOT_NAMES[L][nextState.friendPlayer];
      const [fx, fy] = SEAT_GL_COORDS[nextState.friendPlayer];
      sound.friendReveal();
      this.tableGL.triggerEffect('friend_reveal', fx, fy);
      this.spawnImpactPopup(L === 'ko' ? '프렌드 공개!' : 'FRIEND REVEALED!', 'jade', 50, 32);
      this.showBanner(t(L, 'bannerFriendReveal', { name: fName }), 'jade', 2600);
    }

    // If this play completed a trick, freeze the 5 cards & pre-trick counters until winner highlight & sweep finish!
    if (ev?.trickCompleted) {
      const completed = nextState.completedTricks[nextState.completedTricks.length - 1];
      this.freezeDisplayState = {
        ...this.state,
        hands: nextState.hands,
        friendRevealed: nextState.friendRevealed,
        friendPlayer: nextState.friendPlayer,
      };
      this.freezeDisplayProgress = this.progress;
      this.trickFreeze = completed;
      this.ingestResponse(resp);
      // Commit Trick 10 round stats immediately (before sweep sleep) so reloading or navigating mid-sweep never drops scores!
      if (nextState.phase === 'round_end') {
        this.commitRoundEndStats();
      }
      this.render();

      const pace = PACE_MS[this.prefs.speed] || PACE_MS.normal;
      await this.sleep(pace.trickPause);
      if (tok !== this.runToken) return;

      // Sweep cards smoothly toward the winning seat before awarding points & incrementing trick books
      const slotsEl = document.getElementById('trick-slots');
      if (slotsEl) slotsEl.className = `trick-slots is-sweeping sweep-to-${completed.winner}`;
      await this.sleep(240);
      if (tok !== this.runToken) return;

      this.trickFreeze = null;
      this.freezeDisplayState = null;
      this.freezeDisplayProgress = null;
      if (slotsEl) slotsEl.className = 'trick-slots';

      sound.scoreCombo(completed.points);
      const [wx, wy] = SEAT_GL_COORDS[completed.winner] || [0.5, 0.5];
      this.tableGL.triggerEffect('trick_win', wx, wy);
      if (completed.points > 0) {
        const ptsText =
          L === 'ko'
            ? `+${completed.points}점!`
            : `+${completed.points} ${completed.points === 1 ? 'PT!' : 'PTS!'}`;
        this.spawnImpactPopup(ptsText, 'pts', 50, 48);
        const winnerIsRuling =
          completed.winner === this.state.declarer ||
          (this.state.friendRevealed && completed.winner === this.state.friendPlayer);
        this.pulseScoreTile(winnerIsRuling ? 'tile-ruling' : 'tile-opp');
        this.seatBubbles[completed.winner] =
          L === 'ko'
            ? `+${completed.points}점`
            : `+${completed.points} ${completed.points === 1 ? 'pt' : 'pts'}`;
        clearTimeout(this.bubbleTimers[completed.winner]);
        this.bubbleTimers[completed.winner] = setTimeout(() => {
          if (tok === this.runToken) {
            this.seatBubbles[completed.winner] = '';
            this.renderSeats();
          }
        }, 1200);
      }

      this.render();

      if (this.state.phase === 'round_end') {
        this.handleRoundEnd();
        return;
      }
      if (!deferBotAdvance) {
        this.advanceBotsIfNeeded();
      }
      return;
    }

    this.ingestResponse(resp);
    this.render();
    if (!deferBotAdvance) {
      this.advanceBotsIfNeeded();
    }
  }

  // ==================== AUTOMATED BOT LOOP (IN GO WASM WORKER) ====================
  async advanceBotsIfNeeded() {
    if (this.botBusy || !this.state || this.trickFreeze || this.redealPending || this.isOverlayBlockingGameplay()) return;
    if (this.state.phase === 'round_end') return;
    if (this.state.currentPlayer === 0) return;

    this.botBusy = true;
    const tok = this.runToken;
    const pace = PACE_MS[this.prefs.speed] || PACE_MS.normal;

    try {
      while (
        tok === this.runToken &&
        this.state &&
        this.state.phase !== 'round_end' &&
        this.state.currentPlayer !== 0 &&
        !this.trickFreeze &&
        !this.redealPending &&
        !this.isOverlayBlockingGameplay()
      ) {
        const p = this.state.currentPlayer;
        this.render(); // Show active highlight + "thinking..." hint

        const delayMs = this.state.phase === 'bidding' ? pace.bid : pace.play;
        const [decResp] = await Promise.all([
          this.engine.call({
            op: 'computeDecision',
            state: this.state,
            player: p,
            difficulty: this.prefs.difficulty,
            aiLevel: this.getEffectiveAiLevel(),
          }),
          this.sleep(delayMs),
        ]);
        if (tok !== this.runToken) return;

        const dec = decResp.decision;

        if (this.state.phase === 'bidding') {
          let action = dec.bid.action;
          // In Guided Tutorial, bots pass once Seat 0 bids 13+ Hearts so learner smoothly wins auction!
          if (this.tutorialMode && this.state.highestBid && this.state.highestBid.player === 0) {
            action = { type: 'pass' };
          }
          sound.bidClick();
          const resp = await this.engine.call({
            op: 'applyBid',
            state: this.state,
            player: p,
            bid: action,
          });
          if (tok !== this.runToken) return;
          await this.handleBidTransition(resp, p, action, { deferBotAdvance: true });
          if (tok !== this.runToken) return;
          continue;
        }

        if (this.state.phase === 'kitty') {
          const kd = dec.kitty;
          const resp = await this.engine.call({
            op: 'applyKitty',
            state: this.state,
            discards: kd.discards,
            newGiruda: kd.newGiruda,
          });
          if (tok !== this.runToken) return;
          this.ingestResponse(resp);
          sound.cardSnap();
          this.render();
          continue;
        }

        if (this.state.phase === 'friend') {
          const fd = dec.friend;
          const resp = await this.engine.call({
            op: 'applyFriend',
            state: this.state,
            friend: fd.spec,
          });
          if (tok !== this.runToken) return;
          this.ingestResponse(resp);
          sound.friendReveal();
          this.render();
          continue;
        }

        if (this.state.phase === 'playing') {
          const mv = dec.play.move;
          await this.executePlayMove(p, mv, { deferBotAdvance: true });
          if (tok !== this.runToken) return;
          continue;
        }
      }
    } catch (err) {
      if (tok === this.runToken) {
        this.showBanner(t(this.prefs.lang, 'bannerEngineError', { msg: err.message }), 'crimson', 3200);
      }
    } finally {
      if (tok === this.runToken) {
        this.botBusy = false;
        this.render();
      }
    }
  }

  // ==================== AI COACH ====================
  renderCoachDecision(dec, { silent = false } = {}) {
    const L = this.prefs.lang;
    let text = '';
    let winPct = -1;
    this.coachHighlightCards.clear();

    if (dec.phase === 'bidding' && dec.bid) {
      text = t(L, dec.bid.reasonKey, dec.bid.reasonParams || {});
      if (dec.bid.action.type === 'bid' && !this.humanTouchedPhaseInput && !this.tutorialMode) {
        this.bidSuit = dec.bid.action.suit ?? SUIT_SPADES;
        this.bidAmt = dec.bid.action.amount;
        this.renderPhasePanel();
      }
    } else if (dec.phase === 'kitty' && dec.kitty) {
      const kKey =
        dec.kitty.reasonKey === 'coach_kitty_bank' && dec.kitty.bankedPoints === 1
          ? 'coach_kitty_bank_one'
          : dec.kitty.reasonKey;
      text = t(L, kKey, dec.kitty.reasonParams || {});
      for (const c of dec.kitty.discards) this.coachHighlightCards.add(c);
      this.renderPlayerHand();
    } else if (dec.phase === 'friend' && dec.friend) {
      text = t(L, dec.friend.reasonKey, dec.friend.reasonParams || {});
      if (!this.humanTouchedPhaseInput) {
        this.friendSelection = { ...dec.friend.spec };
        this.renderPhasePanel();
      }
    } else if (dec.phase === 'playing' && dec.play) {
      const playParams = { ...(dec.play.reasonParams || {}) };
      if (playParams.card === undefined && dec.play.move.card >= 0) {
        playParams.card = dec.play.move.card;
      }
      text = t(L, dec.play.reasonKey, playParams);
      if (dec.play.move.card >= 0) this.coachHighlightCards.add(dec.play.move.card);
      winPct = dec.play.winRatePct;
      this.renderPlayerHand();
    }

    document.getElementById('coach-title').textContent = t(L, 'coachTitle');
    document.getElementById('coach-body').textContent = text;
    const wrEl = document.getElementById('coach-winrate');
    if (winPct >= 0) {
      wrEl.textContent = t(L, 'coachWinChance', { pct: winPct });
      wrEl.classList.remove('hidden');
    } else {
      wrEl.classList.add('hidden');
    }
    document.getElementById('coach-popover').classList.remove('hidden');
    this.syncCoachButtonState();
    if (!silent) sound.bidClick();
  }

  async requestCoachHint({ silent = false, turnKey = null } = {}) {
    if (!this.isCoachTurnReady()) return;
    const sig = this.getCoachStateSignature();
    const key = turnKey || this.getCoachTurnKey();
    if (!sig || !key) return;

    if (this.coachCacheSig === sig && this.coachCacheDecision) {
      this.coachTurnKey = key;
      this.renderCoachDecision(this.coachCacheDecision, { silent });
      return;
    }

    const tok = this.runToken;
    const reqId = ++this.coachRequestId;
    this.coachPending = true;
    this.coachTurnKey = key;
    this.syncCoachButtonState();

    try {
      const resp = await this.engine.call({
        op: 'computeDecision',
        state: this.state,
        player: 0,
        difficulty: 'master',
        seed: this.hashCoachSeed(sig),
      });
      if (
        reqId !== this.coachRequestId ||
        tok !== this.runToken ||
        !(this.coachRevealed || this.prefs.autoCoach || this.tutorialMode) ||
        this.getCoachTurnKey() !== key
      ) return;
      const dec = resp.decision;
      this.coachCacheSig = sig;
      this.coachCacheDecision = dec;
      this.renderCoachDecision(dec, { silent });
    } catch (err) {
      if (reqId === this.coachRequestId && tok === this.runToken) {
        this.coachRevealed = false;
        this.showBanner(t(this.prefs.lang, 'bannerEngineError', { msg: err.message }), 'crimson', 2400);
      }
    } finally {
      if (reqId === this.coachRequestId) {
        this.coachPending = false;
        this.syncCoachButtonState();
      }
    }
  }

  // ==================== ADAPTIVE AI SCALING ====================
  getEffectiveAiLevel() {
    switch (this.prefs.difficulty) {
      case 'casual': return 15;
      case 'club':   return 55;
      case 'master': return 85;
      default:       return Math.max(0, Math.min(100, Number(this.prefs.aiLevel ?? 50)));
    }
  }

  getAiTier(level) {
    if (level < 20) return { key: 'tierBronze', cls: 'tier-bronze', rank: 0 };
    if (level < 40) return { key: 'tierSilver', cls: 'tier-silver', rank: 1 };
    if (level < 55) return { key: 'tierGold', cls: 'tier-gold', rank: 2 };
    if (level < 70) return { key: 'tierPlatinum', cls: 'tier-platinum', rank: 3 };
    if (level < 85) return { key: 'tierDiamond', cls: 'tier-diamond', rank: 4 };
    return { key: 'tierMaster', cls: 'tier-master', rank: 5 };
  }

  // ==================== ROUND END SUMMARY ====================
  commitRoundEndStats() {
    const res = this.state?.result;
    if (!res || this.roundCommitted) return;
    if (!this.tutorialMode && this.prefs.roundNumber > this.state.roundNumber) {
      this.roundCommitted = true;
      return;
    }
    this.roundCommitted = true;

    const humanDelta = res.deltas[0];
    this.lastAiAdaptation = null;
    if (!this.tutorialMode) {
      this.prefs.cumulativeScores = [...this.state.cumulativeScores];
      this.prefs.roundNumber++;
      this.prefs.dealer = (this.prefs.dealer + 1) % 5;

      if (this.prefs.difficulty === 'adaptive') {
        const prev = this.getEffectiveAiLevel();
        const won = humanDelta > 0;
        let rawDelta = 0;
        if (won) {
          rawDelta = humanDelta >= 12 ? 4 : humanDelta >= 6 ? 3 : 2;
        } else {
          rawDelta = humanDelta <= -10 ? -4 : humanDelta <= -5 ? -3 : -2;
        }
        const next = Math.max(0, Math.min(100, prev + rawDelta));
        this.prefs.aiLevel = next;
        this.lastAiAdaptation = {
          adaptive: true,
          prev,
          next,
          delta: next - prev,
          won,
          prevTier: this.getAiTier(prev),
          nextTier: this.getAiTier(next),
        };
      } else {
        const lvl = this.getEffectiveAiLevel();
        this.lastAiAdaptation = {
          adaptive: false,
          prev: lvl,
          next: lvl,
          delta: 0,
          won: humanDelta > 0,
          prevTier: this.getAiTier(lvl),
          nextTier: this.getAiTier(lvl),
        };
      }
      this.savePrefs();
    }
    this.saveSession();
  }

  handleRoundEnd() {
    const res = this.state.result;
    if (!res) return;

    this.commitRoundEndStats();
    const humanDelta = res.deltas[0];

    if (humanDelta > 0) {
      sound.roundWin();
      this.tableGL.triggerEffect('victory', 0.5, 0.45);
    } else {
      sound.roundLose();
    }

    this.renderHud();
    if (this.lastAiAdaptation?.adaptive && this.lastAiAdaptation.delta !== 0) {
      const box = document.getElementById('ai-meter-box');
      if (box) {
        box.classList.remove('meter-pulse');
        void box.offsetWidth;
        box.classList.add('meter-pulse');
      }
    }
    this.renderResultModal();
    this.openModal('result-modal');
  }

  renderResultModal() {
    const res = this.state?.result;
    if (!res) return;
    const humanDelta = res.deltas[0];
    const L = this.prefs.lang;
    const card = document.getElementById('result-card');
    const tagsHtml = (res.multiplierTags || [])
      .map((tag) => `<span class="mult-tag">${t(L, `tag_${tag}`)}</span>`)
      .join('');

    const rowsHtml = [0, 1, 2, 3, 4]
      .map((p) => {
        let role = t(L, 'oppTeam');
        if (p === res.declarer) role = t(L, 'roleDeclarer');
        else if (p === res.friend) role = t(L, 'roleFriend');
        const d = res.deltas[p];
        const dStr = d > 0 ? `+${d}` : String(d);
        const tot = this.state.cumulativeScores[p];
        return `
          <tr>
            <td><strong>${BOT_NAMES[L][p]}</strong></td>
            <td>${role}</td>
            <td class="num">${this.state.tricksWonCount[p]}</td>
            <td class="num ${d >= 0 ? 'delta-pos' : 'delta-neg'}">${dStr}</td>
            <td class="num">${tot > 0 ? `+${tot}` : tot}</td>
          </tr>
        `;
      })
      .join('');

    const kittyStr = (this.state.discardedKitty || [])
      .map((c) => formatCardText(c, L))
      .join(' · ');

    const breakdownKey = res.friend >= 0 ? 'resultBreakdown' : 'resultBreakdownSolo';
    const standSummary = this.getCumulativeStandingNote(this.state.cumulativeScores || [0, 0, 0, 0, 0], L);

    card.innerHTML = `
      <div class="result-hero ${humanDelta >= 0 ? 'won' : 'lost'}">
        <h2>${res.rulingWon ? t(L, 'resultRulingWon') : t(L, 'resultOppWon')}</h2>
        <div class="result-score-grid">
          <div class="result-score-tile is-ruling ${res.rulingWon ? 'is-winner' : ''}">
            <span class="rst-label">${t(L, 'rulingTeam')}</span>
            <strong class="rst-num">${res.rulingPoints}</strong>
            <span class="rst-sub">/ ${res.contract}</span>
          </div>
          <div class="result-score-tile is-opp ${!res.rulingWon ? 'is-winner' : ''}">
            <span class="rst-label">${t(L, 'oppTeam')}</span>
            <strong class="rst-num">${res.oppositionPoints}</strong>
            <span class="rst-sub">/ 20</span>
          </div>
        </div>
        <div class="result-road-box ${standSummary.isLeading ? 'is-leading' : ''}">${standSummary.text}</div>
        ${tagsHtml ? `<div class="result-tags">${tagsHtml}</div>` : ''}
        <div class="result-breakdown result-desktop-only">${t(L, breakdownKey, {
          d: res.declarerTrickPts,
          f: res.friendTrickPts,
          k: res.kittyPts,
          total: res.rulingPoints,
        })}</div>
        <div class="result-breakdown result-desktop-only">${t(L, 'resultFormula', {
          base: res.baseUnit,
          mult: res.multiplier,
          unit: res.unitScore,
        })}</div>
      </div>

      <div class="result-kitty-reveal">
        <span>${t(L, 'resultKittyLabel')}</span>
        <strong>${kittyStr}</strong>
      </div>

      <table class="result-table">
        <thead>
          <tr>
            <th>${t(L, 'resultColPlayer')}</th>
            <th>${t(L, 'resultColRole')}</th>
            <th class="num">${t(L, 'resultColTricks')}</th>
            <th class="num">${t(L, 'resultColDelta')}</th>
            <th class="num">${t(L, 'resultColTotal')}</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>

      ${this.buildAiAdaptCardHtml(L)}

      <div class="panel-actions result-actions">
        <button type="button" id="btn-next-round" class="btn btn-gold">${
          this.tutorialMode ? t(L, 'btnQuickPlay') : t(L, 'btnNextRound')
        }</button>
        <button type="button" id="btn-res-guide" class="btn btn-secondary">${t(L, 'btnGuide')}</button>
      </div>
    `;

    card.querySelector('#btn-next-round').addEventListener('click', () => {
      this.tutorialMode = false;
      this.updateTutorialBanner();
      this.startNewRound();
    });
    card.querySelector('#btn-res-guide').addEventListener('click', () => {
      this.openPageView('guide', 'flow');
    });

    const fillEl = card.querySelector('#ai-adapt-fill');
    if (fillEl && this.lastAiAdaptation?.adaptive) {
      const targetPct = this.lastAiAdaptation.next;
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          fillEl.style.width = `${targetPct}%`;
        });
      });
    }
  }

  buildAiAdaptCardHtml(L) {
    const ad = this.lastAiAdaptation;
    if (!ad) return '';
    if (!ad.adaptive) {
      const tierName = t(L, ad.nextTier.key);
      return `<div class="ai-adapt-card"><p class="ai-adapt-note">${t(L, 'aiAdaptFixedNote', { tier: tierName })}</p></div>`;
    }
    const prevTierName = t(L, ad.prevTier.key);
    const nextTierName = t(L, ad.nextTier.key);
    let pillCls = 'delta-flat';
    let pillText = '0';
    let noteText = ad.won ? t(L, 'aiAdaptMax') : t(L, 'aiAdaptMin');
    if (ad.delta > 0) {
      pillCls = 'delta-up';
      pillText = `+${ad.delta} ▲`;
      noteText = t(L, 'aiAdaptUp');
    } else if (ad.delta < 0) {
      pillCls = 'delta-down';
      pillText = `${ad.delta} ▼`;
      noteText = t(L, 'aiAdaptDown');
    }
    let tierBadge = '';
    if (ad.nextTier.rank > ad.prevTier.rank) {
      tierBadge = `<span class="ai-tier-badge">${t(L, 'aiAdaptTierUp', { tier: nextTierName })}</span>`;
    } else if (ad.nextTier.rank < ad.prevTier.rank) {
      tierBadge = `<span class="ai-tier-badge">${t(L, 'aiAdaptTierDown', { tier: nextTierName })}</span>`;
    }
    return `
      <div class="ai-adapt-card" id="ai-adapt-card">
        <div class="ai-adapt-top">
          <span class="ai-adapt-title">${t(L, 'aiAdaptTitle')}</span>
          ${tierBadge}
        </div>
        <div class="ai-adapt-change">
          <span>${t(L, 'aiLevelTag', { tier: prevTierName, lvl: ad.prev })} → ${t(L, 'aiLevelTag', { tier: nextTierName, lvl: ad.next })}</span>
          <span class="ai-adapt-pill ${pillCls}">${pillText}</span>
        </div>
        <div class="ai-adapt-bar">
          <div id="ai-adapt-fill" class="ai-adapt-fill ${ad.nextTier.cls}" style="width:${ad.prev}%"></div>
          <div class="ai-adapt-grid" aria-hidden="true"></div>
        </div>
        <p class="ai-adapt-note">${noteText}</p>
      </div>
    `;
  }

  // ==================== MASTER RENDER PIPELINE ====================
  render() {
    if (!this.state) return;
    this.syncTableMood();
    this.renderHud();
    this.updateTutorialBanner();
    this.renderSeats();
    this.renderTrickArena();
    this.renderPhasePanel();
    this.renderPlayerHand();
    this.renderHintStrip();

    const tracker = document.getElementById('tracker-drawer');
    if (!tracker.classList.contains('hidden')) {
      renderCardTracker(tracker, this.state, this.prefs.lang, this.prefs.fourColor);
    }
    this.maybeAutoCoach();
  }

  buildPointPipsHtml(rulingPts, oppPts, contract) {
    const made = rulingPts >= contract && contract > 0;
    const cells = [];
    for (let i = 0; i < 20; i++) {
      let cls = 'pt-pip';
      if (contract > 0 && i === contract - 1) cls += ' is-target';
      if (i < rulingPts) {
        cls += made ? ' is-ruling is-made' : ' is-ruling';
      } else if (i >= 20 - oppPts) {
        cls += ' is-opp';
      }
      cells.push(`<span class="${cls}"></span>`);
    }
    return cells.join('');
  }

  getKnownMySide(s) {
    if (s.declarer < 0) return null;
    if (s.declarer === 0) return 'ruling';
    if (s.friendRevealed) return s.friendPlayer === 0 ? 'ruling' : 'opp';
    if (s.friendSpec?.type === 'card' && (s.hands?.[0] || []).includes(s.friendSpec.card)) {
      return 'ruling';
    }
    return null;
  }

  getCumulativeStandingNote(scores, L) {
    const fmt = (n) => (n > 0 ? `+${n}` : String(n));
    const maxScore = Math.max(...scores);
    const minScore = Math.min(...scores);
    if (maxScore === 0 && minScore === 0) {
      return { text: t(L, 'matchGoalRule'), isLeading: false };
    }
    const myScore = scores[0];
    const higherCount = scores.filter((v) => v > myScore).length;
    const rank = higherCount + 1;
    if (myScore === maxScore) {
      const othersMax = Math.max(...scores.slice(1));
      const gap = myScore - othersMax;
      if (gap > 0) {
        return { text: t(L, 'matchGoalLeadBy', { score: fmt(myScore), gap }), isLeading: true };
      }
      return { text: t(L, 'matchGoalTiedFirst', { score: fmt(myScore) }), isLeading: true };
    }
    const leaderSeat = scores.indexOf(maxScore);
    const gap = maxScore - myScore;
    return {
      text: t(L, 'matchGoalTrailBy', {
        rank,
        score: fmt(myScore),
        gap,
        name: BOT_NAMES[L][leaderSeat],
      }),
      isLeading: false,
    };
  }

  buildTrickDotsHtml(rulingTricks, oppTricks) {
    const cells = [];
    for (let i = 0; i < 10; i++) {
      let cls = 'tdot';
      if (i < rulingTricks) cls += ' is-ruling';
      else if (i >= 10 - oppTricks) cls += ' is-opp';
      cells.push(`<span class="${cls}"></span>`);
    }
    return cells.join('');
  }

  buildSeatDotsHtml(count, teamCls) {
    if (count <= 0) return '';
    const shown = Math.min(count, 5);
    const dots = Array.from({ length: shown }, () => `<span class="seat-dot ${teamCls}"></span>`).join('');
    const extra = count > 5 ? `<span class="seat-pts-chip">+${count - 5}</span>` : '';
    return `<span class="seat-trick-dots" aria-label="${count}">${dots}${extra}</span>`;
  }

  renderHud() {
    const s = this.getDisplayState();
    const prog = this.getDisplayProgress();
    const L = this.prefs.lang;

    // Round & Trick counter
    const meta =
      s.phase === 'playing'
        ? `${t(L, 'roundLabel', { n: s.roundNumber })} · ${t(L, 'trickLabel', { n: s.trickNumber })}`
        : t(L, 'roundLabel', { n: s.roundNumber });
    document.getElementById('hud-round-meta').textContent = meta;

    // Contract Pill
    const pill = document.getElementById('contract-pill');
    const cText = document.getElementById('contract-text');
    const mtsContract = document.getElementById('mts-contract');
    const suitChipHtml = (suit, compact = false) => {
      if (suit < 0 || suit > 3) return 'NT';
      const sc = suitColorClass(suit, this.prefs.fourColor);
      return `<span class="suit-pip-chip ${compact ? 'is-compact' : ''} ${sc}" aria-hidden="true">${suitPixelSvg(suit, compact ? 9 : 13)}</span>`;
    };
    const cardChipHtml = (card, compact = false) => {
      const cs = cardSuit(card);
      const cr = cardRank(card);
      if (cs < 0 || cr < 0) return formatCardText(card, L);
      const sc = suitColorClass(cs, this.prefs.fourColor);
      return `<span class="mini-card-chip ${compact ? 'is-compact' : ''} ${sc}" aria-label="${formatCardText(card, L)}"><span class="chip-suit" aria-hidden="true">${suitPixelSvg(cs, compact ? 8 : 10)}</span><span class="chip-rank">${RANK_LABELS[cr]}</span></span>`;
    };
    if (s.declarer < 0) {
      pill.classList.add('is-pending');
      if (s.highestBid) {
        cText.innerHTML = `<span class="c-pending-bid">${BOT_NAMES[L][s.highestBid.player]}: ${s.highestBid.amount} ${suitChipHtml(s.highestBid.suit, false)}</span>`;
        if (mtsContract) mtsContract.innerHTML = `<span class="c-pending-bid">${BOT_NAMES[L][s.highestBid.player]}: ${s.highestBid.amount} ${suitChipHtml(s.highestBid.suit, true)}</span>`;
      } else {
        const pendingTxt = t(L, 'contractPending');
        cText.textContent = pendingTxt;
        if (mtsContract) mtsContract.textContent = pendingTxt;
      }
    } else {
      pill.classList.remove('is-pending');
      const buildContractHtml = (compact) => {
        let friendHtml = '';
        if (s.friendSpec) {
          let fHtml = '';
          if (s.friendSpec.type === 'no_friend') fHtml = t(L, 'friendNoFriend');
          else if (s.friendSpec.type === 'first_trick') fHtml = t(L, 'friendFirstTrick');
          else if (s.friendSpec.card === JOKER_ID) fHtml = formatCardText(JOKER_ID, L);
          else fHtml = cardChipHtml(s.friendSpec.card, compact);
          const revName = s.friendRevealed && s.friendPlayer >= 0 ? ` · ${BOT_NAMES[L][s.friendPlayer]}` : '';
          friendHtml = `<span class="c-friend ${s.friendRevealed ? '' : 'is-hidden'}">★ ${fHtml}${revName}</span>`;
        }
        return `<span class="c-giruda"><span>${s.contract}</span>${suitChipHtml(s.giruda, compact)}</span>${friendHtml}`;
      };
      cText.innerHTML = buildContractHtml(false);
      if (mtsContract) mtsContract.innerHTML = buildContractHtml(true);
    }

    // Live 20-Point Score Gauge + 10-Trick Visual Dots + Diverging Cumulative Bars
    const gauge = document.getElementById('score-gauge');
    const mobileStrip = document.getElementById('mobile-team-strip');
    const scores = s.cumulativeScores || [0, 0, 0, 0, 0];
    const maxScore = Math.max(...scores);
    const minScore = Math.min(...scores);
    const allZero = maxScore === 0 && minScore === 0;
    const maxAbs = Math.max(1, ...scores.map((v) => Math.abs(v)));
    const fmtSigned = (n) => (n > 0 ? `+${n}` : String(n));

    // Desktop Unified Scoreboard headers + Cumulative Score Bars
    const sbRoundLbl = document.getElementById('sb-round-lbl');
    if (sbRoundLbl) sbRoundLbl.textContent = t(L, 'sbRoundLabel');
    const sbRoundSub = document.getElementById('sb-round-sub');
    if (sbRoundSub) sbRoundSub.textContent = t(L, 'sbRoundSub');
    const sbTotalLbl = document.getElementById('sb-total-lbl');
    if (sbTotalLbl) sbTotalLbl.textContent = t(L, 'sbTotalLabel');
    const sbTotalSub = document.getElementById('sb-total-sub');
    if (sbTotalSub) sbTotalSub.textContent = t(L, 'sbTotalSub');

    const msBox = document.getElementById('match-standings');
    const msList = document.getElementById('ms-list');
    const standSummary = this.getCumulativeStandingNote(scores, L);
    if (msBox) msBox.title = standSummary.text;
    if (msList) {
      msList.innerHTML = scores
        .map((val, p) => {
          const isLeader = !allZero && val === maxScore;
          const valCls = val > 0 ? 'pos' : val < 0 ? 'neg' : '';
          const hPct = val === 0 ? 0 : Math.max(14, Math.round((Math.abs(val) / maxAbs) * 50));
          const barHtml = val !== 0
            ? `<span class="ms-bar-fill ${val > 0 ? 'pos' : 'neg'}" style="height:${hPct}%"></span>`
            : '';
          return `
            <div class="ms-chip ${p === 0 ? 'is-you' : ''} ${isLeader ? 'is-leader' : ''}">
              <div class="ms-bar-well" aria-hidden="true">${barHtml}<span class="ms-bar-mid"></span></div>
              <span class="ms-nm">${BOT_NAMES[L][p]}</span>
              <span class="ms-val ${valCls}">${fmtSigned(val)}</span>
            </div>
          `;
        })
        .join('');
    }

    if (s.phase === 'playing' || s.phase === 'round_end') {
      gauge.classList.remove('hidden');
      const rulingDisplay =
        s.declarer === 0 || s.phase === 'round_end'
          ? prog.rulingPublic + prog.kittyPoints
          : prog.rulingPublic;
      const oppDisplay = prog.oppositionPublic;

      let rulingTricks = 0;
      let oppTricks = 0;
      for (const tr of s.completedTricks || []) {
        const isRulingWinner =
          tr.winner === s.declarer || (s.friendRevealed && tr.winner === s.friendPlayer);
        if (isRulingWinner) rulingTricks++;
        else oppTricks++;
      }

      const mySide = this.getKnownMySide(s);
      const youTag = `<span class="mts-you-dot">${t(L, 'youSideTag')}</span>`;
      const pipsHtml = this.buildPointPipsHtml(rulingDisplay, oppDisplay, s.contract);
      const trickDotsHtml = this.buildTrickDotsHtml(rulingTricks, oppTricks);

      document.getElementById('gauge-ruling-label').textContent = t(L, 'rulingTeam');
      document.getElementById('gauge-opp-label').textContent = t(L, 'oppTeamShort');
      document.getElementById('gauge-ruling-val').textContent = String(rulingDisplay);
      document.getElementById('gauge-target-val').textContent = `/${s.contract}`;
      document.getElementById('gauge-opp-val').textContent = String(oppDisplay);
      const desktopPips = document.getElementById('gauge-pips');
      if (desktopPips) desktopPips.innerHTML = pipsHtml;
      const desktopDots = document.getElementById('gauge-trick-dots');
      if (desktopDots) desktopDots.innerHTML = trickDotsHtml;
      const rulingTile = document.getElementById('tile-ruling');
      if (rulingTile) rulingTile.classList.toggle('is-blazing', rulingDisplay >= s.contract);

      if (mobileStrip) {
        mobileStrip.classList.remove('hidden', 'is-preplay');
        const mtsRuling = document.getElementById('mts-ruling');
        const mtsOpp = document.getElementById('mts-opp');
        const mtsDots = document.getElementById('m-trick-dots');
        const mtsPips = document.getElementById('m-pt-pips');
        if (mtsRuling) {
          mtsRuling.innerHTML = `${mySide === 'ruling' ? youTag : ''}${t(L, 'rulingTeam')} ${rulingDisplay}/${s.contract}`;
        }
        if (mtsOpp) {
          mtsOpp.innerHTML = `${oppDisplay} ${t(L, 'oppTeamShort')}${mySide === 'opp' ? youTag : ''}`;
        }
        if (mtsDots) mtsDots.innerHTML = trickDotsHtml;
        if (mtsPips) {
          mtsPips.classList.remove('hidden');
          mtsPips.innerHTML = pipsHtml;
        }
      }
    } else {
      gauge.classList.add('hidden');
      if (mobileStrip) {
        mobileStrip.classList.remove('hidden');
        mobileStrip.classList.add('is-preplay');
      }
    }

    // Live AI Intelligence Meter
    const lvl = this.getEffectiveAiLevel();
    const tier = this.getAiTier(lvl);
    const meterBox = document.getElementById('ai-meter-box');
    if (meterBox) {
      meterBox.className = `ai-meter-box ${tier.cls}`;
      document.getElementById('ai-meter-mode').textContent =
        this.prefs.difficulty === 'adaptive' ? t(L, 'aiModeAdaptive') : t(L, 'aiModeLocked');
      const lvlText = t(L, 'aiLevelTag', {
        tier: t(L, tier.key),
        lvl,
      });
      document.getElementById('ai-meter-lvl').textContent = lvlText;
      const deltaEl = document.getElementById('ai-meter-delta');
      let deltaHtml = '';
      if (this.lastAiAdaptation?.adaptive && this.lastAiAdaptation.delta !== 0) {
        const d = this.lastAiAdaptation.delta;
        const dTxt = d > 0 ? `+${d}▲` : `${d}▼`;
        const dCls = d > 0 ? 'delta-up' : 'delta-down';
        deltaEl.textContent = dTxt;
        deltaEl.className = `ai-meter-delta ${dCls}`;
        deltaHtml = `<span class="ai-meter-delta ${dCls}">${dTxt}</span>`;
      } else {
        deltaEl.className = 'ai-meter-delta hidden';
      }
      const mtsAi = document.getElementById('mts-ai');
      if (mtsAi) {
        mtsAi.className = `mts-ai ${tier.cls}`;
        mtsAi.innerHTML = `${lvlText}${deltaHtml}`;
      }
      const lit = Math.max(1, Math.round(lvl / 10));
      const segsEl = document.getElementById('ai-meter-segments');
      if (segsEl) {
        segsEl.innerHTML = Array.from({ length: 10 }, (_, idx) => `<span class="ai-seg ${idx < lit ? 'is-on' : ''}"></span>`).join('');
      }
    }
  }

  updateTutorialBanner() {
    const el = document.getElementById('tutorial-banner');
    if (!this.tutorialMode || !this.state) {
      el.classList.add('hidden');
      return;
    }
    el.classList.remove('hidden');
    const L = this.prefs.lang;
    let key = 'tutStepMidgame';
    if (this.state.phase === 'bidding') key = 'tutStepBid';
    else if (this.state.phase === 'kitty' && this.state.declarer === 0) key = 'tutStepKitty';
    else if (this.state.phase === 'friend' && this.state.declarer === 0) key = 'tutStepFriend';
    else if (this.state.phase === 'playing' && this.state.trickNumber === 1 && this.state.declarer === 0) key = 'tutStepTrick1';
    else if (this.state.phase === 'round_end') key = 'tutStepComplete';
    document.getElementById('tut-message').textContent = t(L, key);
  }

  buildZigZagBooksHtml(count) {
    if (count <= 0) return '';
    const items = [];
    for (let i = 0; i < count; i++) {
      const orient = i % 2 === 0 ? 'book-v' : 'book-h';
      items.push(
        `<span class="trick-book ${orient}"><img class="px-img" src="./assets/card-back-px.png" alt="" /></span>`
      );
    }
    return `${items.join('')}<span class="book-count">${count}</span>`;
  }

  renderSeats() {
    const s = this.getDisplayState();
    const prog = this.getDisplayProgress();
    const L = this.prefs.lang;

    for (let p = 1; p < 5; p++) {
      const seatEl = document.getElementById(`seat-${p}`);
      const isActive = s.currentPlayer === p && !this.trickFreeze;
      const isPassed = s.phase === 'bidding' && s.passed[p];

      seatEl.classList.toggle('is-active', isActive);
      seatEl.classList.toggle('is-passed', isPassed);

      let roleHtml = '';
      if (s.declarer === p) {
        roleHtml = `<span class="role-badge role-declarer">${t(L, 'roleDeclarer')}</span>`;
      } else if (s.friendRevealed && s.friendPlayer === p) {
        roleHtml = `<span class="role-badge role-friend">${t(L, 'roleFriend')}</span>`;
      } else if (isPassed) {
        roleHtml = `<span class="role-badge role-passed">${t(L, 'rolePassed')}</span>`;
      }

      const tot = s.cumulativeScores[p];
      const totCls = tot > 0 ? 'pos' : tot < 0 ? 'neg' : '';
      const handLen = (s.hands[p] || []).length;
      const backsHtml = Array.from({ length: Math.min(handLen, 10) })
        .map(() => `<span class="mini-back"><img class="px-img" src="./assets/card-back-px.png" alt="" /></span>`)
        .join('');
      const won = s.tricksWonCount[p];
      const booksTip = won === 1 ? t(L, 'tricksWonTooltipOne') : t(L, 'tricksWonTooltip', { n: won });
      const booksHtml = won > 0
        ? `<div class="trick-book-stack" title="${booksTip}">${this.buildZigZagBooksHtml(won)}</div>`
        : '';
      const bubbleHtml = this.seatBubbles[p]
        ? `<div class="seat-bubble">${this.seatBubbles[p]}</div>`
        : '';

      const maxTot = Math.max(...s.cumulativeScores);
      const minTot = Math.min(...s.cumulativeScores);
      const hasLeader = !(maxTot === 0 && minTot === 0);
      const isLeaderSeat = hasLeader && tot === maxTot;
      const isRulingSeat = p === s.declarer || (s.friendRevealed && p === s.friendPlayer);
      const ptsWon = prog.capturedByPlayer[p];
      const dotsHtml = this.buildSeatDotsHtml(won, isRulingSeat ? 'dot-ruling' : 'dot-opp');
      const ptsHtml = ptsWon > 0 ? `<span class="seat-pts-chip">★${ptsWon}</span>` : '';
      const scoreHtml = `<span class="score-chip ${totCls} ${isLeaderSeat ? 'is-leader' : ''}">${tot > 0 ? `+${tot}` : tot}</span>`;

      let core = seatEl.querySelector(':scope > .seat-core');
      if (!core) {
        core = document.createElement('div');
        core.className = 'seat-core';
        seatEl.prepend(core);
      }
      core.innerHTML = `
        <div class="seat-card">
          <div class="seat-avatar-wrap" role="button" tabindex="0" aria-label="${BOT_NAMES[L][p]}">
            <img class="px-img" src="${SEAT_AVATARS[p]}" alt="${BOT_NAMES[L][p]}" />
          </div>
          <div class="seat-info">
            <div class="seat-name-row">
              <span class="seat-name">${BOT_NAMES[L][p]}</span>
              ${roleHtml}
            </div>
            <div class="seat-stats">
              ${dotsHtml}
              ${ptsHtml}
              ${scoreHtml}
            </div>
          </div>
        </div>
        <div class="seat-hand-backs">${backsHtml}</div>
        ${booksHtml}
        ${bubbleHtml}
      `;
    }

    // Seat 0 (Human) meta dock + zig-zag won tricks stack
    const p0Meta = document.getElementById('seat-0-meta');
    p0Meta.classList.toggle('is-active', s.currentPlayer === 0 && !this.trickFreeze);
    document.getElementById('seat-0-name').textContent = BOT_NAMES[L][0];
    const won0 = s.tricksWonCount[0];
    const pts0 = prog.capturedByPlayer[0];
    const isRuling0 = s.declarer === 0 || (s.friendRevealed && s.friendPlayer === 0);
    const t0El = document.getElementById('seat-0-tricks');
    if (t0El) {
      t0El.innerHTML = this.buildSeatDotsHtml(won0, isRuling0 ? 'dot-ruling' : 'dot-opp');
      t0El.classList.toggle('hidden', won0 <= 0);
    }
    const p0El = document.getElementById('seat-0-pts');
    if (p0El) {
      p0El.textContent = pts0 > 0 ? `★${pts0}` : '';
      p0El.classList.toggle('hidden', pts0 <= 0);
    }
    const books0El = document.getElementById('seat-0-books');
    if (won0 > 0) {
      books0El.innerHTML = this.buildZigZagBooksHtml(won0);
      books0El.title = won0 === 1 ? t(L, 'tricksWonTooltipOne') : t(L, 'tricksWonTooltip', { n: won0 });
      books0El.classList.remove('hidden');
    } else {
      books0El.innerHTML = '';
      books0El.classList.add('hidden');
    }
    const maxTot0 = Math.max(...s.cumulativeScores);
    const minTot0 = Math.min(...s.cumulativeScores);
    const isLeader0 = !(maxTot0 === 0 && minTot0 === 0) && s.cumulativeScores[0] === maxTot0;
    const tot0 = s.cumulativeScores[0];
    const tot0El = document.getElementById('seat-0-total');
    tot0El.textContent = tot0 > 0 ? `+${tot0}` : String(tot0);
    tot0El.className = `score-chip ${tot0 > 0 ? 'pos' : tot0 < 0 ? 'neg' : ''} ${isLeader0 ? 'is-leader' : ''}`;

    const role0 = document.getElementById('seat-0-role');
    const isHumanSecretFriend =
      !s.friendRevealed &&
      s.declarer !== 0 &&
      s.friendSpec?.type === 'card' &&
      (s.hands[0] || []).includes(s.friendSpec.card);

    if (s.declarer === 0) {
      role0.textContent = t(L, 'roleDeclarer');
      role0.className = 'role-badge role-declarer';
    } else if (s.friendRevealed && s.friendPlayer === 0) {
      role0.textContent = t(L, 'roleFriend');
      role0.className = 'role-badge role-friend';
    } else if (isHumanSecretFriend) {
      role0.textContent = t(L, 'roleHiddenFriend');
      role0.className = 'role-badge role-hidden-friend';
    } else if (s.phase === 'bidding' && s.passed[0]) {
      role0.textContent = t(L, 'rolePassed');
      role0.className = 'role-badge role-passed';
    } else {
      role0.className = 'role-badge hidden';
    }
  }

  renderTrickArena() {
    const s = this.state;
    const L = this.prefs.lang;
    const metaPill = document.getElementById('trick-meta-pill');
    const slots = document.getElementById('trick-slots');

    const activePlays = this.trickFreeze ? this.trickFreeze.plays : s.currentTrick || [];
    const showTrick = s.phase === 'playing' || !!this.trickFreeze;
    const nextRendered = new Map();
    slots.classList.toggle('hidden', !showTrick);

    // Clear all 5 slots
    for (let p = 0; p < 5; p++) {
      const slot = slots.querySelector(`.slot-${p}`);
      slot.innerHTML = '';
      slot.classList.remove('is-winning', 'is-staged');
    }

    if (!showTrick) {
      this.renderedTrickCards = nextRendered;
      this.renderedStagedCard = null;
      metaPill.classList.add('hidden');
      return;
    }

    const jokerCallActive = this.trickFreeze ? this.trickFreeze.jokerCallActive : s.trickJokerCallActive;
    const jokerDeclSuit = this.trickFreeze ? this.trickFreeze.jokerDeclaredSuit : s.trickJokerDeclaredSuit;

    if (jokerCallActive) {
      metaPill.textContent = t(L, 'bannerJokerCall');
      metaPill.className = 'trick-meta-pill is-joker-call';
    } else if (jokerDeclSuit >= 0) {
      metaPill.textContent = t(L, 'bannerJokerSuit', { suit: jokerDeclSuit });
      metaPill.className = 'trick-meta-pill is-joker-suit';
    } else {
      metaPill.classList.add('hidden');
    }

    const trickNo = this.trickFreeze ? this.trickFreeze.trickNumber : s.trickNumber;
    if (activePlays.length > 0) {
      // Determine currently winning seat for subtle gold ring
      const leadSuit = this.trickFreeze ? this.trickFreeze.leadSuit : s.trickLeadSuit;
      const winSeat = this.trickFreeze
        ? this.trickFreeze.winner
        : this.computePartialWinnerSeat(activePlays, s.giruda, trickNo, leadSuit, jokerCallActive);

      for (const pl of activePlays) {
        const slot = slots.querySelector(`.slot-${pl.player}`);
        const cardEl = createCardElement(pl.card, {
          giruda: s.giruda,
          trickNumber: trickNo,
          showBadges: this.prefs.showBadges,
          fourColor: this.prefs.fourColor,
          lang: L,
          size: 'trick',
        });
        if (this.renderedTrickCards.get(pl.player) !== pl.card) {
          cardEl.classList.add('card-just-played');
        }
        nextRendered.set(pl.player, pl.card);
        slot.appendChild(cardEl);
        const tag = document.createElement('span');
        tag.className = 'trick-seat-tag';
        tag.textContent = BOT_NAMES[L][pl.player];
        slot.appendChild(tag);
        if (pl.player === winSeat) {
          slot.classList.add('is-winning');
        }
      }
    }
    this.renderedTrickCards = nextRendered;

    // Position-as-state: staged card sits right in front of your deck in slot-0
    const staged = this.getStagedCard();
    if (staged !== null && !nextRendered.has(0)) {
      const slot0 = slots.querySelector('.slot-0');
      slot0.classList.add('is-staged');
      const stagedEl = createCardElement(staged, {
        giruda: s.giruda,
        trickNumber: trickNo,
        showBadges: this.prefs.showBadges,
        fourColor: this.prefs.fourColor,
        lang: L,
        size: 'trick',
      });
      stagedEl.classList.add('card-staged');
      if (this.renderedStagedCard !== staged) {
        stagedEl.classList.add('card-just-staged');
      }
      stagedEl.setAttribute('role', 'button');
      stagedEl.setAttribute('tabindex', '0');
      stagedEl.setAttribute('aria-label', `${formatCardText(staged, L)} — ${t(L, 'stageTapToPlay')}`);
      const commit = (e) => {
        e.stopPropagation();
        this.commitStagedCard();
      };
      stagedEl.addEventListener('click', commit);
      stagedEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          commit(e);
        }
      });
      slot0.appendChild(stagedEl);

      const tagBtn = document.createElement('button');
      tagBtn.type = 'button';
      tagBtn.className = 'trick-seat-tag stage-play-tag';
      tagBtn.textContent = t(L, 'stageTapToPlay');
      tagBtn.addEventListener('click', commit);
      slot0.appendChild(tagBtn);
      this.renderedStagedCard = staged;
    } else {
      this.renderedStagedCard = null;
    }
  }

  computePartialWinnerSeat(plays, giruda, trickNo, leadSuit, jokerCallActive) {
    if (!plays.length) return -1;
    const mighty = getMightyCard(giruda);
    for (const pl of plays) if (pl.card === mighty) return pl.player;
    if (trickNo >= 2 && trickNo <= 9 && !jokerCallActive) {
      for (const pl of plays) if (pl.card === JOKER_ID) return pl.player;
    }
    if (giruda >= 0 && giruda <= 3) {
      let best = null;
      for (const pl of plays) {
        if (pl.card !== JOKER_ID && cardSuit(pl.card) === giruda) {
          if (!best || (pl.card % 13) > (best.card % 13)) best = pl;
        }
      }
      if (best) return best.player;
    }
    if (leadSuit >= 0 && leadSuit <= 3) {
      let best = null;
      for (const pl of plays) {
        if (pl.card !== JOKER_ID && cardSuit(pl.card) === leadSuit) {
          if (!best || (pl.card % 13) > (best.card % 13)) best = pl;
        }
      }
      if (best) return best.player;
    }
    return plays.find((pl) => pl.card !== JOKER_ID)?.player ?? plays[0].player;
  }

  renderPhasePanel() {
    const panel = document.getElementById('phase-panel');
    const s = this.state;
    const L = this.prefs.lang;

    // 1. Sub-prompt during playing: Joker Lead Suit Declaration
    if (s.phase === 'playing' && s.currentPlayer === 0 && this.pendingJokerCard !== null) {
      panel.classList.remove('hidden');
      const isTrick1 = s.trickNumber === 1;
      const blockGiruda = isTrick1 && s.giruda !== SUIT_NO_TRUMP;
      const legalSuits = [0, 1, 2, 3].filter((su) => !(blockGiruda && su === s.giruda));
      panel.innerHTML = `
        <h3>${t(L, 'jokerLeadTitle')}</h3>
        <p class="phase-desc">${t(L, 'jokerLeadPrompt')}${isTrick1 ? `<br/><em>${t(L, 'jokerLeadTrick1Note')}</em>` : ''}</p>
        <div class="suit-picker" style="grid-template-columns:repeat(${legalSuits.length},1fr)">
          ${legalSuits
            .map(
              (su) => `
            <button type="button" class="suit-btn" data-joker-suit="${su}">
              <span class="sym">${SUIT_SYMBOLS[su]}</span>
              <span class="nm">${SUIT_NAMES[L][su]}</span>
            </button>`
            )
            .join('')}
        </div>
        <div class="panel-actions">
          <button type="button" class="btn btn-ghost" id="btn-cancel-sub">${t(L, 'btnCancel')}</button>
        </div>
      `;
      panel.querySelectorAll('[data-joker-suit]').forEach((b) => {
        b.addEventListener('click', () => {
          const suit = Number(b.dataset.jokerSuit);
          this.executePlayMove(0, { card: JOKER_ID, jokerSuit: suit, jokerCall: false });
        });
      });
      panel.querySelector('#btn-cancel-sub').addEventListener('click', () => {
        this.pendingJokerCard = null;
        this.renderPhasePanel();
      });
      return;
    }

    // 2. Sub-prompt during playing: Joker Call Activate vs Normal
    if (s.phase === 'playing' && s.currentPlayer === 0 && this.pendingJokerCallCard !== null) {
      panel.classList.remove('hidden');
      const c = this.pendingJokerCallCard;
      panel.innerHTML = `
        <h3>${t(L, 'jokerCallTitle')}</h3>
        <p class="phase-desc">${t(L, 'jokerCallPrompt', { card: c })}</p>
        <div class="panel-actions">
          <button type="button" class="btn btn-danger" id="btn-jc-yes">${t(L, 'jokerCallYes')}</button>
          <button type="button" class="btn btn-secondary" id="btn-jc-no">${t(L, 'jokerCallNo')}</button>
          <button type="button" class="btn btn-ghost" id="btn-jc-cancel">${t(L, 'btnCancel')}</button>
        </div>
      `;
      panel.querySelector('#btn-jc-yes').addEventListener('click', () =>
        this.executePlayMove(0, { card: c, jokerSuit: -1, jokerCall: true })
      );
      panel.querySelector('#btn-jc-no').addEventListener('click', () =>
        this.executePlayMove(0, { card: c, jokerSuit: -1, jokerCall: false })
      );
      panel.querySelector('#btn-jc-cancel').addEventListener('click', () => {
        this.pendingJokerCallCard = null;
        this.renderPhasePanel();
      });
      return;
    }

    // 3. Bidding Phase Panel
    if (s.phase === 'bidding') {
      panel.classList.remove('hidden');
      const hb = s.highestBid;
      const minSuited = this.getStateMinSuitedBid();
      const highestHtml = hb
        ? `<span>${t(L, 'bidCurrentHighest')}</span><strong>${BOT_NAMES[L][hb.player]} · ${hb.amount} ${SUIT_SYMBOLS[hb.suit]} ${SUIT_NAMES[L][hb.suit]}</strong>`
        : `<span>${t(L, 'bidNoneYet', { min: minSuited, nt: minSuited - 1 })}</span>`;

      if (s.currentPlayer !== 0) {
        panel.innerHTML = `
          <h3>${t(L, 'bidPanelTitle')}</h3>
          <div class="bid-highest-box">${highestHtml}</div>
          <p class="phase-desc">${t(L, 'bidWaiting', { name: BOT_NAMES[L][s.currentPlayer] })}</p>
        `;
        return;
      }

      const suitBtns = [0, 1, 2, 3, 4]
        .map((su) => {
          const minA = this.minBidForSuit(su, hb);
          const active = this.bidSuit === su ? 'active' : '';
          return `
            <button type="button" class="suit-btn ${active}" data-bid-suit="${su}" ${minA === null ? 'disabled' : ''}>
              <span class="sym">${SUIT_SYMBOLS[su]}</span>
              <span class="nm">${SUIT_NAMES[L][su]}</span>
            </button>`;
        })
        .join('');

      const minForChosen = this.minBidForSuit(this.bidSuit, hb);
      if (minForChosen !== null && this.bidAmt < minForChosen) this.bidAmt = minForChosen;
      const minNum = this.bidSuit === SUIT_NO_TRUMP ? minSuited - 1 : minSuited;
      const amtBtns = [];
      for (let a = minNum; a <= 20; a++) {
        const disabled = minForChosen === null || a < minForChosen;
        amtBtns.push(
          `<button type="button" class="amt-btn ${this.bidAmt === a && !disabled ? 'active' : ''}" data-bid-amt="${a}" ${disabled ? 'disabled' : ''}>${a}</button>`
        );
      }

      const canBid = minForChosen !== null && this.bidAmt >= minForChosen;
      const dmBtn = this.dealMissEligible
        ? `<button type="button" class="btn btn-danger" id="btn-deal-miss">${t(L, 'bidBtnDealMiss')}</button>`
        : '';

      panel.innerHTML = `
        <h3>${t(L, 'bidPanelTitle')}</h3>
        <div class="bid-highest-box">${highestHtml}</div>
        <span class="field-label">${t(L, 'bidChooseSuit')}</span>
        <div class="suit-picker">${suitBtns}</div>
        <span class="field-label">${t(L, 'bidChooseAmt')}</span>
        <div class="amt-picker">${amtBtns.join('')}</div>
        <div class="panel-actions">
          <button type="button" class="btn btn-gold" id="btn-submit-bid" ${canBid ? '' : 'disabled'}>
            ${t(L, 'bidBtnSubmit', { amount: this.bidAmt, suit: SUIT_SYMBOLS[this.bidSuit] })}
          </button>
          <button type="button" class="btn btn-secondary" id="btn-submit-pass">${t(L, 'bidBtnPass')}</button>
          ${dmBtn}
        </div>
      `;

      panel.querySelectorAll('[data-bid-suit]').forEach((b) => {
        b.addEventListener('click', () => {
          this.humanTouchedPhaseInput = true;
          this.bidSuit = Number(b.dataset.bidSuit);
          const m = this.minBidForSuit(this.bidSuit, hb);
          if (m !== null) this.bidAmt = m;
          this.renderPhasePanel();
        });
      });
      panel.querySelectorAll('[data-bid-amt]').forEach((b) => {
        b.addEventListener('click', () => {
          this.humanTouchedPhaseInput = true;
          this.bidAmt = Number(b.dataset.bidAmt);
          this.renderPhasePanel();
        });
      });
      panel.querySelector('#btn-submit-bid')?.addEventListener('click', () => {
        this.submitHumanBid({ type: 'bid', amount: this.bidAmt, suit: this.bidSuit });
      });
      panel.querySelector('#btn-submit-pass')?.addEventListener('click', () => {
        this.submitHumanBid({ type: 'pass' });
      });
      panel.querySelector('#btn-deal-miss')?.addEventListener('click', () => {
        this.submitHumanBid({ type: 'deal_miss' });
      });
      return;
    }

    // 4. Kitty Exchange Phase Panel
    if (s.phase === 'kitty') {
      panel.classList.remove('hidden');
      if (s.declarer !== 0) {
        panel.innerHTML = `
          <h3>${t(L, 'kittyTitle')}</h3>
          <p class="phase-desc">${t(L, 'kittyWait', { name: BOT_NAMES[L][s.declarer] })}</p>
        `;
        return;
      }

      const origAmt = s.originalBid.amount;
      const origSuit = s.originalBid.suit;
      let banked = 0;
      for (const c of this.kittySelected) if (isPointCard(c)) banked++;

      const switchBtns = [0, 1, 2, 3, 4]
        .map((su) => {
          const isOrig = su === origSuit;
          const bump = isOrig ? 0 : origSuit !== SUIT_NO_TRUMP && su === SUIT_NO_TRUMP ? 1 : 2;
          if (!isOrig && origAmt + bump > 20) return '';
          const newAmt = origAmt + bump;
          const label = isOrig
            ? t(L, 'kittyKeep', { suit: SUIT_SYMBOLS[su], amt: newAmt })
            : t(L, 'kittySwitchCost', { suit: SUIT_SYMBOLS[su], amt: newAmt });
          return `<button type="button" class="kitty-switch-btn ${this.kittyGiruda === su ? 'active' : ''}" data-kg="${su}">${label}</button>`;
        })
        .join('');

      panel.innerHTML = `
        <h3>${t(L, 'kittyTitle')}</h3>
        <p class="phase-desc">${t(L, 'kittyDesc')}</p>
        <div class="kitty-stats">
          <span>${t(L, 'kittySelected', { n: this.kittySelected.size })}</span>
          <strong>${t(L, 'kittyBanked', { pts: banked })}</strong>
        </div>
        <span class="field-label">${t(L, 'kittySwitchLabel')}</span>
        <div class="kitty-switch-row">${switchBtns}</div>
        <div class="panel-actions">
          <button type="button" class="btn btn-gold" id="btn-confirm-kitty" ${this.kittySelected.size === 3 ? '' : 'disabled'}>
            ${t(L, 'kittyConfirm')}
          </button>
        </div>
      `;

      panel.querySelectorAll('[data-kg]').forEach((b) => {
        b.addEventListener('click', () => {
          this.kittyGiruda = Number(b.dataset.kg);
          this.render();
        });
      });
      panel.querySelector('#btn-confirm-kitty')?.addEventListener('click', () => this.confirmHumanKitty());
      return;
    }

    // 5. Friend Declaration Phase Panel
    if (s.phase === 'friend') {
      panel.classList.remove('hidden');
      if (s.declarer !== 0) {
        panel.innerHTML = `
          <h3>${t(L, 'friendTitle')}</h3>
          <p class="phase-desc">${t(L, 'friendWait', { name: BOT_NAMES[L][s.declarer] })}</p>
        `;
        return;
      }

      if (!this.friendSelection) this.initDefaultFriendSelection();
      const g = s.giruda;
      const mighty = getMightyCard(g);
      const quickOpts = [
        { type: 'card', card: mighty, label: t(L, 'friendOptMighty', { card: mighty }) },
        { type: 'card', card: JOKER_ID, label: t(L, 'friendOptJoker') },
      ];
      if (g !== SUIT_NO_TRUMP) {
        quickOpts.push({ type: 'card', card: g * 13 + 12, label: t(L, 'friendOptGirudaA', { card: g * 13 + 12 }) });
        quickOpts.push({ type: 'card', card: g * 13 + 11, label: t(L, 'friendOptGirudaK', { card: g * 13 + 11 }) });
      }
      quickOpts.push({ type: 'first_trick', card: -1, label: t(L, 'friendOptFirstTrick') });
      quickOpts.push({ type: 'no_friend', card: -1, label: t(L, 'friendOptNoFriend') });

      const hand0 = s.hands[0] || [];
      const buried0 = s.discardedKitty || [];
      const selfOwned =
        this.friendSelection.type === 'card' &&
        (hand0.includes(this.friendSelection.card) || buried0.includes(this.friendSelection.card));

      // All-cards dropdown for advanced calls (e.g., side Ace / King)
      const allCardOptions = [];
      allCardOptions.push(`<option value="" disabled ${this.friendSelection.type !== 'card' ? 'selected' : ''}>—</option>`);
      allCardOptions.push(`<option value="${JOKER_ID}" ${this.friendSelection.type === 'card' && this.friendSelection.card === JOKER_ID ? 'selected' : ''}>${formatCardText(JOKER_ID, L)}</option>`);
      for (const su of [0, 2, 3, 1]) {
        for (let r = 12; r >= 0; r--) {
          const cid = su * 13 + r;
          const sel = this.friendSelection.type === 'card' && this.friendSelection.card === cid ? 'selected' : '';
          allCardOptions.push(`<option value="${cid}" ${sel}>${SUIT_SYMBOLS[su]}${RANK_LABELS[r]}</option>`);
        }
      }

      panel.innerHTML = `
        <h3>${t(L, 'friendTitle')}</h3>
        <p class="phase-desc">${t(L, 'friendDesc')}</p>
        <span class="field-label">${t(L, 'friendQuickPicks')}</span>
        <div class="friend-quick-grid">
          ${quickOpts
            .map((o, idx) => {
              const active =
                this.friendSelection.type === o.type &&
                (o.type !== 'card' || this.friendSelection.card === o.card);
              return `<button type="button" class="friend-opt-btn ${active ? 'active' : ''}" data-fq="${idx}">${o.label}</button>`;
            })
            .join('')}
        </div>
        <span class="field-label">${t(L, 'friendOtherCard')}</span>
        <div class="friend-custom-row">
          <select id="friend-card-select" class="friend-select">${allCardOptions.join('')}</select>
        </div>
        ${selfOwned ? `<div class="friend-warn">${t(L, 'friendSelfWarn')}</div>` : ''}
        <div class="panel-actions">
          <button type="button" class="btn btn-gold" id="btn-confirm-friend">${t(L, 'friendConfirm')}</button>
        </div>
      `;

      panel.querySelectorAll('[data-fq]').forEach((b) => {
        b.addEventListener('click', () => {
          this.humanTouchedPhaseInput = true;
          const o = quickOpts[Number(b.dataset.fq)];
          this.friendSelection = { type: o.type, card: o.card };
          this.renderPhasePanel();
        });
      });
      panel.querySelector('#friend-card-select').addEventListener('change', (e) => {
        if (!e.target.value) return;
        this.humanTouchedPhaseInput = true;
        this.friendSelection = { type: 'card', card: Number(e.target.value) };
        this.renderPhasePanel();
      });
      panel.querySelector('#btn-confirm-friend').addEventListener('click', () => this.confirmHumanFriend());
      return;
    }

    // Default: hide floating panel during live trick play
    panel.classList.add('hidden');
  }

  renderPlayerHand() {
    const container = document.getElementById('player-hand');
    container.innerHTML = '';
    const s = this.state;
    const L = this.prefs.lang;
    const hand = s.hands[0] || [];
    const displayGiruda = s.phase === 'kitty' && s.declarer === 0 ? this.kittyGiruda : s.giruda;

    const myTurnToPlay = s.phase === 'playing' && s.currentPlayer === 0 && !this.botBusy && !this.trickFreeze;
    const myTurnKitty = s.phase === 'kitty' && s.declarer === 0;
    const staged = this.getStagedCard();

    // Group into horizontal overlapping clusters: Power (Mighty/Joker) + same-suit groups
    const powerCards = [];
    const regularCards = [];
    const mightyCard = s.phase !== 'bidding' && displayGiruda >= 0 ? getMightyCard(displayGiruda) : -1;
    for (const card of hand) {
      if (card === JOKER_ID || (mightyCard >= 0 && card === mightyCard)) {
        powerCards.push(card);
      } else {
        regularCards.push(card);
      }
    }
    powerCards.sort((a, b) => (a === mightyCard ? -1 : b === mightyCard ? 1 : a - b));

    const clusters = [];
    if (powerCards.length > 0) {
      clusters.push({ key: 'power', isPower: true, isTrump: false, cards: powerCards });
    }
    for (const card of regularCards) {
      const su = cardSuit(card);
      const prev = clusters[clusters.length - 1];
      if (prev && !prev.isPower && prev.suit === su) {
        prev.cards.push(card);
      } else {
        clusters.push({ key: `suit-${su}`, suit: su, isPower: false, isTrump: su === displayGiruda, cards: [card] });
      }
    }

    container.dataset.dense = hand.length >= 11 ? '1' : '0';
    container.dataset.clusters = String(clusters.length);

    let idx = 0;
    const mid = (hand.length - 1) / 2;

    for (const cluster of clusters) {
      const groupEl = document.createElement('div');
      groupEl.className = `suit-cluster${cluster.isPower ? ' cluster-power' : ''}${cluster.isTrump ? ' cluster-trump' : ''}`;
      groupEl.dataset.suit = cluster.key;
      if (cluster.cards.length >= 10) {
        groupEl.style.setProperty('--m-overlap', '-22px');
      } else if (cluster.cards.length >= 8) {
        groupEl.style.setProperty('--m-overlap', '-18px');
      }

      for (const card of cluster.cards) {
        // Balatro-style curved arc fan + asynchronous living breathing stagger
        const offset = idx - mid;
        const arcDrop = Math.min(18, offset * offset * 0.72);

        if (myTurnToPlay && card === staged) {
          const ghost = document.createElement('button');
          ghost.type = 'button';
          ghost.className = 'playing-card card-size-hand card-staged-ghost';
          ghost.dataset.card = String(card);
          ghost.setAttribute('aria-pressed', 'true');
          ghost.setAttribute('aria-label', formatCardText(card, L));
          ghost.innerHTML = '<span class="ghost-return-ico" aria-hidden="true">↩</span>';
          ghost.style.zIndex = String(10 + idx);
          ghost.style.setProperty('--card-idx', String(idx));
          ghost.style.setProperty('--fan-rot', `${(offset * 1.9).toFixed(2)}deg`);
          ghost.style.setProperty('--fan-y', `${arcDrop.toFixed(1)}px`);
          ghost.addEventListener('click', (e) => {
            e.stopPropagation();
            sound.bidClick();
            this.setStagedCard(null);
          });
          groupEl.appendChild(ghost);
          idx++;
          continue;
        }

        let legal = true;
        let illegalTooltip = '';
        if (myTurnToPlay) {
          legal = this.legal.legalCards.includes(card);
          if (!legal) {
            const code = this.legal.reasons[card];
            illegalTooltip = code ? t(L, `reason_${code}`) : '';
          }
        }

        const el = createCardElement(card, {
          giruda: displayGiruda,
          trickNumber: s.trickNumber,
          jokerCallActive: !!s.trickJokerCallActive,
          showBadges: this.prefs.showBadges,
          fourColor: this.prefs.fourColor,
          lang: L,
          size: 'hand',
          isNew: myTurnKitty && this.kittyNewCards.has(card),
          isCoach: this.coachHighlightCards.has(card),
          isSelected: myTurnKitty && this.kittySelected.has(card),
          legal,
          illegalTooltip,
        });

        el.style.zIndex = String(10 + idx);
        el.style.setProperty('--card-idx', String(idx));
        el.style.setProperty('--fan-rot', `${(offset * 1.9).toFixed(2)}deg`);
        el.style.setProperty('--fan-y', `${arcDrop.toFixed(1)}px`);

        el.addEventListener('pointerenter', (e) => {
          if (e.pointerType !== 'touch' && !el.classList.contains('card-illegal')) sound.cardHover();
        });
        el.addEventListener('click', () => this.handleHumanCardClick(card));
        groupEl.appendChild(el);
        idx++;
      }

      container.appendChild(groupEl);
    }
  }

  renderHintStrip() {
    const strip = document.getElementById('hint-strip');
    const textEl = document.getElementById('hint-strip-text');
    const s = this.state;
    const L = this.prefs.lang;

    const staged = this.getStagedCard();
    strip.classList.toggle('is-staged-hint', staged !== null);

    if (!this.prefs.showHints || !s) {
      strip.classList.add('hidden');
      return;
    }
    strip.classList.remove('hidden');

    if (staged !== null) {
      textEl.textContent = t(L, 'hintStaged');
      return;
    }

    let msg = '';

    if (this.trickFreeze) {
      const wonKey =
        this.trickFreeze.points === 0
          ? 'bannerTrickWonZero'
          : this.trickFreeze.points === 1
          ? 'bannerTrickWonOne'
          : 'bannerTrickWon';
      msg = t(L, wonKey, {
        name: BOT_NAMES[L][this.trickFreeze.winner],
        n: this.trickFreeze.trickNumber,
        pts: this.trickFreeze.points,
      });
    } else if (s.currentPlayer > 0 && s.phase !== 'round_end') {
      msg = t(L, 'hintBotThinking', { name: BOT_NAMES[L][s.currentPlayer] });
    } else if (s.phase === 'bidding') {
      const minSuited = this.getStateMinSuitedBid();
      msg = t(L, 'hintYourTurnBid', { min: minSuited, nt: minSuited - 1 });
    } else if (s.phase === 'kitty') {
      msg = t(L, 'hintYourTurnKitty');
    } else if (s.phase === 'friend') {
      msg = t(L, 'hintYourTurnFriend');
    } else if (s.phase === 'playing' && s.currentPlayer === 0) {
      const isLeader = (s.currentTrick || []).length === 0;
      const hand0 = s.hands[0] || [];
      const mighty = getMightyCard(s.giruda);
      const jc = getJokerCallCard(s.giruda);
      if (s.trickNumber === 10) {
        msg = t(L, 'hintTrick10');
      } else if (isLeader && s.trickNumber === 1 && s.giruda !== SUIT_NO_TRUMP) {
        msg = t(L, 'hintTrick1Lead', { giruda: s.giruda });
      } else if (isLeader && s.trickNumber === 1) {
        msg = t(L, 'hintTrick1LeadNT');
      } else if (isLeader) {
        const jokerPlayed = (s.completedTricks || []).some((tr) => (tr.plays || []).some((pl) => pl.card === JOKER_ID));
        const canHuntJoker =
          s.trickNumber >= 2 &&
          s.trickNumber <= 9 &&
          hand0.includes(jc) &&
          !jokerPlayed &&
          !hand0.includes(JOKER_ID);
        msg = canHuntJoker
          ? t(L, 'hintYourLead', { jokerCall: formatCardText(jc, L) })
          : t(L, 'hintYourLeadPlain');
      } else if (s.trickJokerCallActive && hand0.includes(JOKER_ID)) {
        msg = t(L, 'hintFollowJokerCall');
      } else {
        const ls = s.trickLeadSuit;
        const hasFollow = hand0.some(
          (c) => c !== JOKER_ID && c !== mighty && cardSuit(c) === ls
        );
        const canRuff =
          s.giruda !== SUIT_NO_TRUMP &&
          ls !== s.giruda &&
          hand0.some((c) => c !== JOKER_ID && c !== mighty && cardSuit(c) === s.giruda);
        const hasSpecial = hand0.includes(mighty) || hand0.includes(JOKER_ID);
        if (hasFollow) {
          msg = t(L, 'hintFollowSuit', { suit: ls });
        } else if (canRuff) {
          msg = t(L, 'hintFollowVoid', { suit: ls, giruda: s.giruda });
        } else if (hasSpecial) {
          msg = t(L, 'hintFollowVoidNT', { suit: ls });
        } else {
          msg = t(L, 'hintFollowVoidDiscard', { suit: ls });
        }
      }
    }

    textEl.textContent = msg;
  }

  sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__mightyApp = new MightyApp();
});
