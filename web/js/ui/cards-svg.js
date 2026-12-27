// Mighty — Crisp Vector Playing Card Renderer & Custom Luxury Art Framing

export const SUIT_SPADES = 0;
export const SUIT_DIAMONDS = 1;
export const SUIT_HEARTS = 2;
export const SUIT_CLUBS = 3;
export const SUIT_NO_TRUMP = 4;
export const JOKER_ID = 52;

export const SUIT_SYMBOLS = ['♠', '♦', '♥', '♣', 'NT'];
export const RANK_LABELS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];

export const CARD_AS = 12;
export const CARD_AD = 25;
export const CARD_3C = 40;
export const CARD_3S = 1;

export function cardSuit(c) {
  return c === JOKER_ID || c < 0 ? -1 : (c / 13) | 0;
}

export function cardRank(c) {
  return c === JOKER_ID || c < 0 ? -1 : c % 13;
}

export function isPointCard(c) {
  return c !== JOKER_ID && c >= 0 && (c % 13) >= 8; // 10, J, Q, K, A
}

export function getMightyCard(giruda) {
  return giruda === SUIT_SPADES ? CARD_AD : CARD_AS;
}

export function getJokerCallCard(giruda) {
  return giruda === SUIT_CLUBS ? CARD_3S : CARD_3C;
}

export function formatCardText(card, lang = 'en') {
  if (card === JOKER_ID) return lang === 'ko' ? '조커' : 'Joker';
  if (card < 0) return '—';
  return `${SUIT_SYMBOLS[cardSuit(card)]}${RANK_LABELS[cardRank(card)]}`;
}

export function suitColorClass(suit, fourColor = false) {
  if (fourColor) {
    return ['suit-spades', 'suit-diamonds-4c', 'suit-hearts', 'suit-clubs-4c', 'suit-nt'][suit] || '';
  }
  return ['suit-spades', 'suit-diamonds', 'suit-hearts', 'suit-clubs', 'suit-nt'][suit] || '';
}

function suitGlyphSvg(suit, size = 28) {
  switch (suit) {
    case SUIT_SPADES:
      return `<svg viewBox="0 0 32 32" width="${size}" height="${size}" aria-hidden="true"><path fill="currentColor" d="M16 3C11.5 9.2 4 13.8 4 19.3 4 22.8 6.8 25 9.8 25c2.2 0 3.9-1.1 4.9-2.5-.3 2.5-1.3 4.8-3.2 6.5h9c-1.9-1.7-2.9-4-3.2-6.5 1 1.4 2.7 2.5 4.9 2.5 3 0 5.8-2.2 5.8-5.7C28 13.8 20.5 9.2 16 3z"/></svg>`;
    case SUIT_HEARTS:
      return `<svg viewBox="0 0 32 32" width="${size}" height="${size}" aria-hidden="true"><path fill="currentColor" d="M16 28.5C15.5 28 4 20.2 4 12.1 4 7.8 7.3 4.5 11.2 4.5c2.4 0 4.1 1.3 4.8 3 .7-1.7 2.4-3 4.8-3 3.9 0 7.2 3.3 7.2 7.6 0 8.1-11.5 15.9-12 16.4z"/></svg>`;
    case SUIT_DIAMONDS:
      return `<svg viewBox="0 0 32 32" width="${size}" height="${size}" aria-hidden="true"><path fill="currentColor" d="M16 2.5 27.5 16 16 29.5 4.5 16 16 2.5z"/></svg>`;
    case SUIT_CLUBS:
      return `<svg viewBox="0 0 32 32" width="${size}" height="${size}" aria-hidden="true"><path fill="currentColor" d="M16 3.5a5.5 5.5 0 0 0-3.2 10 5.5 5.5 0 1 0-3.2 10.3c2.1 0 4-1.1 5-2.7-.3 2.7-1.3 5-3.1 6.9h9c-1.8-1.9-2.8-4.2-3.1-6.9 1 1.6 2.9 2.7 5 2.7a5.5 5.5 0 1 0-3.2-10.3A5.5 5.5 0 0 0 16 3.5z"/></svg>`;
    default:
      return '';
  }
}

function courtCrownSvg(rank) {
  if (rank === 11) {
    // King: geometric 3-point gold crown
    return `<svg class="court-ornament" viewBox="0 0 48 28" aria-hidden="true"><path fill="#c99b32" d="M4 24 8 8l10 8 6-12 6 12 10-8 4 16H4z"/><rect x="6" y="24" width="36" height="3" rx="1.5" fill="#9a721a"/></svg>`;
  }
  if (rank === 10) {
    // Queen: refined lotus coronet
    return `<svg class="court-ornament" viewBox="0 0 48 28" aria-hidden="true"><path fill="#c99b32" d="M6 23c3-9 9-13 18-19 9 6 15 10 18 19H6z"/><circle cx="24" cy="14" r="3.2" fill="#fdfbf6"/></svg>`;
  }
  // Jack: diamond heraldic crest
  return `<svg class="court-ornament" viewBox="0 0 48 28" aria-hidden="true"><path fill="#c99b32" d="M24 3 38 14 24 25 10 14 24 3z"/><path fill="#fdfbf6" d="M24 9l6 5-6 5-6-5 6-5z"/></svg>`;
}

/**
 * Render an interactive DOM playing card element.
 *
 * Options:
 * - giruda: active Giruda suit (0..4)
 * - trickNumber: 1..10 (used to mark Joker powerless on Trick 1 & 10)
 * - showBadges: boolean (MIGHTY / JOKER / CALL / TRUMP / PTS badges)
 * - fourColor: boolean (4-color deck mode)
 * - lang: 'en' | 'ko'
 * - size: 'hand' | 'trick' | 'mini' | 'guide'
 * - isNew: boolean (newly picked-up kitty card)
 * - isCoach: boolean (highlighted by AI Coach)
 * - isSelected: boolean (staged for kitty discard)
 * - legal: boolean (default true)
 * - illegalTooltip: string
 */
