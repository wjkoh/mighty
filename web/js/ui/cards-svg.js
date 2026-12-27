// Mighty — Crisp Integer-Grid Hi-Bit Pixel-Art Playing Card Renderer (shape-rendering="crispEdges")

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
  return c !== JOKER_ID && c >= 0 && (c % 13) >= 8;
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

// Helper: compile ASCII pixel art rows into crisp crispEdges <rect> SVG!
function pixelSvg(rows, colorMap, widthPx, heightPx, extraClass = '') {
  const h = rows.length;
  const w = rows[0].length;
  let rects = '';
  for (let y = 0; y < h; y++) {
    const row = rows[y];
    let x = 0;
    while (x < w) {
      const ch = row[x];
      if (ch === '.' || !colorMap[ch]) {
        x++;
        continue;
      }
      let run = 1;
      while (x + run < w && row[x + run] === ch) run++;
      rects += `<rect x="${x}" y="${y}" width="${run}" height="1" fill="${colorMap[ch]}"/>`;
      x += run;
    }
  }
  return `<svg class="px-svg ${extraClass}" viewBox="0 0 ${w} ${h}" width="${widthPx}" height="${heightPx}" shape-rendering="crispEdges" aria-hidden="true">${rects}</svg>`;
}

// Authentic 11x11 Hi-Bit Pixel Suit Pips
const PIXEL_SUITS = {
  [SUIT_SPADES]: [
    '.....X.....',
    '....XXX....',
    '...XXXXX...',
    '..XXXXXXX..',
    '.XXXXXXXXX.',
    'XXXXXXXXXXX',
    'XXXXXXXXXXX',
    '.XXXX.XXXX.',
    '..XX.X.XX..',
    '....XXX....',
    '...XXXXX...',
  ],
  [SUIT_HEARTS]: [
    '..XX...XX..',
    '.XXXX.XXXX.',
    'XXXXXXXXXXX',
    'XXXXXXXXXXX',
    'XXXXXXXXXXX',
    'XXXXXXXXXXX',
    '.XXXXXXXXX.',
    '..XXXXXXX..',
    '...XXXXX...',
    '....XXX....',
    '.....X.....',
  ],
  [SUIT_DIAMONDS]: [
    '.....X.....',
    '....XXX....',
    '...XXXXX...',
    '..XXXXXXX..',
    '.XXXXXXXXX.',
    'XXXXXXXXXXX',
    '.XXXXXXXXX.',
    '..XXXXXXX..',
    '...XXXXX...',
    '....XXX....',
    '.....X.....',
  ],
  [SUIT_CLUBS]: [
    '....XXX....',
    '...XXXXX...',
    '...XXXXX...',
    '....XXX....',
    '.XXX.X.XXX.',
    'XXXXXXXXXXX',
    'XXXXXXXXXXX',
    '.XXX.X.XXX.',
    '....XXX....',
    '...XXXXX...',
    '..XXXXXXX..',
  ],
};

// Authentic 15x11 Pixel-Art Royal Emblems for K, Q, J (strictly symmetric)
const PIXEL_KING = [
  '.O...........O.',
  '.OG...OOO...GO.',
  '.OG..OGGGO..GO.',
  '.OGG.OGGGO.GGO.',
  '.OGGGOGGGOGGGO.',
  '.OGGGGGGGGGGGO.',
  '.OGGGRGBGRGGGO.',
  '.OGGGGGGGGGGGO.',
  '.OOOOOOOOOOOOO.',
  '..ODDDDDDDDDO..',
  '..OOOOOOOOOOO..',
];

const PIXEL_QUEEN = [
  '......OOO......',
  '.....OGGGO.....',
  '..O..OGPGO..O..',
  '.OGO.OGGGO.OGO.',
  '.OGGOGGGGGOGGO.',
  '..OGGGGGGGGGO..',
  '..OGGOGBGOGGO..',
  '..OGGGGGGGGGO..',
  '..OOOOOOOOOOO..',
  '...ODDDDDDDO...',
  '...OOOOOOOOO...',
];

