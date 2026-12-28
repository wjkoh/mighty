// Mighty — Interactive 5-Tab Visual Guide (with Live Giruda Simulator) & Card Memory Tracker

import {
  SUIT_SPADES,
  SUIT_DIAMONDS,
  SUIT_HEARTS,
  SUIT_CLUBS,
  SUIT_NO_TRUMP,
  SUIT_SYMBOLS,
  RANK_LABELS,
  JOKER_ID,
  getMightyCard,
  getJokerCallCard,
  isPointCard,
  createCardElement,
} from './cards-svg.js?v=20261228e';
import { SUIT_NAMES, t } from '../i18n.js?v=20261228e';

const GUIDE_TABS = {
  en: [
    { id: 'basics', label: '1. Basics (60s)' },
    { id: 'power', label: '2. Card Power Lab' },
    { id: 'flow', label: '3. Flow & Scoring' },
    { id: 'tactics', label: '4. Core Tactics' },
    { id: 'glossary', label: '5. EN ↔ 한국어' },
  ],
  ko: [
    { id: 'basics', label: '1. 60초 핵심' },
    { id: 'power', label: '2. 카드 서열 실험실' },
    { id: 'flow', label: '3. 진행과 점수' },
    { id: 'tactics', label: '4. 실전 전략' },
    { id: 'glossary', label: '5. 용어 사전' },
  ],
};

export class GuideController {
  constructor(modalEl, bodyEl, tabsEl, { getLang, getFourColor, onStartTutorial, onClose, onTabChange }) {
    this.modalEl = modalEl;
    this.bodyEl = bodyEl;
    this.tabsEl = tabsEl;
    this.getLang = getLang;
    this.getFourColor = getFourColor;
    this.onStartTutorial = onStartTutorial;
    this.onClose = onClose;
    this.onTabChange = onTabChange;
    this.activeTab = 'basics';
    this.simGiruda = SUIT_HEARTS;
    this.scrollSpyLockUntil = 0;

    this.modalEl.addEventListener(
      'scroll',
      () => {
        if (!this.isOpen() || Date.now() < this.scrollSpyLockUntil) return;
        this.syncActiveTocFromScroll();
      },
      { passive: true }
    );
  }

  open(tab = 'basics') {
    const valid = GUIDE_TABS.en.some((x) => x.id === tab) ? tab : 'basics';
    this.activeTab = valid;
    this.render();
    this.modalEl.classList.add('open');
    if (valid === 'basics') {
      this.modalEl.scrollTop = 0;
    } else {
      requestAnimationFrame(() => this.scrollToSection(valid, { instant: true }));
    }
  }

  close({ silent = false } = {}) {
    const wasOpen = this.modalEl.classList.contains('open');
    this.modalEl.classList.remove('open');
    if (wasOpen && !silent && this.onClose) this.onClose();
  }

  isOpen() {
    return this.modalEl.classList.contains('open');
  }

  setActiveTocButton(sectionId) {
    this.activeTab = sectionId;
    this.tabsEl.querySelectorAll('.guide-tab').forEach((btn) => {
      const isActive = btn.dataset.sec === sectionId;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-current', isActive ? 'true' : 'false');
    });
  }

  scrollToSection(sectionId, { instant = false } = {}) {
    const target = this.bodyEl.querySelector(`#guide-sec-${sectionId}`);
    if (!target) return;
    const bar = document.getElementById('guide-sticky-bar');
    const barH = bar ? bar.getBoundingClientRect().height : 92;
    const top = Math.max(0, target.offsetTop - barH - 12);
    this.scrollSpyLockUntil = Date.now() + (instant ? 120 : 450);
    this.setActiveTocButton(sectionId);
    this.modalEl.scrollTo({ top, behavior: instant ? 'auto' : 'smooth' });
  }

  syncActiveTocFromScroll() {
    const bar = document.getElementById('guide-sticky-bar');
    const barH = bar ? bar.getBoundingClientRect().height : 92;
    const probeY = this.modalEl.scrollTop + barH + 36;
    let current = GUIDE_TABS.en[0].id;
    for (const tab of GUIDE_TABS.en) {
      const sec = this.bodyEl.querySelector(`#guide-sec-${tab.id}`);
      if (sec && sec.offsetTop <= probeY) {
        current = tab.id;
      }
    }
    if (current !== this.activeTab) {
      this.setActiveTocButton(current);
    }
  }

