import { CONFIG } from './config.js';
import { clamp } from './math.js';

/** @typedef {import('./types.js').RunState} RunState */
/** @typedef {import('./types.js').FlightInput} FlightInput */

/**
 * Integrates normalized steering and consumes resources once per active tick.
 * Launch is automatic; thrust changes lateral response, not course timing.
 * @param {RunState} run
 * @param {number} delta Positive, bounded active seconds.
 * @param {FlightInput} input
 */
export function integrateMotionAndResources(run, delta, input) {
  const flying = run.elapsed >= CONFIG.launchDuration;
  run.boost = Boolean(input.boost) && flying && run.fuel > 0;

  let horizontal = flying ? Number(Boolean(input.right)) - Number(Boolean(input.left)) : 0;
  let vertical = flying ? Number(Boolean(input.up)) - Number(Boolean(input.down)) : 0;
  const magnitude = Math.hypot(horizontal, vertical);

  // Normalize diagonals so two simultaneous directions do not increase speed.
  if (magnitude > 1) {
    horizontal /= magnitude;
    vertical /= magnitude;
  }

  const speed =
    (run.boost ? CONFIG.boostSteeringSpeed : CONFIG.steeringSpeed) *
    (run.rcs <= 0 ? CONFIG.depletedRcsMultiplier : 1);
  const response = 1 - Math.exp(-CONFIG.steeringResponse * delta);
  run.vx += (horizontal * speed - run.vx) * response;
  run.vy += (vertical * speed - run.vy) * response;
  run.x = clamp(run.x + run.vx * delta, -CONFIG.xLimit, CONFIG.xLimit);
  run.y = clamp(run.y + run.vy * delta, -CONFIG.yLimit, CONFIG.yLimit);

  const fuelRate = run.boost ? CONFIG.fuelBoostRate : CONFIG.fuelIdleRate;
  const rcsRate = magnitude > 0 ? -CONFIG.rcsSteeringRate : CONFIG.rcsRecoveryRate;
  run.fuel = clamp(run.fuel - delta * fuelRate, 0, CONFIG.resourceCapacity);
  run.rcs = clamp(run.rcs + delta * rcsRate, 0, CONFIG.resourceCapacity);
}
