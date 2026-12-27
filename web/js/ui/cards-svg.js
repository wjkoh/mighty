// Mighty — Physical 3D-Tilting Holofoil & Gold-Framed Playing Card Renderer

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

function suitGlyphSvg(suit, size = 32) {
  switch (suit) {
    case SUIT_SPADES:
      return `<svg viewBox="0 0 32 32" width="${size}" height="${size}" aria-hidden="true"><path fill="currentColor" d="M16 2.5C11.2 9 3.6 13.8 3.6 19.4c0 3.6 2.9 5.9 6.1 5.9 2.2 0 4-1.1 5-2.6-.3 2.6-1.3 4.9-3.3 6.8h9.2c-2-1.9-3-4.2-3.3-6.8 1 1.5 2.8 2.6 5 2.6 3.2 0 6.1-2.3 6.1-5.9 0-5.6-7.6-10.4-12.4-16.9z"/></svg>`;
    case SUIT_HEARTS:
      return `<svg viewBox="0 0 32 32" width="${size}" height="${size}" aria-hidden="true"><path fill="currentColor" d="M16 28.8C15.5 28.3 3.6 20.3 3.6 12c0-4.4 3.4-7.8 7.4-7.8 2.5 0 4.2 1.3 5 3.1.8-1.8 2.5-3.1 5-3.1 4 0 7.4 3.4 7.4 7.8 0 8.3-11.9 16.3-12.4 16.8z"/></svg>`;
    case SUIT_DIAMONDS:
      return `<svg viewBox="0 0 32 32" width="${size}" height="${size}" aria-hidden="true"><path fill="currentColor" d="M16 2 28 16 16 30 4 16 16 2z"/></svg>`;
    case SUIT_CLUBS:
      return `<svg viewBox="0 0 32 32" width="${size}" height="${size}" aria-hidden="true"><path fill="currentColor" d="M16 3.2a5.7 5.7 0 0 0-3.3 10.3 5.7 5.7 0 1 0-3.3 10.6c2.2 0 4.1-1.1 5.1-2.8-.3 2.8-1.3 5.1-3.2 7.1h9.4c-1.9-2-2.9-4.3-3.2-7.1 1 1.7 2.9 2.8 5.1 2.8a5.7 5.7 0 1 0-3.3-10.6A5.7 5.7 0 0 0 16 3.2z"/></svg>`;
    default:
      return '';
  }
}

function courtCrownSvg(rank) {
  if (rank === 11) {
    return `<svg class="court-ornament" viewBox="0 0 48 28" aria-hidden="true"><path fill="#f59e0b" stroke="#78350f" stroke-width="1.5" d="M4 23 8 7l10 8 6-12 6 12 10-8 4 16H4z"/><rect x="6" y="23" width="36" height="3.5" rx="1.5" fill="#b45309"/></svg>`;
  }
  if (rank === 10) {
    return `<svg class="court-ornament" viewBox="0 0 48 28" aria-hidden="true"><path fill="#f59e0b" stroke="#78350f" stroke-width="1.5" d="M6 23c3-9 9-13 18-19 9 6 15 10 18 19H6z"/><circle cx="24" cy="14" r="3.4" fill="#fffbeb"/></svg>`;
  }
  return `<svg class="court-ornament" viewBox="0 0 48 28" aria-hidden="true"><path fill="#f59e0b" stroke="#78350f" stroke-width="1.5" d="M24 3 38 14 24 25 10 14 24 3z"/><path fill="#fffbeb" d="M24 9l6 5-6 5-6-5 6-5z"/></svg>`;
}

/**
 * Attach live Balatro-style 3D perspective tilt + specular light tracking to a card element.
 */
export function attachCardTilt(el) {
  el.addEventListener('pointermove', (e) => {
    if (el.classList.contains('card-illegal')) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = (e.clientX - rect.left) / rect.width; // 0..1
    const py = (e.clientY - rect.top) / rect.height; // 0..1
    const ry = (px - 0.5) * 26; // deg
    const rx = (0.5 - py) * 22; // deg
    el.style.setProperty('--rx', `${rx.toFixed(1)}deg`);
    el.style.setProperty('--ry', `${ry.toFixed(1)}deg`);
    el.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
    el.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
  });
  el.addEventListener('pointerleave', () => {
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
    el.style.setProperty('--mx', '50%');
    el.style.setProperty('--my', '35%');
  });
}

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
  if (isPt) el.classList.add('card-is-point');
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

  const foilSheen = `<span class="card-foil-sheen" aria-hidden="true"></span>`;

  if (isJoker) {
    el.innerHTML = `
      <span class="card-face">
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
        ${foilSheen}
      </span>
      ${badgeHtml}
      ${newTag}
    `;
    el.setAttribute('aria-label', lang === 'ko' ? '조커' : 'Joker');
    if (size === 'hand' || size === 'trick') attachCardTilt(el);
    return el;
  }

  const rankLabel = RANK_LABELS[r];
  const suitSym = SUIT_SYMBOLS[s];
  let centerHtml = '';

  if (r === 12) {
    centerHtml = `
      <span class="card-center center-ace ${isMighty ? 'mighty-halo' : ''}">
        ${suitGlyphSvg(s, size === 'mini' ? 22 : size === 'guide' ? 32 : 46)}
      </span>
    `;
  } else if (r >= 9 && r <= 11) {
    centerHtml = `
      <span class="card-center center-court">
        ${courtCrownSvg(r)}
        <span class="court-letter">${rankLabel}</span>
        ${suitGlyphSvg(s, size === 'mini' ? 16 : size === 'guide' ? 18 : 22)}
      </span>
    `;
  } else {
    centerHtml = `
      <span class="card-center center-num">
        ${suitGlyphSvg(s, size === 'mini' ? 20 : size === 'guide' ? 26 : 36)}
      </span>
    `;
  }

  el.innerHTML = `
    <span class="card-face">
      <span class="card-inner-frame" aria-hidden="true"></span>
      <span class="card-corner corner-tl">
        <span class="rank">${rankLabel}</span>
        <span class="suit">${suitSym}</span>
      </span>
      ${centerHtml}
      <span class="card-corner corner-br">
        <span class="rank">${rankLabel}</span>
        <span class="suit">${suitSym}</span>
      </span>
      ${ptDot}
      ${foilSheen}
    </span>
    ${badgeHtml}
    ${newTag}
  `;

  el.setAttribute('aria-label', `${rankLabel} of ${suitSym}`);
  if (size === 'hand' || size === 'trick') attachCardTilt(el);
  return el;
}

export function createCardBackElement(size = 'mini') {
  const el = document.createElement('div');
  el.className = `playing-card card-back card-size-${size}`;
  el.innerHTML = `<span class="card-face"><img src="./assets/card-back.webp" alt="" draggable="false" /></span>`;
  return el;
}
