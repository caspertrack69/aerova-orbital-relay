import { CONFIG } from '../game/config.js';
import { cueVoices } from './cues.js';
import { createEngineGraph } from './engine-graph.js';
import { VoicePool } from './voice-pool.js';

/** Creates browser audio only when invoked inside a user gesture. */
export function createBrowserAudioContext(options) {
  const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
  return Context ? new Context(options) : null;
}

function clamp(value, minimum, maximum) {
  try {
    const number = Number(value);
    return Number.isFinite(number) ? Math.min(maximum, Math.max(minimum, number)) : minimum;
  } catch {
    return minimum;
  }
}

/**
 * Optional procedural audio service. It never creates timers or fetches assets.
 * The application calls unlock() from a gesture; the context and continuous
 * graph are reused until disposal. Inject contextFactory for lifecycle tests.
 */
export class AudioEngine {
  constructor({ volume = 0.35, muted = false, contextFactory = createBrowserAudioContext } = {}) {
    this.volume = clamp(volume, 0, 1);
    this.muted = Boolean(muted);
    this.paused = false;
    this.context = null;
    this.graph = null;
    this.voicePool = null;
    this.maxVoices = 8;
    this.engineActive = false;
    this.disposed = false;
    this._contextFactory = contextFactory;
    this._unlocking = null;
    this._pickupCount = 0;
    this._lastEngineLevel = 0;
  }

  /**
   * Creates/resumes audio synchronously up to the first browser promise, keeping
   * user-gesture authorization intact. Concurrent calls share one resume.
   * @returns {Promise<boolean>} False means the game should continue silently.
   */
  unlock() {
    if (this.disposed) {
      return Promise.resolve(false);
    }
    if (this._unlocking) {
      return this._unlocking;
    }

    try {
      if (!this.context || this.context.state === 'closed') {
        this._destroyGraph();
        this.context = this._contextFactory({ latencyHint: 'interactive' });
        if (!this.context) {
          return Promise.resolve(false);
        }
        this.graph = createEngineGraph(this.context, this.paused);
        this.voicePool = new VoicePool(this.context, this.graph, this.maxVoices);
      }

      const context = this.context;
      const resume =
        context.state === 'suspended' || context.state === 'interrupted'
          ? context.resume()
          : undefined;
      const pending = Promise.resolve(resume)
        .then(() => {
          if (this.disposed || this.context !== context || !this.graph) {
            return false;
          }
          this._smooth(this.graph.master.gain, this.muted ? 0 : this.volume, 0.02);
          return context.state === 'running';
        })
        .catch(() => false);

      const completion = pending.finally(() => {
        if (this._unlocking === completion) {
          this._unlocking = null;
        }
      });
      this._unlocking = completion;
      return completion;
    } catch {
      const context = this.context;
      this._destroyGraph();
      this.context = null;
      this._closeContext(context);
      return Promise.resolve(false);
    }
  }

  _smooth(parameter, target, timeConstant = 0.04) {
    if (!parameter || !this.context || this.context.state === 'closed') {
      return;
    }
    try {
      const now = this.context.currentTime;
      if (typeof parameter.cancelAndHoldAtTime === 'function') {
        parameter.cancelAndHoldAtTime(now);
      } else {
        const current = parameter.value;
        parameter.cancelScheduledValues(now);
        parameter.setValueAtTime(current, now);
      }
      parameter.setTargetAtTime(target, now, timeConstant);
    } catch {
      /* Interrupted audio must not interrupt the game loop. */
    }
  }

  setVolume(volume) {
    this.volume = clamp(volume, 0, 1);
    this._smooth(this.graph?.master.gain, this.muted ? 0 : this.volume, 0.025);
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    this._smooth(this.graph?.master.gain, this.muted ? 0 : this.volume, 0.02);
    if (this.muted) {
      this.voicePool?.clear();
    }
  }

