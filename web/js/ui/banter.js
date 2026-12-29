// Mighty — Context-Aware Bot Avatar Easter Egg Banter (EN / KO)
// Strictly uses publicly observable table state only:
// NEVER reads private bot hands, hidden kitty, or unrevealed friendPlayer!

import {
  SUIT_NO_TRUMP,
  SUIT_SYMBOLS,
  JOKER_ID,
  getMightyCard,
  formatCardText,
} from './cards-svg.js?v=20261229d';
import { SUIT_NAMES, BOT_NAMES } from '../i18n.js?v=20261229d';

// Seats: 1 = Mina, 2 = Junho, 3 = Sora, 4 = Taehyun
const POKE_LINES = {
  en: {
    1: [
      'Hey! Keep your eyes on the table!',
      'Trying to read my mind? Good luck!',
      'Poke me again and I am saving my trump for you!',
    ],
    2: [
      'Whoa! Watch the elbows!',
      'Trying to rattle me? Not happening!',
      'Keep tapping and I am bidding 16 next round!',
    ],
    3: [
      'Hmm? Something on my face?',
      'My poker face is unbreakable.',
      'Poking me will not reveal the secret Friend.',
    ],
    4: [
      'Distraction tactics? Clever.',
      'Careful. I am counting point cards.',
      'Five pokes? That will cost you a score card.',
    ],
  },
  ko: {
    1: [
      '어머! 카드 보셔야죠, 저 말고요!',
      '제 속마음 읽으려는 거죠? 어림없어요!',
      '자꾸 찌르면 기루다 아껴뒀다 쓸 거예요!',
    ],
    2: [
      '앗! 자꾸 왜 찌르세요!',
      '멘탈 흔들기 작전인가요? 안 통합니다!',
      '계속 누르면 다음 판 16 부릅니다?',
    ],
    3: [
      '음? 제 얼굴에 뭐 묻었나요?',
      '포커페이스는 절대 안 무너져요.',
      '아무리 찔러도 프렌드가 누군진 안 알려줘요.',
    ],
    4: [
      '시선 분산 작전인가요? 재치 있네요.',
      '조심하세요. 점수 카드 세는 중입니다.',
      '자꾸 찌르시면 점수 카드 하나 받겠습니다.',
    ],
  },
};

function interpolate(str, params = {}) {
  return str.replace(/\{([a-zA-Z0-9_]+)\}/g, (_, k) => (k in params ? String(params[k]) : `{${k}}`));
}

function pickUnique(pool, lastText) {
  if (!pool || pool.length === 0) return '';
  if (pool.length === 1) return pool[0];
  const filtered = pool.filter((line) => line !== lastText);
  const src = filtered.length > 0 ? filtered : pool;
  return src[Math.floor(Math.random() * src.length)];
}

/**
 * Pick a context-aware Easter egg line for a Mighty bot seat (1..4).
 * FAIR-PLAY GUARANTEE: Never accesses s.hands, s.kitty, s.discardedKitty, or
 * s.friendPlayer before s.friendRevealed === true.
 */