  render() {
    const lang = this.getLang();
    const isKo = lang === 'ko';
    const tabs = GUIDE_TABS[lang] || GUIDE_TABS.en;

    this.tabsEl.innerHTML = '';
    for (const tab of tabs) {
      const btn = document.createElement('button');
      btn.type = 'button';
      const isSelected = this.activeTab === tab.id;
      btn.dataset.sec = tab.id;
      btn.setAttribute('aria-current', isSelected ? 'true' : 'false');
      btn.className = `guide-tab ${isSelected ? 'active' : ''}`;
      btn.textContent = tab.label;
      btn.addEventListener('click', () => {
        this.scrollToSection(tab.id);
        if (this.onTabChange) this.onTabChange(tab.id);
      });
      this.tabsEl.appendChild(btn);
    }

    this.bodyEl.innerHTML = '';

    // Printable Offline Kit Card at top of Guide
    const pdfHref = isKo ? './assets/mighty-offline-kit-ko.pdf' : './assets/mighty-offline-kit-en.pdf';
    const pdfFile = isKo ? 'mighty-offline-kit-ko.pdf' : 'mighty-offline-kit-en.pdf';
    const kitBanner = document.createElement('div');
    kitBanner.className = 'guide-print-banner';
    kitBanner.innerHTML = isKo
      ? `
        <div class="gpb-copy">
          <strong>실제 카드로 오프라인 플레이</strong>
          <span>53장 준비물, 5단계 진행, 실전 예시 라운드, 12라운드 5인 제로섬 점수판이 담긴 2페이지 흑백 인쇄 PDF입니다.</span>
        </div>
        <div class="gpb-actions">
          <a class="btn btn-gold btn-sm" href="${pdfHref}" target="_blank" rel="noopener noreferrer">${t(lang, 'btnPrintPdf')}</a>
          <a class="btn btn-secondary btn-sm" href="${pdfHref}" download="${pdfFile}">${t(lang, 'btnDownloadPdf')}</a>
        </div>
      `
      : `
        <div class="gpb-copy">
          <strong>Play Offline with a Real Deck</strong>
          <span>2-page print-friendly US Letter PDF with 53-card setup, 5-phase rules, a worked example round, and a 12-round 5-player scorecard.</span>
        </div>
        <div class="gpb-actions">
          <a class="btn btn-gold btn-sm" href="${pdfHref}" target="_blank" rel="noopener noreferrer">${t(lang, 'btnPrintPdf')}</a>
          <a class="btn btn-secondary btn-sm" href="${pdfHref}" download="${pdfFile}">${t(lang, 'btnDownloadPdf')}</a>
        </div>
      `;
    this.bodyEl.appendChild(kitBanner);

    // Render all 5 sections sequentially as one continuous readable webpage
    this.renderBasics(lang);
    this.renderPowerLab(lang);
    this.renderFlowAndScoring(lang);
    this.renderTactics(lang);
    this.renderGlossary(lang);
  }

