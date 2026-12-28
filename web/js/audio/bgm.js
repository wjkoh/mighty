// Mighty — Public Domain Lounge BGM Synthesizer (Web Audio API)
// 6 Curated Compositions (100% Public Domain worldwide):
//   1. Scott Joplin — Solace: A Mexican Serenade (1909)
//   2. Erik Satie — Gnossienne No. 1 (1890)
//   3. Scott Joplin — The Entertainer, Lounge Stride (1902)
//   4. Scott Joplin — Bethena: A Concert Waltz (1905)
//   5. Claude Debussy — Arabesque No. 1 (1888)
//   6. Erik Satie — Je te veux (1902)

import { sound } from './sound.js?v=20261227w';

const NOTE_FREQ = {};
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
for (let oct = 1; oct <= 7; oct++) {
  for (let i = 0; i < 12; i++) {
    const midi = (oct + 1) * 12 + i;
    NOTE_FREQ[`${NOTE_NAMES[i]}${oct}`] = 440 * Math.pow(2, (midi - 69) / 12);
  }
}
for (let oct = 1; oct <= 7; oct++) {
  NOTE_FREQ[`Db${oct}`] = NOTE_FREQ[`C#${oct}`];
  NOTE_FREQ[`Eb${oct}`] = NOTE_FREQ[`D#${oct}`];
  NOTE_FREQ[`Gb${oct}`] = NOTE_FREQ[`F#${oct}`];
  NOTE_FREQ[`Ab${oct}`] = NOTE_FREQ[`G#${oct}`];
  NOTE_FREQ[`Bb${oct}`] = NOTE_FREQ[`A#${oct}`];
}

// 1. Scott Joplin — Solace: A Mexican Serenade (1909, Public Domain)
const JOPLIN_SOLACE = {
  id: 'joplin-solace',
  titleEn: 'Solace',
  titleKo: '솔라스 (세레나데)',
  composerEn: 'Scott Joplin',
  composerKo: '스콧 조플린',
  bpm: 72,
  beatsPerBar: 4,
  style: 'habanera',
  bars: [
    { bass: ['C2', 'G2'], chord: ['E3', 'G3', 'C4'], mel: [[0, 'E4', 1], [1, 'G4', 1], [2, 'C5', 1.5], [3.5, 'B4', 0.5]] },
    { bass: ['G2', 'D3'], chord: ['F3', 'G3', 'B3'], mel: [[0, 'A4', 1], [1, 'G4', 1], [2, 'F4', 1.5], [3.5, 'E4', 0.5]] },
    { bass: ['C2', 'G2'], chord: ['E3', 'G3', 'C4'], mel: [[0, 'D4', 0.75], [0.75, 'E4', 0.75], [1.5, 'G4', 1], [2.5, 'E4', 1.5]] },
    { bass: ['G2', 'D3'], chord: ['F3', 'G3', 'B3'], mel: [[0, 'D4', 2], [2, 'G4', 1.5]] },
    { bass: ['A2', 'E3'], chord: ['C4', 'E4', 'G4'], mel: [[0, 'E5', 1], [1, 'D5', 1], [2, 'C5', 1.5], [3.5, 'A4', 0.5]] },
    { bass: ['D2', 'A2'], chord: ['F3', 'A3', 'C4'], mel: [[0, 'B4', 1], [1, 'A4', 1], [2, 'F4', 1.5], [3.5, 'A4', 0.5]] },
    { bass: ['G2', 'D3'], chord: ['F3', 'G3', 'B3'], mel: [[0, 'G4', 1.5], [1.5, 'F4', 0.5], [2, 'E4', 1], [3, 'D4', 1]] },
    { bass: ['C2', 'G2'], chord: ['E3', 'G3', 'C4'], mel: [[0, 'C4', 3.4]] },
    { bass: ['F2', 'C3'], chord: ['A3', 'C4', 'F4'], mel: [[0, 'A4', 1], [1, 'C5', 1], [2, 'D5', 1.5], [3.5, 'C5', 0.5]] },
    { bass: ['C2', 'G2'], chord: ['E3', 'G3', 'C4'], mel: [[0, 'G4', 1], [1, 'A4', 1], [2, 'G4', 1.5], [3.5, 'E4', 0.5]] },
    { bass: ['D2', 'A2'], chord: ['F3', 'A3', 'D4'], mel: [[0, 'F4', 1], [1, 'G4', 1], [2, 'A4', 1], [3, 'B4', 1]] },
    { bass: ['G2', 'D3'], chord: ['F3', 'G3', 'B3'], mel: [[0, 'D5', 2], [2, 'B4', 1.5]] },
    { bass: ['C2', 'G2'], chord: ['E3', 'G3', 'C4'], mel: [[0, 'C5', 1], [1, 'G4', 1], [2, 'E5', 1.5], [3.5, 'D5', 0.5]] },
    { bass: ['F2', 'C3'], chord: ['A3', 'C4', 'E4'], mel: [[0, 'C5', 1], [1, 'A4', 1], [2, 'G4', 1], [3, 'F4', 1]] },
    { bass: ['G2', 'D3'], chord: ['F3', 'G3', 'B3'], mel: [[0, 'E4', 1], [1, 'G4', 1], [2, 'D4', 1], [3, 'B3', 1]] },
    { bass: ['C2', 'G2'], chord: ['E3', 'G3', 'C4'], mel: [[0, 'C4', 3.5]] },
  ],
};

