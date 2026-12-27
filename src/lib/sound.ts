// Procedural sound engine (Web Audio API) — no audio assets required.
// All sounds are synthesized; master volume kept deliberately low.

export type SoundName =
  | 'click'
  | 'collect'
  | 'observe'
  | 'move'
  | 'rest'
  | 'resupply'
  | 'warning'
  | 'event'
  | 'transition'
  | 'success'
  | 'failure';

interface ToneOpts {
  freq: number;
  freqEnd?: number;
  dur: number;
  type?: OscillatorType;
  gain?: number;
  delay?: number;
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private ambient: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
  private alarmTimer: ReturnType<typeof setInterval> | null = null;
  private muted = typeof localStorage !== 'undefined' && localStorage.getItem('argonaut-muted') === '1';

  private ensure(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.43;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  isMuted(): boolean {
    return this.muted;
  }

  toggleMuted(): boolean {
    this.muted = !this.muted;
    if (typeof localStorage !== 'undefined') localStorage.setItem('argonaut-muted', this.muted ? '1' : '0');
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.43;
    return this.muted;
  }

  private tone(o: ToneOpts) {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const t0 = ctx.currentTime + (o.delay ?? 0);
    const osc = ctx.createOscillator();
    osc.type = o.type ?? 'sine';
    osc.frequency.setValueAtTime(Math.max(1, o.freq), t0);
    if (o.freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.freqEnd), t0 + o.dur);
    const g = ctx.createGain();
    const peak = o.gain ?? 0.15;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + o.dur + 0.05);
  }

  private noise(o: { dur: number; filterFreq: number; filterEnd?: number; gain?: number; delay?: number }) {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const t0 = ctx.currentTime + (o.delay ?? 0);
    const len = Math.max(1, Math.floor(ctx.sampleRate * o.dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(o.filterFreq, t0);
    if (o.filterEnd) filter.frequency.exponentialRampToValueAtTime(Math.max(1, o.filterEnd), t0 + o.dur);
    const g = ctx.createGain();
    const peak = o.gain ?? 0.12;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + o.dur * 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(t0);
  }

  play(name: SoundName) {
    switch (name) {
      case 'click':
        this.tone({ freq: 880, freqEnd: 640, dur: 0.07, gain: 0.1 });
        break;
      case 'collect':
        this.tone({ freq: 523, dur: 0.12, type: 'triangle', gain: 0.14 });
        this.tone({ freq: 784, dur: 0.14, type: 'triangle', gain: 0.14, delay: 0.1 });
        break;
      case 'observe':
        this.tone({ freq: 660, freqEnd: 990, dur: 0.28, gain: 0.08 });
        break;
      case 'move':
        this.noise({ dur: 0.5, filterFreq: 260, filterEnd: 1100, gain: 0.14 });
        break;
      case 'rest':
        this.tone({ freq: 440, freqEnd: 330, dur: 0.55, gain: 0.1 });
        break;
      case 'resupply':
        [523, 659, 784].forEach((f, i) => this.tone({ freq: f, dur: 0.12, type: 'triangle', gain: 0.12, delay: i * 0.09 }));
        break;
      case 'warning':
        this.tone({ freq: 880, dur: 0.14, type: 'square', gain: 0.08 });
        this.tone({ freq: 880, dur: 0.14, type: 'square', gain: 0.08, delay: 0.24 });
        break;
      case 'event':
        this.tone({ freq: 320, dur: 0.2, type: 'sawtooth', gain: 0.07 });
        this.tone({ freq: 320, dur: 0.2, type: 'sawtooth', gain: 0.07, delay: 0.3 });
        break;
      case 'transition':
        this.noise({ dur: 0.35, filterFreq: 220, filterEnd: 1300, gain: 0.07 });
        this.tone({ freq: 520, freqEnd: 840, dur: 0.3, gain: 0.06 });
        break;
      case 'success':
        [523, 659, 784, 1047].forEach((f, i) => this.tone({ freq: f, dur: 0.16, type: 'triangle', gain: 0.13, delay: i * 0.11 }));
        break;
      case 'failure':
        this.tone({ freq: 330, freqEnd: 180, dur: 0.6, type: 'sawtooth', gain: 0.09 });
        this.tone({ freq: 262, freqEnd: 150, dur: 0.6, type: 'sawtooth', gain: 0.09, delay: 0.12 });
        break;
    }
  }

  startAlarmLoop() {
    if (this.alarmTimer !== null) return;
    const cycle = () => {
      this.tone({ freq: 950, freqEnd: 700, dur: 0.4, type: 'sawtooth', gain: 0.1 });
      this.tone({ freq: 700, freqEnd: 950, dur: 0.4, type: 'sawtooth', gain: 0.1, delay: 0.45 });
    };
    cycle();
    this.alarmTimer = setInterval(cycle, 1400);
  }

  stopAlarmLoop() {
    if (this.alarmTimer !== null) {
      clearInterval(this.alarmTimer);
      this.alarmTimer = null;
    }
  }

  startAmbient() {
    const ctx = this.ensure();
    if (!ctx || !this.master || this.ambient) return;
    const dur = 4;
    const len = ctx.sampleRate * dur;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.08;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 140;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.035, ctx.currentTime + 2);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start();
    lfo.start();
    this.ambient = { src, gain: g };
    this.ambientStop = () => {
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1);
      setTimeout(() => {
        try {
          src.stop();
          lfo.stop();
        } catch {
          /* already stopped */
        }
      }, 1100);
    };
  }

  stopAmbient() {
    if (this.ambient) {
      this.ambientStop?.();
      this.ambient = null;
      this.ambientStop = null;
    }
  }

  private ambientStop: (() => void) | null = null;
}

export const sound = new SoundEngine();