  renderBasics(lang) {
    const isKo = lang === 'ko';
    const fc = this.getFourColor();
    const wrap = document.createElement('section');
    wrap.id = 'guide-sec-basics';
    wrap.className = 'guide-section guide-doc-section';
    wrap.innerHTML = isKo
      ? `
        <h3>마이티란 무엇인가요?</h3>
        <p>마이티는 대한민국에서 가장 널리 즐기는 <strong>5인용 트릭 테이킹 전략 카드게임</strong>입니다. 매 판 경매로 뽑힌 <strong>주공</strong>이 바닥패 3장을 정리하고 숨은 <strong>프렌드</strong>를 지목해 <strong>여당 2명 대 야당 3명</strong>으로 맞붙습니다.</p>
        <div class="guide-grid-2">
          <div class="guide-box accent-gold">
            <h4>여당 (주공 + 숨은 프렌드)</h4>
            <p>공약한 점수 카드(보통 13~17장) 이상을 확보하면 승리합니다. 지목된 카드가 나올 때까지 프렌드의 정체는 비밀입니다.</p>
          </div>
          <div class="guide-box accent-jade">
            <h4>야당 (수비 3명)</h4>
            <p>프렌드를 추리하며 협력해 여당의 공약을 저지하면 승리합니다. 여당을 9점 이하로 막으면 <strong>백런(×2)</strong> 보너스를 얻습니다.</p>
          </div>
        </div>
        <div class="guide-box accent-violet" style="margin-bottom:18px">
          <h4>다른 카드게임을 아신다면?</h4>
          <p style="margin-bottom:10px">마이티는 1970년대 한국 대학가에서 <strong>일본식 나폴레옹</strong>을 바탕으로 발전한 게임으로, 익숙한 트릭 테이킹 규칙이 결합되어 있습니다.</p>
          <ul class="guide-steps" style="margin-bottom:0">
            <li><strong>브리지 · 스페이드 · 휘스트:</strong> 무늬 따라내기, 기루다와 노기루다 경매, 기루다 빼기(탈기) 흐름이 같습니다.</li>
            <li><strong>스카트 · 쉽스헤드 · 콜에이스 유커:</strong> 경매 승자가 바닥패 3장을 정리하고 특정 카드를 불러 숨은 프렌드와 2 대 3으로 맞붙습니다.</li>
            <li><strong>500 · 유커:</strong> 기루다 에이스보다 강한 최상위 특수 카드인 마이티와 조커, 그리고 조커콜 견제 규칙이 있습니다.</li>
            <li><strong>하트 · 피노클:</strong> 트릭 수가 아니라 점수 카드 개수로 승패를 가릅니다. 각 무늬 10부터 A까지 20장만 각 1점입니다.</li>
          </ul>
        </div>
        <h3>점수 카드 20장 vs 0점 카드</h3>
        <p>일반 52장과 조커 1장을 합쳐 <strong>총 53장</strong>을 씁니다. 각 무늬의 <strong>10, J, Q, K, A</strong>만 1점씩(총 20점) 계산하며, <strong>2~9와 조커는 0점</strong>입니다.</p>
        <div class="guide-card-strip" id="guide-pts-strip"></div>
        <div class="guide-cta-bar">
          <span>직접 한 판 해보면 규칙이 가장 빨리 익혀집니다.</span>
          <button type="button" class="btn btn-gold" id="guide-launch-tut">3분 튜토리얼 시작</button>
        </div>
      `
      : `
        <h3>What Is Mighty?</h3>
        <p>Mighty is South Korea's classic <strong>5-player trick-taking card game</strong>. Each round opens with an auction to become the <strong>Declarer</strong>, who exchanges 3 kitty cards and calls a hidden <strong>Friend</strong> for a tense <strong>2 vs. 3</strong> battle.</p>
        <div class="guide-grid-2">
          <div class="guide-box accent-gold">
            <h4>Ruling Party (Declarer + Secret Friend)</h4>
            <p>Wins by capturing at least the bid (13–20 point cards). The Friend stays hidden until their called card hits the table.</p>
          </div>
          <div class="guide-box accent-jade">
            <h4>Opposition (3 Defenders)</h4>
            <p>Wins by holding the Ruling Party below their bid while deducing the hidden Friend. Holding them to 9 or fewer points scores a <strong>Back-Run (×2)</strong>.</p>
          </div>
        </div>
        <div class="guide-box accent-violet" style="margin-bottom:18px">
          <h4>If You Know Other Card Games</h4>
          <p style="margin-bottom:10px">Born on 1970s Korean university campuses from <strong>Japanese Napoleon</strong>, Mighty blends mechanics from several classic trick-takers:</p>
          <ul class="guide-steps" style="margin-bottom:0">
            <li><strong>Bridge, Spades, or Whist:</strong> Core follow-suit trick-taking, trump suit (Giruda) and No-Trump bidding, and drawing enemy trumps.</li>
            <li><strong>Call-Ace Euchre, Sheepshead, or Skat:</strong> 5-player 2 vs. 3 play where the auction winner buries 3 kitty cards and recruits a hidden partner by naming a card.</li>
            <li><strong>500 or Euchre:</strong> Super-trump cards ranked above the trump Ace (Mighty and Joker), balanced by the Joker Call counter.</li>
            <li><strong>Hearts or Pinochle:</strong> Point-trick scoring instead of counting tricks: only the twenty 10–A cards score 1 point each.</li>
          </ul>
        </div>
        <h3>20 Point Cards vs. Zero-Point Cards</h3>
        <p>Mighty uses <strong>53 cards</strong> (52 standard plus 1 Joker). Only <strong>10, J, Q, K, and A</strong> of each suit score 1 point each (20 total). Cards <strong>2–9 and the Joker score 0 points</strong>.</p>
        <div class="guide-card-strip" id="guide-pts-strip"></div>
        <div class="guide-cta-bar">
          <span>Fastest way to learn: play one curated 3-minute practice hand.</span>
          <button type="button" class="btn btn-gold" id="guide-launch-tut">Start 3-Min Tutorial</button>
        </div>
      `;

    this.bodyEl.appendChild(wrap);
    const strip = wrap.querySelector('#guide-pts-strip');
    // Show 10, J, Q, K, A of Spades (1 pt each) + divider + 9♥ and Joker (0 pts)
    const sampleCards = [
      { id: 8, note: isKo ? '1점' : '1 pt' },
      { id: 9, note: isKo ? '1점' : '1 pt' },
      { id: 10, note: isKo ? '1점' : '1 pt' },
      { id: 11, note: isKo ? '1점' : '1 pt' },
      { id: 12, note: isKo ? '1점' : '1 pt' },
      { id: 2 * 13 + 7, note: isKo ? '0점' : '0 pts' },
      { id: JOKER_ID, note: isKo ? '0점!' : '0 pts!' },
    ];
    for (const sc of sampleCards) {
      const col = document.createElement('div');
      col.className = 'guide-card-col';
      col.appendChild(
        createCardElement(sc.id, {
          giruda: SUIT_HEARTS,
          showBadges: false,
          fourColor: fc,
          lang,
          size: 'guide',
        })
      );
      const cap = document.createElement('span');
      cap.className = `guide-card-cap ${isPointCard(sc.id) ? 'cap-gold' : 'cap-muted'}`;
      cap.textContent = sc.note;
      col.appendChild(cap);
      strip.appendChild(col);
    }

    wrap.querySelector('#guide-launch-tut')?.addEventListener('click', () => {
      this.close();
      this.onStartTutorial();
    });
  }