// 2. Erik Satie — Gnossienne No. 1 (1890, Public Domain), smoky F minor card-lounge
const SATIE_GNOSSIENNE_1 = {
  id: 'satie-gnossienne-1',
  titleEn: 'Gnossienne No. 1',
  titleKo: '그노시엔느 1번',
  composerEn: 'Erik Satie',
  composerKo: '에릭 사티',
  bpm: 82,
  beatsPerBar: 4,
  style: 'lounge',
  bars: [
    { bass: ['F2', 'F2'], chord: ['C3', 'F3', 'Ab3'], mel: [[0, 'C5', 1], [1, 'Eb5', 1], [2, 'D5', 1], [3, 'C5', 1]] },
    { bass: ['F2', 'F2'], chord: ['C3', 'F3', 'Ab3'], mel: [[0, 'B4', 1], [1, 'C5', 2.6]] },
    { bass: ['F2', 'F2'], chord: ['C3', 'F3', 'Ab3'], mel: [[0, 'C5', 1], [1, 'Eb5', 1], [2, 'D5', 1], [3, 'C5', 1]] },
    { bass: ['C2', 'C2'], chord: ['G3', 'C4', 'E4'], mel: [[0, 'E5', 1], [1, 'C5', 2.6]] },
    { bass: ['Bb2', 'Bb2'], chord: ['F3', 'Bb3', 'Db4'], mel: [[0, 'F5', 1], [1, 'E5', 1], [2, 'Db5', 1], [3, 'C5', 1]] },
    { bass: ['F2', 'F2'], chord: ['C3', 'F3', 'Ab3'], mel: [[0, 'B4', 1], [1, 'Ab4', 2.6]] },
    { bass: ['C2', 'C2'], chord: ['G3', 'Bb3', 'E4'], mel: [[0, 'G4', 1], [1, 'Ab4', 1], [2, 'B4', 1], [3, 'C5', 1]] },
    { bass: ['F2', 'F2'], chord: ['C3', 'F3', 'Ab3'], mel: [[0, 'F4', 3.5]] },
    { bass: ['F2', 'F2'], chord: ['C3', 'F3', 'Ab3'], mel: [[0, 'Ab4', 1], [1, 'G4', 1], [2, 'F4', 1], [3, 'G4', 1]] },
    { bass: ['Bb2', 'Bb2'], chord: ['F3', 'Bb3', 'Db4'], mel: [[0, 'Bb4', 2], [2, 'Ab4', 1.6]] },
    { bass: ['C2', 'C2'], chord: ['G3', 'C4', 'E4'], mel: [[0, 'G4', 1], [1, 'Bb4', 1], [2, 'C5', 2]] },
    { bass: ['F2', 'F2'], chord: ['C3', 'F3', 'Ab3'], mel: [[0, 'F4', 3.5]] },
  ],
};