export function createCardElement(card, opts = {}) {
  const {
    giruda = SUIT_NO_TRUMP,
    trickNumber = 0,
    showBadges = true,
    fourColor = false,
    lang = 'en',
    size = 'hand',
    isNew = false,
    isCoach = false,
    isSelected = false,
    legal = true,
    illegalTooltip = '',
  } = opts;

  const el = document.createElement('button');
  el.type = 'button';
  el.className = `playing-card card-size-${size}`;
  el.dataset.card = String(card);

  const mightyCard = getMightyCard(giruda);
  const jokerCallCard = getJokerCallCard(giruda);
  const isMighty = card === mightyCard;
  const isJoker = card === JOKER_ID;
  const isJokerCall = card === jokerCallCard;
  const s = cardSuit(card);
  const r = cardRank(card);
  const isTrump = !isJoker && !isMighty && giruda >= 0 && giruda <= 3 && s === giruda;
  const isPt = isPointCard(card);

  if (!isJoker) el.classList.add(suitColorClass(s, fourColor));
  if (isMighty) el.classList.add('card-is-mighty');
  if (isJoker) el.classList.add('card-is-joker');
  if (isTrump) el.classList.add('card-is-trump');
  if (isJokerCall) el.classList.add('card-is-jokercall');
  if (isSelected) el.classList.add('card-selected');
  if (isCoach) el.classList.add('card-coach');
  if (!legal) {
    el.classList.add('card-illegal');
    if (illegalTooltip) {
      el.title = illegalTooltip;
      el.dataset.reason = illegalTooltip;
    }
  }

  // Build top badge pill when helper badges are active
  let badgeHtml = '';
  if (showBadges) {
    if (isMighty) {
      badgeHtml = `<span class="card-badge badge-mighty">${lang === 'ko' ? '마이티' : 'MIGHTY'}</span>`;
    } else if (isJoker) {
      const powerless = trickNumber === 1 || trickNumber === 10;
      badgeHtml = powerless
        ? `<span class="card-badge badge-muted">${lang === 'ko' ? '힘없음' : '0 PWR'}</span>`
        : `<span class="card-badge badge-joker">${lang === 'ko' ? '조커' : 'JOKER'}</span>`;
    } else if (isJokerCall) {
      badgeHtml = `<span class="card-badge badge-call">${lang === 'ko' ? '조커콜' : 'J-CALL'}</span>`;
    } else if (isTrump) {
      badgeHtml = `<span class="card-badge badge-trump">${lang === 'ko' ? '기루' : 'TRUMP'}</span>`;
    }
  }

  const newTag = isNew
    ? `<span class="card-tag-new">${lang === 'ko' ? '바닥' : 'NEW'}</span>`
    : '';
  const ptDot =
    showBadges && isPt && !isMighty
      ? `<span class="card-pt-dot" title="${lang === 'ko' ? '점수 카드 (1점)' : 'Point Card (1 pt)'}">★</span>`
      : '';

  if (isJoker) {
    el.innerHTML = `
      <span class="card-corner corner-tl joker-corner">
        <span class="rank">★</span>
        <span class="joker-vtext">JOKER</span>
      </span>
      <span class="card-joker-art-wrap">
        <img class="card-joker-art" src="./assets/joker.webp" alt="Joker" draggable="false" />
      </span>
      <span class="card-corner corner-br joker-corner">
        <span class="rank">★</span>
        <span class="joker-vtext">JOKER</span>
      </span>
      ${badgeHtml}
      ${newTag}
    `;
    el.setAttribute('aria-label', lang === 'ko' ? '조커' : 'Joker');
    return el;
  }

  const rankLabel = RANK_LABELS[r];
  const suitSym = SUIT_SYMBOLS[s];
  let centerHtml = '';

  if (r === 12) {
    // Ace center
    centerHtml = `
      <span class="card-center center-ace ${isMighty ? 'mighty-halo' : ''}">
        ${suitGlyphSvg(s, size === 'mini' ? 22 : 42)}
      </span>
    `;
  } else if (r >= 9 && r <= 11) {
    // Court cards: J, Q, K
    centerHtml = `
      <span class="card-center center-court">
        ${courtCrownSvg(r)}
        <span class="court-letter">${rankLabel}</span>
        ${suitGlyphSvg(s, size === 'mini' ? 16 : 22)}
      </span>
    `;
  } else {
    // Number cards: 2..10
    centerHtml = `
      <span class="card-center center-num">
        ${suitGlyphSvg(s, size === 'mini' ? 20 : 34)}
      </span>
    `;
  }

  el.innerHTML = `
    <span class="card-corner corner-tl">
      <span class="rank">${rankLabel}</span>
      <span class="suit">${suitSym}</span>
    </span>
    ${centerHtml}
    <span class="card-corner corner-br">
      <span class="rank">${rankLabel}</span>
      <span class="suit">${suitSym}</span>
    </span>
    ${badgeHtml}
    ${ptDot}
    ${newTag}
  `;

  el.setAttribute('aria-label', `${rankLabel} of ${suitSym}`);
  return el;
}

export function createCardBackElement(size = 'mini') {
  const el = document.createElement('div');
  el.className = `playing-card card-back card-size-${size}`;
  el.innerHTML = `<img src="./assets/card-back.webp" alt="" draggable="false" />`;
  return el;
}
