import { CONFIG } from './config.js';
import { resolveDebris, resolveGates } from './collisions.js';
import { integrateMotionAndResources } from './motion.js';
import { phaseAt } from './state.js';

/** @typedef {import('./types.js').RunState} RunState */
/** @typedef {import('./types.js').FlightInput} FlightInput */
/** @typedef {import('./types.js').FlightEvent} FlightEvent */

/**
 * Advances one deterministic gameplay tick without consulting browser time,
 * rendering, storage, audio, or randomness. The caller supplies active seconds.
 *
 * Ordering is deliberate: motion/resource consumption, debris, fatal outcome,
 * pickups, then finish. A fatal contact cannot be rescued by a same-tick reward.
 * Completed runs never advance or issue a second finish bonus.
 *
 * @param {RunState} run Mutable mission state owned by the simulation.
 * @param {number} delta Requested active seconds, clamped to CONFIG.maxStep.
 * @param {FlightInput} [input]
 * @returns {FlightEvent[]} Reused event buffer. Consume synchronously or copy it
 * before the next call; the buffer is cleared even when no tick is accepted.
 */
export function advance(run, delta, input = {}) {
  run.events.length = 0;
  if (run.outcome || !Number.isFinite(delta) || delta <= 0) {
    return run.events;
  }

  const step = Math.min(delta, CONFIG.maxStep);
  const previousTime = run.elapsed;
  const previousX = run.x;
  const previousY = run.y;
  run.elapsed = Math.min(CONFIG.duration, run.elapsed + step);

  const phase = phaseAt(run.elapsed);
  if (phase !== run.phase) {
    run.phase = phase;
    run.events.push({ type: 'phase', phase });
  }

  run.hitFlash = Math.max(0, run.hitFlash - step * CONFIG.hitFlashDecay);
  integrateMotionAndResources(run, step, input);
  for (const entity of run.entities) {
    entity.z = (run.elapsed - entity.at) * CONFIG.worldSpeed;
  }

  resolveDebris(run, previousTime, previousX, previousY);
  if (run.shield <= 0 || run.fuel <= 0) {
    run.outcome = run.shield <= 0 ? 'shield' : 'fuel';
    run.events.push({ type: 'fail', reason: run.outcome });
    return run.events;
  }

  resolveGates(run, previousTime, previousX, previousY);
  if (run.elapsed >= CONFIG.duration) {
    run.outcome = 'completed';
    run.bonus = CONFIG.finishBonus;
    run.score += run.bonus;
    run.events.push({ type: 'finish' });
  }

  return run.events;
}