export function pickMightyBanter(seat, ctx, lang = 'en') {
  const L = lang === 'ko' ? 'ko' : 'en';
  const s = ctx?.state;
  if (!s || seat < 1 || seat > 4) return '';

  const pokeCount = ctx.pokeCount || 1;
  const lastText = ctx.lastText || '';

  // Rapid-poke Easter egg escalation (3rd, 4th, 5th+ tap within window)
  if (pokeCount >= 3) {
    const pokePool = POKE_LINES[L][seat];
    const idx = Math.min(pokeCount - 3, pokePool.length - 1);
    return pokePool[idx];
  }

  const isKo = L === 'ko';
  const prog = ctx.progress || { rulingPublic: 0, oppositionPublic: 0, capturedByPlayer: [0, 0, 0, 0, 0] };
  const aiLevel = ctx.aiLevel ?? 50;
  const curTrick = s.currentTrick || [];
  const winSeat = ctx.currentTrickWinner ?? -1;
  const scores = s.cumulativeScores || [0, 0, 0, 0, 0];
  const maxScore = Math.max(...scores);
  const minScore = Math.min(...scores);
  const hasStandings = !(maxScore === 0 && minScore === 0);

  const urgent = [];
  const context = [];
  const ambient = [];

  // ==================== BIDDING PHASE ====================
  if (s.phase === 'bidding') {
    const hb = s.highestBid;
    if (s.passed?.[seat]) {
      const passLines = {
        1: isKo ? '전 빠졌어요. 주공 쟁탈전 화이팅!' : 'I\'m out. Good luck winning the auction!',
        2: isKo ? '이번엔 패스! 뒤에서 지켜볼게요.' : 'Passed this round. Watching from the stands!',
        3: isKo ? '무리할 판은 아니네요. 양보할게요.' : 'Too rich for me. All yours.',
        4: isKo ? '깔끔하게 패스. 수비도 승산이 있죠.' : 'Passing cleanly. Defense pays well too.',
      };
      urgent.push(passLines[seat]);
    } else if (hb && hb.player === seat) {
      const bidLabel = `${hb.amount} ${SUIT_SYMBOLS[hb.suit] || 'NT'}`;
      const leadBidLines = {
        1: isKo ? '{bid} 불렀어요! 이길 분 계신가요?' : 'Bid {bid}! Anyone daring to top that?',
        2: isKo ? '{bid}! 이번 판 주공은 제 겁니다!' : '{bid}! This contract has my name on it!',
        3: isKo ? '{bid}에 걸어봤어요. 조용히 가보죠.' : 'Going {bid}. Let\'s see who blinks.',
        4: isKo ? '{bid}면 충분히 계산이 섭니다.' : '{bid} looks mathematically sound.',
      };
      urgent.push(interpolate(leadBidLines[seat], { bid: bidLabel }));
    } else if (hb && hb.player === 0) {
      const reactYouBid = {
        1: isKo ? '오, 자신 있으시네요! 공약 꽤 높은데요?' : 'Bold bid! Feeling lucky about the kitty?',
        2: isKo ? '세게 부르시네요! 막아볼 맛 나겠는데요?' : 'Big call! Makes defending way more fun!',
        3: isKo ? '흥미로운 공약이네요. 지켜보겠어요.' : 'Ambitious call. Let\'s see it hold.',
        4: isKo ? '높게 잡으셨네요. 수비하기 좋겠습니다.' : 'High contract. Could be a juicy defense.',
      };
      context.push(reactYouBid[seat]);
    } else {
      const waitBid = {
        1: isKo ? '누가 먼저 공약 부를까요? 두근두근!' : 'Who\'s opening the auction?',
        2: isKo ? '눈치 싸움 시작이네요! 과감하게 가보죠!' : 'Staring contest! Someone make a bid!',
        3: isKo ? '조용히 흐름을 보는 중이에요.' : 'Reading the room before I speak.',
        4: isKo ? '점수 카드 비율을 계산 중입니다.' : 'Weighing the odds before bidding.',
      };
      context.push(waitBid[seat]);
    }
  }

  // ==================== KITTY / FRIEND PICK PHASE ====================
  if (s.phase === 'kitty' || s.phase === 'friend') {
    if (seat === s.declarer) {
      const decPick = {
        1: isKo ? '잠깐만요! 바닥패 정리하고 있어요.' : 'Hold on! Sorting the kitty right now.',
        2: isKo ? '바닥패 대박인가? 곧 시작합니다!' : 'Sorting my kitty! Get ready!',
        3: isKo ? '신중하게 고르는 중이에요. 잠시만요.' : 'Choosing carefully. Just a moment.',
        4: isKo ? '최적의 구성을 맞추는 중입니다.' : 'Optimizing the discard. Almost ready.',
      };
      urgent.push(decPick[seat]);
    } else if (s.declarer === 0) {
      const waitYou = {
        1: isKo ? '주공님, 프렌드 잘 고르셔야 해요!' : 'Pick your Friend wisely, Declarer!',
        2: isKo ? '바닥패에 뭐가 들었길래 그렇게 고민해요?' : 'What did you find in that kitty?',
        3: isKo ? '누구를 프렌드로 부르실지 궁금하네요.' : 'Curious who you\'ll call as Friend.',
        4: isKo ? '기루다 바꿀지 말지도 중요하죠.' : 'Kitty discards can decide the whole round.',
      };
      urgent.push(waitYou[seat]);
    } else {
      const waitBot = {
        1: isKo ? '누가 프렌드가 될까요? 기대돼요!' : 'Wonder who gets called as Friend!',
        2: isKo ? '주공이 뭘 숨기려는 건지 궁금하네요!' : 'What is the Declarer cooking up?',
        3: isKo ? '포커페이스 준비 완료.' : 'Poker face ready.',
        4: isKo ? '곧 첫 트릭이 시작되겠네요.' : 'First trick coming up shortly.',
      };
      urgent.push(waitBot[seat]);
    }
  }

  // ==================== PLAYING PHASE ====================
  if (s.phase === 'playing' || s.phase === 'round_end') {
    const giruda = s.giruda;
    const mightyCard = getMightyCard(giruda);
    const mightyOnTable = curTrick.some((pl) => pl.card === mightyCard);
    const jokerOnTable = curTrick.some((pl) => pl.card === JOKER_ID);
    const isDeclarer = seat === s.declarer;
    const isRevealedFriend = !!s.friendRevealed && seat === s.friendPlayer;
    const isNoFriend = s.friendSpec?.type === 'no_friend';
    const isConfirmedOpp =
      !isDeclarer && (isNoFriend || (!!s.friendRevealed && seat !== s.friendPlayer));
    const isMysteryStage = !isDeclarer && !isNoFriend && !s.friendRevealed;

    // 1. High-drama cards on the current trick
    if (mightyOnTable) {
      const mLines = {
        1: isKo ? '마이티 등판! 이건 못 막죠!' : 'Mighty hits the felt! Unstoppable!',
        2: isKo ? '으악, 마이티가 여기서 나오네요!' : 'Boom! There goes the Mighty!',
        3: isKo ? '마이티가 빠졌네요. 기억해 둬야죠.' : 'Mighty is out. Good to know.',
        4: isKo ? '마이티 소진 완료. 이제 계산이 편해졌네요.' : 'Mighty spent. Endgame just got clearer.',
      };
      urgent.push(mLines[seat]);
    } else if (s.trickJokerCallActive) {
      const jcLines = {
        1: isKo ? '조커콜! 조커 가진 분 긴장되시겠어요!' : 'Joker Call! Someone is sweating right now!',
        2: isKo ? '조커콜 들어왔어요! 피할 곳 없습니다!' : 'Joker Call! Nowhere to hide!',
        3: isKo ? '날카로운 조커콜이네요.' : 'Sharp Joker Call.',
        4: isKo ? '조커 사냥 타이밍이 정확하네요.' : 'Textbook Joker Call timing.',
      };
      urgent.push(jcLines[seat]);
    } else if (jokerOnTable) {
      const jkLines = {
        1: isKo ? '조커 등장! 판이 요동치네요!' : 'Joker on the table! Things just got wild!',
        2: isKo ? '조커 한 방! 흐름 제대로 타는데요?' : 'Here comes the Joker!',
        3: isKo ? '조커가 빠졌군요. 이제 편해졌어요.' : 'Joker is out of the way now.',
        4: isKo ? '조커 타이밍, 눈여겨봐야겠네요.' : 'Interesting moment to drop the Joker.',
      };
      urgent.push(jkLines[seat]);
    } else if (curTrick.length > 0 && winSeat === seat) {
      const winLines = {
        1: isKo ? '지금은 제 카드가 1등이에요!' : 'Leading this trick so far!',
        2: isKo ? '이 트릭은 제 겁니다! 점수 다 가져갈게요!' : 'This trick is mine! Hand over the points!',
        3: isKo ? '조용히 챙겨가겠습니다.' : 'I\'ll quietly take this one.',
        4: isKo ? '현재까진 제가 유리하네요.' : 'Holding the trick right now.',
      };
      context.push(winLines[seat]);
    }

    // 2. Strictly public role & score pressure
    const rulingPts = prog.rulingPublic ?? 0;
    const oppPts = prog.oppositionPublic ?? 0;
    const contract = s.contract || 13;
    const oppTarget = Math.max(1, 21 - contract);
    const trickNo = s.trickNumber || 1;

    if (isDeclarer) {
      if (rulingPts >= contract) {
        const madeLines = {
          1: isKo ? '공약 달성! 런까지 노려볼까요?' : 'Contract made! Dare we go for a Run?',
          2: isKo ? '공약 완료! 이제 런까지 가볼까요!' : 'Contract locked! Full speed for a Run!',
          3: isKo ? '목표는 채웠어요. 깔끔하게 마무리하죠.' : 'Contract secured. Finishing cleanly.',
          4: isKo ? '목표 점수 달성. 추가 득점을 노려보죠.' : 'Contract met. Pushing for extra margin.',
        };
        context.push(madeLines[seat]);
      } else if (trickNo >= 6 && rulingPts <= contract - 4) {
        const sweatLines = {
          1: isKo ? '어라, 점수가 좀 모자라네요... 힘내야지!' : 'Running short on points... gotta rally!',
          2: isKo ? '잠깐, 백런은 안 돼요! 지금부터 반격입니다!' : 'No way I\'m getting Back-Run! Rally time!',
          3: isKo ? '조금 빠듯하네요. 집중해야겠어요.' : 'Getting tight. Time to focus.',
          4: isKo ? '계산이 빡빡하네요. 한 점도 못 내줍니다.' : 'Tight margin. Every point matters now.',
        };
        context.push(sweatLines[seat]);
      } else if (giruda === SUIT_NO_TRUMP) {
        context.push(
          isKo ? '노기루다 승부! 정면 돌파합니다.' : 'No-Giruda contract! Pure power play.'
        );
      } else if (isNoFriend) {
        context.push(
          isKo ? '노프렌드 독주! 혼자서도 충분해요.' : 'No Friend needed! Going solo.'
        );
      }
    } else if (isRevealedFriend) {
      const decName = BOT_NAMES[L][s.declarer] || '';
      if (s.declarer === 0) {
        const allyLines = {
          1: isKo ? '주공님, 제가 든든하게 받쳐드릴게요!' : 'Got your back, Declarer! Let\'s win this!',
          2: isKo ? '우리 팀 갑시다! 런까지 밀어붙여요!' : 'Same team! Let\'s crush this contract!',
          3: isKo ? '드디어 합류했네요. 뒤는 맡겨두세요.' : 'Cover blown. I\'ve got your flank.',
          4: isKo ? '합류 완료. 공약 달성까지 지원하겠습니다.' : 'Teamwork online. Let\'s bring it home.',
        };
        context.push(allyLines[seat]);
      } else {
        const revealLines = {
          1: isKo ? '짜잔! 사실 제가 {dec} 편이었어요!' : 'Surprise! I was with {dec} all along!',
          2: isKo ? '드디어 정체 공개! {dec}, 제가 돕겠습니다!' : 'Mystery solved! Backing up {dec}!',
          3: isKo ? '이제 숨길 필요 없네요. {dec} 쪽입니다.' : 'No need to hide now. I\'m with {dec}.',
          4: isKo ? '역할 공개. {dec} 공약을 지원합니다.' : 'Role revealed. Supporting {dec}\'s bid.',
        };
        context.push(interpolate(revealLines[seat], { dec: decName }));
      }
    } else if (isConfirmedOpp) {
      if (oppPts >= oppTarget) {
        const setLines = {
          1: isKo ? '공약 저지 성공! 야당 승리예요!' : 'Contract broken! Opposition takes it!',
          2: isKo ? '야당 대승리! 공약 제대로 꺾었어요!' : 'Defense wins! We shut down the contract!',
          3: isKo ? '공약이 무너졌네요. 깔끔한 수비였어요.' : 'Contract defeated. Clean defense.',
          4: isKo ? '수비 목표 달성. 완벽한 차단입니다.' : 'Opposition locked it up. Well defended.',
        };
        context.push(setLines[seat]);
      } else {
        const oppLines = {
          1: isKo ? '야당끼리 뭉쳐서 점수 카드 지켜내요!' : 'Opposition unite! Guard those point cards!',
          2: isKo ? '공약 절대 못 주죠! 점수 뺏어옵시다!' : 'Don\'t let them make it! Grab every point!',
          3: isKo ? '주공 쪽 점수를 끊어내는 게 핵심이에요.' : 'Cut off their points and we win.',
          4: isKo ? '야당은 {need}점만 막으면 이깁니다.' : 'Defense only needs {need} points total.',
        };
        context.push(interpolate(oppLines[seat], { need: oppTarget }));
      }
    } else if (isMysteryStage) {
      // Applied IDENTICALLY to all non-declarer bots before Friend reveals -> 0% info leak!
      const pokerLines = {
        1: isKo ? '숨은 프렌드 누구지? 왜 저를 쳐다보세요?' : 'Who\'s the hidden Friend? Don\'t look at me!',
        2: isKo ? '전 무조건 야당이에요! 아마도요...?' : 'I swear I\'m Opposition... probably!',
        3: isKo ? '프렌드 정체요? 직접 추리해 보세요.' : 'My lips are sealed. Keep guessing.',
        4: isKo ? '다들 내는 카드를 보니 슬슬 감이 오네요.' : 'Watching everyone\'s leads for the Friend.',
      };
      context.push(pokerLines[seat]);
      if (s.friendSpec?.type === 'card' && s.friendSpec.card >= 0) {
        const fc = formatCardText(s.friendSpec.card, L);
        const cardWatch = {
          1: isKo ? '{card} 누가 쥐고 있을까요? 궁금하네!' : 'Wonder who is holding {card} right now?',
          2: isKo ? '{card} 나오기 전까진 아무도 못 믿어요!' : 'Trust no one until {card} hits the felt!',
          3: isKo ? '{card}, 언제 나올지 지켜보죠.' : 'Waiting to see when {card} appears.',
          4: isKo ? '{card} 소유자를 추적 중입니다.' : 'Narrowing down who holds {card}.',
        };
        context.push(interpolate(cardWatch[seat], { card: fc }));
      }
    }

    // Giruda flavor
    if (giruda >= 0 && giruda <= 3) {
      const gLabel = `${SUIT_SYMBOLS[giruda]} ${SUIT_NAMES[L][giruda]}`;
      const gLines = {
        1: isKo ? '{suit} 기루다 판이네요. 타이밍이 중요해요!' : '{suit} is Giruda. Timing is everything!',
        2: isKo ? '{suit} 기루다! 화끈하게 한 판 가보죠!' : '{suit} Giruda! Let\'s make sparks fly!',
        3: isKo ? '{suit} 남은 장수 잘 세어두고 계시죠?' : 'Counting how many {suit} are left?',
        4: isKo ? '{suit} 기루다 컨트롤이 승부처입니다.' : 'Controlling {suit} decides the hand.',
      };
      ambient.push(interpolate(gLines[seat], { suit: gLabel }));
    }
  }

  // ==================== CUMULATIVE LEADERBOARD FLAVOR ====================
  if (hasStandings) {
    if (scores[seat] === maxScore && scores[seat] > 0) {
      const leadLines = {
        1: isKo ? '지금 제가 선두예요! 방심 안 할게요.' : 'Top of the board! Staying sharp.',
        2: isKo ? '1위 자리 기분 좋은데요? 따라와 보세요!' : 'First place feels great! Try catching up!',
        3: isKo ? '조용히 선두를 지키고 있어요.' : 'Quietly holding the lead.',
        4: isKo ? '점수판 선두 유지 중입니다.' : 'Leading the standings so far.',
      };
      ambient.push(leadLines[seat]);
    } else if (scores[seat] === minScore && scores[seat] < 0) {
      const trailLines = {
        1: isKo ? '점수 좀 만회해야겠어요! 이번 판 노려볼래요.' : 'Time to bounce back on the scoreboard!',
        2: isKo ? '지금은 꼴찌지만 한 방이면 역전이에요!' : 'Down on points, one big hand changes everything!',
        3: isKo ? '아직 판은 많이 남았어요.' : 'Plenty of rounds left to climb back.',
        4: isKo ? '손실 만회 구간이네요. 침착하게 가죠.' : 'Recovering from a deficit. Patience wins.',
      };
      ambient.push(trailLines[seat]);
    }
  }

  // ==================== TURN & AI TIER AMBIENT ====================
  if (s.currentPlayer === 0 && s.phase === 'playing') {
    const turnLines = {
      1: isKo ? '차례예요! 어떤 카드를 내실지 궁금해요.' : 'Your turn! Curious what you\'ll play.',
      2: isKo ? '자, 당신 차례! 멋진 한 수 보여줘요!' : 'Your move! Show us something bold!',
      3: isKo ? '천천히 고민하세요. 기다리고 있을게요.' : 'Take your time. I\'m watching closely.',
      4: isKo ? '신중하게 고르세요. 전 점수 세고 있습니다.' : 'Choose carefully. I\'m tracking points.',
    };
    ambient.push(turnLines[seat]);
  }

  if (aiLevel >= 70) {
    const highLines = {
      1: isKo ? '오늘 테이블 수준 꽤 높네요!' : 'High-level table today! Love the challenge.',
      2: isKo ? '전력 승부 갑니다! 긴장하세요!' : 'Full strength mode! Don\'t blink!',
      3: isKo ? '작은 실수도 놓치지 않을게요.' : 'I won\'t miss a single slip.',
      4: isKo ? '고난도 AI 가동 중. 정밀하게 계산합니다.' : 'Calculating every line carefully.',
    };
    ambient.push(highLines[seat]);
  } else if (aiLevel <= 35) {
    const lowLines = {
      1: isKo ? '편하게 한 판 즐겨요!' : 'Relaxed table vibe today!',
      2: isKo ? '가볍게 워밍업! 그래도 재밌게 쳐봐요!' : 'Warm-up pace! Still playing for fun.',
      3: isKo ? '여유롭게 카드 쳐보죠.' : 'Easygoing pace. Enjoy the round.',
      4: isKo ? '부담 없이 감 잡기 좋은 판이네요.' : 'Good pace to get a feel for Mighty.',
    };
    ambient.push(lowLines[seat]);
  }

  // Guarantee non-empty fallback
  if (ambient.length === 0) {
    const fallback = {
      1: isKo ? '마이티는 역시 심리전이 재밌어요!' : 'Mind games are the best part of Mighty!',
      2: isKo ? '한 방 역전이 있는 게 마이티죠!' : 'One trick can flip the whole round!',
      3: isKo ? '조용히 지켜보고 있어요.' : 'Watching every card.',
      4: isKo ? '20점 중 몇 점이 어디로 갈까요?' : 'Tracking all 20 point cards.',
    };
    ambient.push(fallback[seat]);
  }

  const chosenPool = urgent.length > 0 ? urgent : context.length > 0 ? [...context, ambient[0]].filter(Boolean) : ambient;
  return pickUnique(chosenPool, lastText);
}

export const MIGHTY_POKE_LINES = POKE_LINES;
