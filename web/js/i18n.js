// Mighty — English (default) & Korean (한국어) Localization Dictionary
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
    loadingWasm: 'Starting Go WebAssembly AI engine…',
    titleBrand: 'Home',
    titleLang: 'Switch language',
    titleSound: 'Toggle sound',
    titleSettings: 'Settings',
    guideModalTitle: 'Mighty Visual Guide',

    btnGuide: 'Guide',
    btnTracker: 'Cards',
    btnCoach: 'AI Coach',
    btnNewHand: 'New Hand',
    btnQuickPlay: 'Play a Match',
    btnClose: 'Close',
    btnCancel: 'Cancel',

    // Welcome modal
    welcomeEyebrow: "KOREA'S CLASSIC 5-PLAYER CARD GAME",
    welcomeTitle: 'Mighty',
    welcomeLead:
      'Win the auction, exchange 3 kitty cards, call a secret ally, and battle 2 vs. 3 for 20 point cards against honest Go AI bots.',
    welcomeCard1Title: '3-Min Guided Tutorial',
    welcomeCard1Desc: 'Learn bidding, kitty burial, Friend reveal, Mighty, and Joker Call in one guided hand.',
    welcomeCard2Title: 'Jump into a Table',
    welcomeCard2Desc: 'Play Mina, Junho, Sora, and Taehyun right away with legality hints and an on-demand AI Coach.',
    welcomeCard3Title: 'Visual Rulebook',
    welcomeCard3Desc: 'Test the live Giruda power simulator, scoring rules, core tactics, and English/Korean glossary.',
    welcomeDifficulty: 'Bot Strength',

    // Difficulty
    diffCasual: 'Casual',
    diffClub: 'Club',
    diffMaster: 'Master',

    // HUD & Roles
    roundLabel: 'Round {n}',
    trickLabel: 'Trick {n}/10',
    contractPending: 'Auction in Progress',
    friendLabel: 'Friend',
    rulingTeam: 'Ruling',
    oppTeam: 'Opposition',
    roleDeclarer: 'Declarer',
    roleFriend: 'Friend',
    roleHiddenFriend: 'Secret Friend',
    rolePassed: 'Passed',
    friendFirstTrick: 'Trick 1 Winner',
    friendNoFriend: 'No Friend (×2)',
    tricksCount: '{n}T',
    tricksWonTooltip: '{n} tricks won',
    tricksWonTooltipOne: '1 trick won',
    ptsCount: '{n} pts',

    // Bidding Panel
    bidPanelTitle: 'Auction',
    bidCurrentHighest: 'Current Bid',
    bidNoneYet: 'No bids yet. Min 13 suited or 12 No-Giruda.',
    bidChooseSuit: 'Giruda (Trump Suit)',
    bidChooseAmt: 'Target Points (of 20)',
    bidBtnSubmit: 'Bid {amount} {suit}',
    bidBtnPass: 'Pass',
    bidBtnDealMiss: 'Call Deal Miss',
    bidWaiting: '{name} is thinking…',
    bidAllPassBanner: 'All players passed. Dealing a fresh hand.',
    bidDealMissBanner: '{name} called Deal Miss. Dealing a fresh hand.',

    // Kitty Panel
    kittyTitle: 'Kitty Exchange',
    kittyDesc: 'Select 3 cards to bury face-down. Buried point cards still count toward your score.',
    kittySelected: 'Selected: {n} / 3',
    kittyBanked: 'Buried Points: +{pts}',
    kittySwitchLabel: 'Keep or Switch Giruda',
    kittyKeep: 'Keep {suit} ({amt})',
    kittySwitchCost: '{suit} → Bid {amt}',
    kittyConfirm: 'Bury 3 Cards',
    kittyWait: '{name} is sorting the kitty…',

    // Friend Panel
    friendTitle: 'Call Your Friend',
    friendDesc: 'Name a card to recruit its holder as your hidden ally, or pick Trick 1 Winner or Solo.',
    friendQuickPicks: 'Recommended Picks',
    friendOtherCard: 'Or Choose Any Card',
    friendOptMighty: 'Mighty ({card})',
    friendOptJoker: 'Joker',
    friendOptGirudaA: 'Giruda Ace ({card})',
    friendOptGirudaK: 'Giruda King ({card})',
    friendOptFirstTrick: 'Trick 1 Winner',
    friendOptNoFriend: 'No Friend (Solo ×2)',
    friendSelfWarn: 'You hold or buried this card. You will play solo without the ×2 bonus.',
    friendConfirm: 'Confirm Friend & Start',
    friendWait: '{name} is naming a Friend…',

    // Joker & Joker Call prompts
    jokerLeadTitle: 'Joker Lead: Choose Suit',
    jokerLeadPrompt: 'Choose the suit opponents must follow:',
    jokerLeadTrick1Note: 'Trick 1: You cannot call Giruda, and the Joker has 0 power.',
    jokerCallTitle: 'Activate Joker Call?',
    jokerCallPrompt: 'Activate Joker Call with {card}? The Joker holder must play it with 0 power.',
    jokerCallYes: 'Activate Joker Call',
    jokerCallNo: 'Play Without Call',

    // Active Table Banners & Trick Status
    bannerJokerCall: 'JOKER CALL: Play Joker (0 power)',
    bannerJokerSuit: 'Joker suit: {suit}',
    bannerMighty: '{name} plays MIGHTY ({card})!',
    bannerJokerSniped: 'Joker sniped by Joker Call!',
    bannerFriendReveal: '{name} revealed as the Friend!',
    bannerTrickWon: '{name} won Trick {n} (+{pts} pts)',
    bannerTrickWonOne: '{name} won Trick {n} (+1 pt)',
    bannerTrickWonZero: '{name} won Trick {n}',

    // Contextual bottom hint strip
    hintYourTurnBid: 'Your turn to bid. Pick a Giruda and target (13–20 suited, 12+ NT), or Pass.',
    hintYourTurnKitty: 'Select 3 cards to bury. Weak off-suit 10, J, or Q cards lock in safe points.',
    hintYourTurnFriend: 'Pick a strong card you do not hold (usually Mighty or Joker) as your secret ally.',
    hintTrick1Lead: 'Trick 1 lead: You cannot lead Giruda ({giruda}). Joker has 0 power on Trick 1.',
    hintYourLead: 'Your lead. Play any card, or lead {jokerCall} to hunt the Joker.',
    hintYourLeadPlain: 'Your lead. Play any card.',
    hintFollowSuit: '{suit} led. Follow suit, or play Mighty ({mighty}) or Joker.',
    hintFollowJokerCall: 'Joker Call active. Play the Joker, or Mighty if you hold it.',
    hintFollowVoid: 'Void in {suit}. Ruff with {giruda}, feed a winning ally, or discard low.',
    hintFollowVoidNT: 'Void in {suit}. Play Mighty or Joker, feed a winning ally, or discard low.',
    hintTrick10: 'Final trick. Remember: the Joker has 0 power on Trick 10.',
    hintBotThinking: '{name} is thinking…',

    // Illegal Card Tooltip Reasons
    reason_first_trick_no_giruda: 'Cannot lead Giruda on Trick 1.',
    reason_joker_call_must_play_joker: 'Joker Call active. Play the Joker or Mighty.',
    reason_must_follow_suit: 'Follow the led suit, or play Mighty or Joker.',

    // Round Summary Modal
    resultRulingWon: 'Ruling Party Wins!',
    resultOppWon: 'Opposition Wins!',
    resultPointsSummary: 'Ruling {ruling} pts vs. Bid {contract} · Opposition {opp} pts',
    resultBreakdown: 'Declarer {d} + Friend {f} + Buried Kitty {k} = {total} / 20 pts',
    resultBreakdownSolo: 'Declarer {d} + Buried Kitty {k} = {total} / 20 pts',
    resultFormula: 'Base {base} × {mult} = {unit} pts/unit',
    resultKittyLabel: 'Buried Kitty:',
    tag_run: 'RUN (20 pts) ×2',
    tag_back_run: 'BACK-RUN (≤9 pts) ×2',
    tag_no_giruda: 'NO-GIRUDA ×2',
    tag_no_friend: 'NO-FRIEND ×2',
    resultColPlayer: 'Player',
    resultColRole: 'Role',
    resultColTricks: 'Tricks',
    resultColDelta: 'Hand',
    resultColTotal: 'Total',
    btnNextRound: 'Next Hand',

    // Settings Modal
    settingsTitle: 'Table Settings',
    settingDifficulty: 'Bot Strength',
    settingLanguage: 'Language',
    settingFourColor: '4-Color Deck (♠ ♥ ♦ ♣)',
    settingBadges: 'Card Badges (Mighty, Trump, Points)',
    settingHintStrip: 'Live Rule Hint Bar',
    settingCrt: 'CRT Scanlines',
    settingSound: 'Sound Effects',
    settingSpeed: 'Bot Pace',
    speedRelaxed: 'Relaxed',
    speedNormal: 'Normal',
    speedBrisk: 'Brisk',
    btnReplayTutorial: 'Replay 3-Min Tutorial',
    btnResetScores: 'Reset Scores',
    footerOpenSource: 'Open-Source Go + WebAssembly · GitHub',
    footerAlsoPlay: 'Also play Classic Whist →',

    // Card Tracker Drawer
    trackerTitle: 'Card Memory Tracker',
    trackerSub: 'Played cards fade out. Green = your hand.',
    trackerSubKitty: 'Played cards fade out. Green = hand, blue = buried kitty.',
    trackerRemainingPts: 'Point Cards Left: {n} / 20',
    trackerRemainingTrumps: '{suit} Trumps Left: {n}',

    // AI Coach Messages
    coachTitle: 'AI Coach',
    coachWinChance: 'Est. Win: {pct}%',
    coach_bid_suit: 'Bid {amount} {suit}: {trumps} trumps project about {expected} team points with Kitty and Friend.',
    coach_bid_nt: 'Bid {amount} No-Giruda: Strong Aces and stoppers project about {expected} points without trump.',
    coach_bid_pass_open: 'Pass: Your hand is too weak to open at 13 suited or 12 No-Giruda.',
    coach_bid_pass: 'Pass: Your hand lacks the trump length or high cards to beat {current}.',
    coach_bid_deal_miss: 'Declare Deal Miss: You hold no Joker and at most one non-Mighty point card. Take a fresh deal.',
    coach_kitty_bank_one: 'Bury these 3 cards: Locks in +1 safe point and trims weak side suits.',
    coach_kitty_bank: 'Bury these 3 cards: Locks in +{banked} safe points and trims weak side suits.',
    coach_kitty_void: 'Bury these 3 cards: Clears a side-suit void so you can ruff enemy leads.',
    coach_kitty_switch: 'Switch Giruda to {giruda} (bid {contract}): The kitty makes this trump suit much stronger.',
    coach_friend_mighty: 'Call Mighty ({card}): Keeps the unbeatable card off the Opposition and recruits a strong ally.',
    coach_friend_joker: 'Call Joker: You hold Mighty already; partnering with the Joker locks down both top cards.',
    coach_friend_giruda_ace: 'Call Giruda Ace ({card}): Secures top trump control while you keep Joker Call.',
    coach_friend_giruda_honor: 'Call {card}: Adds the highest missing Giruda honor to your team.',
    coach_friend_side_ace: 'Call {card}: Covers a key side suit where you need control.',
    coach_friend_first_trick: 'Call Trick 1 Winner: You hold the key honors. Lead low on Trick 1 to recruit a strong ally.',
    coach_friend_no_friend: 'Declare No Friend (×2): You dominate trumps and hold both top cards. Play solo for double points.',
    coach_play_forced: 'Play {card}: Only legal move.',
    coach_play_joker_call: 'Lead {card} with Joker Call: Forces out and neutralizes the unseen Joker.',
    coach_play_joker_forced_call: 'Play Joker: Joker Call forces it out, so save Mighty for a bigger trick.',
    coach_play_mighty_lead: 'Lead Mighty ({card}): Holds tempo and sweeps remaining points.',
    coach_play_mighty_win: 'Play Mighty ({card}): Wins this high-value trick outright.',
    coach_play_joker_lead: 'Lead Joker calling {suit}: Wins automatically on Tricks 2–9 and pulls {suit} points.',
    coach_play_joker_win: 'Play Joker: Wins the trick unless Mighty follows behind you.',
    coach_play_draw_trump: 'Lead Giruda ({card}): Draws enemy trumps so your side winners stay safe.',
    coach_play_cash_ace: 'Lead {card}: Cashes the highest remaining card in this suit.',
    coach_play_probe_lead: 'Lead {card}: Tests the table without risking point cards.',
    coach_play_ruff: 'Ruff with {card}: Void in the led suit, so trump in to take the trick.',
    coach_play_win_cheap: 'Win with {card}: Takes the trick at minimal cost.',
    coach_play_feed_partner: 'Feed {card}: Your ally is winning this trick, so donate a point card now.',
    coach_play_dump_trash: 'Discard {card}: Opponents control this trick, so protect your point cards and trumps.',
    coach_play_general: 'Play {card}: Best expected score across Go Monte Carlo simulations.',

    // Interactive Tutorial Steps
    tutBadge: 'TUTORIAL',
    tutExit: 'Exit Tutorial',
    tutStepBid: 'Step 1 (Bidding): You hold 5 Hearts (A♥ K♥ Q♥) and the Joker. Bid 14 ♥ or 13 ♥ to win the auction.',
    tutStepKitty: 'Step 2 (Kitty): You drew J♥, 10♣, and Q♦. Bury 10♦, Q♦, and 4♦ to bank 2 points and clear Diamonds.',
    tutStepFriend: 'Step 3 (Friend): You hold the Joker and 6 Hearts, but not Mighty (♠A). Call ♠A to recruit its holder.',
    tutStepTrick1: 'Step 4 (Trick 1): Hearts are dimmed because Declarer cannot lead Giruda on Trick 1, and Joker has 0 power. Lead ♠K or ♣10.',
    tutStepMidgame: 'Step 5 (Play): Draw enemy Hearts on Tricks 2–9, use your Joker for points, and watch who plays ♠A. Tap AI Coach anytime.',
    tutStepComplete: 'Tutorial complete. Ready for a full match against the bots?',
  },

  ko: {
    loadingWasm: 'Go WebAssembly AI 엔진을 시작하는 중…',
    titleBrand: '홈으로',
    titleLang: '언어 전환',
    titleSound: '효과음 켜기 또는 끄기',
    titleSettings: '설정',
    guideModalTitle: '마이티 규칙 가이드',

    btnGuide: '규칙 가이드',
    btnTracker: '카드 카운팅',
    btnCoach: 'AI 코치',
    btnNewHand: '새 판',
    btnQuickPlay: '실전 대국 시작',
    btnClose: '닫기',
    btnCancel: '취소',

    // Welcome modal
    welcomeEyebrow: '대한민국 정통 5인 전략 카드게임',
    welcomeTitle: '마이티',
    welcomeLead:
      '경매로 주공이 되어 바닥패 3장을 정리하고, 숨은 프렌드와 2 대 3으로 점수 카드 20장을 겨루세요.',
    welcomeCard1Title: '3분 튜토리얼',
    welcomeCard1Desc: '비딩, 바닥패 정리, 프렌드 지목, 마이티, 조커콜을 한 판으로 직접 익히세요.',
    welcomeCard2Title: '바로 대국 시작',
    welcomeCard2Desc: '미나, 준호, 소라, 태현 AI와 즉시 대국합니다. 규칙 힌트와 AI 코치를 언제든 쓸 수 있습니다.',
    welcomeCard3Title: '시각 규칙서',
    welcomeCard3Desc: '기루다별 카드 서열 시뮬레이터, 점수 계산, 실전 전략, 영한 용어 사전을 확인하세요.',
    welcomeDifficulty: 'AI 난이도',

    // Difficulty
    diffCasual: '입문',
    diffClub: '표준',
    diffMaster: '고수',

    // HUD & Roles
    roundLabel: '{n}라운드',
    trickLabel: '{n}/10 턴',
    contractPending: '경매 진행 중',
    friendLabel: '프렌드',
    rulingTeam: '여당',
    oppTeam: '야당',
    roleDeclarer: '주공',
    roleFriend: '프렌드',
    roleHiddenFriend: '숨은 프렌드',
    rolePassed: '패스',
    friendFirstTrick: '초구 프렌드',
    friendNoFriend: '노프렌드 (×2)',
    tricksCount: '{n}승',
    tricksWonTooltip: '{n}트릭 획득',
    tricksWonTooltipOne: '1트릭 획득',
    ptsCount: '{n}점',

    // Bidding Panel
    bidPanelTitle: '주공 경매',
    bidCurrentHighest: '현재 최고 공약',
    bidNoneYet: '아직 공약 없음. 기루다 13 이상, 노기루다 12 이상.',
    bidChooseSuit: '기루다 선택',
    bidChooseAmt: '목표 점수 (20점 만점)',
    bidBtnSubmit: '{amount} {suit} 공약',
    bidBtnPass: '패스',
    bidBtnDealMiss: '딜 미스 선언',
    bidWaiting: '{name} 고민 중…',
    bidAllPassBanner: '모두 패스했습니다. 카드를 다시 나눕니다.',
    bidDealMissBanner: '{name} 딜 미스 선언. 카드를 다시 나눕니다.',

    // Kitty Panel
    kittyTitle: '바닥패 정리',
    kittyDesc: '13장 중 3장을 골라 비공개로 버리세요. 버린 점수 카드도 주공 점수로 들어갑니다.',
    kittySelected: '선택: {n} / 3장',
    kittyBanked: '확보 점수: +{pts}점',
    kittySwitchLabel: '기루다 유지 또는 변경',
    kittyKeep: '{suit} 유지 ({amt})',
    kittySwitchCost: '{suit} 변경 → {amt}',
    kittyConfirm: '3장 버리기',
    kittyWait: '{name} 바닥패 정리 중…',

    // Friend Panel
    friendTitle: '프렌드 지목',
    friendDesc: '지목한 카드를 가진 플레이어가 숨은 아군이 됩니다. 카드가 나올 때까지 정체는 비밀입니다.',
    friendQuickPicks: '추천 프렌드',
    friendOtherCard: '또는 직접 카드 선택',
    friendOptMighty: '마이티 ({card})',
    friendOptJoker: '조커',
    friendOptGirudaA: '기루다 A ({card})',
    friendOptGirudaK: '기루다 K ({card})',
    friendOptFirstTrick: '초구 프렌드',
    friendOptNoFriend: '노프렌드 (단독 ×2)',
    friendSelfWarn: '내가 가진 카드입니다. 2배 보너스 없이 1 대 4로 진행됩니다.',
    friendConfirm: '프렌드 확정 및 시작',
    friendWait: '{name} 프렌드 선택 중…',

    // Joker & Joker Call prompts
    jokerLeadTitle: '조커 선공: 무늬 지정',
    jokerLeadPrompt: '상대가 따라 내야 할 무늬를 고르세요:',
    jokerLeadTrick1Note: '초구 규칙: 1턴에는 기루다를 부를 수 없고, 조커 힘은 0입니다.',
    jokerCallTitle: '조커콜 발동',
    jokerCallPrompt: '{card} 카드로 조커콜을 발동할까요? 조커 보유자는 힘없는 조커를 반드시 내야 합니다.',
    jokerCallYes: '조커콜 발동',
    jokerCallNo: '그냥 내기',

    // Active Table Banners & Trick Status
    bannerJokerCall: '조커콜 발동: 조커 필수 (힘 0)',
    bannerJokerSuit: '조커 지정 무늬: {suit}',
    bannerMighty: '{name}, 마이티({card}) 출격!',
    bannerJokerSniped: '조커콜에 조커가 저격당했습니다!',
    bannerFriendReveal: '{name}님이 프렌드로 공개되었습니다!',
    bannerTrickWon: '{name}, {n}턴 승리 (+{pts}점)',
    bannerTrickWonOne: '{name}, {n}턴 승리 (+1점)',
    bannerTrickWonZero: '{name}, {n}턴 승리',

    // Contextual bottom hint strip
    hintYourTurnBid: '비딩 차례입니다. 기루다와 목표 점수(13~20, 노기루다 12+)를 고르거나 패스하세요.',
    hintYourTurnKitty: '버릴 카드 3장을 고르세요. 약한 무늬의 10, J, Q를 버리면 안전하게 점수를 챙깁니다.',
    hintYourTurnFriend: '내가 없는 강한 카드(마이티나 조커)를 프렌드로 지목하세요.',
    hintTrick1Lead: '초구 선공: 기루다({giruda})는 낼 수 없고, 1턴 조커는 힘이 없습니다.',
    hintYourLead: '선공 차례입니다. 카드를 내거나 {jokerCall} 선공으로 조커를 노리세요.',
    hintYourLeadPlain: '선공 차례입니다. 원하는 카드를 내세요.',
    hintFollowSuit: '{suit} 선공. 같은 무늬를 내거나 마이티({mighty}) 또는 조커를 내세요.',
    hintFollowJokerCall: '조커콜 발동 중. 조커를 내야 하며, 마이티로 피할 수 있습니다.',
    hintFollowVoid: '{suit} 무늬가 없습니다. {giruda}로 간하거나 아군에게 점수를 주고, 아니면 낮은 패를 버리세요.',
    hintFollowVoidNT: '{suit} 무늬가 없습니다. 아군이 이기면 점수를 주고, 아니면 낮은 패를 버리세요.',
    hintTrick10: '마지막 10턴입니다. 막구에서는 조커의 힘이 0입니다.',
    hintBotThinking: '{name} 생각 중…',

    // Illegal Card Tooltip Reasons
    reason_first_trick_no_giruda: '초구에는 기루다로 선공할 수 없습니다.',
    reason_joker_call_must_play_joker: '조커콜이 발동되어 조커나 마이티만 낼 수 있습니다.',
    reason_must_follow_suit: '선공 무늬를 따라 내거나 마이티 또는 조커를 내세요.',

    // Round Summary Modal
    resultRulingWon: '여당 승리!',
    resultOppWon: '야당 승리!',
    resultPointsSummary: '여당 {ruling}점 (공약 {contract}점) · 야당 {opp}점',
    resultBreakdown: '주공 {d}점 + 프렌드 {f}점 + 바닥패 {k}점 = 총 {total} / 20점',
    resultBreakdownSolo: '주공 {d}점 + 바닥패 {k}점 = 총 {total} / 20점',
    resultFormula: '기본 {base} × 배수 {mult} = 단위 {unit}점',
    resultKittyLabel: '버린 바닥패:',
    tag_run: '런 (20점) ×2',
    tag_back_run: '백런 (9점 이하) ×2',
    tag_no_giruda: '노기루다 ×2',
    tag_no_friend: '노프렌드 ×2',
    resultColPlayer: '플레이어',
    resultColRole: '역할',
    resultColTricks: '승수',
    resultColDelta: '이번 판',
    resultColTotal: '누적',
    btnNextRound: '다음 판',

    // Settings Modal
    settingsTitle: '테이블 설정',
    settingDifficulty: 'AI 난이도',
    settingLanguage: '언어',
    settingFourColor: '4색 카드 덱 (♠ ♥ ♦ ♣)',
    settingBadges: '카드 배지 표시 (마이티, 기루다, 점수)',
    settingHintStrip: '실시간 규칙 안내 바',
    settingCrt: 'CRT 주사선 효과',
    settingSound: '효과음',
    settingSpeed: '봇 속도',
    speedRelaxed: '느리게',
    speedNormal: '보통',
    speedBrisk: '빠르게',
    btnReplayTutorial: '3분 튜토리얼 다시 하기',
    btnResetScores: '누적 점수 초기화',
    footerOpenSource: '오픈소스 Go + WebAssembly · GitHub',
    footerAlsoPlay: '정통 4인 휘스트도 해보기 →',

    // Card Tracker Drawer
    trackerTitle: '카드 카운팅',
    trackerSub: '나온 카드는 흐려집니다. 초록은 내 손패입니다.',
    trackerSubKitty: '나온 카드는 흐려집니다. 초록은 손패, 파랑은 버린 바닥패입니다.',
    trackerRemainingPts: '남은 점수 카드: {n} / 20장',
    trackerRemainingTrumps: '남은 {suit} 기루다: {n}장',

    // AI Coach Messages
    coachTitle: 'AI 코치',
    coachWinChance: '예상 승률: {pct}%',
    coach_bid_suit: '{amount} {suit} 공약 추천: 기루다 {trumps}장과 바닥패, 프렌드까지 합쳐 약 {expected}점이 기대됩니다.',
    coach_bid_nt: '{amount} 노기루다 추천: 에이스와 높은 카드가 탄탄해 약 {expected}점이 기대됩니다.',
    coach_bid_pass_open: '패스 추천: 13 기루다나 12 노기루다로 시작하기에 패가 약합니다.',
    coach_bid_pass: '패스 추천: 현재 공약({current}점)을 안정적으로 넘기기 어렵습니다.',
    coach_bid_deal_miss: '딜 미스 선언 추천: 조커가 없고 ♠A 제외 점수 카드가 1장 이하입니다. 패를 다시 받으세요.',
    coach_kitty_bank_one: '이 3장을 버리세요: +1점을 미리 확보하고 약한 무늬를 정리합니다.',
    coach_kitty_bank: '이 3장을 버리세요: +{banked}점을 미리 확보하고 약한 무늬를 정리합니다.',
    coach_kitty_void: '이 3장을 버리세요: 한 무늬를 비워 기루다로 간할 기회를 만듭니다.',
    coach_kitty_switch: '기루다를 {giruda}로 변경(공약 {contract}): 바닥패 덕분에 새 기루다가 훨씬 강합니다.',
    coach_friend_mighty: '마이티({card}) 지목 추천: 가장 강한 미보유 카드를 아군으로 확보합니다.',
    coach_friend_joker: '조커 지목 추천: 마이티와 조커를 함께 쥐어 주도권을 장악합니다.',
    coach_friend_giruda_ace: '기루다 A({card}) 지목 추천: 조커콜을 쥐고 있으므로 기루다 최상위 카드를 영입하세요.',
    coach_friend_giruda_honor: '{card} 지목 추천: 기루다의 빈 최상위 카드를 보강합니다.',
    coach_friend_side_ace: '{card} 지목 추천: 약한 사이드 무늬 제어력을 채워 줍니다.',
    coach_friend_first_trick: '초구 프렌드 추천: 핵심 카드를 이미 가졌으니 1턴에 강한 아군을 영입하세요.',
    coach_friend_no_friend: '노프렌드(×2) 추천: 기루다와 특수패가 압도적입니다. 단독 2배 승부를 노리세요.',
    coach_play_forced: '{card} 내기: 규칙상 유일하게 낼 수 있는 카드입니다.',
    coach_play_joker_call: '{card} 조커콜 선공: 아직 나오지 않은 상대 조커를 끌어내 무력화합니다.',
    coach_play_joker_forced_call: '조커 내기: 조커콜에 걸렸으므로 마이티는 더 큰 턴을 위해 아끼세요.',
    coach_play_mighty_lead: '마이티({card}) 선공: 후반 주도권을 잡고 남은 점수를 쓸어 담습니다.',
    coach_play_mighty_win: '마이티({card}) 내기: 점수가 많이 걸린 턴을 확실히 가져옵니다.',
    coach_play_joker_lead: '조커 선공 ({suit} 지정): 2~9턴에 무조건 이기며 {suit} 점수 카드를 끌어냅니다.',
    coach_play_joker_win: '조커 내기: 뒤에 마이티만 없다면 확실히 이깁니다.',
    coach_play_draw_trump: '기루다({card}) 선공: 상대 기루다를 먼저 뽑아 후반 사이드 카드를 지킵니다.',
    coach_play_cash_ace: '{card} 선공: 이 무늬에 남은 최고 카드로 깔끔하게 이깁니다.',
    coach_play_probe_lead: '{card} 선공: 점수 카드를 아끼면서 안전하게 간을 봅니다.',
    coach_play_ruff: '기루다({card})로 간: 선공 무늬가 없으므로 기루다로 턴을 가져옵니다.',
    coach_play_win_cheap: '{card} 내기: 최소 비용으로 현재 턴을 이깁니다.',
    coach_play_feed_partner: '{card} 물주기: 아군이 이미 이기고 있으니 점수 카드를 챙겨 주세요.',
    coach_play_dump_trash: '{card} 버리기: 상대가 이기는 턴이므로 점수 카드와 기루다를 아끼세요.',
    coach_play_general: '{card} 추천: Go 몬테카를로 시뮬레이션에서 기대 점수가 가장 높습니다.',

    // Interactive Tutorial Steps
    tutBadge: '튜토리얼',
    tutExit: '튜토리얼 종료',
    tutStepBid: '1단계 (비딩): 하트 5장(A♥ K♥ Q♥)과 조커가 있습니다. 14 ♥ 또는 13 ♥를 공약해 주공이 되세요.',
    tutStepKitty: '2단계 (바닥패): J♥, 10♣, Q♦를 받았습니다. 10♦, Q♦, 4♦를 버려 2점을 확보하고 다이아를 비우세요.',
    tutStepFriend: '3단계 (프렌드): 조커와 하트 6장은 있지만 마이티(♠A)가 없습니다. ♠A를 프렌드로 지목하세요.',
    tutStepTrick1: '4단계 (초구): 주공은 초구에 기루다를 낼 수 없고 조커 힘도 0입니다. ♠K나 ♣10으로 시작하세요.',
    tutStepMidgame: '5단계 (실전): 2~9턴에 A♥·K♥로 기루다를 뽑고, 조커로 점수를 모으며 누가 ♠A를 내는지 보세요. AI 코치도 활용해 보세요.',
    tutStepComplete: '튜토리얼 완료. 이제 실전 대국에 도전해 보세요.',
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
