// Mighty — Procedural Web Audio Synthesizer (Zero External Audio Files)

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
    g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noiseBurst(dur, { cutoff = 1800, gain = 0.06, delay = 0 } = {}) {
    const ctx = this.unlock();
    if (!ctx) return;
    const sampleRate = ctx.sampleRate;
    const len = Math.max(1, Math.floor(sampleRate * dur));
    const buf = ctx.createBuffer(1, len, sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp((-i / len) * 5.0);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = cutoff;
    filter.Q.value = 1.2;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    src.start(ctx.currentTime + delay);
  }

  cardSnap() {
    this.noiseBurst(0.075, { cutoff: 2100, gain: 0.08 });
    this.tone(175, 0.055, { type: 'triangle', gain: 0.06, endFreq: 95 });
  }

  cardDeal() {
    this.noiseBurst(0.06, { cutoff: 2800, gain: 0.045 });
  }

  bidClick() {
    this.tone(520, 0.08, { type: 'sine', gain: 0.05, endFreq: 660 });
  }

  trumpThud() {
    this.noiseBurst(0.08, { cutoff: 1400, gain: 0.08 });
    this.tone(135, 0.14, { type: 'triangle', gain: 0.11, endFreq: 68 });
  }

  mightyChord() {
    this.tone(523.25, 0.55, { type: 'triangle', gain: 0.09, delay: 0 });
    this.tone(783.99, 0.55, { type: 'triangle', gain: 0.08, delay: 0.04 });
    this.tone(1046.5, 0.65, { type: 'sine', gain: 0.07, delay: 0.08 });
    this.tone(1318.5, 0.7, { type: 'sine', gain: 0.05, delay: 0.12 });
  }

  jokerShimmer() {
    const notes = [880, 1108.73, 1318.51, 1661.22];
    notes.forEach((f, idx) => {
      this.tone(f, 0.28, { type: 'sine', gain: 0.055, delay: idx * 0.045 });
    });
  }

  jokerCallAlert() {
    this.tone(587.33, 0.13, { type: 'sawtooth', gain: 0.045, delay: 0 });
    this.tone(440.0, 0.22, { type: 'sawtooth', gain: 0.055, delay: 0.12 });
  }

  friendReveal() {
    this.tone(659.25, 0.3, { type: 'sine', gain: 0.07, delay: 0 });
    this.tone(830.61, 0.35, { type: 'sine', gain: 0.07, delay: 0.08 });
    this.tone(987.77, 0.45, { type: 'triangle', gain: 0.08, delay: 0.16 });
  }

  trickSweep() {
    this.noiseBurst(0.11, { cutoff: 1200, gain: 0.05 });
    this.tone(440, 0.11, { type: 'sine', gain: 0.04, endFreq: 554 });
  }

  roundWin() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.tone(f, 0.45, { type: 'triangle', gain: 0.075, delay: i * 0.08 });
    });
  }

  roundLose() {
    [392.0, 349.23, 311.13].forEach((f, i) => {
      this.tone(f, 0.35, { type: 'sine', gain: 0.06, delay: i * 0.11 });
    });
  }
}

export const sound = new SoundEngine();