  renderPowerLab(lang) {
    const wrap = document.createElement('section');
    wrap.id = 'guide-sec-power';
    wrap.className = 'guide-section guide-doc-section';
    this.bodyEl.appendChild(wrap);
    this.populatePowerLab(wrap, lang);
  }

  populatePowerLab(wrap, lang) {
    const isKo = lang === 'ko';
    const fc = this.getFourColor();
    const g = this.simGiruda;
    const mighty = getMightyCard(g);
    const jokerCall = getJokerCallCard(g);

    wrap.innerHTML = `
      <h3>${isKo ? '기루다 서열 시뮬레이터' : 'Giruda Power Simulator'}</h3>
      <p>${
        isKo
          ? '기루다를 눌러 카드 서열 변화를 확인하세요. 스페이드 기루다에서는 마이티가 ♦A로, 클로버 기루다에서는 조커콜이 ♠3으로 바뀝니다.'
          : 'Select any Giruda below to see Mighty, Joker Call, and the winning order update live.'
      }</p>
      <div class="sim-suit-bar" id="sim-suit-bar"></div>
      <div class="power-ladder" id="power-ladder"></div>
      <div class="guide-grid-2" style="margin-top:16px">
        <div class="guide-box accent-crimson">
          <h4>${isKo ? '조커콜 규칙' : 'Joker Call'}</h4>
          <p>${
            isKo
              ? '2~9트릭에 조커콜 카드(기본 ♣3, 클로버 기루다 시 ♠3)로 <strong>선공</strong>하며 발동하면, 조커 보유자는 <strong>힘이 0인 조커를 반드시 내야 합니다.</strong> 단, 마이티가 있다면 마이티로 피할 수 있습니다.'
              : 'Lead the Joker Call card (♣3 normally, or ♠3 in Clubs) on <strong>Tricks 2–9</strong> and activate it to force out the Joker with <strong>0 power</strong>. Only Mighty can bypass this call.'
          }</p>
        </div>
        <div class="guide-box accent-violet">
          <h4>${isKo ? '조커와 초구, 막구 규칙' : 'Joker, First Trick & Last Trick'}</h4>
          <p>${
            isKo
              ? '조커는 무늬를 무시하고 낼 수 있고, 선공할 때 원하는 무늬를 지정합니다. 단 <strong>1트릭(초구)과 10트릭(막구)에는 힘이 0</strong>입니다. 주공은 1트릭에 기루다로 선공할 수 없습니다.'
              : 'The Joker ignores follow-suit rules and chooses the led suit when led. However, it has <strong>0 power on Tricks 1 and 10</strong>, and Declarer cannot lead Giruda on Trick 1.'
          }</p>
        </div>
      </div>
    `;

    const bar = wrap.querySelector('#sim-suit-bar');
    for (let s = 0; s <= SUIT_NO_TRUMP; s++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `sim-suit-btn ${g === s ? 'active' : ''}`;
      btn.textContent = `${SUIT_SYMBOLS[s]} ${SUIT_NAMES[lang]?.[s] ?? SUIT_NAMES.en[s]}`;
      btn.addEventListener('click', () => {
        this.simGiruda = s;
        this.populatePowerLab(wrap, lang);
      });
      bar.appendChild(btn);
    }

    const ladder = wrap.querySelector('#power-ladder');
    const trumpSample = g === SUIT_NO_TRUMP ? null : g * 13 + 12; // Giruda A
    const leadSuit = g === SUIT_HEARTS ? SUIT_DIAMONDS : SUIT_HEARTS;
    const leadSample = leadSuit * 13 + 11; // Lead suit K

    const steps = [
      {
        rank: '#1',
        card: mighty,
        title: isKo ? '마이티 (절대 최강)' : 'Mighty (Unbeatable)',
        desc:
          g === SUIT_SPADES
            ? isKo
              ? '♠ 기루다 → ♦A로 변경!'
              : '♠ Giruda → shifts to ♦A!'
            : isKo
            ? '언제든 무조건 승리'
            : 'Wins any trick unconditionally',
      },
      {
        rank: '#2',
        card: JOKER_ID,
        title: isKo ? '조커 (2~9트릭 최강)' : 'Joker (Tricks 2–9)',
        desc: isKo ? '마이티 외 승리 (초구, 막구, 조커콜 제외)' : 'Beats all except Mighty (Tricks 2–9)',
      },
    ];
    if (trumpSample !== null) {
      steps.push({
        rank: '#3',
        card: trumpSample,
        title: isKo ? `기루다 (${SUIT_SYMBOLS[g]} A~2)` : `Giruda (${SUIT_SYMBOLS[g]} A–2)`,
        desc: isKo ? '모든 일반 무늬를 이김' : 'Beats every non-trump suit',
      });
    }
    steps.push({
      rank: trumpSample !== null ? '#4' : '#3',
      card: leadSample,
      title: isKo ? '선공 무늬 (A~2)' : 'Lead Suit (A–2)',
      desc: isKo ? '따라 내야 하는 기본 무늬' : 'Must follow if holding this suit',
    });
    steps.push({
      rank: `<svg class="px-svg" viewBox="0 0 10 12" width="10" height="12" shape-rendering="crispEdges" aria-hidden="true"><rect x="5" y="0" width="3" height="1" fill="currentColor"/><rect x="4" y="1" width="3" height="1" fill="currentColor"/><rect x="3" y="2" width="3" height="1" fill="currentColor"/><rect x="2" y="3" width="3" height="1" fill="currentColor"/><rect x="1" y="4" width="3" height="1" fill="currentColor"/><rect x="1" y="5" width="8" height="2" fill="currentColor"/><rect x="5" y="7" width="3" height="1" fill="currentColor"/><rect x="4" y="8" width="3" height="1" fill="currentColor"/><rect x="3" y="9" width="3" height="1" fill="currentColor"/><rect x="2" y="10" width="3" height="1" fill="currentColor"/><rect x="2" y="11" width="2" height="1" fill="currentColor"/></svg>`,
      card: jokerCall,
      title: isKo ? '조커콜 (선공 전용)' : 'Joker Call (Lead Only)',
      desc:
        g === SUIT_CLUBS
          ? isKo
            ? '♣ 기루다 → ♠3으로 변경!'
            : '♣ Giruda → shifts to ♠3!'
          : isKo
          ? '2~9트릭 선공 시 조커 저격'
          : 'Hunts Joker when led on Tricks 2–9',
    });

    for (const st of steps) {
      const item = document.createElement('div');
      item.className = 'ladder-item';
      item.innerHTML = `<span class="ladder-rank">${st.rank}</span>`;
      item.appendChild(
        createCardElement(st.card, {
          giruda: g,
          trickNumber: 5,
          showBadges: true,
          fourColor: fc,
          lang,
          size: 'guide',
        })
      );
      const meta = document.createElement('div');
      meta.className = 'ladder-meta';
      meta.innerHTML = `<strong>${st.title}</strong><span>${st.desc}</span>`;
      item.appendChild(meta);
      ladder.appendChild(item);
    }
  }

