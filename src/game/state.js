import { CONFIG } from './config.js';
import { makeCourse } from './course.js';

/** @typedef {import('./types.js').RunState} RunState */
/** @typedef {import('./types.js').RunResult} RunResult */
/** @typedef {import('./types.js').FlightPhase} FlightPhase */

/** @returns {FlightPhase} */
export function phaseAt(elapsed) {
  if (elapsed < CONFIG.launchDuration) {
    return 'launch';
  }
  if (elapsed < CONFIG.lunarAt) {
    return 'orbit';
  }
  return 'lunar';
}

/** Creates isolated state and entity instances for a new mission. @returns {RunState} */
export function createRun() {
  return {
    elapsed: 0,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    shield: CONFIG.initialShield,
    fuel: CONFIG.resourceCapacity,
    rcs: CONFIG.resourceCapacity,
    score: 0,
    collected: 0,
    missed: 0,
    invulnerableUntil: 0,
    hitFlash: 0,
    boost: false,
    phase: 'launch',
    outcome: null,
    entities: makeCourse(),
    events: [],
    bonus: 0,
  };
}

/**
 * Produces a detached immutable result for menus, storage and diagnostics.
 * @param {RunState} run
 * @returns {Readonly<RunResult>}
 */
export function snapshot(run) {
  return Object.freeze({
    outcome: run.outcome,
    score: run.score,
    collected: run.collected,
    missed: run.missed,
    bonus: run.bonus,
    elapsed: run.elapsed,
    shield: run.shield,
    courseVersion: CONFIG.courseVersion,
  });
}
