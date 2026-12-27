// Mighty — Public Domain Lounge BGM Synthesizer (Web Audio API)
// Compositions (100% Public Domain worldwide):
//   1. Scott Joplin — Solace: A Mexican Serenade (1909)
//   2. Erik Satie — Gnossienne No. 1 (1890)

import { sound } from './sound.js?v=20261227k';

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

// Scott Joplin — Solace: A Mexican Serenade (1909, Public Domain), slow habanera card-lounge groove (2/4 -> 4 eighth-steps per bar)
const JOPLIN_SOLACE = {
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

// Erik Satie — Gnossienne No. 1 (1890, Public Domain), smoky card-lounge F minor pulse
const SATIE_GNOSSIENNE_1 = {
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
  ],
};

const PLAYLIST = [JOPLIN_SOLACE, SATIE_GNOSSIENNE_1];

class LoungeBgm {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.filter = null;
    this.delayNode = null;
    this.enabled = true;
    this.started = false;
    this.timer = 0;
    this.trackIdx = 0;
    this.barIdx = 0;
    this.nextBarTime = 0;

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

  ensureGraph() {
    if (this.ctx && this.master) return this.ctx;
    const ctx = sound.getSharedContext();
    if (!ctx) return null;
    this.ctx = ctx;

    this.master = this.ctx.createGain();
    this.master.gain.value = 0.0001;

    this.filter = this.ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 1450;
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
    g.connect(this.filter);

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
      const track = PLAYLIST[this.trackIdx];
      const bar = track.bars[this.barIdx];
      const beatSec = 60 / track.bpm;
      const tBar = this.nextBarTime;

      if (track.style === 'habanera') {
        // Classic habanera bass rhythm: beat 0 (1.5), beat 1.5 (0.5), beat 2 (1), beat 3 (1)
        this.playRhodesNote(bar.bass[0], tBar, beatSec * 1.4, 0.24, true);
        this.playRhodesNote(bar.bass[1], tBar + beatSec * 1.5, beatSec * 0.48, 0.18, true);
        this.playRhodesNote(bar.bass[1], tBar + beatSec * 2.0, beatSec * 0.9, 0.19, true);
        bar.chord.forEach((n, idx) => {
          this.playRhodesNote(n, tBar + beatSec * 1.0 + idx * 0.01, beatSec * 0.85, 0.09, false);
          this.playRhodesNote(n, tBar + beatSec * 3.0 + idx * 0.01, beatSec * 0.85, 0.085, false);
        });
      } else {
        // Gnossienne steady lounge chord pulse
        this.playRhodesNote(bar.bass[0], tBar, beatSec * 1.85, 0.22, true);
        this.playRhodesNote(bar.bass[1], tBar + beatSec * 2.0, beatSec * 1.85, 0.19, true);
        bar.chord.forEach((n, idx) => {
          this.playRhodesNote(n, tBar + beatSec * 1.0 + idx * 0.012, beatSec * 0.95, 0.095, false);
          this.playRhodesNote(n, tBar + beatSec * 3.0 + idx * 0.012, beatSec * 0.95, 0.09, false);
        });
      }

      if (bar.mel) {
        for (const [beatOff, note, lenBeats] of bar.mel) {
          this.playRhodesNote(note, tBar + beatOff * beatSec, lenBeats * beatSec * 0.94, 0.17, false);
        }
      }

      this.nextBarTime += beatSec * track.beatsPerBar;
      this.barIdx++;
      if (this.barIdx >= track.bars.length) {
        this.barIdx = 0;
        this.trackIdx = (this.trackIdx + 1) % PLAYLIST.length;
        this.nextBarTime += 0.9;
      }
    }
  }
}

export const bgm = new LoungeBgm();