  renderFlowAndScoring(lang) {
    const isKo = lang === 'ko';
    const wrap = document.createElement('section');
    wrap.id = 'guide-sec-flow';
    wrap.className = 'guide-section guide-doc-section';
    wrap.innerHTML = isKo
      ? `
        <h3>한 라운드 진행 순서</h3>
        <ol class="guide-steps">
          <li><strong>분배와 딜 미스:</strong> 5명에게 10장씩 나누고 3장은 바닥패로 둡니다. 조커가 없고 ♠A 제외 점수 카드가 1장 이하라면 <em>딜 미스</em>로 다시 나눌 수 있습니다.</li>
          <li><strong>주공 경매:</strong> 기루다 최소 13점, 노기루다 최소 12점부터 경쟁합니다. 서열은 <code>12 NT &lt; 13 무늬 &lt; 13 NT &lt; 14 무늬 …</code> 순이며, 한 번 패스하면 경매에서 빠집니다.</li>
          <li><strong>바닥패 교환과 기루다 변경:</strong> 주공이 바닥패 3장을 흡수한 뒤 3장을 비공개로 버립니다. <strong>버린 점수 카드도 여당 점수로 들어갑니다.</strong> 다른 무늬로 기루다를 바꾸면 공약이 +2(노기루다는 +1) 올라갑니다.</li>
          <li><strong>프렌드 지목:</strong> 주공이 특정 카드(보통 마이티, 조커, 기루다 A), 초구 프렌드, 또는 노프렌드(1 대 4, ×2)를 선언합니다.</li>
          <li><strong>10트릭 플레이와 정산:</strong> 주공이 초구(기루다 선공 불가)를 내며 시작합니다. 매 트릭 승자가 다음 선공을 잡고, 10트릭 후 제로섬으로 점수를 정산합니다. 설정에서 클럽 하우스 룰(<strong>최소 공약 14</strong>, <strong>초구 마이티 금지</strong>)도 켜고 끌 수 있습니다.</li>
        </ol>
        <h3>제로섬 점수 공식</h3>
        <div class="guide-grid-2">
          <div class="guide-box accent-gold">
            <h4>여당 승리 (획득 ≥ 공약)</h4>
            <p>기본 단위 = <code>(획득 − 공약) + 2×(공약 − 기준) + 1</code> (기준: 기루다 13, 노기루다 12)<br/>배수: <strong>런(20점) ×2</strong>, <strong>노기루다 ×2</strong>, <strong>노프렌드 ×2</strong>.<br/>분배: 주공 +2배, 프렌드 +1배, 야당 각 −1배 (단독 시 주공 +4배).</p>
          </div>
          <div class="guide-box accent-jade">
            <h4>야당 승리 (획득 &lt; 공약)</h4>
            <p>기본 단위 = <code>공약 − 획득</code><br/>배수: <strong>백런(9점 이하) ×2</strong>, <strong>노기루다 ×2</strong>, <strong>노프렌드 ×2</strong>.<br/>분배: 야당 각 +1배, 주공 −2배, 프렌드 −1배 (단독 시 주공 −4배).</p>
          </div>
        </div>
      `
      : `
        <h3>Round Flow</h3>
        <ol class="guide-steps">
          <li><strong>Deal & Deal Miss:</strong> Deal 10 cards per player and 3 face-down to the Kitty. Holding no Joker and at most 1 non-♠A point card qualifies for a <em>Deal Miss</em> redeal.</li>
          <li><strong>Auction:</strong> Bid a Giruda suit (min 13) or No-Giruda (min 12). Bids ascend strictly: <code>12 NT &lt; 13 suited &lt; 13 NT &lt; 14 suited …</code>. Passing exits the auction.</li>
          <li><strong>Kitty Exchange & Giruda Switch:</strong> Declarer takes the 3 Kitty cards and buries 3 face-down. <strong>Buried point cards count for Declarer.</strong> Switching to another suit adds +2 to the bid (+1 to switch to No-Giruda).</li>
          <li><strong>Call a Friend:</strong> Name a card (usually Mighty, Joker, or Giruda Ace), Trick 1 Winner, or No Friend (solo 1 vs. 4 for ×2).</li>
          <li><strong>10 Tricks & Zero-Sum Scoring:</strong> Declarer leads Trick 1 without Giruda. Each trick winner leads next, and zero-sum scores settle after Trick 10. Optional club house rules (<strong>14-Min Bid</strong> and <strong>No Trick 1 Mighty</strong>) are available in Settings.</li>
        </ol>
        <h3>Zero-Sum Scoring</h3>
        <div class="guide-grid-2">
          <div class="guide-box accent-gold">
            <h4>Ruling Party Wins (Captured ≥ Bid)</h4>
            <p>Base = <code>(Captured − Bid) + 2×(Bid − Min) + 1</code> (Min: 13 suited, 12 NT)<br/>Multipliers: <strong>Run (20 pts) ×2</strong>, <strong>No-Giruda ×2</strong>, <strong>No-Friend ×2</strong>.<br/>Payout: Declarer +2u, Friend +1u, each defender −1u (Solo: Declarer +4u).</p>
          </div>
          <div class="guide-box accent-jade">
            <h4>Opposition Wins (Captured &lt; Bid)</h4>
            <p>Base = <code>Bid − Captured</code><br/>Multipliers: <strong>Back-Run (≤9 pts) ×2</strong>, <strong>No-Giruda ×2</strong>, <strong>No-Friend ×2</strong>.<br/>Payout: Each defender +1u, Declarer −2u, Friend −1u (Solo: Declarer −4u).</p>
          </div>
        </div>
      `;
    this.bodyEl.appendChild(wrap);
  }