// 3. Scott Joplin — The Entertainer (1902, Public Domain), relaxed smoky lounge stride
const JOPLIN_ENTERTAINER = {
  id: 'joplin-entertainer',
  titleEn: 'The Entertainer',
  titleKo: '디 엔터테이너',
  composerEn: 'Scott Joplin',
  composerKo: '스콧 조플린',
  bpm: 84,
  beatsPerBar: 4,
  style: 'lounge',
  bars: [
    { bass: ['C2', 'G2'], chord: ['E3', 'G3', 'C4'], mel: [[0, 'D4', 0.5], [0.5, 'D#4', 0.5], [1, 'E4', 0.5], [1.5, 'C5', 1], [2.5, 'E4', 0.5], [3, 'C5', 1]] },
    { bass: ['C2', 'G2'], chord: ['E3', 'G3', 'C4'], mel: [[0, 'E4', 0.5], [0.5, 'C5', 2.5], [3, 'C5', 0.5], [3.5, 'D5', 0.5]] },
    { bass: ['C2', 'F2'], chord: ['E3', 'G3', 'C4'], mel: [[0, 'D#5', 0.5], [0.5, 'E5', 0.5], [1, 'C5', 0.5], [1.5, 'D5', 0.5], [2, 'E5', 1], [3, 'B4', 0.5], [3.5, 'D5', 0.5]] },
    { bass: ['C2', 'G2'], chord: ['E3', 'G3', 'C4'], mel: [[0, 'C5', 2.5], [2.5, 'D4', 0.5], [3, 'D#4', 0.5], [3.5, 'E4', 0.5]] },
    { bass: ['C2', 'G2'], chord: ['E3', 'G3', 'C4'], mel: [[0, 'C5', 1], [1, 'E4', 0.5], [1.5, 'C5', 1], [2.5, 'E4', 0.5], [3, 'C5', 1]] },
    { bass: ['A2', 'D2'], chord: ['F#3', 'A3', 'C4'], mel: [[0, 'A4', 0.5], [0.5, 'G4', 0.5], [1, 'F#4', 0.5], [1.5, 'A4', 0.5], [2, 'C5', 1], [3, 'E5', 1]] },
    { bass: ['G2', 'D3'], chord: ['F3', 'G3', 'B3'], mel: [[0, 'D5', 1], [1, 'C5', 0.5], [1.5, 'A4', 0.5], [2, 'D5', 2]] },
    { bass: ['G2', 'G2'], chord: ['F3', 'G3', 'B3'], mel: [[0, 'G4', 2.5], [2.5, 'D4', 0.5], [3, 'D#4', 0.5], [3.5, 'E4', 0.5]] },
    { bass: ['C2', 'G2'], chord: ['E3', 'G3', 'C4'], mel: [[0, 'C5', 1], [1, 'E4', 0.5], [1.5, 'C5', 1], [2.5, 'E4', 0.5], [3, 'C5', 1]] },
    { bass: ['F2', 'C3'], chord: ['A3', 'C4', 'F4'], mel: [[0, 'C5', 0.5], [0.5, 'D5', 0.5], [1, 'E5', 1], [2, 'C5', 0.5], [2.5, 'D5', 0.5], [3, 'E5', 1]] },
    { bass: ['C2', 'A2'], chord: ['E3', 'G3', 'C4'], mel: [[0, 'C5', 1], [1, 'A4', 0.5], [1.5, 'G4', 0.5], [2, 'E4', 1], [3, 'G4', 1]] },
    { bass: ['D2', 'G2'], chord: ['F3', 'A3', 'D4'], mel: [[0, 'A4', 1], [1, 'B4', 1], [2, 'C5', 1], [3, 'D5', 1]] },
    { bass: ['C2', 'E2'], chord: ['G3', 'C4', 'E4'], mel: [[0, 'E5', 1], [1, 'D5', 0.5], [1.5, 'C5', 0.5], [2, 'A4', 1], [3, 'G4', 1]] },
    { bass: ['F2', 'D2'], chord: ['A3', 'C4', 'F4'], mel: [[0, 'A4', 1], [1, 'C5', 1], [2, 'D5', 1], [3, 'C5', 1]] },
    { bass: ['G2', 'D3'], chord: ['F3', 'G3', 'B3'], mel: [[0, 'B4', 1], [1, 'A4', 1], [2, 'G4', 1], [3, 'B4', 1]] },
    { bass: ['C2', 'G2'], chord: ['E3', 'G3', 'C4'], mel: [[0, 'C5', 3.4]] },
  ],
};

