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
} from './cards-svg.js';
import { SUIT_NAMES, t } from '../i18n.js';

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
  constructor(modalEl, bodyEl, tabsEl, { getLang, getFourColor, onStartTutorial }) {
    this.modalEl = modalEl;
    this.bodyEl = bodyEl;
    this.tabsEl = tabsEl;
    this.getLang = getLang;
    this.getFourColor = getFourColor;
    this.onStartTutorial = onStartTutorial;
    this.activeTab = 'basics';
    this.simGiruda = SUIT_HEARTS;
  }

  open(tab = 'basics') {
    this.activeTab = tab;
    this.render();
    this.modalEl.classList.add('open');
  }

  close() {
    this.modalEl.classList.remove('open');
  }

  isOpen() {
    return this.modalEl.classList.contains('open');
  }

  render() {
    const lang = this.getLang();
    const tabs = GUIDE_TABS[lang] || GUIDE_TABS.en;

    this.tabsEl.innerHTML = '';
    for (const tab of tabs) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `guide-tab ${this.activeTab === tab.id ? 'active' : ''}`;
      btn.textContent = tab.label;
      btn.addEventListener('click', () => {
        this.activeTab = tab.id;
        this.render();
      });
      this.tabsEl.appendChild(btn);
    }

    this.bodyEl.innerHTML = '';
    switch (this.activeTab) {
      case 'basics':
        this.renderBasics(lang);
        break;
      case 'power':
        this.renderPowerLab(lang);
        break;
      case 'flow':
        this.renderFlowAndScoring(lang);
        break;
      case 'tactics':
        this.renderTactics(lang);
        break;
      case 'glossary':
        this.renderGlossary(lang);
        break;
    }
  }

  renderBasics(lang) {
    const isKo = lang === 'ko';
    const fc = this.getFourColor();
    const wrap = document.createElement('div');
    wrap.className = 'guide-section';
    wrap.innerHTML = isKo
      ? `
        <h3>마이티란 무엇인가요?</h3>
        <p>마이티(Mighty)는 대한민국 대학가에서 탄생해 가장 사랑받는 <strong>5인용 트릭 테이킹 전략 카드게임</strong>입니다. 매 판 경매로 뽑힌 <strong>주공(Declarer)</strong>이 몰래 <strong>프렌드(Friend)</strong> 한 명을 지목해 <strong>여당 2명 대 야당 3명</strong>의 숨 막히는 심리전을 펼칩니다.</p>
        <div class="guide-grid-2">
          <div class="guide-box accent-gold">
            <h4>여당 (2명: 주공 + 숨은 프렌드)</h4>
            <p>주공이 공약한 개수(보통 13~17장) 이상의 점수 카드를 확보하면 승리합니다. 프렌드는 지목된 카드를 내기 전까지 정체가 비공개입니다.</p>
          </div>
          <div class="guide-box accent-jade">
            <h4>야당 (3명: 수비 팀)</h4>
            <p>누가 프렌드인지 추리하며 협력해 여당이 공약을 채우지 못하게 막으면 승리합니다. 여당을 9점 이하로 묶으면 <strong>백런(×2)</strong> 보너스를 얻습니다.</p>
          </div>
        </div>
        <h3>점수 카드 20장 vs 0점 카드</h3>
        <p>덱은 일반 52장 + 조커 1장 = <strong>총 53장</strong>입니다. 오직 각 무늬의 <strong>10, J, Q, K, A</strong>만 1점씩(총 20점) 계산됩니다. <strong>2~9와 조커는 0점</strong>입니다!</p>
        <div class="guide-card-strip" id="guide-pts-strip"></div>
        <div class="guide-cta-bar">
          <span>글로 읽는 것보다 한 판 직접 해보는 게 가장 빠릅니다.</span>
          <button type="button" class="btn btn-gold" id="guide-launch-tut">3분 인터랙티브 튜토리얼 시작</button>
        </div>
      `
      : `
        <h3>What Is Mighty?</h3>
        <p>Mighty (마이티) is South Korea's iconic <strong>5-player trick-taking card game</strong>. Each hand starts with an auction to become the <strong>Declarer</strong>, who absorbs a 3-card Kitty and secretly names a <strong>Friend</strong>—creating a hidden <strong>2 vs. 3</strong> battle of deduction and card play.</p>
        <div class="guide-grid-2">
          <div class="guide-box accent-gold">
            <h4>Ruling Party (2 Players: Declarer + Secret Friend)</h4>
            <p>Wins by capturing at least the Declarer's bid (13–20 point cards). The Friend stays hidden until their called card hits the table.</p>
          </div>
          <div class="guide-box accent-jade">
            <h4>Opposition (3 Defenders)</h4>
            <p>Wins by holding the Ruling Party below their bid while deducing who the hidden Friend is. Holding them to 9 or fewer points scores a <strong>Back-Run (×2)</strong>.</p>
          </div>
        </div>
        <h3>The 20 Point Cards vs. Zero-Point Cards</h3>
        <p>Mighty uses <strong>53 cards</strong> (52 standard + 1 Joker). Only <strong>10, J, Q, K, and A</strong> of each suit are worth 1 point each (20 total). Cards <strong>2–9 and the Joker are worth 0 points</strong>.</p>
        <div class="guide-card-strip" id="guide-pts-strip"></div>
        <div class="guide-cta-bar">
          <span>Fastest way to learn? Play our curated 3-minute interactive practice hand.</span>
          <button type="button" class="btn btn-gold" id="guide-launch-tut">Launch 3-Min Tutorial</button>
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
    const isKo = lang === 'ko';
    const fc = this.getFourColor();
    const g = this.simGiruda;
    const mighty = getMightyCard(g);
    const jokerCall = getJokerCallCard(g);

    const wrap = document.createElement('div');
    wrap.className = 'guide-section';
    wrap.innerHTML = `
      <h3>${isKo ? '인터랙티브 기루다 서열 시뮬레이터' : 'Interactive Giruda Power Simulator'}</h3>
      <p>${
        isKo
          ? '아래에서 기루다(으뜸 무늬)를 눌러 보세요. 스페이드가 기루다면 마이티가 ♦A로, 클로버가 기루다면 조커콜이 ♠3으로 자동 변경됩니다!'
          : 'Click any Giruda (trump suit) below to watch the active Mighty card, Joker Call card, and full winning hierarchy shift live.'
      }</p>
      <div class="sim-suit-bar" id="sim-suit-bar"></div>
      <div class="power-ladder" id="power-ladder"></div>
      <div class="guide-grid-2" style="margin-top:16px">
        <div class="guide-box accent-crimson">
          <h4>${isKo ? '조커콜 (Joker Call)' : 'Joker Call (The Joker Hunter)'}</h4>
          <p>${
            isKo
              ? '2~9턴에 조커콜 카드(기본 ♣3, 클로버 기루다 시 ♠3)로 <strong>선공</strong>하며 조커콜을 선언하면, 조커 보유자는 <strong>반드시 조커를 내야 하며 조커의 힘이 0</strong>이 됩니다. (단, 마이티를 함께 들고 있다면 마이티로 피할 수 있습니다!)'
              : 'When led on <strong>Tricks 2–9</strong> (default ♣3, or ♠3 when Clubs is Giruda) and activated, the Joker holder <strong>must play the Joker with 0 power</strong>—unless they play Mighty instead.'
          }</p>
        </div>
        <div class="guide-box accent-violet">
          <h4>${isKo ? '조커 & 초구·막구 특별 규칙' : 'Joker & First/Last Trick Rules'}</h4>
          <p>${
            isKo
              ? '조커는 언제든 무늬를 무시하고 낼 수 있고, 선공 시 원하는 무늬를 지정합니다. 단 <strong>1턴(초구)과 10턴(막구)에는 조커의 힘이 없습니다.</strong> 또한 주공은 1턴에 기루다로 선공할 수 없습니다.'
              : 'The Joker ignores follow-suit rules and declares any follow-suit when led. However, the Joker has <strong>0 power on Trick 1 and Trick 10</strong>. Also, Declarer cannot lead Giruda on Trick 1.'
          }</p>
        </div>
      </div>
    `;
    this.bodyEl.appendChild(wrap);

    const bar = wrap.querySelector('#sim-suit-bar');
    for (let s = 0; s <= SUIT_NO_TRUMP; s++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `sim-suit-btn ${g === s ? 'active' : ''}`;
      btn.textContent = `${SUIT_SYMBOLS[s]} ${SUIT_NAMES[lang]?.[s] ?? SUIT_NAMES.en[s]}`;
      btn.addEventListener('click', () => {
        this.simGiruda = s;
        this.render();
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
        title: isKo ? '조커 (2~9턴 최강)' : 'Joker (Tricks 2–9)',
        desc: isKo ? '마이티 제외 승리 (초·막구·콜 제외)' : 'Beats all except Mighty (Tricks 2–9)',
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
          ? '2~9턴 선공 시 조커 사냥'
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
    const wrap = document.createElement('div');
    wrap.className = 'guide-section';
    wrap.innerHTML = isKo
      ? `
        <h3>한 라운드 진행 순서</h3>
        <ol class="guide-steps">
          <li><strong>분배 & 딜 미스:</strong> 5명에게 10장씩 나누고 3장은 바닥패로 둡니다. 조커가 없고 ♠A 제외 점수 카드가 1장 이하라면 <em>딜 미스</em>로 재분배를 요구할 수 있습니다.</li>
          <li><strong>공약 경매(비딩):</strong> 기루다 최소 13장, 노기루다 최소 12장부터 경쟁합니다. 서열은 <code>12 NT &lt; 13 무늬 &lt; 13 NT &lt; 14 무늬 …</code> 순이며, 한 번 패스하면 해당 경매에 다시 참여할 수 없습니다.</li>
          <li><strong>바닥패 교환 & 기루다 변경:</strong> 최고 공약자(주공)가 바닥패 3장을 가져가 13장 중 3장을 비공개로 버립니다. <strong>버린 점수 카드도 여당 점수로 합산됩니다!</strong> 바닥패를 본 뒤 다른 무늬로 기루다를 바꾸려면 공약을 +2(노기루다는 +1) 올려야 합니다.</li>
          <li><strong>프렌드 지목:</strong> 주공이 특정 카드(보통 마이티·조커·기루다 A), 초구 프렌드(1턴 승자), 또는 노프렌드(1대4, ×2)를 선언합니다.</li>
          <li><strong>10턴 플레이 & 정산:</strong> 주공이 초구(기루다 선공 금지)를 내며 시작하고, 매 턴 승자가 다음 선공을 잡습니다. 10턴 후 제로섬 점수를 정산합니다.</li>
        </ol>
        <h3>제로섬 점수 계산 공식</h3>
        <div class="guide-grid-2">
          <div class="guide-box accent-gold">
            <h4>여당 승리 (획득 점수 ≥ 공약)</h4>
            <p>기본 단위 = <code>(획득 − 공약) + 2×(공약 − 기준) + 1</code><br/>배수: <strong>런(20점) ×2</strong>, <strong>노기루다 ×2</strong>, <strong>노프렌드 ×2</strong>.<br/>분배: 주공 +2배, 프렌드 +1배, 야당 각 −1배 (단독 시 주공 +4배).</p>
          </div>
          <div class="guide-box accent-jade">
            <h4>야당 승리 (획득 점수 &lt; 공약)</h4>
            <p>기본 단위 = <code>공약 − 획득</code><br/>배수: <strong>백런(여당 9점 이하) ×2</strong>, <strong>노기루다 ×2</strong>, <strong>노프렌드 ×2</strong>.<br/>분배: 야당 각 +1배, 주공 −2배, 프렌드 −1배 (단독 시 주공 −4배).</p>
          </div>
        </div>
      `
      : `
        <h3>Round Flow Step by Step</h3>
        <ol class="guide-steps">
          <li><strong>Deal & Deal Miss:</strong> Deal 10 cards to each player and 3 face-down to the Kitty. Holding no Joker and at most 1 point card (excluding ♠A) lets you call <em>Deal Miss</em> for a redeal.</li>
          <li><strong>Election Auction:</strong> Bid a Giruda suit (min 13) or No-Giruda (min 12). Bids strictly ascend: <code>12 NT &lt; 13 suited &lt; 13 NT &lt; 14 suited …</code>. Once you pass, you are out for this auction.</li>
          <li><strong>Kitty Exchange & Giruda Switch:</strong> The Declarer absorbs the 3 Kitty cards and buries any 3 cards face-down. <strong>Buried point cards count toward Declarer's score!</strong> Switching Giruda to another suit raises the contract by +2 (+1 for switching to No-Giruda).</li>
          <li><strong>Call a Friend:</strong> Name a specific card (typically Mighty, Joker, or Giruda Ace), First-Trick Winner, or No Friend (solo 1 vs. 4 for ×2).</li>
          <li><strong>10 Tricks & Zero-Sum Scoring:</strong> Declarer leads Trick 1 (no Giruda lead). Each trick winner leads next. After Trick 10, zero-sum scores settle automatically.</li>
        </ol>
        <h3>Zero-Sum Scoring Formula</h3>
        <div class="guide-grid-2">
          <div class="guide-box accent-gold">
            <h4>Ruling Party Wins (Captured ≥ Bid)</h4>
            <p>Base = <code>(Captured − Bid) + 2×(Bid − Min) + 1</code><br/>Stacking multipliers: <strong>Run (20 pts) ×2</strong>, <strong>No-Giruda ×2</strong>, <strong>No-Friend ×2</strong>.<br/>Payout: Declarer +2u, Friend +1u, each Opposition −1u (Solo: Declarer +4u).</p>
          </div>
          <div class="guide-box accent-jade">
            <h4>Opposition Wins (Captured &lt; Bid)</h4>
            <p>Base = <code>Bid − Captured</code><br/>Stacking multipliers: <strong>Back-Run (≤9 Ruling pts) ×2</strong>, <strong>No-Giruda ×2</strong>, <strong>No-Friend ×2</strong>.<br/>Payout: Each Opposition +1u, Declarer −2u, Friend −1u (Solo: Declarer −4u).</p>
          </div>
        </div>
      `;
    this.bodyEl.appendChild(wrap);
  }

  renderTactics(lang) {
    const isKo = lang === 'ko';
    const wrap = document.createElement('div');
    wrap.className = 'guide-section';
    wrap.innerHTML = isKo
      ? `
        <h3>승률을 확 끌어올리는 5가지 실전 마이티 전략</h3>
        <div class="tactics-list">
          <div class="tactic-card">
            <h4>1. 바닥패에 애매한 10·J·Q를 묻고 무늬를 비우세요</h4>
            <p>바닥에 버린 점수 카드도 주공 점수로 인정됩니다! 사이드 무늬의 10·J·Q를 버리면 점수를 안전하게 확정하면서도 그 무늬를 비워(보이드) 기루다 간을 칠 수 있습니다.</p>
          </div>
          <div class="tactic-card">
            <h4>2. 주공은 2턴부터 기루다를 뽑으세요</h4>
            <p>초구 제한이 풀리는 2턴부터 높은 기루다(A·K)로 선공해 야당의 기루다를 말려 버리세요. 야당 기루다가 사라지면 사이드 에이스와 킹이 안전하게 통과합니다.</p>
          </div>
          <div class="tactic-card">
            <h4>3. 아군이 확실히 이기는 턴엔 '물주기(점수 헌납)'!</h4>
            <p>주공이나 확인된 아군이 마이티·조커·최상위 카드로 턴을 확보했다면, 나중에 뺏길 10·J·Q를 과감히 던져 점수를 몰아주세요. 반대로 상대가 이기는 턴엔 2~9만 버려야 합니다.</p>
          </div>
          <div class="tactic-card">
            <h4>4. 조커는 중반(3~8턴)에 쓰고, 조커콜은 초반에 노리세요</h4>
            <p>조커를 막구(10턴)까지 아끼다간 힘이 0이 되어 휴지 조각이 됩니다! 반대로 야당이 조커콜(♣3/♠3)을 잡았다면 2~5턴에 선공을 잡자마자 과감히 발동해 상대 조커를 저격하세요.</p>
          </div>
          <div class="tactic-card">
            <h4>5. 숨은 프렌드의 정체 타이밍</h4>
            <p>프렌드 카드를 들고 있다면 주공이 이기는 턴에 슬쩍 점수를 얹어주거나, 점수가 3~4장 몰린 결정적 턴에 마이티/프렌드 카드를 터뜨려 단숨에 주도권을 가져오세요.</p>
          </div>
        </div>
      `
      : `
        <h3>Five Core Tactics to Play Like a Seoul Club Veteran</h3>
        <div class="tactics-list">
          <div class="tactic-card">
            <h4>1. Bury Vulnerable 10s, Js, and Qs in the Kitty</h4>
            <p>Point cards buried in the Kitty still count for the Declarer! Burying unprotected off-suit 10s/Js/Qs locks in guaranteed points AND creates a short-suit void so you can ruff enemy Aces.</p>
          </div>
          <div class="tactic-card">
            <h4>2. Bleed Enemy Trumps Starting on Trick 2</h4>
            <p>As Declarer, lead high Giruda (A, K) on Tricks 2–4 to drain Opposition trumps. Once defenders are out of Giruda, your side-suit Aces and Kings cash unopposed.</p>
          </div>
          <div class="tactic-card">
            <h4>3. Feed Points to Winning Allies, Starve Enemies</h4>
            <p>When your ally holds Mighty, Joker, or the winning card securely, dump risky 10/J/Q point cards into their trick. When enemies win, discard your lowest 0-point trash (2–9).</p>
          </div>
          <div class="tactic-card">
            <h4>4. Spend Your Joker Mid-Hand — Hunt Early with Joker Call</h4>
            <p>Never trap your Joker until Trick 10 where it has 0 power! If you defend with Joker Call (♣3 or ♠3), lead it early on Tricks 2–5 to snipe the Ruling Party's Joker before they deploy it.</p>
          </div>
          <div class="tactic-card">
            <h4>5. Time Your Reveal as the Secret Friend</h4>
            <p>Do not reveal on a 0-point trick if staying hidden lets you sneak points onto Declarer's tricks. Unleash your called card or Mighty on a juicy 3–4 point trick to swing momentum decisively.</p>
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
      ['Joker Call', '조커콜', isKo ? '2~9턴 선공 시 조커 강제 소환·무력화 (♣3 / ♠3)' : 'Forces out Joker with 0 power when led Tricks 2–9 (♣3 / ♠3)'],
      ['First Trick', '초구', isKo ? '1턴. 주공 기루다 선공 불가, 조커 힘 없음' : 'Trick 1: no Giruda lead for Declarer; Joker has 0 power'],
      ['Ruff', '간 (트럼프)', isKo ? '선공 무늬가 없을 때 기루다로 턴을 이기는 기술' : 'Playing Giruda when void in the led suit'],
      ['Run / Back-Run', '런 / 백런', isKo ? '여당 20점 완승(×2) / 여당 9점 이하 패배(×2)' : '20-pt sweep by Ruling (×2) / ≤9 pts held by Opp (×2)'],
      ['Deal Miss', '딜 미스', isKo ? '조커 없고 ♠A 제외 점수패 1장 이하일 때 재분배' : 'Redeal when holding no Joker and ≤1 non-♠A point card'],
    ];
    const wrap = document.createElement('div');
    wrap.className = 'guide-section';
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
    if (isPointCard(c) && !played.has(c)) remainingPts++;
  }
  let remainingTrumps = 0;
  if (state.giruda >= 0 && state.giruda <= 3) {
    const mighty = getMightyCard(state.giruda);
    for (let r = 0; r < 13; r++) {
      const c = state.giruda * 13 + r;
      if (c !== mighty && !played.has(c)) remainingTrumps++;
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
        <p>${t(lang, 'trackerSub')}</p>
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