  renderTactics(lang) {
    const isKo = lang === 'ko';
    const wrap = document.createElement('section');
    wrap.id = 'guide-sec-tactics';
    wrap.className = 'guide-section guide-doc-section';
    wrap.innerHTML = isKo
      ? `
        <h3>승률을 높이는 5가지 실전 전략</h3>
        <div class="tactics-list">
          <div class="tactic-card">
            <h4>1. 바닥패에 약한 10, J, Q를 묻고 무늬를 비우세요</h4>
            <p>바닥에 버린 점수 카드도 주공 점수로 들어갑니다. 보조 무늬의 10, J, Q를 버리면 점수를 안전하게 확보하면서 그 무늬를 비워 기루다로 제압할 수 있습니다.</p>
          </div>
          <div class="tactic-card">
            <h4>2. 초간을 경계하고, 2트릭부터 기루다를 뽑으세요 (탈기)</h4>
            <p>초구에는 주공이 기루다를 못 내지만 무늬가 빈 야당은 첫 턴부터 기루다로 제압(초간)할 수 있습니다. 2트릭부터 높은 기루다(A, K)로 야당 기루다를 소진시키면 다른 무늬 A와 K가 안전하게 통과합니다.</p>
          </div>
          <div class="tactic-card">
            <h4>3. 아군이 이기는 트릭에는 점수를 몰아주세요</h4>
            <p>아군이 마이티나 조커, 최상위 카드로 트릭을 확보했다면 지켜내기 어려운 10, J, Q를 과감히 넘겨주세요. 상대가 이기는 트릭에는 2~9만 버립니다.</p>
          </div>
          <div class="tactic-card">
            <h4>4. 조커는 중반(3~8트릭)에 쓰고, 조커콜은 초반에 노리세요</h4>
            <p>조커를 막구(10트릭)까지 아끼면 힘이 0이 됩니다. 야당이 조커콜(♣3 또는 ♠3)을 잡았다면 2~5트릭 선공 기회에 바로 발동해 조커를 저격하세요.</p>
          </div>
          <div class="tactic-card">
            <h4>5. 숨은 프렌드의 공개 타이밍</h4>
            <p>점수 없는 트릭에 일찍 정체를 드러내기보다, 주공이 이기는 트릭에 슬쩍 점수를 얹다가 3~4점이 걸린 승부처에 마이티나 프렌드 카드를 터뜨리세요.</p>
          </div>
        </div>
      `
      : `
        <h3>Five Core Tactics</h3>
        <div class="tactics-list">
          <div class="tactic-card">
            <h4>1. Bury Vulnerable 10s, Js, and Qs in the Kitty</h4>
            <p>Buried point cards count for Declarer. Discarding unprotected off-suit 10s, Js, or Qs banks safe points and opens a short-suit void for ruffing.</p>
          </div>
          <div class="tactic-card">
            <h4>2. Watch for Trick 1 Ruffs, Then Draw Trumps on Trick 2</h4>
            <p>Declarer cannot lead Giruda on Trick 1, yet void defenders can ruff immediately. Lead high Giruda (A, K) starting on Trick 2 to strip enemy trumps so your side-suit Aces and Kings cash cleanly.</p>
          </div>
          <div class="tactic-card">
            <h4>3. Feed Winning Allies, Starve Opponents</h4>
            <p>When your ally holds Mighty, Joker, or the winning card securely, dump vulnerable 10, J, or Q point cards into their trick. When enemies win, discard low 2–9 cards.</p>
          </div>
          <div class="tactic-card">
            <h4>4. Spend Your Joker Mid-Hand, Hunt Early with Joker Call</h4>
            <p>Never trap your Joker until Trick 10 where it has 0 power. When defending with Joker Call (♣3 or ♠3), lead it on Tricks 2–5 to snipe the Joker before it scores.</p>
          </div>
          <div class="tactic-card">
            <h4>5. Time Your Secret Friend Reveal</h4>
            <p>Stay hidden on low-value tricks while feeding points to Declarer. Reveal your called card or Mighty on a 3–4 point trick to swing momentum.</p>
          </div>
        </div>
      `;
    this.bodyEl.appendChild(wrap);
  }