// 4. Scott Joplin — Bethena: A Concert Waltz (1905, Public Domain), lush 3/4 ragtime waltz
const JOPLIN_BETHENA = {
  id: 'joplin-bethena',
  titleEn: 'Bethena Waltz',
  titleKo: '베데나 왈츠',
  composerEn: 'Scott Joplin',
  composerKo: '스콧 조플린',
  bpm: 92,
  beatsPerBar: 3,
  style: 'waltz',
  bars: [
    { bass: 'G2', chord: ['B3', 'D4', 'G4'], mel: [[0, 'B4', 1], [1, 'D5', 1], [2, 'G5', 1]] },
    { bass: 'E2', chord: ['B3', 'D4', 'G4'], mel: [[0, 'F#5', 1.5], [1.5, 'E5', 0.5], [2, 'D5', 1]] },
    { bass: 'A2', chord: ['C4', 'E4', 'G4'], mel: [[0, 'E5', 1.5], [1.5, 'C5', 0.5], [2, 'A4', 1]] },
    { bass: 'D2', chord: ['C4', 'F#4', 'A4'], mel: [[0, 'B4', 2], [2, 'A4', 1]] },
    { bass: 'G2', chord: ['B3', 'D4', 'G4'], mel: [[0, 'G4', 1], [1, 'B4', 1], [2, 'D5', 1]] },
    { bass: 'B2', chord: ['D4', 'F#4', 'A4'], mel: [[0, 'F#5', 2], [2, 'E5', 1]] },
    { bass: 'E2', chord: ['G#3', 'B3', 'D4'], mel: [[0, 'D5', 1.5], [1.5, 'C5', 0.5], [2, 'B4', 1]] },
    { bass: 'A2', chord: ['C4', 'E4', 'G4'], mel: [[0, 'C5', 2.5]] },
    { bass: 'C3', chord: ['E4', 'G4', 'B4'], mel: [[0, 'E5', 1], [1, 'G5', 1], [2, 'E5', 1]] },
    { bass: 'A2', chord: ['C4', 'E4', 'A4'], mel: [[0, 'D5', 1.5], [1.5, 'C5', 0.5], [2, 'A4', 1]] },
    { bass: 'B2', chord: ['D4', 'G4'], mel: [[0, 'B4', 1], [1, 'D5', 1], [2, 'G5', 1]] },
    { bass: 'E2', chord: ['B3', 'E4', 'G4'], mel: [[0, 'E5', 2], [2, 'B4', 1]] },
    { bass: 'C3', chord: ['E4', 'G4'], mel: [[0, 'C5', 1], [1, 'D5', 1], [2, 'E5', 1]] },
    { bass: 'A2', chord: ['C4', 'E4', 'G4'], mel: [[0, 'D5', 1.5], [1.5, 'C5', 0.5], [2, 'A4', 1]] },
    { bass: 'D2', chord: ['C4', 'F#4', 'A4'], mel: [[0, 'B4', 1], [1, 'A4', 1], [2, 'F#4', 1]] },
    { bass: 'G2', chord: ['B3', 'D4', 'G4'], mel: [[0, 'G4', 2.8]] },
  ],
};