  setPaused(paused) {
    const next = Boolean(paused);
    if (this.paused === next) {
      return;
    }
    this.paused = next;
    this._smooth(this.graph?.gameBus.gain, next ? 0 : 1, 0.012);
    if (next) {
      this.engineActive = false;
      this._lastEngineLevel = 0;
      this._smooth(this.graph?.engine.level.gain, 0, 0.012);
      this.voicePool?.clear();
    }
    // Resuming a browser-suspended context remains an explicit gesture in unlock().
  }

  /** Clears the preceding run's cues; preserves pause, volume and mute settings. */
  resetForRun() {
    if (this.disposed) {
      return;
    }
    this.voicePool?.clear();
    this._pickupCount = 0;
    this.engineActive = false;
    this._lastEngineLevel = 0;
    this._smooth(this.graph?.engine.level.gain, 0, 0.012);
  }

  /** Updates existing AudioParams only; no AudioNodes are created per frame. */
  update({ mode = 'menu', elapsed = 0, boost = false, active, throttle = 0.7 } = {}) {
    if (!this.graph || !this.context || this.disposed) {
      return;
    }
    try {
      const engine = this.graph.engine;
      const isActive =
        !this.paused && (active === undefined ? mode === 'playing' : Boolean(active));
      this.engineActive =
        isActive && this.context.state === 'running' && !this.muted && this.volume > 0;
      const power = clamp(throttle, 0, 1);
      const launch = isActive && elapsed < CONFIG.launchDuration;
      const boostPower = boost ? 1 : 0;
      const target = isActive ? (launch ? 0.62 : 0.3) + power * 0.18 + boostPower * 0.2 : 0;
      const pitch = 43 + power * 22 + boostPower * 17 + (launch ? 14 : 0);
      if (Math.abs(target - this._lastEngineLevel) > 0.003) {
        this._smooth(engine.level.gain, target, 0.085);
        this._lastEngineLevel = target;
      }
      this._smooth(engine.low.frequency, pitch, 0.12);
      this._smooth(engine.overtone.frequency, pitch * 2.004, 0.16);
      this._smooth(
        engine.filter.frequency,
        320 + power * 650 + boostPower * 900 + (launch ? 420 : 0),
        0.12,
      );
    } catch {
      this.engineActive = false;
    }
  }

  /** @returns {boolean} Whether the whole cue was scheduled successfully. */
  cue(name) {
    if (
      !this.context ||
      this.context.state !== 'running' ||
      this.disposed ||
      this.muted ||
      this.volume <= 0
    ) {
      return false;
    }
    if (this.paused && name !== 'ui') {
      return false;
    }
    try {
      const definitions = cueVoices(name, this._pickupCount);
      if (!definitions || !this.voicePool) {
        return false;
      }
      const scheduled = this.voicePool.schedule(definitions);
      if (scheduled && name === 'pickup') {
        this._pickupCount += 1;
      }
      return scheduled;
    } catch {
      return false;
    }
  }

  _destroyGraph() {
    this.voicePool?.dispose();
    this.graph?.scope.dispose();
    this.voicePool = null;
    this.graph = null;
    this.engineActive = false;
    this._lastEngineLevel = 0;
  }

  _closeContext(context) {
    if (!context || context.state === 'closed') {
      return;
    }
    try {
      Promise.resolve(context.close()).catch(() => {
        /* Optional device cleanup. */
      });
    } catch {
      /* Already closing or unavailable. */
    }
  }

  getStats() {
    return {
      contextState: this.context?.state || 'not-created',
      activeVoices: this.voicePool?.size || 0,
      engineActive:
        this.engineActive &&
        !this.paused &&
        !this.muted &&
        this.volume > 0 &&
        this.context?.state === 'running',
      muted: this.muted,
      volume: this.volume,
    };
  }

  dispose() {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    this._unlocking = null;
    this._destroyGraph();
    const context = this.context;
    this.context = null;
    this._closeContext(context);
  }
}
