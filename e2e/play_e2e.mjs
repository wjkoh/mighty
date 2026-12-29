#!/usr/bin/env node
// Mighty (마이티) — Real-World Human-Play End-to-End Browser Test Suite
// Drives real Google Chrome over CDP against the compiled Go WASM app, mimicking genuine
// human clicks across full 10-trick hands (Tutorial Declarer, Defender/Pass, Multi-Round,
// Illegal-Move Guardrails, AI Coach, Joker/Joker-Call prompts, Guide Simulator, EN/KO).
//
// Usage:
//   node e2e/play_e2e.mjs                        # spins up ephemeral HTTP server on ./web
//   node e2e/play_e2e.mjs --url https://mighty.wjkoh.com/
//   node e2e/play_e2e.mjs --shots /tmp/mighty-e2e-shots

import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WEB_DIR = path.resolve(__dirname, '../web');

const args = process.argv.slice(2);
function getArg(flag, fallback = null) {
  const idx = args.indexOf(flag);
  return idx >= 0 && args[idx + 1] ? args[idx + 1] : fallback;
}
const TARGET_URL_ARG = getArg('--url');
const SHOTS_DIR = getArg('--shots');
if (SHOTS_DIR) fs.mkdirSync(SHOTS_DIR, { recursive: true });

const CHROME_CANDIDATES = [
  process.env.CHROME_BIN,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean);

const CHROME_BIN = CHROME_CANDIDATES.find((p) => fs.existsSync(p));
if (!CHROME_BIN) {
  console.error('Error: Google Chrome or Chromium binary not found. Set CHROME_BIN.');
  process.exit(1);
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.wasm': 'application/wasm',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.ico': 'image/x-icon',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

function startStaticServer(dir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      let rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
      const fullPath = path.resolve(dir, rel);
      if (fullPath !== dir && !fullPath.startsWith(dir + path.sep)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
      fs.readFile(fullPath, (err, data) => {
        if (err) {
          res.writeHead(404);
          res.end('Not found');
          return;
        }
        const ext = path.extname(fullPath).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
        res.end(data);
      });
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, url: `http://127.0.0.1:${port}/` });
    });
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

class CDPBrowser {
  constructor(ws) {
    this.ws = ws;
    this.nextId = 1;
    this.pending = new Map();
    this.consoleErrors = [];
    this.consoleWarnings = [];
    this.pageExceptions = [];
    this.workerErrors = [];
    this.failedRequests = [];

    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
        return;
      }
      if (msg.method === 'Target.attachedToTarget') {
        const sid = msg.params?.sessionId;
        if (sid) {
          this.send('Runtime.enable', {}, sid).catch(() => {});
        }
        return;
      }
      const fromWorker = !!msg.sessionId;
      if (msg.method === 'Runtime.exceptionThrown') {
        const d = msg.params.exceptionDetails;
        const text = `${d.text || 'Exception'} ${d.exception?.description || ''}`.trim();
        if (fromWorker) this.workerErrors.push(`Worker exception: ${text}`);
        else this.pageExceptions.push(text);
      } else if (msg.method === 'Runtime.consoleAPICalled') {
        const text = msg.params.args.map((a) => a.value ?? a.description ?? '').join(' ');
        if (msg.params.type === 'error') {
          if (fromWorker) this.workerErrors.push(`Worker console.error: ${text}`);
          else this.consoleErrors.push(text);
        } else if (msg.params.type === 'warning') {
          if (fromWorker) this.workerErrors.push(`Worker console.warn: ${text}`);
          else this.consoleWarnings.push(text);
        }
      } else if (msg.method === 'Network.responseReceived') {
        const resp = msg.params.response;
        if (resp.status >= 400) {
          this.failedRequests.push(`HTTP ${resp.status} ${resp.url}`);
        }
      }
    };
  }

  send(method, params = {}, sessionId = null) {
    const id = this.nextId++;
    const payload = sessionId ? { id, sessionId, method, params } : { id, method, params };
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify(payload));
    });
  }

  async eval(expr) {
    const r = await this.send('Runtime.evaluate', {
      expression: expr,
      awaitPromise: true,
      returnByValue: true,
    });
    if (r.exceptionDetails) {
      throw new Error(`Eval exception: ${r.exceptionDetails.text} ${r.exceptionDetails.exception?.description || ''}`);
    }
    return r.result?.value;
  }

  async waitFor(expr, label = expr, timeoutMs = 25000) {
    const t0 = Date.now();
    while (Date.now() - t0 < timeoutMs) {
      if (await this.eval(expr)) return true;
      await sleep(90);
    }
    const diag = await this.eval(`JSON.stringify({
      phase: window.__mightyApp?.state?.phase,
      cur: window.__mightyApp?.state?.currentPlayer,
      trick: window.__mightyApp?.state?.trickNumber,
      botBusy: window.__mightyApp?.botBusy,
      freeze: !!window.__mightyApp?.trickFreeze,
      pendingJoker: window.__mightyApp?.pendingJokerCard,
      pendingJC: window.__mightyApp?.pendingJokerCallCard,
      panelVisible: !document.getElementById('phase-panel')?.classList.contains('hidden'),
      resultOpen: document.getElementById('result-modal')?.classList.contains('open'),
    })`);
    throw new Error(`Timeout (${timeoutMs}ms) waiting for ${label}. State: ${diag}`);
  }

  async click(selector) {
    const ok = await this.eval(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el || el.disabled) return false;
      el.click();
      return true;
    })()`);
    assert(ok, `Could not click enabled element: ${selector}`);
  }

  async shot(name) {
    if (!SHOTS_DIR) return;
    const { data } = await this.send('Page.captureScreenshot', { format: 'png' });
    const fp = path.join(SHOTS_DIR, `${name}.png`);
    fs.writeFileSync(fp, Buffer.from(data, 'base64'));
    console.log(`  [shot] ${fp}`);
  }
}

/**
 * Play an entire round from current phase through Trick 10 by genuinely clicking
 * DOM buttons and legal card elements in `#player-hand` just like a human player.
 */