// 5. Claude Debussy — Arabesque No. 1 (1888, Public Domain), shimmering Rhodes arpeggio lounge
const DEBUSSY_ARABESQUE_1 = {
  id: 'debussy-arabesque-1',
  titleEn: 'Arabesque No. 1',
  titleKo: '아라베스크 1번',
  composerEn: 'Claude Debussy',
  composerKo: '클로드 드뷔시',
  bpm: 82,
  beatsPerBar: 4,
  style: 'arpeggio',
  bars: [
    { arp: ['A2', 'E3', 'A3', 'C#4', 'E4'], mel: [[0, 'C#5', 2], [2, 'E5', 2]] },
    { arp: ['G#2', 'E3', 'G#3', 'B3', 'E4'], mel: [[0, 'B4', 2], [2, 'E5', 2]] },
    { arp: ['F#2', 'C#3', 'F#3', 'A3', 'C#4'], mel: [[0, 'A4', 1.5], [1.5, 'B4', 0.5], [2, 'C#5', 2]] },
    { arp: ['E2', 'B2', 'E3', 'G#3', 'B3'], mel: [[0, 'G#4', 3.4]] },
    { arp: ['C#2', 'G#2', 'C#3', 'E3', 'G#3'], mel: [[0, 'E5', 1.5], [1.5, 'D#5', 0.5], [2, 'C#5', 2]] },
    { arp: ['A2', 'E3', 'A3', 'C#4', 'E4'], mel: [[0, 'B4', 1.5], [1.5, 'A4', 0.5], [2, 'G#4', 2]] },
    { arp: ['F#2', 'C#3', 'F#3', 'A3', 'C#4'], mel: [[0, 'A4', 2], [2, 'F#4', 2]] },
    { arp: ['B2', 'F#3', 'B3', 'D#4', 'F#4'], mel: [[0, 'B4', 3.4]] },
    { arp: ['E2', 'B2', 'E3', 'G#3', 'B3'], mel: [[0, 'G#4', 1], [1, 'B4', 1], [2, 'E5', 2]] },
    { arp: ['A2', 'E3', 'A3', 'C#4', 'E4'], mel: [[0, 'F#5', 1.5], [1.5, 'E5', 0.5], [2, 'C#5', 2]] },
    { arp: ['G#2', 'D#3', 'G#3', 'B3', 'D#4'], mel: [[0, 'D#5', 2], [2, 'B4', 2]] },
    { arp: ['C#2', 'G#2', 'C#3', 'E3', 'G#3'], mel: [[0, 'C#5', 2], [2, 'G#4', 2]] },
    { arp: ['F#2', 'C#3', 'F#3', 'A3', 'C#4'], mel: [[0, 'A4', 1], [1, 'B4', 1], [2, 'C#5', 2]] },
    { arp: ['B2', 'F#3', 'A3', 'D#4', 'F#4'], mel: [[0, 'B4', 1.5], [1.5, 'A4', 0.5], [2, 'F#4', 2]] },
    { arp: ['E2', 'B2', 'E3', 'G#3', 'B3'], mel: [[0, 'G#4', 2], [2, 'F#4', 2]] },
    { arp: ['E2', 'B2', 'E3', 'G#3', 'E4'], mel: [[0, 'E4', 3.5]] },
  ],
};