  renderGlossary(lang) {
    const isKo = lang === 'ko';
    const rows = [
      ['Giruda', '기루다', isKo ? '경매로 정해진 으뜸 무늬(트럼프)' : 'Trump suit chosen by the Declarer'],
      ['No-Giruda (NT)', '노기루다', isKo ? '기루다 없이 진행 (점수 ×2, 최소 공약 12)' : 'No trump suit (×2 score, min bid 12)'],
      ['Declarer', '주공', isKo ? '경매 승리자, 바닥패 교환 및 프렌드 지목' : 'Auction winner who exchanges Kitty & picks Friend'],
      ['Friend', '프렌드', isKo ? '주공이 지목한 숨은 팀원' : 'Secret partner chosen by Declarer'],
      ['Ruling Party', '여당', isKo ? '주공 + 프렌드 (공격 팀)' : 'Declarer + Friend (2-player attacking team)'],
      ['Opposition', '야당', isKo ? '나머지 3명의 수비 팀' : 'The 3 defending players'],
      ['Kitty', '바닥패', isKo ? '중앙 3장, 주공이 흡수 후 3장 버림 (점수 포함)' : '3 center cards exchanged by Declarer (buried pts count)'],
      ['Mighty', '마이티', isKo ? '절대 최강 카드 (기본 ♠A, ♠ 기루다 시 ♦A)' : 'Supreme card (♠A normally, ♦A when ♠ is Giruda)'],
      ['Joker Call', '조커콜', isKo ? '2~9트릭 선공 시 조커 강제 소환·무력화 (♣3 / ♠3)' : 'Forces out Joker with 0 power when led Tricks 2–9 (♣3 / ♠3)'],
      ['First Trick', '초구', isKo ? '1트릭. 주공 기루다 선공 불가, 조커 힘 없음' : 'Trick 1: no Giruda lead for Declarer; Joker has 0 power'],
      ['Ruff', '러프 / 간 (기루다 제압)', isKo ? '선공 무늬가 없을 때 기루다로 트릭을 따는 수' : 'Playing Giruda when void in the led suit'],
      ['Run / Back-Run', '런 / 백런', isKo ? '여당 20점 완승(×2) / 여당 9점 이하 패배(×2)' : '20-pt sweep by Ruling (×2) / ≤9 pts held by Opp (×2)'],
      ['Deal Miss', '딜 미스', isKo ? '조커 없고 ♠A 제외 점수패 1장 이하일 때 재분배' : 'Redeal when holding no Joker and ≤1 non-♠A point card'],
    ];
    const wrap = document.createElement('section');
    wrap.id = 'guide-sec-glossary';
    wrap.className = 'guide-section guide-doc-section';
    wrap.innerHTML = `
      <h3>${isKo ? '마이티 영한 핵심 용어 사전' : 'English ↔ Korean Mighty Glossary'}</h3>
      <table class="glossary-table">
        <thead>
          <tr>
            <th>English</th>
            <th>한국어</th>
            <th>${isKo ? '의미' : 'Meaning'}</th>
          </tr>
        </thead>
        <tbody>
          ${rows
            .map(
              ([en, ko, desc]) =>
                `<tr><td><strong>${en}</strong></td><td>${ko}</td><td>${desc}</td></tr>`
            )
            .join('')}
        </tbody>
      </table>
    `;
    this.bodyEl.appendChild(wrap);
  }
}