async function playCompleteRoundAsHuman(cdp, { bidMode = 'coach', testIllegalFirstTrick = false } = {}) {
  const stats = {
    bidsClicked: 0,
    kittyDone: false,
    friendDone: false,
    cardsPlayedByHuman: 0,
    jokerLeadsHandled: 0,
    jokerCallsHandled: 0,
    illegalBlockedVerified: false,
    coachUsedCount: 0,
  };

  const deadline = Date.now() + 90000;
  let lastActionKey = '';

  while (Date.now() < deadline) {
    const snap = await cdp.eval(`(() => {
      const app = window.__mightyApp;
      const s = app?.state;
      if (!s) return null;
      return {
        phase: s.phase,
        round: s.roundNumber,
        cur: s.currentPlayer,
        declarer: s.declarer,
        giruda: s.giruda,
        contract: s.contract,
        trick: s.trickNumber,
        trickLen: (s.currentTrick || []).length,
        handLen: (s.hands?.[0] || []).length,
        botBusy: app.botBusy,
        actionBusy: !!app.actionBusy,
        redeal: !!app.redealPending,
        freeze: !!app.trickFreeze,
        pendingJoker: app.pendingJokerCard !== null,
        pendingJC: app.pendingJokerCallCard !== null,
        resultOpen: document.getElementById('result-modal').classList.contains('open'),
        bidBtnEnabled: !!document.getElementById('btn-submit-bid') && !document.getElementById('btn-submit-bid').disabled,
        passBtnExists: !!document.getElementById('btn-submit-pass'),
        dealMissExists: !!document.getElementById('btn-deal-miss'),
        confirmKittyExists: !!document.getElementById('btn-confirm-kitty'),
        confirmFriendExists: !!document.getElementById('btn-confirm-friend'),
      };
    })()`);

    if (!snap) {
      await sleep(100);
      continue;
    }

    // Round completed and Result Modal displayed!
    if (snap.phase === 'round_end' && snap.resultOpen) {
      const resCheck = await cdp.eval(`(() => {
        const s = window.__mightyApp.state;
        const r = s.result;
        const deltaSum = r.deltas.reduce((a, b) => a + b, 0);
        const cumSum = s.cumulativeScores.reduce((a, b) => a + b, 0);
        const handsEmpty = s.hands.every(h => h.length === 0);
        const totalTricks = s.tricksWonCount.reduce((a, b) => a + b, 0);
        const text = document.getElementById('result-card').innerText;
        return {
          rulingPts: r.rulingPoints,
          oppPts: r.oppositionPoints,
          contract: r.contract,
          rulingWon: r.rulingWon,
          declarer: r.declarer,
          friend: r.friend,
          deltaSum,
          cumSum,
          handsEmpty,
          totalTricks,
          hasUnresolvedPlaceholder: /\\{[a-zA-Z0-9_]+\\}/.test(text),
        };
      })()`);

      assert(resCheck.rulingPts + resCheck.oppPts === 20, `Point total != 20 (${resCheck.rulingPts}+${resCheck.oppPts})`);
      assert(resCheck.deltaSum === 0, `Zero-sum delta failed: ${resCheck.deltaSum}`);
      assert(resCheck.cumSum === 0, `Cumulative zero-sum failed: ${resCheck.cumSum}`);
      assert(resCheck.handsEmpty, 'All 5 hands must be empty after Trick 10');
      assert(resCheck.totalTricks === 10, `Total tricks must be 10, got ${resCheck.totalTricks}`);
      assert(!resCheck.hasUnresolvedPlaceholder, 'Unresolved i18n placeholder found in Result Modal');
      assert(stats.cardsPlayedByHuman === 10, `Human should play exactly 10 cards, played ${stats.cardsPlayedByHuman}`);
      return { stats, result: resCheck };
    }

    if (snap.botBusy || snap.actionBusy || snap.redeal || snap.freeze) {
      await sleep(80);
      continue;
    }

    // 1. BIDDING TURN (Seat 0)
    if (snap.phase === 'bidding' && snap.cur === 0 && snap.passBtnExists) {
      const actionKey = `bid-${snap.round}-${stats.bidsClicked}-${snap.contract}`;
      if (actionKey === lastActionKey) {
        await sleep(100);
        continue;
      }
      lastActionKey = actionKey;

      if (bidMode === 'tutorial') {
        // AI Coach is ON by default — wait for automatic popover & verify realistic <= 20.0 expectation
        await cdp.waitFor(`!document.getElementById('coach-popover').classList.contains('hidden')`, 'auto coach popover');
        const coachText = await cdp.eval(`document.getElementById('coach-body').textContent`);
        assert(coachText && !coachText.includes('{'), `Bad coach text: ${coachText}`);
        assert(!coachText.includes('20.'), `Coach expected points exceeded 20: ${coachText}`);
        stats.coachUsedCount++;
        await cdp.click('#btn-submit-bid');
        stats.bidsClicked++;
      } else if (bidMode === 'always_pass') {
        await cdp.click('#btn-submit-pass');
        stats.bidsClicked++;
      } else if (bidMode === 'coach') {
        // Click on-demand ✦ Hint chip and follow its recommendation via actual DOM buttons!
        if (await cdp.eval(`!window.__mightyApp.coachPending && document.getElementById('coach-popover').classList.contains('hidden')`)) {
          await cdp.click('#btn-coach');
        }
        await cdp.waitFor(`!document.getElementById('coach-popover').classList.contains('hidden')`, 'on-demand coach bid popover');
        stats.coachUsedCount++;
        const coachBody = await cdp.eval(`document.getElementById('coach-body').textContent`);
        if (coachBody.startsWith('Call Deal Miss') && snap.dealMissExists) {
          await cdp.click('#btn-deal-miss');
        } else if (coachBody.startsWith('Bid ') && snap.bidBtnEnabled) {
          await cdp.click('#btn-submit-bid');
        } else {
          await cdp.click('#btn-submit-pass');
        }
        stats.bidsClicked++;
      }
      await sleep(180);
      continue;
    }

    // 2. KITTY EXCHANGE (Seat 0 Declarer)
    if (snap.phase === 'kitty' && snap.declarer === 0 && snap.confirmKittyExists) {
      assert(snap.handLen === 13, `Declarer should hold 13 cards in Kitty phase, got ${snap.handLen}`);
      if (bidMode !== 'tutorial' && await cdp.eval(`!window.__mightyApp.coachPending && document.getElementById('coach-popover').classList.contains('hidden')`)) {
        await cdp.click('#btn-coach');
      }
      await cdp.waitFor(`document.querySelectorAll('#player-hand .card-coach').length === 3`, '3 coach kitty cards');
      stats.coachUsedCount++;

      let clickedCount = 0;
      if (bidMode === 'tutorial') {
        // In Tutorial mode, follow the tutorial tip: bury the 3 Diamonds (10♦, Q♦, 4♦ => cards 21, 23, 15)
        // so Human keeps BOTH Joker (52) and Joker Call (3♣ = 40) to test both sub-prompts live!
        clickedCount = await cdp.eval(`(() => {
          const targets = ['23', '21', '15'];
          let n = 0;
          for (const id of targets) {
            const el = document.querySelector('#player-hand .playing-card[data-card="' + id + '"]');
            if (el) { el.click(); n++; }
          }
          return n;
        })()`);
      } else {
        clickedCount = await cdp.eval(`(() => {
          const els = [...document.querySelectorAll('#player-hand .card-coach')];
          for (const el of els) el.click();
          return els.length;
        })()`);
      }
      assert(clickedCount === 3, `Expected 3 kitty cards clicked, got ${clickedCount}`);
      await cdp.waitFor(`!document.getElementById('btn-confirm-kitty').disabled`, 'confirm kitty enabled');
      await cdp.click('#btn-confirm-kitty');
      stats.kittyDone = true;
      await sleep(180);
      continue;
    }

    // 3. FRIEND SELECTION (Seat 0 Declarer)
    if (snap.phase === 'friend' && snap.declarer === 0 && snap.confirmFriendExists) {
      if (bidMode !== 'tutorial' && await cdp.eval(`!window.__mightyApp.coachPending && document.getElementById('coach-popover').classList.contains('hidden')`)) {
        await cdp.click('#btn-coach');
      }
      await cdp.waitFor(`!document.getElementById('coach-popover').classList.contains('hidden')`, 'coach friend popover');
      stats.coachUsedCount++;
      await cdp.click('#btn-confirm-friend');
      stats.friendDone = true;
      await sleep(180);
      continue;
    }

    // 4. JOKER LEAD SUIT SUB-PROMPT
    if (snap.phase === 'playing' && snap.cur === 0 && snap.pendingJoker) {
      const clicked = await cdp.eval(`(() => {
        const btn = document.querySelector('#phase-panel [data-joker-suit]');
        if (!btn) return false;
        btn.click();
        return true;
      })()`);
      assert(clicked, 'Failed to click Joker declared suit button');
      stats.jokerLeadsHandled++;
      stats.cardsPlayedByHuman++;
      await sleep(180);
      continue;
    }

    // 5. JOKER CALL CONFIRM SUB-PROMPT
    if (snap.phase === 'playing' && snap.cur === 0 && snap.pendingJC) {
      await cdp.click('#btn-jc-yes');
      stats.jokerCallsHandled++;
      stats.cardsPlayedByHuman++;
      await sleep(180);
      continue;
    }

    // 6. PLAYING A CARD (Seat 0 Turn)
    if (snap.phase === 'playing' && snap.cur === 0) {
      const playKey = `play-${snap.round}-t${snap.trick}-h${snap.handLen}`;
      if (playKey === lastActionKey) {
        await sleep(90);
        continue;
      }
      lastActionKey = playKey;

      // On Trick 1 Tutorial Declarer lead, explicitly test clicking an ILLEGAL Giruda card!
      if (testIllegalFirstTrick && snap.trick === 1 && !stats.illegalBlockedVerified) {
        const illegalTested = await cdp.eval(`(() => {
          const ill = document.querySelector('#player-hand .playing-card.card-illegal');
          if (!ill) return { found: false };
          const beforeLen = window.__mightyApp.state.hands[0].length;
          ill.click();
          const afterLen = window.__mightyApp.state.hands[0].length;
          const banner = document.getElementById('table-banner').textContent;
          return { found: true, stayedBlocked: beforeLen === afterLen, banner };
        })()`);
        assert(illegalTested.found, 'Expected dimmed illegal Giruda cards on Trick 1');
        assert(illegalTested.stayedBlocked, 'Clicking an illegal card must NOT play it');
        assert(illegalTested.banner.length > 0, 'Clicking an illegal card must show rule warning banner');
        stats.illegalBlockedVerified = true;
      }

      // In Tutorial mode when leading on Tricks 2..8, intentionally exercise Joker Lead (52) & Joker Call (40) UI modals!
      let playedSpecialLead = false;
      if (bidMode === 'tutorial' && snap.trickLen === 0 && snap.trick >= 2 && snap.trick <= 8) {
        const specialCard = await cdp.eval(`(() => {
          const tryIds = ['52', '40']; // Joker, then 3♣ Joker Call
          for (const id of tryIds) {
            const el = document.querySelector('#player-hand .playing-card[data-card="' + id + '"]:not(.card-illegal)');
            if (el) { el.click(); return id; }
          }
          return null;
        })()`);
        if (specialCard) playedSpecialLead = true;
      }

      // Verify Tutorial auto-shows Coach on Trick 2 & dismisses cleanly on Trick 6; verify normal play defaults clean & reveals on-demand via ✦ Hint chip!
      let playedViaCoach = false;
      if (!playedSpecialLead && bidMode === 'tutorial' && snap.trick === 2) {
        await cdp.waitFor(`!document.getElementById('coach-popover').classList.contains('hidden')`, 'tutorial auto coach play popover');
        stats.coachUsedCount++;
        const clickedCoach = await cdp.eval(`(() => {
          const el = document.querySelector('#player-hand .playing-card.card-coach:not(.card-illegal)');
          if (!el) return false;
          el.click();
          return true;
        })()`);
        if (clickedCoach) playedViaCoach = true;
      } else if (!playedSpecialLead && bidMode === 'tutorial' && snap.trick === 6) {
        await cdp.waitFor(`!document.getElementById('coach-popover').classList.contains('hidden')`, 'tutorial coach on before dismiss');
        await cdp.click('#btn-coach');
        await cdp.waitFor(`document.getElementById('coach-popover').classList.contains('hidden')`, 'tutorial coach dismissed for trick 6');
      } else if (!playedSpecialLead && bidMode !== 'tutorial' && snap.trick === 2) {
        const cleanDefault = await cdp.eval(`document.getElementById('coach-popover').classList.contains('hidden') && window.__mightyApp.prefs.autoCoach === false`);
        assert(cleanDefault, 'Normal Mighty play must start clean with hidden coach');
        await cdp.click('#btn-coach');
        await cdp.waitFor(`!document.getElementById('coach-popover').classList.contains('hidden')`, 'on-demand Hint chip revealed coach');
        stats.coachUsedCount++;
        const clickedCoach = await cdp.eval(`(() => {
          const el = document.querySelector('#player-hand .playing-card.card-coach:not(.card-illegal)');
          if (!el) return false;
          el.click();
          return true;
        })()`);
        if (clickedCoach) playedViaCoach = true;
      } else if (!playedSpecialLead && bidMode !== 'tutorial' && snap.trick === 3) {
        await sleep(160);
        const autoReset = await cdp.eval(`document.getElementById('coach-popover').classList.contains('hidden')`);
        assert(autoReset, 'On-demand Hint must auto-hide on the next trick');
      }

      if (!playedSpecialLead && !playedViaCoach) {
        // Click a legal card element directly from `#player-hand`
        const clicked = await cdp.eval(`(() => {
          const legals = [...document.querySelectorAll('#player-hand .playing-card:not(.card-illegal)')];
          if (legals.length === 0) return false;
          // On Trick 1 avoid clicking powerless Joker if another legal card exists
          const pick = (window.__mightyApp.state.trickNumber === 1)
            ? (legals.find(el => el.dataset.card !== '52') || legals[0])
            : legals[0];
          pick.click();
          return true;
        })()`);
        assert(clicked, 'No clickable legal card found in #player-hand');
      }

      // Only increment cardsPlayedByHuman if click didn't open a Joker / Joker-Call sub-prompt
      await sleep(120);
      const openedSub = await cdp.eval(
        `window.__mightyApp.pendingJokerCard !== null || window.__mightyApp.pendingJokerCallCard !== null`
      );
      if (!openedSub) {
        stats.cardsPlayedByHuman++;
      }
      continue;
    }

    await sleep(90);
  }

  throw new Error('Timed out waiting for round to finish within 90s');
}