// 6. Erik Satie — Je te veux (1902, Public Domain), upbeat Parisian café waltz
const SATIE_JE_TE_VEUX = {
  id: 'satie-je-te-veux',
  titleEn: 'Je te veux',
  titleKo: '난 당신을 원해요',
  composerEn: 'Erik Satie',
  composerKo: '에릭 사티',
  bpm: 98,
  beatsPerBar: 3,
  style: 'waltz',
  bars: [
    { bass: 'C2', chord: ['E3', 'G3', 'C4'], mel: [[0, 'E4', 1], [1, 'G4', 1], [2, 'C5', 1]] },
    { bass: 'C2', chord: ['E3', 'G3', 'C4'], mel: [[0, 'B4', 1], [1, 'A4', 1], [2, 'G4', 1]] },
    { bass: 'A2', chord: ['C4', 'E4'], mel: [[0, 'F#4', 1], [1, 'G4', 1], [2, 'E4', 1]] },
    { bass: 'D2', chord: ['F3', 'A3', 'C4'], mel: [[0, 'D4', 2.4]] },
    { bass: 'D2', chord: ['F3', 'A3', 'D4'], mel: [[0, 'D4', 1], [1, 'F4', 1], [2, 'A4', 1]] },
    { bass: 'G2', chord: ['F3', 'G3', 'B3'], mel: [[0, 'G4', 1], [1, 'F4', 1], [2, 'E4', 1]] },
    { bass: 'G2', chord: ['F3', 'G3', 'B3'], mel: [[0, 'D4', 1], [1, 'G4', 1], [2, 'B4', 1]] },
    { bass: 'C2', chord: ['E3', 'G3', 'C4'], mel: [[0, 'C5', 2.5]] },
    { bass: 'F2', chord: ['A3', 'C4', 'F4'], mel: [[0, 'A4', 1], [1, 'C5', 1], [2, 'F5', 1]] },
    { bass: 'C2', chord: ['E3', 'G3', 'C4'], mel: [[0, 'E5', 1.5], [1.5, 'D5', 0.5], [2, 'C5', 1]] },
    { bass: 'D2', chord: ['F3', 'A3', 'D4'], mel: [[0, 'B4', 1], [1, 'A4', 1], [2, 'F4', 1]] },
    { bass: 'G2', chord: ['F3', 'G3', 'B3'], mel: [[0, 'G4', 2.4]] },
    { bass: 'C2', chord: ['E3', 'G3', 'C4'], mel: [[0, 'E4', 1], [1, 'G4', 1], [2, 'C5', 1]] },
    { bass: 'F2', chord: ['A3', 'C4', 'F4'], mel: [[0, 'D5', 1.5], [1.5, 'C5', 0.5], [2, 'A4', 1]] },
    { bass: 'G2', chord: ['F3', 'G3', 'B3'], mel: [[0, 'G4', 1], [1, 'A4', 1], [2, 'B4', 1]] },
    { bass: 'C2', chord: ['E3', 'G3', 'C4'], mel: [[0, 'C5', 2.8]] },
  ],
};

const PLAYLIST = [
  JOPLIN_SOLACE,
  SATIE_GNOSSIENNE_1,
  JOPLIN_ENTERTAINER,
  JOPLIN_BETHENA,
  DEBUSSY_ARABESQUE_1,
  SATIE_JE_TE_VEUX,
];

function buildShuffledOrder(len, avoidFirst = -1) {
  const arr = Array.from({ length: len }, (_, i) => i);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  if (avoidFirst >= 0 && arr.length > 1 && arr[0] === avoidFirst) {
    [arr[0], arr[1]] = [arr[1], arr[0]];
  }
  return arr;
}

