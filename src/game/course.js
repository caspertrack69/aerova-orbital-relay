import { CONFIG } from './config.js';
import { GATE_POSITIONS, DEBRIS_CORNERS } from './course-data.js';

/** @typedef {import('./types.js').CourseEntity} CourseEntity */

const FIRST_GATE_AT = 12;
const GATE_INTERVAL = 3.15;
const FINAL_GATE_AT = 72;
const SECOND_DEBRIS_DELAY = 0.45;
const INITIAL_ENTITY_DEPTH = -200;

/**
 * @param {string} id
 * @param {'gate' | 'rock'} kind
 * @param {number} at
 * @param {number} x
 * @param {number} y
 * @returns {CourseEntity}
 */
function encounter(id, kind, at, x, y) {
  return { id, kind, at, x, y, resolved: false, z: INITIAL_ENTITY_DEPTH };
}

function distanceFromGate(x, y, gate) {
  return Math.hypot((x - gate.x) * CONFIG.xScale, (y - gate.y) * CONFIG.yScale);
}

/**
 * Returns newly owned entities for every run. The route is deterministic;
 * debris favors corners furthest from the two neighboring gate centers.
 * No hazards are added to automatic launch or the final approach.
 * @returns {CourseEntity[]}
 */
export function makeCourse() {
  const gates = GATE_POSITIONS.map(([x, y], index) =>
    encounter(
      `signal-${index + 1}`,
      'gate',
      index === GATE_POSITIONS.length - 1 ? FINAL_GATE_AT : FIRST_GATE_AT + index * GATE_INTERVAL,
      x,
      y,
    ),
  );
  const rocks = [];

  for (let index = 1; index < gates.length - 1; index += 1) {
    const current = gates[index];
    const next = gates[index + 1];
    const candidates = DEBRIS_CORNERS.map(([x, y]) => ({
      x,
      y,
      clearance: Math.min(distanceFromGate(x, y, current), distanceFromGate(x, y, next)),
    })).sort((a, b) => b.clearance - a.clearance);

    const at = (current.at + next.at) * 0.5;
    const primary = candidates[0];
    rocks.push(encounter(`debris-${index}`, 'rock', at, primary.x, primary.y));

    if (index % 3 === 0) {
      const secondary = candidates[1];
      rocks.push(
        encounter(`debris-${index}-b`, 'rock', at + SECOND_DEBRIS_DELAY, secondary.x, secondary.y),
      );
    }
  }

  return [...gates, ...rocks].sort((a, b) => a.at - b.at);
}
