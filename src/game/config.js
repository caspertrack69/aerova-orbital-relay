import { GATE_POSITIONS } from './course-data.js';

const SCORE_PER_GATE = 100;
const FINISH_BONUS = 500;

/**
 * Authoritative gameplay constants. Positions use normalized x/y coordinates;
 * collisions and renderers convert them to world units using xScale/yScale.
 * Rates are per active simulation second, independent of render frame rate.
 *
 * Changing the course or scoring requires a new courseVersion so saved scores
 * from different rule sets are never compared.
 */
export const CONFIG = Object.freeze({
  courseVersion: 'orbital-relay-v1',
  signalCount: GATE_POSITIONS.length,
  maxScore: GATE_POSITIONS.length * SCORE_PER_GATE + FINISH_BONUS,
  duration: 75,
  launchDuration: 8,
  lunarAt: 43,
  maxStep: 1 / 30,

  worldSpeed: 15,
  xScale: 4,
  yScale: 2.6,
  xLimit: 1,
  yLimit: 0.88,
  steeringSpeed: 1.25,
  boostSteeringSpeed: 1.9,
  depletedRcsMultiplier: 0.65,
  steeringResponse: 14,

  initialShield: 3,
  resourceCapacity: 100,
  fuelIdleRate: 0.48,
  fuelBoostRate: 3.1,
  rcsSteeringRate: 0.85,
  rcsRecoveryRate: 0.7,
  fuelPerGate: 3,
  rcsPerGate: 5,
  fuelPerImpact: 5,

  gateRadius: 1.08,
  rockRadius: 0.79,
  collisionWindow: 2,
  invulnerability: 1,
  hitFlashDecay: 3,
  scorePerGate: SCORE_PER_GATE,
  finishBonus: FINISH_BONUS,
});