/**
 * Render the optional Card Memory Tracker drawer (played cards vs in-hand vs unseen).
 */
export function renderCardTracker(containerEl, state, lang, fourColor) {
  if (!state) return;
  const played = new Set();
  for (const tr of state.completedTricks || []) {
    for (const pl of tr.plays || []) played.add(pl.card);
  }
  for (const pl of state.currentTrick || []) played.add(pl.card);

  const myHand = new Set(state.hands?.[0] || []);
  const myBuried = state.declarer === 0 ? new Set(state.discardedKitty || []) : new Set();

  let remainingPts = 0;
  for (let c = 0; c < 52; c++) {
    if (isPointCard(c) && !played.has(c) && !myBuried.has(c)) remainingPts++;
  }
  let remainingTrumps = 0;
  if (state.giruda >= 0 && state.giruda <= 3) {
    const mighty = getMightyCard(state.giruda);
    for (let r = 0; r < 13; r++) {
      const c = state.giruda * 13 + r;
      if (c !== mighty && !played.has(c) && !myBuried.has(c)) remainingTrumps++;
    }
  }

  const mighty = getMightyCard(state.giruda);
  const jokerCall = getJokerCallCard(state.giruda);

  const trumpLine =
    state.giruda >= 0 && state.giruda <= 3
      ? `<span class="tracker-stat">${t(lang, 'trackerRemainingTrumps', { suit: state.giruda, n: remainingTrumps })}</span>`
      : '';

  const suitsHtml = [SUIT_SPADES, SUIT_HEARTS, SUIT_CLUBS, SUIT_DIAMONDS]
    .map((s) => {
      const chips = [];
      for (let r = 12; r >= 0; r--) {
        const c = s * 13 + r;
        const isPlayed = played.has(c);
        const isMine = myHand.has(c);
        const isKitty = myBuried.has(c);
        const isM = c === mighty;
        const isJC = c === jokerCall;
        const pt = isPointCard(c);
        const cls = [
          't-chip',
          isPlayed ? 'is-played' : '',
          isMine ? 'is-mine' : '',
          isKitty ? 'is-kitty' : '',
          pt ? 'is-pt' : '',
          isM ? 'is-mighty' : '',
          isJC ? 'is-jcall' : '',
        ]
          .filter(Boolean)
          .join(' ');
        chips.push(`<span class="${cls}">${RANK_LABELS[r]}</span>`);
      }
      const suitCls = fourColor
        ? ['s-spade', 's-diamond-4c', 's-heart', 's-club-4c'][s]
        : ['s-spade', 's-diamond', 's-heart', 's-club'][s];
      const girudaMark = state.giruda === s ? `<em class="tracker-g-tag">G</em>` : '';
      return `
        <div class="tracker-row">
          <span class="tracker-suit ${suitCls}">${SUIT_SYMBOLS[s]}${girudaMark}</span>
          <div class="tracker-chips">${chips.join('')}</div>
        </div>
      `;
    })
    .join('');

  const jokerCls = [
    't-chip t-joker',
    played.has(JOKER_ID) ? 'is-played' : '',
    myHand.has(JOKER_ID) ? 'is-mine' : '',
    myBuried.has(JOKER_ID) ? 'is-kitty' : '',
  ]
    .filter(Boolean)
    .join(' ');

  containerEl.innerHTML = `
    <div class="tracker-head">
      <div>
        <h4>${t(lang, 'trackerTitle')}</h4>
        <p>${t(lang, myBuried.size > 0 ? 'trackerSubKitty' : 'trackerSub')}</p>
      </div>
      <div class="tracker-stats">
        <span class="tracker-stat">${t(lang, 'trackerRemainingPts', { n: remainingPts })}</span>
        ${trumpLine}
      </div>
    </div>
    <div class="tracker-grid">
      ${suitsHtml}
      <div class="tracker-row">
        <span class="tracker-suit s-joker">★</span>
        <div class="tracker-chips"><span class="${jokerCls}">JOKER</span></div>
      </div>
    </div>
  `;
}
