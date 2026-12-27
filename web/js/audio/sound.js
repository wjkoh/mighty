// Mighty — Tactile Arcade & Combo-Pitch Web Audio Synthesizer (Balatro-Style Juice)

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  setMuted(muted) {
    this.muted = !!muted;
  }

  unlock() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  tone(freq, dur, { type = 'sine', gain = 0.08, delay = 0, endFreq = null } = {}) {
    const ctx = this.unlock();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noiseBurst(dur, { cutoff = 2000, gain = 0.07, delay = 0 } = {}) {
    const ctx = this.unlock();
    if (!ctx) return;
    const sampleRate = ctx.sampleRate;
    const len = Math.max(1, Math.floor(sampleRate * dur));
    const buf = ctx.createBuffer(1, len, sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp((-i / len) * 5.2);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = cutoff;
    filter.Q.value = 1.3;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    src.start(ctx.currentTime + delay);
  }

  cardSnap() {
    this.noiseBurst(0.065, { cutoff: 2500, gain: 0.085 });
    this.tone(210, 0.05, { type: 'triangle', gain: 0.075, endFreq: 105 });
  }

  cardHover() {
    this.tone(720, 0.032, { type: 'sine', gain: 0.022, endFreq: 860 });
  }

  cardDeal() {
    for (let i = 0; i < 4; i++) {
      this.noiseBurst(0.045, { cutoff: 2600 + i * 240, gain: 0.045, delay: i * 0.04 });
    }
  }

  bidClick() {
    this.tone(420, 0.065, { type: 'triangle', gain: 0.065, endFreq: 680 });
  }

  trumpThud() {
    this.noiseBurst(0.08, { cutoff: 1450, gain: 0.09 });
    this.tone(155, 0.14, { type: 'triangle', gain: 0.12, endFreq: 62 });
  }

  mightyChord() {
    // Heavy kinetic bass slam + radiant ascending brass triad
    this.tone(110, 0.22, { type: 'triangle', gain: 0.13, endFreq: 55 });
    this.tone(523.25, 0.55, { type: 'triangle', gain: 0.095, delay: 0.02 });
    this.tone(783.99, 0.55, { type: 'triangle', gain: 0.085, delay: 0.06 });
    this.tone(1046.5, 0.65, { type: 'sine', gain: 0.08, delay: 0.1 });
    this.tone(1567.98, 0.72, { type: 'sine', gain: 0.055, delay: 0.14 });
  }

  jokerShimmer() {
    const notes = [880, 1108.73, 1318.51, 1661.22, 2093.0];
    notes.forEach((f, idx) => {
      this.tone(f, 0.26, { type: 'sine', gain: 0.055, delay: idx * 0.04 });
    });
  }

  jokerCallAlert() {
    this.tone(622.25, 0.12, { type: 'sawtooth', gain: 0.05, delay: 0 });
    this.tone(440.0, 0.22, { type: 'sawtooth', gain: 0.06, delay: 0.11 });
  }

  friendReveal() {
    this.tone(659.25, 0.28, { type: 'triangle', gain: 0.08, delay: 0 });
    this.tone(830.61, 0.32, { type: 'triangle', gain: 0.08, delay: 0.07 });
    this.tone(987.77, 0.45, { type: 'sine', gain: 0.085, delay: 0.14 });
  }

  // Balatro-style ascending pitch-scaled chip pop per point card captured!
  scoreCombo(points = 0) {
    this.noiseBurst(0.09, { cutoff: 1400, gain: 0.05 });
    const count = Math.max(1, Math.min(points, 5));
    const scale = [523.25, 587.33, 659.25, 783.99, 987.77];
    for (let i = 0; i < count; i++) {
      this.tone(scale[i], 0.18, { type: 'triangle', gain: 0.07, delay: i * 0.065, endFreq: scale[i] * 1.06 });
    }
  }

  trickSweep() {
    this.scoreCombo(1);
  }

  roundWin() {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
      this.tone(f, 0.42, { type: 'triangle', gain: 0.08, delay: i * 0.075 });
    });
  }

  roundLose() {
    [392.0, 349.23, 311.13, 261.63].forEach((f, i) => {
      this.tone(f, 0.34, { type: 'sine', gain: 0.065, delay: i * 0.1 });
    });
  }
}

export const sound = new SoundEngine();