class LoungeBgm {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.trackBus = null;
    this.filter = null;
    this.delayNode = null;
    this.enabled = true;
    this.started = false;
    this.timer = 0;
    this.order = buildShuffledOrder(PLAYLIST.length);
    this.orderPos = 0;
    this.barIdx = 0;
    this.nextBarTime = 0;
    this.listeners = new Set();

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (!this.master || !this.ctx) return;
        const now = this.ctx.currentTime;
        if (document.hidden) {
          this.master.gain.cancelScheduledValues(now);
          this.master.gain.setTargetAtTime(0.0001, now, 0.15);
          this.stopScheduler();
        } else if (this.enabled) {
          this.ctx.resume().catch(() => {});
          this.master.gain.cancelScheduledValues(now);
          this.master.gain.setTargetAtTime(0.14, now, 0.35);
          this.nextBarTime = now + 0.1;
          this.startScheduler();
        }
      });
    }
  }

  getCurrentTrack() {
    return PLAYLIST[this.order[this.orderPos]] || PLAYLIST[0];
  }

  onTrackChange(cb) {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  notifyTrackChange() {
    const track = this.getCurrentTrack();
    for (const cb of this.listeners) {
      try { cb(track); } catch {}
    }
  }

  advanceTrackIndex() {
    const prevIdx = this.order[this.orderPos];
    this.orderPos++;
    if (this.orderPos >= this.order.length) {
      this.order = buildShuffledOrder(PLAYLIST.length, prevIdx);
      this.orderPos = 0;
    }
    this.barIdx = 0;
    this.notifyTrackChange();
  }

  resetTrackBus() {
    if (!this.ctx || !this.filter) return;
    const now = this.ctx.currentTime;
    if (this.trackBus) {
      const oldBus = this.trackBus;
      try {
        oldBus.gain.cancelScheduledValues(now);
        oldBus.gain.setValueAtTime(oldBus.gain.value, now);
        oldBus.gain.linearRampToValueAtTime(0.0001, now + 0.06);
        window.setTimeout(() => {
          try { oldBus.disconnect(); } catch {}
        }, 120);
      } catch {}
    }
    this.trackBus = this.ctx.createGain();
    this.trackBus.gain.value = 1.0;
    this.trackBus.connect(this.filter);
  }

  nextTrack() {
    this.advanceTrackIndex();
    if (this.ctx && this.enabled && !document.hidden) {
      this.resetTrackBus();
      this.nextBarTime = this.ctx.currentTime + 0.12;
      if (!this.started) this.startScheduler();
      else this.tick();
    }
    return this.getCurrentTrack();
  }

  ensureGraph() {
    if (this.ctx && this.master) return this.ctx;
    const ctx = sound.getSharedContext();
    if (!ctx) return null;
    this.ctx = ctx;

    this.master = this.ctx.createGain();
    this.master.gain.value = 0.0001;

    this.filter = this.ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 1500;
    this.filter.Q.value = 0.7;

    this.delayNode = this.ctx.createDelay(0.5);
    this.delayNode.delayTime.value = 0.22;
    const fb = this.ctx.createGain();
    fb.gain.value = 0.16;
    const wet = this.ctx.createGain();
    wet.gain.value = 0.2;

    this.filter.connect(this.master);
    this.filter.connect(this.delayNode);
    this.delayNode.connect(fb);
    fb.connect(this.delayNode);
    this.delayNode.connect(wet);
    wet.connect(this.master);
    this.master.connect(this.ctx.destination);
    this.resetTrackBus();
    return this.ctx;
  }

  setEnabled(on) {
    this.enabled = !!on;
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    if (this.enabled && !document.hidden) {
      sound.unlock(true);
      this.master.gain.setTargetAtTime(0.14, now, 0.28);
      this.nextBarTime = Math.max(this.nextBarTime, now + 0.08);
      if (!this.started) this.startScheduler();
      else this.tick();
    } else {
      this.master.gain.setTargetAtTime(0.0001, now, 0.18);
      this.stopScheduler();
    }
  }

  unlock() {
    if (!this.enabled) return;
    if (this.ctx && this.master && this.ctx.state === 'running' && this.started && !document.hidden) {
      return;
    }
    const ctx = this.ensureGraph();
    if (!ctx) return;
    sound.unlock(true);
    if (ctx.state !== 'running') {
      ctx.resume().then(() => {
        if (this.enabled && !document.hidden) {
          this.nextBarTime = Math.max(this.nextBarTime, ctx.currentTime + 0.08);
          if (!this.started) this.startScheduler();
          else this.tick();
        }
      }).catch(() => {});
    }
    if (!this.started) {
      this.startScheduler();
    } else {
      this.tick();
    }
    const now = ctx.currentTime;
    if (!document.hidden) {
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(0.14, now, 0.45);
    }
  }

  startScheduler() {
    if (this.started || !this.ctx) return;
    this.started = true;
    this.nextBarTime = this.ctx.currentTime + 0.15;
    this.timer = window.setInterval(() => this.tick(), 250);
    this.tick();
  }

  stopScheduler() {
    if (this.timer) {
      window.clearInterval(this.timer);
      this.timer = 0;
    }
    this.started = false;
  }

  playRhodesNote(note, t0, dur, vel = 0.16, isBass = false) {
    const freq = NOTE_FREQ[note];
    if (!freq || !this.ctx || !this.filter) return;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const g = this.ctx.createGain();

    osc1.type = isBass ? 'triangle' : 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, t0);
    osc2.frequency.setValueAtTime(freq * (isBass ? 2 : 3), t0);

    const g2 = this.ctx.createGain();
    g2.gain.value = isBass ? 0.14 : 0.1;

    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vel, t0 + 0.018);
    g.gain.exponentialRampToValueAtTime(vel * 0.4, t0 + Math.min(dur * 0.42, 0.55));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.1);

    osc1.connect(g);
    osc2.connect(g2);
    g2.connect(g);
    g.connect(this.trackBus || this.filter);

    osc1.start(t0);
    osc2.start(t0);
    osc1.stop(t0 + dur + 0.15);
    osc2.stop(t0 + dur + 0.15);
  }

  tick() {
    if (!this.ctx || !this.enabled || document.hidden) return;
    if (this.ctx.state !== 'running') return;

    if (this.nextBarTime < this.ctx.currentTime - 0.1) {
      this.nextBarTime = this.ctx.currentTime + 0.08;
    }

    const lookahead = 1.4;
    while (this.nextBarTime < this.ctx.currentTime + lookahead) {
      const track = this.getCurrentTrack();
      const bar = track.bars[this.barIdx];
      const beatSec = 60 / track.bpm;
      const tBar = this.nextBarTime;

      if (track.style === 'habanera') {
        this.playRhodesNote(bar.bass[0], tBar, beatSec * 1.4, 0.24, true);
        this.playRhodesNote(bar.bass[1], tBar + beatSec * 1.5, beatSec * 0.48, 0.18, true);
        this.playRhodesNote(bar.bass[1], tBar + beatSec * 2.0, beatSec * 0.9, 0.19, true);
        bar.chord.forEach((n, idx) => {
          this.playRhodesNote(n, tBar + beatSec * 1.0 + idx * 0.01, beatSec * 0.85, 0.09, false);
          this.playRhodesNote(n, tBar + beatSec * 3.0 + idx * 0.01, beatSec * 0.85, 0.085, false);
        });
      } else if (track.style === 'waltz') {
        if (bar.bass) {
          this.playRhodesNote(bar.bass, tBar, beatSec * 2.5, 0.23, true);
        }
        if (bar.chord) {
          bar.chord.forEach((n, idx) => {
            this.playRhodesNote(n, tBar + beatSec + idx * 0.012, beatSec * 0.9, 0.085, false);
            this.playRhodesNote(n, tBar + beatSec * 2 + idx * 0.012, beatSec * 0.85, 0.075, false);
          });
        }
      } else if (track.style === 'arpeggio' && bar.arp) {
        const [n0, n1, n2, n3, n4] = bar.arp;
        const seq = [n0, n1, n2, n3, n4, n3, n2, n1];
        const step = beatSec * 0.5;
        seq.forEach((n, idx) => {
          const isBass = idx === 0;
          this.playRhodesNote(n, tBar + idx * step, isBass ? beatSec * 3.2 : beatSec * 1.1, isBass ? 0.2 : 0.095, isBass);
        });
      } else {
        this.playRhodesNote(bar.bass[0], tBar, beatSec * 1.85, 0.22, true);
        this.playRhodesNote(bar.bass[1], tBar + beatSec * 2.0, beatSec * 1.85, 0.19, true);
        bar.chord.forEach((n, idx) => {
          this.playRhodesNote(n, tBar + beatSec * 1.0 + idx * 0.012, beatSec * 0.95, 0.095, false);
          this.playRhodesNote(n, tBar + beatSec * 3.0 + idx * 0.012, beatSec * 0.95, 0.09, false);
        });
      }

      if (bar.mel) {
        for (const [beatOff, note, lenBeats] of bar.mel) {
          this.playRhodesNote(note, tBar + beatOff * beatSec, lenBeats * beatSec * 0.94, 0.165, false);
        }
      }

      this.nextBarTime += beatSec * track.beatsPerBar;
      this.barIdx++;
      if (this.barIdx >= track.bars.length) {
        this.advanceTrackIndex();
        this.nextBarTime += 1.0;
      }
    }
  }
}

export const bgm = new LoungeBgm();
