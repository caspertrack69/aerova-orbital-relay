// Authored synthesis settings, preserved from v1. No file-based samples or timers.
const DEFINITIONS = {
  ui: [{ frequency: 650, frequencyEnd: 510, duration: 0.075, gain: 0.11, bus: 'ui' }],
  countdown: [
    { frequency: 440, duration: 0.15, gain: 0.18 },
    { frequency: 880, duration: 0.1, gain: 0.04 },
  ],
  launch: [
    {
      noise: true,
      filterType: 'lowpass',
      filterFrequency: 1800,
      filterEnd: 300,
      duration: 1.1,
      gain: 0.48,
    },
    { type: 'triangle', frequency: 65, frequencyEnd: 128, duration: 0.85, gain: 0.2 },
    { frequency: 659.25, frequencyEnd: 987.77, delay: 0.08, duration: 0.35, gain: 0.09 },
  ],
  damage: [
    {
      noise: true,
      filterType: 'bandpass',
      filterFrequency: 780,
      filterEnd: 180,
      duration: 0.28,
      gain: 0.46,
    },
    { type: 'triangle', frequency: 145, frequencyEnd: 48, duration: 0.3, gain: 0.3 },
  ],
  warning: [
    { frequency: 349.23, duration: 0.13, gain: 0.13 },
    { frequency: 261.63, delay: 0.16, duration: 0.18, gain: 0.12 },
  ],
  finish: [
    { frequency: 329.63, duration: 0.82, gain: 0.14 },
    { frequency: 493.88, delay: 0.09, duration: 0.75, gain: 0.13 },
    { frequency: 659.25, delay: 0.18, duration: 0.84, gain: 0.14 },
    { frequency: 987.77, delay: 0.29, duration: 0.75, gain: 0.1 },
  ],
  fail: [
    { type: 'triangle', frequency: 293.66, frequencyEnd: 261.63, duration: 0.26, gain: 0.17 },
    { frequency: 220, delay: 0.2, duration: 0.3, gain: 0.15 },
    { frequency: 146.83, delay: 0.4, duration: 0.48, gain: 0.13 },
  ],
  phase: [
    { frequency: 523.25, duration: 0.3, gain: 0.12 },
    { frequency: 783.99, delay: 0.12, duration: 0.42, gain: 0.11 },
    {
      noise: true,
      filterType: 'bandpass',
      filterFrequency: 1600,
      filterEnd: 3800,
      duration: 0.36,
      gain: 0.07,
    },
  ],
};

for (const voices of Object.values(DEFINITIONS)) {
  voices.forEach(Object.freeze);
  Object.freeze(voices);
}
Object.freeze(DEFINITIONS);
const PICKUP_MULTIPLIERS = Object.freeze([1, 1.12246, 1.25992]);

export function cueVoices(name, pickupCount = 0) {
  if (name === 'pickup') {
    const multiplier = PICKUP_MULTIPLIERS[pickupCount % PICKUP_MULTIPLIERS.length];
    return [
      { frequency: 659.25 * multiplier, duration: 0.16, gain: 0.19 },
      { frequency: 987.77 * multiplier, delay: 0.055, duration: 0.25, gain: 0.14 },
    ];
  }
  return Object.hasOwn(DEFINITIONS, name) ? DEFINITIONS[name] : null;
}
