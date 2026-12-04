import { AudioResourceScope } from './resource-scope.js';

/**
 * Bounded one-shot scheduler. Each voice has its own ownership scope so a failed
 * allocation or envelope operation cannot leak an oscillator or stop gameplay.
 */
export class VoicePool {
  constructor(context, graph, limit = 8) {
    this.context = context;
    this.graph = graph;
    this.limit = limit;
    this.voices = new Set();
    this.disposed = false;
  }

  get size() {
    return this.voices.size;
  }

  schedule(definitions) {
    if (this.disposed || this.context.state !== 'running') {
      return false;
    }
    const scheduled = [];
    for (const definition of definitions) {
      const voice = this._createVoice(definition);
      if (!voice) {
        for (const created of scheduled) {
          this._release(created, true);
        }
        return false;
      }
      scheduled.push(voice);
    }
    return true;
  }

  _createVoice({
    type = 'sine',
    frequency = 440,
    frequencyEnd,
    noise = false,
    duration = 0.2,
    delay = 0,
    gain = 0.1,
    bus = 'game',
    filterType = 'lowpass',
    filterFrequency = 2000,
    filterEnd,
  }) {
    // Steal the oldest voice before allocating another; the limit is never exceeded.
    if (this.voices.size >= this.limit) {
      this._release(this.voices.values().next().value, true);
    }

    const scope = new AudioResourceScope();
    let voice = null;
    try {
      const context = this.context;
      const start = context.currentTime + Math.max(0, delay);
      const end = start + Math.max(0.025, duration);
      const source = scope.source(
        noise ? context.createBufferSource() : context.createOscillator(),
      );
      const envelope = scope.own(context.createGain());
      let tail = source;

      if (noise) {
        source.buffer = this.graph.noiseBuffer;
        const filter = scope.own(context.createBiquadFilter());
        filter.type = filterType;
        filter.Q.value = 0.65;
        filter.frequency.setValueAtTime(filterFrequency, start);
        if (filterEnd) {
          filter.frequency.exponentialRampToValueAtTime(Math.max(20, filterEnd), end);
        }
        source.connect(filter);
        tail = filter;
      } else {
        source.type = type;
        source.frequency.setValueAtTime(Math.max(10, frequency), start);
        if (frequencyEnd) {
          source.frequency.exponentialRampToValueAtTime(Math.max(10, frequencyEnd), end);
        }
      }

      tail.connect(envelope);
      envelope.connect(bus === 'ui' ? this.graph.uiBus : this.graph.gameBus);
      envelope.gain.setValueAtTime(0.0001, start);
      envelope.gain.linearRampToValueAtTime(gain, start + Math.min(0.012, duration * 0.15));
      envelope.gain.exponentialRampToValueAtTime(0.0001, end);

      voice = { scope, source, released: false };
      this.voices.add(voice);
      source.onended = () => this._release(voice, false);
      source.start(start);
      source.stop(end + 0.025);
      return voice;
    } catch {
      if (voice) {
        this._release(voice, true);
      } else {
        scope.dispose();
      }
      return null;
    }
  }

  _release(voice, stop) {
    if (!voice || voice.released) {
      return;
    }
    voice.released = true;
    voice.scope.dispose(stop);
    this.voices.delete(voice);
  }

  clear() {
    for (const voice of this.voices) {
      this._release(voice, true);
    }
  }

  dispose() {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    this.clear();
    this.graph = null;
  }
}
