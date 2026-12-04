import { CONFIG, phaseAt } from '../game/index.js';

const number = new Intl.NumberFormat('en-US');
const PHASE_COPY = Object.freeze({
  launch: ['ASCENT', 'CLEAR THE ATMOSPHERE'],
  orbit: ['EARTH ORBIT', 'CAPTURE THE SIGNALS'],
  lunar: ['LUNAR APPROACH', 'BRING THE SIGNAL HOME'],
});

// Presentational arcade telemetry, deliberately independent of orbital physics.
const TELEMETRY = Object.freeze({
  launchSpeedRate: 400,
  orbitalSpeed: 28000,
  orbitalSpeedRate: 125,
  boostSpeed: 1600,
  launchAltitudeRate: 23,
  orbitalAltitude: 184,
  orbitalAltitudeRate: 5.4,
  cruiseThrust: 64,
  lowFuelThreshold: 20,
  steeringHintUntil: 17,
});

export function formatTimeRemaining(elapsed, duration = CONFIG.duration) {
  const remaining = Math.ceil(Math.max(0, duration - elapsed));
  return `${String(Math.floor(remaining / 60)).padStart(2, '0')}:${String(remaining % 60).padStart(2, '0')}`;
}

export function bestScoreLabel(best, persistent) {
  return best
    ? `${persistent ? 'PERSONAL BEST' : 'SESSION BEST'}  ${number.format(best)}`
    : 'YOUR FIRST MISSION AWAITS';
}

/** Pure display projection, so formatting and units can be tested without a DOM. */
export function createHudModel(run, mode) {
  const launch = run.elapsed < CONFIG.launchDuration;
  const orbitTime = run.elapsed - CONFIG.launchDuration;
  const speed = launch
    ? run.elapsed * TELEMETRY.launchSpeedRate
    : TELEMETRY.orbitalSpeed +
      orbitTime * TELEMETRY.orbitalSpeedRate +
      (run.boost ? TELEMETRY.boostSpeed : 0);
  const altitude = launch
    ? run.elapsed * TELEMETRY.launchAltitudeRate
    : TELEMETRY.orbitalAltitude + orbitTime * TELEMETRY.orbitalAltitudeRate;
  const thrust = mode === 'paused' ? 0 : launch || run.boost ? 100 : TELEMETRY.cruiseThrust;
  const [phase, caption] = PHASE_COPY[phaseAt(run.elapsed)];
  let hint = 'SPACE / SHIFT TO THRUST · WATCH YOUR FUEL';
  if (launch) {
    hint = 'ASCENT GUIDANCE ACTIVE';
  } else if (run.elapsed < TELEMETRY.steeringHintUntil) {
    hint = 'WASD / ARROWS TO STEER · AIM THROUGH CYAN RINGS';
  } else if (run.fuel < TELEMETRY.lowFuelThreshold) {
    hint = 'LOW FUEL · SIGNAL RINGS RESTORE PROPELLANT';
  }

  return {
    text: {
      'fuel-value': Math.ceil(run.fuel),
      'rcs-value': Math.ceil(run.rcs),
      'score-value': number.format(run.score),
      'time-value': formatTimeRemaining(run.elapsed),
      'phase-label': phase,
      'phase-caption': caption,
      'shield-value': run.shield,
      'speed-value': number.format(Math.round(speed)),
      'altitude-value': Math.round(altitude),
      'distance-value': Math.min(100, Math.floor((run.elapsed / CONFIG.duration) * 100)),
      'thrust-value': thrust,
      'flight-hint': hint,
    },
    meters: {
      'fuel-bar': (run.fuel / CONFIG.resourceCapacity) * 100,
      'rcs-bar': (run.rcs / CONFIG.resourceCapacity) * 100,
      'progress-bar': (run.elapsed / CONFIG.duration) * 100,
      'thrust-bar': thrust,
    },
    boost: run.boost,
    damaged: run.hitFlash > 0.65,
  };
}

export function createResultModel(result, best, newBest) {
  const completed = result.outcome === 'completed';
  let message;
  if (completed) {
    message = newBest
      ? 'A new personal best. The Moon is a little closer.'
      : 'Lunar relay complete. Fly again and capture every signal.';
  } else {
    message =
      result.outcome === 'fuel'
        ? 'Propellant depleted. Use thrust in short bursts and collect signal rings to refuel.'
        : 'Hull integrity lost. Give debris a wider berth on your next flight.';
  }
  return {
    'result-eyebrow': completed ? 'MISSION ACCOMPLISHED' : 'MISSION INTERRUPTED',
    'result-title': completed ? 'Signal delivered.' : 'A new flight awaits.',
    'result-score': number.format(result.score),
    'result-signals': `${result.collected} / ${CONFIG.signalCount}`,
    'result-bonus': `+${result.bonus}`,
    'result-best': number.format(best),
    'result-message': message,
  };
}
