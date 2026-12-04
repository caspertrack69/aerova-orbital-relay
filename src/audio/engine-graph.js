import { AudioResourceScope } from './resource-scope.js';

/** The same deterministic two-second noise source used in the approved game. */
function createNoiseBuffer(context) {
  const length = Math.ceil(context.sampleRate * 2);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const samples = buffer.getChannelData(0);
  let seed = 0x41e20a;
  let smooth = 0;
  for (let index = 0; index < length; index += 1) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const white = seed / 2147483648 - 1;
    smooth = 0.82 * smooth + 0.18 * white;
    samples[index] = white * 0.28 + smooth * 0.72;
  }
  return buffer;
}

/**
 * Creates one reusable mixer and continuous engine graph. If any host call
 * fails, all nodes allocated up to that point are stopped and disconnected.
 * @param {AudioContext} context
 * @param {boolean} paused
 */
export function createEngineGraph(context, paused) {
  const scope = new AudioResourceScope();
  try {
    const master = scope.own(context.createGain());
    master.gain.value = 0;
    const compressor = scope.own(context.createDynamicsCompressor());
    compressor.threshold.value = -15;
    compressor.knee.value = 18;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.005;
    compressor.release.value = 0.18;
    master.connect(compressor);
    compressor.connect(context.destination);

    const gameBus = scope.own(context.createGain());
    gameBus.gain.value = paused ? 0 : 1;
    gameBus.connect(master);
    const uiBus = scope.own(context.createGain());
    uiBus.gain.value = 1;
    uiBus.connect(master);
    const noiseBuffer = createNoiseBuffer(context);

    const level = scope.own(context.createGain());
    level.gain.value = 0;
    level.connect(gameBus);
    const low = scope.source(context.createOscillator());
    low.type = 'triangle';
    low.frequency.value = 47;
    const lowGain = scope.own(context.createGain());
    lowGain.gain.value = 0.28;
    low.connect(lowGain);
    lowGain.connect(level);

    const overtone = scope.source(context.createOscillator());
    overtone.type = 'sine';
    overtone.frequency.value = 94.35;
    const overtoneGain = scope.own(context.createGain());
    overtoneGain.gain.value = 0.11;
    overtone.connect(overtoneGain);
    overtoneGain.connect(level);

    const noise = scope.source(context.createBufferSource());
    noise.buffer = noiseBuffer;
    noise.loop = true;
    const filter = scope.own(context.createBiquadFilter());
    filter.type = 'lowpass';
    filter.frequency.value = 520;
    filter.Q.value = 0.6;
    const noiseGain = scope.own(context.createGain());
    noiseGain.gain.value = 0.8;
    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(level);

    low.start();
    overtone.start();
    noise.start();

    return {
      master,
      gameBus,
      uiBus,
      compressor,
      noiseBuffer,
      scope,
      engine: { level, low, overtone, filter },
    };
  } catch (error) {
    scope.dispose();
    throw error;
  }
}
