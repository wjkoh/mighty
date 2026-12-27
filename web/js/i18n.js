// Mighty — Complete English (default) & Korean (한국어) Localization Dictionary
import { SUIT_SYMBOLS, formatCardText } from './ui/cards-svg.js';

export const SUIT_NAMES = {
  en: ['Spades', 'Diamonds', 'Hearts', 'Clubs', 'No-Giruda'],
  ko: ['스페이드', '다이아몬드', '하트', '클로버', '노기루다'],
};

export const BOT_NAMES = {
  en: ['You', 'Mina', 'Junho', 'Sora', 'Taehyun'],
  ko: ['나', '미나', '준호', '소라', '태현'],
};

export const STRINGS = {
  en: {
    brandSub: 'KOREAN 5-PLAYER TRICK-TAKING',
    loadingWasm: 'Booting Go WebAssembly AI Engine…',
    btnGuide: 'Guide',
    btnTracker: 'Cards',
    btnCoach: 'AI Coach',
    btnSettings: 'Menu',
    btnNewHand: 'New Hand',
    btnTutorial: '3-Min Tutorial',
    btnQuickPlay: 'Quick Match',
    btnOpenGuide: 'Visual Rulebook',
    btnClose: 'Close',

    // Welcome modal
    welcomeEyebrow: 'SOUTH KOREA’S CLASSIC 5-PLAYER CARD GAME',
    welcomeTitle: 'Mighty',
    welcomeLead:
      'Outbid the table, claim the 3-card kitty, choose a secret ally, and battle 2 vs. 3 for 20 point cards against honest Go WebAssembly AI bots.',
    welcomeCard1Title: '3-Minute Guided Tutorial',
    welcomeCard1Desc: 'Play a curated interactive hand step-by-step covering bidding, kitty burial, Friend reveal, Mighty, and Joker Call.',
    welcomeCard2Title: 'Jump into a Table',
    welcomeCard2Desc: 'Play immediately against Mina, Junho, Sora, and Taehyun with live legality hints and an on-demand AI Coach.',
    welcomeCard3Title: 'Visual Rulebook',
    welcomeCard3Desc: 'Explore the interactive Giruda card-power simulator, scoring rules, tactics, and English–Korean glossary.',
    welcomeDifficulty: 'Bot Strength',

    // Difficulty
    diffCasual: 'Casual',
    diffClub: 'Club',
    diffMaster: 'Master',
    diffCasualDesc: 'Fast, forgiving bots ideal for learning',
    diffClubDesc: 'Smart card-counting & Monte Carlo search',
    diffMasterDesc: 'Deep Go WASM PIMC search & sharp endgames',

    // HUD & Roles
    roundLabel: 'Round {n}',
    trickLabel: 'Trick {n}/10',
    contractPending: 'Auction in Progress',
    girudaLabel: 'Giruda',
    bidLabel: 'Target',
    friendLabel: 'Friend',
    rulingTeam: 'Ruling',
    oppTeam: 'Opposition',
    roleDeclarer: 'Declarer',
    roleFriend: 'Friend',
    roleHiddenFriend: 'Secret Friend',
    rolePassed: 'Passed',
    friendFirstTrick: 'Trick 1 Winner',
    friendNoFriend: 'No Friend (×2)',
    friendHiddenTag: 'Hidden',
    friendRevealedTag: 'Revealed',
    tricksCount: '{n}T',
    ptsCount: '{n} pts',

    // Bidding Panel
    bidPanelTitle: 'Election Auction',
    bidCurrentHighest: 'Current Bid',
    bidNoneYet: 'No bids yet (Min 13 suited · 12 NT)',
    bidChooseSuit: 'Choose Giruda (Trump Suit)',
    bidChooseAmt: 'Target Point Cards (out of 20)',
    bidBtnSubmit: 'Bid {amount} {suit}',
    bidBtnPass: 'Pass',
    bidBtnDealMiss: 'Declare Deal Miss (Redeal)',
    bidWaiting: '{name} is thinking…',
    bidAllPassBanner: 'Everyone passed — dealing a fresh hand.',
    bidDealMissBanner: '{name} declared Deal Miss — dealing a fresh hand.',

    // Kitty Panel
    kittyTitle: 'Kitty Exchange (Declarer)',
    kittyDesc: 'Select exactly 3 cards from your 13-card hand to bury face-down. Point cards you bury still count toward your score!',
    kittySelected: 'Selected: {n} / 3',
    kittyBanked: 'Buried Points: +{pts}',
    kittySwitchLabel: 'Keep or Switch Giruda',
    kittyKeep: 'Keep {suit} ({amt})',
    kittySwitchCost: '{suit} → Bid {amt}',
    kittyConfirm: 'Bury 3 Cards & Continue',
    kittyWait: '{name} is sorting the Kitty…',

    // Friend Panel
    friendTitle: 'Choose Your Secret Friend',
    friendDesc: 'Name a card — whoever holds it secretly joins your team until they play it. Or pick Trick 1 Winner or Solo No-Friend.',
    friendQuickPicks: 'Recommended Picks',
    friendOtherCard: 'Or Choose Any Card',
    friendOptMighty: 'Mighty ({card})',
    friendOptJoker: 'Joker',
    friendOptGirudaA: 'Giruda Ace ({card})',
    friendOptGirudaK: 'Giruda King ({card})',
    friendOptFirstTrick: 'First-Trick Winner',
    friendOptNoFriend: 'No Friend (Solo 1v4 · ×2)',
    friendSelfWarn: 'Note: That card is in your own hand or buried Kitty — you will play solo without the ×2 bonus.',
    friendConfirm: 'Declare Friend & Lead Trick 1',
    friendWait: '{name} is naming a Friend…',

    // Joker & Joker Call prompts
    jokerLeadPrompt: 'You are leading the Joker! Declare which suit opponents must follow:',
    jokerLeadTrick1Note: 'Trick 1 rule: You cannot declare Giruda, and the Joker has 0 power on Trick 1.',
    jokerCallPrompt: 'Activate Joker Call with {card}? Forces the Joker holder to play the Joker with 0 power.',
    jokerCallYes: 'Activate Joker Call!',
    jokerCallNo: 'Play Normally (No Call)',

    // Active Table Banners & Hints
    bannerJokerCall: 'JOKER CALL ACTIVE — Joker must be played (0 power)!',
    bannerJokerSuit: 'Joker declared suit: {suit}',
    bannerMighty: '{name} unleashes MIGHTY ({card})!',
    bannerJokerSniped: 'Joker SNIPED by Joker Call!',
    bannerFriendReveal: '{name} revealed as the FRIEND!',
    bannerTrickWon: '{name} won Trick {n} (+{pts} pts)',

    // Contextual bottom hint strip
    hintYourTurnBid: 'Your turn to bid. Choose a Giruda suit and target (13–20, or 12+ No-Giruda), or Pass.',
    hintYourTurnKitty: 'Click 3 cards in your hand to bury in the Kitty. Burying weak 10/J/Q off-suit cards secures guaranteed points.',
    hintYourTurnFriend: 'Pick a Friend card you do not hold (Mighty or Joker is standard) to gain a secret ally.',
    hintTrick1Lead: 'Trick 1 Lead: You cannot lead Giruda ({giruda}). Joker has 0 power on Trick 1.',
    hintYourLead: 'Your lead! Play any card. Leading {jokerCall} lets you hunt the Joker.',
    hintFollowSuit: '{suit} was led — follow {suit}, or play Mighty ({mighty}) or Joker.',
    hintFollowJokerCall: 'Joker Call is active! You must play the Joker (or Mighty if you hold it).',
    hintFollowVoid: 'You have no {suit} — ruff with Giruda ({giruda}) to win, feed points to an ally, or discard low trash.',
    hintTrick10: 'Final Trick! Remember: Joker has 0 power on Trick 10.',
    hintBotThinking: '{name} is thinking…',

    // Illegal Card Tooltip Reasons
    reason_first_trick_no_giruda: 'Cannot lead Giruda (trump) on Trick 1.',
    reason_joker_call_must_play_joker: 'Joker Call active — you must play the Joker (or Mighty).',
    reason_must_follow_suit: 'Must follow the led suit (or play Mighty / Joker).',

    // Round Summary Modal
    resultRulingWon: 'Ruling Party Victory!',
    resultOppWon: 'Opposition Victory!',
    resultYouWon: 'You Won the Hand!',
    resultYouLost: 'Hand Defeated',
    resultPointsSummary: 'Ruling {ruling} pts vs. Contract {contract} · Opposition {opp} pts',
    resultBreakdown: 'Declarer {d} + Friend {f} + Buried Kitty {k} = {total} / 20 points',
    resultFormula: 'Base {base} × {mult} = {unit} pts/unit',
    tag_run: 'RUN (20 pts) ×2',
    tag_back_run: 'BACK-RUN (≤9 pts) ×2',
    tag_no_giruda: 'NO-GIRUDA ×2',
    tag_no_friend: 'NO-FRIEND ×2',
    resultColPlayer: 'Player',
    resultColRole: 'Role',
    resultColTricks: 'Tricks',
    resultColDelta: 'Hand',
    resultColTotal: 'Total',
    btnNextRound: 'Deal Next Hand',
    btnRestartMatch: 'Reset Match',

    // Settings Modal
    settingsTitle: 'Table Settings',
    settingDifficulty: 'AI Bot Difficulty',
    settingLanguage: 'Language',
    settingFourColor: '4-Color Suit Deck (♠ ♥ ♦ ♣)',
    settingBadges: 'Card Helper Badges (Mighty, Trump, Points)',
    settingHintStrip: 'Live Rule Hint Bar',
    settingCrt: 'Retro Arcade CRT Scanlines',
    settingSound: 'Table Sound Effects',
    settingSpeed: 'Bot Play Pace',
    speedRelaxed: 'Relaxed',
    speedNormal: 'Normal',
    speedBrisk: 'Brisk',
    btnReplayTutorial: 'Play 3-Min Guided Tutorial',
    btnResetScores: 'Reset Match Scoreboard',
    footerOpenSource: 'Open-Source Go + WebAssembly · GitHub',

    // Card Tracker Drawer
    trackerTitle: 'Card Memory Tracker',
    trackerSub: 'Greyed cards have been played. Highlighted cards are in your hand.',
    trackerRemainingPts: 'Point Cards Remaining: {n} / 20',
    trackerRemainingTrumps: 'Remaining {suit} Trumps: {n}',

    // AI Coach Messages
    coachTitle: 'AI Coach Recommendation',
    coachWinChance: 'Est. Win Rate: {pct}%',
    coach_bid_suit: 'Bid {amount} {suit}: You hold {trumps} trumps with an estimated {expected} team points after Kitty and Friend.',
    coach_bid_nt: 'Bid {amount} No-Giruda: Strong Aces and balanced stoppers project {expected} team points without trump.',
    coach_bid_pass: 'Pass: Your hand lacks enough trump length or high-card control to safely beat {current}.',
    coach_bid_deal_miss: 'Declare Deal Miss: You hold no Joker and at most one non-Mighty point card — take a fresh deal!',
    coach_kitty_bank: 'Bury these 3 cards: You bank +{banked} guaranteed point(s) directly into your score while trimming weak side suits.',
    coach_kitty_void: 'Bury these 3 cards: Opens a clean side-suit void so you can ruff enemy leads with Giruda trumps.',
    coach_kitty_switch: 'Switch Giruda to {giruda} (new target {contract}): The Kitty transformed your trump strength enough to justify raising the bid.',
    coach_friend_mighty: 'Call Mighty ({card}): Calling the strongest missing card keeps Mighty off the Opposition and gives your ally guaranteed control.',
    coach_friend_joker: 'Call Joker: You already hold Mighty; partnering with the Joker locks down both supreme cards.',
    coach_friend_giruda_ace: 'Call Giruda Ace ({card}): Secures trump supremacy while you keep Joker Call to hunt the enemy Joker.',
    coach_friend_giruda_honor: 'Call {card}: Reinforces your trump suit with the highest missing Giruda honor.',
    coach_friend_side_ace: 'Call {card}: Grants a strong side-suit partner entry where you need control.',
    coach_friend_first_trick: 'Call First-Trick Winner: You already hold the key honors — lead a weak card on Trick 1 to recruit a strong helper.',
    coach_friend_no_friend: 'Declare No Friend (×2): Your hand dominates trumps and both supreme cards — go solo for double payout!',
    coach_play_forced: 'Play {card}: Only legal move available.',
    coach_play_joker_call: 'Lead {card} with Joker Call active: Hunts and neutralizes the unseen enemy Joker!',
    coach_play_mighty_lead: 'Lead Mighty ({card}): Secures late-hand tempo and collects remaining points.',
    coach_play_mighty_win: 'Unleash Mighty ({card}): Captures this high-value trick unconditionally.',
    coach_play_joker_lead: 'Lead Joker calling {suit}: Wins Tricks 2–9 automatically and forces opponents to bleed {suit} points.',
    coach_play_joker_win: 'Play Joker: Wins the trick cleanly (unless Mighty appears behind you).',
    coach_play_draw_trump: 'Lead Giruda ({card}): Draws out enemy trumps so your side winners stay safe later.',
    coach_play_cash_ace: 'Lead {card}: Cashes your highest remaining card in this suit cleanly.',
    coach_play_probe_lead: 'Lead {card}: Probes the table safely without risking valuable point cards.',
    coach_play_ruff: 'Ruff with {card}: You are void in the led suit — trump in to steal the trick!',
    coach_play_win_cheap: 'Win with {card}: Takes the trick at minimal cost.',
    coach_play_feed_partner: 'Feed {card}: Your teammate is winning this trick — donate a point card now!',
    coach_play_dump_trash: 'Discard {card}: Save your point cards and trumps while opponents control this trick.',
    coach_play_general: 'Play {card}: Highest expected outcome across Go PIMC Monte Carlo simulations.',

    // Interactive Tutorial Steps
    tutBadge: 'GUIDED TUTORIAL',
    tutExit: 'Exit Tutorial',
    tutStepBid: 'Step 1 — Bidding: You hold 5 Hearts (A♥ K♥ Q♥) plus the Joker! Click 14 ♥ (or 13 ♥) to bid and become the Declarer.',
    tutStepKitty: 'Step 2 — Kitty Burial: You absorbed 3 Kitty cards (including J♥!). Click 3 non-Heart cards — try burying 10♦, Q♦, and 4♦ to bank 2 guaranteed points AND create a Diamond void!',
    tutStepFriend: 'Step 3 — Secret Friend: You hold the Joker and 6 Hearts, but you are missing Mighty (♠A). Call Mighty (♠A) as your Friend so its holder secretly joins your team!',
    tutStepTrick1: 'Step 4 — Trick 1 Rule: Notice your Hearts are dimmed — Declarer cannot lead Giruda on Trick 1, and Joker has 0 power on Trick 1! Lead ♠K or ♣10 to start.',
    tutStepMidgame: 'Step 5 — Master Play: On Tricks 2–9, draw out enemy Hearts with A♥/K♥, use your Joker to pull points, and watch who secretly drops Mighty (♠A) as your ally! Tap AI Coach anytime.',
    tutStepComplete: 'Tutorial Complete! You just played a full hand of Korean Mighty. Ready for a real match?',
  },

  ko: {
    brandSub: '대한민국 대표 5인 트릭 테이킹 카드게임',
    loadingWasm: 'Go WebAssembly AI 엔진을 불러오는 중…',
    btnGuide: '규칙 가이드',
    btnTracker: '카드 카운팅',
    btnCoach: 'AI 코치',
    btnSettings: '설정',
    btnNewHand: '새 판',
    btnTutorial: '3분 튜토리얼',
    btnQuickPlay: '바로 게임 시작',
    btnOpenGuide: '시각 규칙서',
    btnClose: '닫기',

    // Welcome modal
    welcomeEyebrow: '대한민국 정통 5인 전략 카드게임',
    welcomeTitle: '마이티 · Mighty',
    welcomeLead:
      '공약 경매에서 승리해 바닥패 3장을 흡수하고, 숨겨진 프렌드를 지목해 2 대 3으로 점수 카드 20장을 겨루세요. Go WebAssembly 기반 AI 봇과 대결합니다.',
    welcomeCard1Title: '3분 인터랙티브 튜토리얼',
    welcomeCard1Desc: '공약 비딩, 바닥패 버리기, 마이티 프렌드 지목, 초구 기루다 제한, 조커콜까지 한 판으로 직접 익히세요.',
    welcomeCard2Title: '바로 실전 대국',
    welcomeCard2Desc: '미나, 준호, 소라, 태현 4명의 AI와 즉시 대국합니다. 합법 수 하이라이트와 AI 코치 힌트를 언제든 쓸 수 있습니다.',
    welcomeCard3Title: '시각 규칙서 & 시뮬레이터',
    welcomeCard3Desc: '기루다별 마이티·조커콜 자동 변환 시뮬레이터, 점수 정산, 실전 전략, 영한 용어 사전을 확인하세요.',
    welcomeDifficulty: 'AI 봇 난이도',

    // Difficulty
    diffCasual: '입문',
    diffClub: '표준',
    diffMaster: '고수',
    diffCasualDesc: '규칙을 익히기 좋은 편안한 속도',
    diffClubDesc: '카드 카운팅과 몬테카를로 탐색 적용',
    diffMasterDesc: 'Go WASM PIMC 정밀 탐색과 날카로운 종반 수읽기',

    // HUD & Roles
    roundLabel: '{n}라운드',
    trickLabel: '{n}/10 턴',
    contractPending: '공약 경매 진행 중',
    girudaLabel: '기루다',
    bidLabel: '공약',
    friendLabel: '프렌드',
    rulingTeam: '여당',
    oppTeam: '야당',
    roleDeclarer: '주공',
    roleFriend: '프렌드',
    roleHiddenFriend: '숨은 프렌드',
    rolePassed: '패스',
    friendFirstTrick: '초구 프렌드',
    friendNoFriend: '노프렌드 (×2)',
    friendHiddenTag: '비공개',
    friendRevealedTag: '공개됨',
    tricksCount: '{n}승',
    ptsCount: '{n}점',

    // Bidding Panel
    bidPanelTitle: '주공 경매 (비딩)',
    bidCurrentHighest: '현재 최고 공약',
    bidNoneYet: '아직 공약 없음 (기루다 최소 13 · 노기루다 12)',
    bidChooseSuit: '기루다(으뜸 무늬) 선택',
    bidChooseAmt: '목표 점수 카드 수 (총 20장)',
    bidBtnSubmit: '{amount} {suit} 공약하기',
    bidBtnPass: '패스',
    bidBtnDealMiss: '딜 미스 선언 (재분배)',
    bidWaiting: '{name} 고민 중…',
    bidAllPassBanner: '전원 패스 — 카드를 다시 나눕니다.',
    bidDealMissBanner: '{name} 딜 미스 선언 — 카드를 다시 나눕니다.',

    // Kitty Panel
    kittyTitle: '바닥패 정리 (주공)',
    kittyDesc: '13장 중 불필요한 3장을 선택해 바닥에 버리세요. 바닥에 버린 점수 카드(10·J·Q·K·A)도 주공 팀 점수로 인정됩니다!',
    kittySelected: '선택됨: {n} / 3장',
    kittyBanked: '바닥 확보 점수: +{pts}점',
    kittySwitchLabel: '기루다 유지 또는 변경',
    kittyKeep: '{suit} 유지 ({amt}점)',
    kittySwitchCost: '{suit} 변경 → 공약 {amt}',
    kittyConfirm: '3장 버리고 계속하기',
    kittyWait: '{name} 바닥패 정리 중…',

    // Friend Panel
    friendTitle: '프렌드 지목 (주공)',
    friendDesc: '특정 카드를 지목하면 그 카드를 가진 플레이어가 숨은 팀원(여당)이 됩니다. 카드가 나오기 전까지 정체는 비밀입니다.',
    friendQuickPicks: '추천 프렌드',
    friendOtherCard: '또는 직접 카드 선택',
    friendOptMighty: '마이티 ({card})',
    friendOptJoker: '조커',
    friendOptGirudaA: '기루다 A ({card})',
    friendOptGirudaK: '기루다 K ({card})',
    friendOptFirstTrick: '초구 프렌드 (1턴 승자)',
    friendOptNoFriend: '노프렌드 (1대4 단독 · ×2)',
    friendSelfWarn: '참고: 내 손이나 버린 바닥패에 있는 카드입니다. 배수 보너스 없이 단독(1대4) 진행됩니다.',
    friendConfirm: '프렌드 선언 후 초구 시작',
    friendWait: '{name} 프렌드 고민 중…',

    // Joker & Joker Call prompts
    jokerLeadPrompt: '조커로 선공합니다! 상대가 따라 내야 할 무늬를 지정하세요:',
    jokerLeadTrick1Note: '초구 규칙: 1턴에는 기루다 무늬를 부를 수 없으며, 조커는 초구에서 힘이 없습니다.',
    jokerCallPrompt: '{card} 카드로 조커콜을 발동할까요? 조커 보유자는 반드시 조커를 내야 하며 조커의 힘이 사라집니다.',
    jokerCallYes: '조커콜 발동!',
    jokerCallNo: '일반 카드로 내기',

    // Active Table Banners & Hints
    bannerJokerCall: '조커콜 발동 — 조커 보유자는 반드시 조커를 내야 합니다 (힘 없음)!',
    bannerJokerSuit: '조커 지정 무늬: {suit}',
    bannerMighty: '{name}, 마이티({card}) 출격!',
    bannerJokerSniped: '조커콜에 조커가 저격당했습니다!',
    bannerFriendReveal: '{name}님이 프렌드로 밝혀졌습니다!',
    bannerTrickWon: '{name} {n}턴 승리 (+{pts}점)',

    // Contextual bottom hint strip
    hintYourTurnBid: '비딩 차례입니다. 기루다와 목표 점수(13~20, 노기루다 12+)를 부르거나 패스하세요.',
    hintYourTurnKitty: '바닥에 버릴 카드 3장을 고르세요. 약한 무늬의 10·J·Q를 버리면 점수를 안전하게 확보하면서 무늬를 비울 수 있습니다.',
    hintYourTurnFriend: '내가 없는 핵심 카드(보통 마이티나 조커)를 프렌드로 지목하세요.',
    hintTrick1Lead: '초구(1턴): 주공은 기루다({giruda})로 선공할 수 없습니다. 또한 1턴 조커는 힘이 없습니다.',
    hintYourLead: '선공 차례입니다! 원하는 카드를 내세요. {jokerCall} 선공 시 조커콜을 발동할 수 있습니다.',
    hintFollowSuit: '{suit} 무늬가 나왔습니다 — {suit}를 따라 내거나, 마이티({mighty}) 또는 조커를 낼 수 있습니다.',
    hintFollowJokerCall: '조커콜 발동 중! 조커를 반드시 내야 합니다 (마이티가 있다면 마이티로 회피 가능).',
    hintFollowVoid: '{suit} 무늬가 없습니다 — 기루다({giruda})로 간(트럼프)하거나, 아군에게 점수를 주거나, 낮은 패를 버리세요.',
    hintTrick10: '마지막 10턴(막구)입니다! 막구에서는 조커의 힘이 없습니다.',
    hintBotThinking: '{name} 생각 중…',

    // Illegal Card Tooltip Reasons
    reason_first_trick_no_giruda: '초구(1턴)에는 기루다 무늬로 선공할 수 없습니다.',
    reason_joker_call_must_play_joker: '조커콜이 발동되어 반드시 조커(또는 마이티)를 내야 합니다.',
    reason_must_follow_suit: '선공 무늬를 따라 내야 합니다 (마이티·조커는 예외).',

    // Round Summary Modal
    resultRulingWon: '여당 승리!',
    resultOppWon: '야당 방어 성공!',
    resultYouWon: '라운드 승리!',
    resultYouLost: '라운드 패배',
    resultPointsSummary: '여당 {ruling}점 (공약 {contract}점) · 야당 {opp}점',
    resultBreakdown: '주공 {d}점 + 프렌드 {f}점 + 바닥패 {k}점 = 총 {total} / 20점',
    resultFormula: '기본 {base} × 배수 {mult} = 단위 점수 {unit}점',
    tag_run: '런 (20점 올킬) ×2',
    tag_back_run: '백런 (여당 9점 이하) ×2',
    tag_no_giruda: '노기루다 ×2',
    tag_no_friend: '노프렌드 ×2',
    resultColPlayer: '플레이어',
    resultColRole: '역할',
    resultColTricks: '승리 턴',
    resultColDelta: '이번 판',
    resultColTotal: '누적 점수',
    btnNextRound: '다음 라운드',
    btnRestartMatch: '매치 초기화',

    // Settings Modal
    settingsTitle: '테이블 설정',
    settingDifficulty: 'AI 봇 난이도',
    settingLanguage: '언어 (Language)',
    settingFourColor: '4색 덱 모드 (♠ ♥ ♦ ♣ 구분 강화)',
    settingBadges: '카드 보조 배지 (마이티·기루다·점수 표시)',
    settingHintStrip: '실시간 규칙 안내 바',
    settingCrt: '레트로 아케이드 CRT 주사선',
    settingSound: '효과음',
    settingSpeed: '봇 진행 속도',
    speedRelaxed: '느리게',
    speedNormal: '보통',
    speedBrisk: '빠르게',
    btnReplayTutorial: '3분 튜토리얼 다시 하기',
    btnResetScores: '누적 점수 초기화',
    footerOpenSource: '오픈소스 Go + WebAssembly · GitHub',

    // Card Tracker Drawer
    trackerTitle: '카드 카운팅 보드',
    trackerSub: '이미 나온 카드는 흐리게 표시되며, 내 손패는 강조 표시됩니다.',
    trackerRemainingPts: '남은 점수 카드: {n} / 20장',
    trackerRemainingTrumps: '남은 {suit} 기루다: {n}장',

    // AI Coach Messages
    coachTitle: 'AI 코치 추천 수',
    coachWinChance: '예상 승률: {pct}%',
    coach_bid_suit: '{amount} {suit} 공약 추천: 기루다 {trumps}장과 바닥패·프렌드 시너지를 합산해 약 {expected}점이 기대됩니다.',
    coach_bid_nt: '{amount} 노기루다 추천: 에이스와 높은 카드 분포가 탄탄해 약 {expected}점이 기대됩니다.',
    coach_bid_pass: '패스 추천: 현재 공약({current}점)을 안정적으로 넘기기에는 기루다나 특수패가 부족합니다.',
    coach_bid_deal_miss: '딜 미스 선언 추천: 조커가 없고 마이티 제외 점수 카드가 1장 이하입니다. 패를 다시 받으세요!',
    coach_kitty_bank: '이 3장을 바닥에 버리세요: +{banked}점을 미리 확정하면서 불리한 무늬를 깔끔하게 정리합니다.',
    coach_kitty_void: '이 3장을 버리세요: 특정 무늬를 완전히 비워(보이드) 기루다 간 기회를 만듭니다.',
    coach_kitty_switch: '기루다를 {giruda}로 변경(새 공약 {contract}): 바닥패 덕분에 새 기루다의 기대 승률이 크게 올라갑니다.',
    coach_friend_mighty: '마이티({card}) 프렌드 추천: 가장 강한 미보유 카드를 아군으로 끌어와 확실한 승부수를 확보합니다.',
    coach_friend_joker: '조커 프렌드 추천: 마이티를 이미 보유했으므로 조커와 합세해 최강 투톱을 완성합니다.',
    coach_friend_giruda_ace: '기루다 A({card}) 프렌드 추천: 조커콜을 들고 있으므로 기루다 에이스와 손잡는 편이 안전합니다.',
    coach_friend_giruda_honor: '{card} 프렌드 추천: 기루다의 빈 최상위 카드를 보강합니다.',
    coach_friend_side_ace: '{card} 프렌드 추천: 부족한 사이드 무늬 제어력을 채워주는 최고의 파트너입니다.',
    coach_friend_first_trick: '초구 프렌드 추천: 핵심 카드를 이미 다 쥐고 있으니 1턴에 강한 상대를 아군으로 영입하세요.',
    coach_friend_no_friend: '노프렌드(×2) 추천: 압도적인 기루다와 특수패를 모두 갖췄습니다. 단독 2배 승부를 노려보세요!',
    coach_play_forced: '{card} 내기: 현재 규칙상 유일하게 낼 수 있는 카드입니다.',
    coach_play_joker_call: '{card} 조커콜 선공: 아직 나오지 않은 상대 조커를 강제로 끌어내 무력화합니다!',
    coach_play_mighty_lead: '마이티({card}) 선공: 후반 주도권을 확정하며 남은 점수를 쓸어 담습니다.',
    coach_play_mighty_win: '마이티({card}) 출격: 점수가 많이 걸린 핵심 턴을 무조건 가져옵니다.',
    coach_play_joker_lead: '조커 선공 ({suit} 지정): 2~9턴에 무조건 이기며 상대의 {suit} 점수 카드를 끌어냅니다.',
    coach_play_joker_win: '조커 내기: 뒤에 마이티만 없다면 확실하게 트릭을 가져옵니다.',
    coach_play_draw_trump: '기루다({card}) 선공: 상대 기루다를 미리 뽑아두면 후반 사이드 카드가 안전해집니다.',
    coach_play_cash_ace: '{card} 선공: 해당 무늬에 남은 최고 카드로 깔끔하게 트릭을 챙깁니다.',
    coach_play_probe_lead: '{card} 선공: 귀중한 점수 카드를 아끼면서 안전하게 간을 봅니다.',
    coach_play_ruff: '기루다({card})로 간(Ruff): 선공 무늬가 없으므로 기루다로 트릭을 가로챕니다!',
    coach_play_win_cheap: '{card} 내기: 최소 비용으로 현재 트릭을 안전하게 이깁니다.',
    coach_play_feed_partner: '{card} 물주기(점수 헌납): 아군이 이미 턴을 이기고 있으니 점수 카드를 챙겨 주세요!',
    coach_play_dump_trash: '{card} 버리기: 상대가 이기는 턴이므로 점수 카드와 기루다를 아끼고 낮은 패를 버립니다.',
    coach_play_general: '{card} 추천: Go PIMC 몬테카를로 시뮬레이션에서 가장 높은 기대 승률을 기록했습니다.',

    // Interactive Tutorial Steps
    tutBadge: '가이드 튜토리얼',
    tutExit: '튜토리얼 종료',
    tutStepBid: '1단계 — 경매(비딩): 하트 5장(A♥ K♥ Q♥ 포함)과 조커를 들고 있습니다! 14 ♥ (또는 13 ♥)를 공약해 주공이 되어보세요.',
    tutStepKitty: '2단계 — 바닥패 정리: 바닥패 3장(J♥ 포함!)을 흡수했습니다. 하트가 아닌 3장(예: 10♦, Q♦, 4♦)을 버리면 2점을 미리 확보하고 다이아몬드 보이드까지 만들 수 있습니다!',
    tutStepFriend: '3단계 — 프렌드 지목: 조커와 하트 6장은 있지만 마이티(♠A)가 없습니다. 마이티(♠A)를 프렌드로 지목해 숨은 아군을 만드세요!',
    tutStepTrick1: '4단계 — 초구(1턴) 규칙: 하트 카드가 비활성화된 걸 보세요! 주공은 초구에 기루다를 낼 수 없고, 초구 조커도 힘이 없습니다. ♠K나 ♣10으로 시작해 보세요.',
    tutStepMidgame: '5단계 — 실전 플레이: 2~9턴에는 A♥·K♥로 상대 기루다를 뽑고, 조커로 점수를 쓸어 담으며 누가 마이티(♠A)를 꺼내 아군이 되는지 지켜보세요! 언제든 AI 코치를 누를 수 있습니다.',
    tutStepComplete: '튜토리얼 완료! 대한민국 정통 마이티 한 판을 모두 익히셨습니다. 이제 실전 대국에 도전해 보세요!',
  },
};

export function t(lang, key, params = {}) {
  const dict = STRINGS[lang] || STRINGS.en;
  let str = dict[key] ?? STRINGS.en[key] ?? key;
  for (const [k, v] of Object.entries(params)) {
    let val = v;
    if (k === 'suit' || k === 'giruda') {
      if (typeof v === 'number') {
        val = `${SUIT_SYMBOLS[v]} ${SUIT_NAMES[lang]?.[v] ?? SUIT_NAMES.en[v]}`;
      }
    } else if (k === 'card' && typeof v === 'number') {
      val = formatCardText(v, lang);
    }
    str = str.replaceAll(`{${k}}`, String(val));
  }
  return str;
}
