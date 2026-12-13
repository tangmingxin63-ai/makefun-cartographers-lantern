// Synthesised WebAudio sounds: no audio files, nothing to download.
// Everything is created lazily after the first user gesture.
export class SoundKit {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  tone(freq, dur = 0.12, type = 'sine', gain = 0.08, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  step() { this.tone(190 + Math.random() * 40, 0.05, 'triangle', 0.018); }
  bump() { this.tone(95, 0.09, 'square', 0.03, 70); }
  shard() { this.tone(880, 0.14, 'sine', 0.07); this.tone(1318, 0.2, 'sine', 0.06, null, 0.07); }
  key() { this.tone(659, 0.12, 'triangle', 0.08); this.tone(988, 0.22, 'triangle', 0.08, null, 0.09); }
  thorn() { this.tone(320, 0.22, 'sawtooth', 0.05, 110); }
  shade() { this.tone(220, 0.4, 'sine', 0.09, 55); }
  compass() { this.tone(523, 0.16, 'sine', 0.06, 784); }
  flare() { this.tone(392, 0.3, 'triangle', 0.06, 1046); }
  chalk() { this.tone(1200, 0.05, 'square', 0.015, 800); }
  unlock() { this.tone(440, 0.12, 'triangle', 0.08); this.tone(660, 0.12, 'triangle', 0.08, null, 0.1); this.tone(880, 0.26, 'triangle', 0.08, null, 0.2); }
  win() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.32, 'triangle', 0.08, null, i * 0.13)); }
}