const PIXEL_JACK = [
  '......OOO......',
  '.....OGGGO.....',
  '....OGGBGGO....',
  '...OGGBBBGGO...',
  '..OGGBBGBBGGO..',
  '.OGGBBGGGBBGGO.',
  '..OGGBBGBBGGO..',
  '...OGGBBBGGO...',
  '....OGGBGGO....',
  '.....OGGGO.....',
  '......OOO......',
];

const COURT_COLORS = {
  O: '#181b24',
  G: '#ffbe0b',
  D: '#cc7a00',
  R: '#fe5f55',
  B: '#009dff',
  P: '#2ec4b6',
};

function suitPixelSvg(suit, sizePx) {
  const rows = PIXEL_SUITS[suit];
  if (!rows) return '';
  return pixelSvg(rows, { X: 'currentColor' }, sizePx, sizePx, 'px-suit-glyph');
}

function courtPixelSvg(rank, wPx, hPx) {
  const rows = rank === 11 ? PIXEL_KING : rank === 10 ? PIXEL_QUEEN : PIXEL_JACK;
  return pixelSvg(rows, COURT_COLORS, wPx, hPx, 'court-ornament');
}

export function attachCardTilt(el) {
  el.addEventListener('pointermove', (e) => {
    if (el.classList.contains('card-illegal')) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const ry = (px - 0.5) * 28;
    const rx = (0.5 - py) * 24;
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
      ? `<span class="card-pt-dot" title="${lang === 'ko' ? '점수 카드 (1점)' : 'Point card (1 pt)'}">★</span>`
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
          <img class="card-joker-art px-img" src="./assets/joker-px.png" alt="Joker" draggable="false" />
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
  const cornerPipSize = size === 'guide' ? 13 : size === 'trick' ? 15 : 17;
  let centerHtml = '';

  if (r === 12) {
    centerHtml = `
      <span class="card-center center-ace ${isMighty ? 'mighty-halo' : ''}">
        ${suitPixelSvg(s, size === 'mini' ? 22 : size === 'guide' ? 38 : size === 'trick' ? 48 : 56)}
      </span>
    `;
  } else if (r >= 9 && r <= 11) {
    centerHtml = `
      <span class="card-center center-court">
        ${courtPixelSvg(r, size === 'guide' ? 30 : size === 'trick' ? 38 : 45, size === 'guide' ? 22 : size === 'trick' ? 28 : 33)}
        <span class="court-letter">${rankLabel}</span>
        ${suitPixelSvg(s, size === 'guide' ? 17 : size === 'trick' ? 20 : 22)}
      </span>
    `;
  } else {
    centerHtml = `
      <span class="card-center center-num">
        ${suitPixelSvg(s, size === 'mini' ? 20 : size === 'guide' ? 30 : size === 'trick' ? 38 : 44)}
      </span>
    `;
  }

  el.innerHTML = `
    <span class="card-face">
      <span class="card-inner-frame" aria-hidden="true"></span>
      <span class="card-corner corner-tl">
        <span class="rank">${rankLabel}</span>
        <span class="suit">${suitPixelSvg(s, cornerPipSize)}</span>
      </span>
      ${centerHtml}
      <span class="card-corner corner-br">
        <span class="rank">${rankLabel}</span>
        <span class="suit">${suitPixelSvg(s, cornerPipSize)}</span>
      </span>
      ${ptDot}
      ${foilSheen}
    </span>
    ${badgeHtml}
    ${newTag}
  `;

  el.setAttribute('aria-label', `${SUIT_SYMBOLS[s]}${rankLabel}`);
  if (size === 'hand' || size === 'trick') attachCardTilt(el);
  return el;
}

export function createCardBackElement(size = 'mini') {
  const el = document.createElement('div');
  el.className = `playing-card card-back card-size-${size}`;
  el.innerHTML = `<span class="card-face"><img class="px-img" src="./assets/card-back-px.png" alt="" draggable="false" /></span>`;
  return el;
}