async function runSuite() {
  let staticServer = null;
  let targetUrl = TARGET_URL_ARG;

  if (!targetUrl) {
    const started = await startStaticServer(WEB_DIR);
    staticServer = started.server;
    targetUrl = started.url;
  }

  const debugPort = 9245 + Math.floor(Math.random() * 200);
  const userDataDir = `/tmp/mighty-e2e-${Date.now()}`;
  const chromeArgs = [
    '--headless=new',
    `--remote-debugging-port=${debugPort}`,
    '--window-size=1440,900',
    '--enable-webgl',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--no-first-run',
    '--no-default-browser-check',
    `--user-data-dir=${userDataDir}`,
  ];
  if (process.platform === 'linux') {
    chromeArgs.push('--no-sandbox', '--disable-dev-shm-usage');
  }
  chromeArgs.push('about:blank');
  let chromeStderr = '';
  const chrome = spawn(CHROME_BIN, chromeArgs, { stdio: ['ignore', 'ignore', 'pipe'] });
  chrome.stderr?.on('data', (chunk) => {
    if (chromeStderr.length < 2000) chromeStderr += chunk.toString();
  });

  try {
    let wsUrl = null;
    for (let i = 0; i < 120; i++) {
      try {
        const res = await fetch(`http://127.0.0.1:${debugPort}/json/list`);
        const pages = await res.json();
        const p = pages.find((x) => x.type === 'page' && x.webSocketDebuggerUrl);
        if (p) {
          wsUrl = p.webSocketDebuggerUrl;
          break;
        }
      } catch {}
      await sleep(150);
    }
    if (!wsUrl) throw new Error(`Chrome DevTools failed to start (stderr: ${chromeStderr.trim()})`);

    const ws = new WebSocket(wsUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    const cdp = new CDPBrowser(ws);

    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true });
    await cdp.send('Network.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 2, mobile: false });

    console.log(`\n=== Mighty Real-World Human-Play E2E Suite ===`);
    console.log(`Target URL: ${targetUrl}\n`);

    await cdp.send('Page.navigate', { url: targetUrl });
    await cdp.waitFor(`document.getElementById('loading-overlay')?.classList.contains('fade-out')`, 'Go WASM boot');
    await cdp.waitFor(`document.getElementById('welcome-modal')?.classList.contains('open')`, 'Welcome modal');
    console.log('✓ [1/5] Booted Go WebAssembly Worker & loaded English Welcome modal');

    // Set bot pace to Brisk via Settings after entering Tutorial so full 10-trick rounds execute briskly
    await cdp.click('#btn-start-tutorial');
    await cdp.waitFor(`window.__mightyApp?.state?.phase === 'bidding' && window.__mightyApp?.state?.currentPlayer === 0`, 'Tutorial bidding');
    await cdp.click('#btn-settings');
    await cdp.click('#settings-speed-seg button[data-speed="brisk"]');
    await cdp.click('#btn-settings-close');

    // TEST 1: Full 10-trick Guided Tutorial as Human Declarer!
    const tutRun = await playCompleteRoundAsHuman(cdp, {
      bidMode: 'tutorial',
      testIllegalFirstTrick: true,
    });
    assert(tutRun.stats.kittyDone && tutRun.stats.friendDone, 'Tutorial must execute Kitty & Friend phases');
    assert(tutRun.stats.illegalBlockedVerified, 'Trick 1 Giruda restriction must block illegal click');
    assert(tutRun.stats.jokerLeadsHandled >= 1, 'Tutorial must exercise live Joker Lead Suit picker modal');
    assert(tutRun.stats.jokerCallsHandled >= 1, 'Tutorial must exercise live Joker Call activation modal');
    await cdp.shot('e2e-01-tutorial-round-summary');
    console.log(
      `✓ [2/5] Completed full 10-trick Guided Tutorial as Declarer (Ruling ${tutRun.result.rulingPts} vs Bid ${tutRun.result.contract}, Coach used ${tutRun.stats.coachUsedCount}×, Joker/JC prompts: ${tutRun.stats.jokerLeadsHandled}/${tutRun.stats.jokerCallsHandled})`
    );

    // TEST 2: Real Match Hand 1 — Human Passes & Plays All 10 Tricks as Defender / Secret Friend!
    await cdp.click('#btn-next-round');
    await cdp.waitFor(`!document.getElementById('result-modal').classList.contains('open')`, 'Result modal closed');
    // Also toggle 4-color deck in Settings to verify live preference switching
    await cdp.click('#btn-settings');
    await cdp.click('#chk-four-color');
    await cdp.click('#btn-settings-close');

    const passRun = await playCompleteRoundAsHuman(cdp, { bidMode: 'always_pass' });
    assert(passRun.result.declarer !== 0, 'When human passes, a bot must become Declarer');
    await cdp.shot('e2e-02-defender-round-summary');
    console.log(
      `✓ [3/5] Completed full 10-trick Real Hand as Defender/Friend (Bot Seat ${passRun.result.declarer} bid ${passRun.result.contract}, Ruling got ${passRun.result.rulingPts} pts, zero-sum verified)`
    );

    // TEST 3: Real Match Hand 2 — Human Follows AI Coach Dynamically Across All 10 Tricks!
    await cdp.click('#btn-next-round');
    await cdp.waitFor(`!document.getElementById('result-modal').classList.contains('open')`, 'Next round opened');
    const coachRun = await playCompleteRoundAsHuman(cdp, { bidMode: 'coach' });
    console.log(
      `✓ [4/5] Completed full 10-trick Coach-Guided Real Hand (Declarer Seat ${coachRun.result.declarer}, Ruling ${coachRun.result.rulingPts}/${coachRun.result.contract}, cumulative zero-sum verified)`
    );

    // TEST 4: Interactive 5-Tab Visual Guide, Giruda Power Lab Shifts, Card Tracker, and Bilingual EN ↔ KO!
    await cdp.click('#btn-next-round');
    await cdp.waitFor(`!document.getElementById('result-modal').classList.contains('open')`, 'Round 3 live');
    await cdp.click('#btn-guide');
    await cdp.waitFor(`document.getElementById('guide-modal').classList.contains('open')`, 'Guide open');

    for (let tabIdx = 0; tabIdx < 5; tabIdx++) {
      await cdp.eval(`document.querySelectorAll('.guide-tab')[${tabIdx}].click()`);
      await sleep(120);
      const bodyLen = await cdp.eval(`document.getElementById('guide-body').innerText.trim().length`);
      assert(bodyLen > 120, `Guide tab ${tabIdx} rendered empty or too short (${bodyLen} chars)`);
    }

    // Verify Giruda Power Lab dynamic Mighty & Joker Call shifts!
    await cdp.eval(`document.querySelectorAll('.guide-tab')[1].click()`);
    await cdp.eval(`document.querySelectorAll('.sim-suit-btn')[0].click()`); // Spades -> Mighty = A♦
    const spadesMighty = await cdp.eval(`document.querySelector('.power-ladder .playing-card')?.dataset.card`);
    assert(spadesMighty === '25', `Spades Giruda must show A♦ (25) as Mighty, got ${spadesMighty}`);

    await cdp.eval(`document.querySelectorAll('.sim-suit-btn')[3].click()`); // Clubs -> Joker Call = 3♠ (1)
    const clubsJC = await cdp.eval(`(() => {
      const cards = [...document.querySelectorAll('.power-ladder .playing-card')];
      return cards[cards.length - 1]?.dataset.card;
    })()`);
    assert(clubsJC === '1', `Clubs Giruda must show 3♠ (1) as Joker Call, got ${clubsJC}`);

    // Switch to Korean and verify zero unresolved template braces & authentic Korean text
    await cdp.click('#btn-guide-close');
    await cdp.click('#btn-lang');
    await sleep(150);
    const koTitle = await cdp.eval(`document.getElementById('lbl-guide').textContent`);
    assert(koTitle === '가이드', `Expected Korean guide label, got ${koTitle}`);
    await cdp.click('#btn-tracker');
    const trackerText = await cdp.eval(`document.getElementById('tracker-drawer').innerText`);
    assert(trackerText.includes('카드 기록') && !trackerText.includes('{'), `Bad Korean tracker text: ${trackerText}`);
    await cdp.shot('e2e-03-korean-4color-tracker');
    await cdp.click('#btn-tracker');
    await cdp.click('#btn-lang'); // back to English

    console.log('✓ [5/7] Verified 5-Tab Guide, Giruda Mighty/Joker-Call shifts, 4-Color Deck, Card Tracker, and EN ↔ 한국어');

    // TEST 5: Offline PDFs, House Rules Settings, & Deep-linked Guide Back Navigation Safety
    const pdfStatuses = await cdp.eval(`Promise.all([
      fetch('./assets/mighty-offline-kit-en.pdf').then(r => r.status),
      fetch('./assets/mighty-offline-kit-ko.pdf').then(r => r.status),
    ])`);
    assert(pdfStatuses[0] === 200 && pdfStatuses[1] === 200, `Offline PDFs failed: ${JSON.stringify(pdfStatuses)}`);

    const deepUrl = `${targetUrl}?view=guide&tab=tactics`;
    await cdp.send('Page.navigate', { url: deepUrl });
    await cdp.waitFor(`window.__mightyApp && document.getElementById('guide-modal')?.classList.contains('open')`, 'Deep-linked guide open');
    await cdp.eval(`document.querySelectorAll('.guide-tab')[4].click()`);
    await sleep(100);
    await cdp.click('#btn-guide-close');
    await sleep(150);
    const afterBack = await cdp.eval(`({
      href: window.location.href,
      guideOpen: document.getElementById('guide-modal').classList.contains('open'),
      hasApp: !!window.__mightyApp,
    })`);
    assert(afterBack.hasApp && !afterBack.guideOpen && !afterBack.href.includes('view=guide'), `Deep-linked Back broke navigation: ${JSON.stringify(afterBack)}`);
    console.log('✓ [6/7] Verified EN/KO offline PDFs and deep-link Guide Back navigation');

    // TEST 6: Corrupted localStorage Self-Healing Recovery
    await cdp.eval(`(() => {
      localStorage.setItem('mighty_prefs_v1', '{"lang":"fr","difficulty":"broken","dealer":"x","cumulativeScores":"bad","hasVisited":true}');
      localStorage.setItem('mighty_session_v1', '{"v":1,"state":{"phase":"playing","hands":[[999],[],[],[],[]]}}');
    })()`);
    await cdp.send('Page.reload', { ignoreCache: true });
    await cdp.waitFor(`window.__mightyApp && document.getElementById('loading-overlay')?.classList.contains('fade-out')`, 'Corrupt storage recovery');
    const healed = await cdp.eval(`({
      lang: window.__mightyApp.prefs.lang,
      diff: window.__mightyApp.prefs.difficulty,
      scoresLen: window.__mightyApp.prefs.cumulativeScores.length,
      handLen: window.__mightyApp.state?.hands?.[0]?.length || 0,
    })`);
    assert(healed.lang === 'en' && healed.diff === 'adaptive' && healed.scoresLen === 5 && healed.handLen === 10, `Corrupt storage did not self-heal: ${JSON.stringify(healed)}`);
    console.log('✓ [7/7] Verified corrupted localStorage self-healing boot recovery');

    assert(cdp.consoleErrors.length === 0, `Console errors detected:\n${cdp.consoleErrors.join('\n')}`);
    assert(cdp.consoleWarnings.length === 0, `Console warnings detected:\n${cdp.consoleWarnings.join('\n')}`);
    assert(cdp.pageExceptions.length === 0, `Page exceptions detected:\n${cdp.pageExceptions.join('\n')}`);
    assert(cdp.workerErrors.length === 0, `Web Worker errors detected:\n${cdp.workerErrors.join('\n')}`);
    assert(cdp.failedRequests.length === 0, `Failed HTTP requests:\n${cdp.failedRequests.join('\n')}`);

    console.log('\nALL REAL-WORLD HUMAN-PLAY E2E TESTS PASSED WITH ZERO ERRORS!\n');
    ws.close();
  } finally {
    try { chrome.kill('SIGKILL'); } catch {}
    try { if (staticServer) staticServer.close(); } catch {}
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
  }
}

runSuite()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('\nE2E TEST FAILED:', err);
    process.exit(1);
  });
