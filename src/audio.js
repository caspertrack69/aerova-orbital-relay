/**
 * AEROVA procedural sound engine.
 * No samples, audio files, remote resources, or timers are used.
 * Call unlock() from a click/key gesture before requesting any sound.
 */
export class AudioEngine {
  constructor({ volume = 0.35, muted = false } = {}) {
    this.volume = this._clamp(volume, 0, 1);
    this.muted = Boolean(muted);
    this.paused = false;
    this.context = null;
    this.master = null;
    this.gameBus = null;
    this.uiBus = null;
    this.compressor = null;
    this.engine = null;
    this.noiseBuffer = null;
    this.voices = new Set();
    this.maxVoices = 8;
    this.engineActive = false;
    this.disposed = false;
    this._unlocking = null;
    this._pickupCount = 0;
    this._lastEngineLevel = 0;
  }

  _clamp(value, min, max) {
    const n = Number(value);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min;
  }

  /** The context is created synchronously inside this gesture-driven call. */
  async unlock() {
    if (this.disposed) return false;
    if (this._unlocking) return this._unlocking;
    try {
      if (!this.context || this.context.state === 'closed') {
        const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!Context) return false;
        this._destroyGraph();
        this.context = new Context({ latencyHint: 'interactive' });
        this._createGraph();
      }
      const context = this.context;
      const pending = (async () => {
        try {
          if (context.state === 'suspended' || context.state === 'interrupted') {
            await context.resume();
          }
          if (this.disposed || this.context !== context) return false;
          this._smooth(this.master.gain, this.muted ? 0 : this.volume, 0.02);
          return context.state === 'running';
        } catch {
          return false;
        }
      })();
      this._unlocking = pending;
      const ready = await pending;
      if (this._unlocking === pending) this._unlocking = null;
      return ready;
    } catch {
      this._unlocking = null;
      this._destroyGraph();
      if (this.context && this.context.state !== 'closed') {
        try { await this.context.close(); } catch { /* Audio is optional. */ }
      }
      this.context = null;
      return false;
    }
  }

  _createGraph() {
    const context = this.context;
    this.master = context.createGain();
    this.master.gain.value = 0;
    this.compressor = context.createDynamicsCompressor();
    this.compressor.threshold.value = -15;
    this.compressor.knee.value = 18;
    this.compressor.ratio.value = 4;
    this.compressor.attack.value = 0.005;
    this.compressor.release.value = 0.18;
    this.master.connect(this.compressor);
    this.compressor.connect(context.destination);

    this.gameBus = context.createGain();
    this.gameBus.gain.value = this.paused ? 0 : 1;
    this.gameBus.connect(this.master);
    this.uiBus = context.createGain();
    this.uiBus.gain.value = 1;
    this.uiBus.connect(this.master);

    // One reusable noise buffer generated from a deterministic PRNG.
    const length = Math.ceil(context.sampleRate * 2);
    this.noiseBuffer = context.createBuffer(1, length, context.sampleRate);
    const samples = this.noiseBuffer.getChannelData(0);
    let seed = 0x41e20a;
    let smooth = 0;
    for (let i = 0; i < length; i += 1) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const white = seed / 2147483648 - 1;
      smooth = 0.82 * smooth + 0.18 * white;
      samples[i] = white * 0.28 + smooth * 0.72;
    }

    const level = context.createGain();
    level.gain.value = 0;
    level.connect(this.gameBus);
    const low = context.createOscillator();
    low.type = 'triangle';
    low.frequency.value = 47;
    const lowGain = context.createGain();
    lowGain.gain.value = 0.28;
    low.connect(lowGain);
    lowGain.connect(level);

    const overtone = context.createOscillator();
    overtone.type = 'sine';
    overtone.frequency.value = 94.35;
    const overtoneGain = context.createGain();
    overtoneGain.gain.value = 0.11;
    overtone.connect(overtoneGain);
    overtoneGain.connect(level);

    const noise = context.createBufferSource();
    noise.buffer = this.noiseBuffer;
    noise.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 520;
    filter.Q.value = 0.6;
    const noiseGain = context.createGain();
    noiseGain.gain.value = 0.8;
    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(level);

    low.start();
    overtone.start();
    noise.start();
    this.engine = {
      level, low, overtone, filter,
      sources: [low, overtone, noise],
      nodes: [level, low, lowGain, overtone, overtoneGain, noise, filter, noiseGain],
    };
    this.engineActive = false;
  }

  _smooth(parameter, target, timeConstant = 0.04) {
    if (!parameter || !this.context || this.context.state === 'closed') return;
    const now = this.context.currentTime;
    try {
      if (typeof parameter.cancelAndHoldAtTime === 'function') {
        parameter.cancelAndHoldAtTime(now);
      } else {
        const current = parameter.value;
        parameter.cancelScheduledValues(now);
        parameter.setValueAtTime(current, now);
      }
      parameter.setTargetAtTime(target, now, timeConstant);
    } catch { /* A suspended/interrupted audio device must not stop gameplay. */ }
  }

  setVolume(volume) {
    this.volume = this._clamp(volume, 0, 1);
    this._smooth(this.master?.gain, this.muted ? 0 : this.volume, 0.025);
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    this._smooth(this.master?.gain, this.muted ? 0 : this.volume, 0.02);
    if (this.muted) this._clearVoices();
  }

  setPaused(paused) {
    const next = Boolean(paused);
    if (this.paused === next) return;
    this.paused = next;
    this._smooth(this.gameBus?.gain, next ? 0 : 1, 0.012);
    if (next) {
      this.engineActive = false;
      this._lastEngineLevel = 0;
      this._smooth(this.engine?.level.gain, 0, 0.012);
      this._clearVoices();
    }
    // Resuming a browser-suspended context is intentionally left to unlock(),
    // which the caller invokes from the Resume/Play/Unmute user gesture.
  }

  /** Reuses the graph; no sources or other audio nodes are allocated per frame. */
  update({ mode = 'menu', elapsed = 0, boost = false, active, throttle = 0.7 } = {}, _dt = 0) {
    if (!this.engine || !this.context || this.disposed) return;
    const isActive = !this.paused && (active === undefined ? mode === 'playing' : Boolean(active));
    const running = this.context.state === 'running';
    this.engineActive = isActive && running && !this.muted && this.volume > 0;
    const power = this._clamp(throttle, 0, 1);
    const launch = isActive && elapsed < 8;
    const boostPower = boost ? 1 : 0;
    const target = isActive ? (launch ? 0.62 : 0.30) + power * 0.18 + boostPower * 0.20 : 0;
    const pitch = 43 + power * 22 + boostPower * 17 + (launch ? 14 : 0);
    if (Math.abs(target - this._lastEngineLevel) > 0.003) {
      this._smooth(this.engine.level.gain, target, 0.085);
      this._lastEngineLevel = target;
    }
    this._smooth(this.engine.low.frequency, pitch, 0.12);
    this._smooth(this.engine.overtone.frequency, pitch * 2.004, 0.16);
    this._smooth(this.engine.filter.frequency, 320 + power * 650 + boostPower * 900 + (launch ? 420 : 0), 0.12);
  }

  cue(name) {
    if (!this.context || this.context.state !== 'running' || this.disposed || this.muted || this.volume <= 0) return false;
    if (this.paused && name !== 'ui') return false;
    switch (name) {
      case 'ui':
        this._voice({ frequency: 650, frequencyEnd: 510, duration: 0.075, gain: 0.11, bus: 'ui' });
        break;
      case 'countdown':
        this._voice({ frequency: 440, duration: 0.15, gain: 0.18 });
        this._voice({ frequency: 880, duration: 0.10, gain: 0.04 });
        break;
      case 'launch':
        this._voice({ noise: true, filterType: 'lowpass', filterFrequency: 1800, filterEnd: 300, duration: 1.1, gain: 0.48 });
        this._voice({ type: 'triangle', frequency: 65, frequencyEnd: 128, duration: 0.85, gain: 0.20 });
        this._voice({ frequency: 659.25, frequencyEnd: 987.77, delay: 0.08, duration: 0.35, gain: 0.09 });
        break;
      case 'pickup': {
        const multiplier = [1, 1.12246, 1.25992][this._pickupCount++ % 3];
        this._voice({ frequency: 659.25 * multiplier, duration: 0.16, gain: 0.19 });
        this._voice({ frequency: 987.77 * multiplier, delay: 0.055, duration: 0.25, gain: 0.14 });
        break;
      }
      case 'damage':
        this._voice({ noise: true, filterType: 'bandpass', filterFrequency: 780, filterEnd: 180, duration: 0.28, gain: 0.46 });
        this._voice({ type: 'triangle', frequency: 145, frequencyEnd: 48, duration: 0.30, gain: 0.30 });
        break;
      case 'warning':
        this._voice({ frequency: 349.23, duration: 0.13, gain: 0.13 });
        this._voice({ frequency: 261.63, delay: 0.16, duration: 0.18, gain: 0.12 });
        break;
      case 'finish':
        this._voice({ frequency: 329.63, duration: 0.82, gain: 0.14 });
        this._voice({ frequency: 493.88, delay: 0.09, duration: 0.75, gain: 0.13 });
        this._voice({ frequency: 659.25, delay: 0.18, duration: 0.84, gain: 0.14 });
        this._voice({ frequency: 987.77, delay: 0.29, duration: 0.75, gain: 0.10 });
        break;
      case 'fail':
        this._voice({ type: 'triangle', frequency: 293.66, frequencyEnd: 261.63, duration: 0.26, gain: 0.17 });
        this._voice({ frequency: 220, delay: 0.20, duration: 0.30, gain: 0.15 });
        this._voice({ frequency: 146.83, delay: 0.40, duration: 0.48, gain: 0.13 });
        break;
      case 'phase':
        this._voice({ frequency: 523.25, duration: 0.30, gain: 0.12 });
        this._voice({ frequency: 783.99, delay: 0.12, duration: 0.42, gain: 0.11 });
        this._voice({ noise: true, filterType: 'bandpass', filterFrequency: 1600, filterEnd: 3800, duration: 0.36, gain: 0.07 });
        break;
      default:
        return false;
    }
    return true;
  }

  _voice({ type = 'sine', frequency = 440, frequencyEnd, noise = false, duration = 0.2,
    delay = 0, gain = 0.1, bus = 'game', filterType = 'lowpass', filterFrequency = 2000, filterEnd } = {}) {
    const context = this.context;
    if (!context || context.state !== 'running' || this.disposed) return;
    // Steal the oldest voice before allocating another: a hard eight-voice cap.
    if (this.voices.size >= this.maxVoices) this._releaseVoice(this.voices.values().next().value, true);
    const start = context.currentTime + Math.max(0, delay);
    const end = start + Math.max(0.025, duration);
    const source = noise ? context.createBufferSource() : context.createOscillator();
    const envelope = context.createGain();
    const nodes = [source, envelope];
    let tail = source;
    if (noise) {
      source.buffer = this.noiseBuffer;
      const filter = context.createBiquadFilter();
      filter.type = filterType;
      filter.Q.value = 0.65;
      filter.frequency.setValueAtTime(filterFrequency, start);
      if (filterEnd) filter.frequency.exponentialRampToValueAtTime(Math.max(20, filterEnd), end);
      source.connect(filter);
      tail = filter;
      nodes.push(filter);
    } else {
      source.type = type;
      source.frequency.setValueAtTime(Math.max(10, frequency), start);
      if (frequencyEnd) source.frequency.exponentialRampToValueAtTime(Math.max(10, frequencyEnd), end);
    }
    tail.connect(envelope);
    envelope.connect(bus === 'ui' ? this.uiBus : this.gameBus);
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.linearRampToValueAtTime(gain, start + Math.min(0.012, duration * 0.15));
    envelope.gain.exponentialRampToValueAtTime(0.0001, end);
    const voice = { source, envelope, nodes, released: false };
    this.voices.add(voice);
    source.onended = () => this._releaseVoice(voice, false);
    try {
      source.start(start);
      source.stop(end + 0.025);
    } catch {
      this._releaseVoice(voice, true);
    }
  }

  _releaseVoice(voice, stop) {
    if (!voice || voice.released) return;
    voice.released = true;
    voice.source.onended = null;
    if (stop) {
      try { voice.source.stop(); } catch { /* May already have ended. */ }
    }
    for (const node of voice.nodes) {
      try { node.disconnect(); } catch { /* Safe during device interruption. */ }
    }
    this.voices.delete(voice);
  }

  _clearVoices() {
    for (const voice of [...this.voices]) this._releaseVoice(voice, true);
  }

  _destroyGraph() {
    this._clearVoices();
    if (this.engine) {
      for (const source of this.engine.sources) {
        try { source.stop(); } catch { /* May already be stopped. */ }
      }
      for (const node of this.engine.nodes) {
        try { node.disconnect(); } catch { /* Context may be closed. */ }
      }
    }
    for (const node of [this.gameBus, this.uiBus, this.master, this.compressor]) {
      try { node?.disconnect(); } catch { /* Context may be closed. */ }
    }
    this.engine = null;
    this.master = null;
    this.gameBus = null;
    this.uiBus = null;
    this.compressor = null;
    this.noiseBuffer = null;
    this.engineActive = false;
    this._lastEngineLevel = 0;
  }

  getStats() {
    return {
      contextState: this.context?.state || 'not-created',
      activeVoices: this.voices.size,
      engineActive: this.engineActive && !this.paused && !this.muted && this.volume > 0 && this.context?.state === 'running',
      muted: this.muted,
      volume: this.volume,
    };
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this._destroyGraph();
    const context = this.context;
    this.context = null;
    if (context && context.state !== 'closed') {
      try { context.close().catch(() => {}); } catch { /* Already closing. */ }
    }
  }
}
