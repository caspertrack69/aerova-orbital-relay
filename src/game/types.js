/** @typedef {'launch' | 'orbit' | 'lunar'} FlightPhase */
/** @typedef {'completed' | 'shield' | 'fuel'} FlightOutcome */

/**
 * @typedef {object} FlightInput
 * @property {boolean} [left]
 * @property {boolean} [right]
 * @property {boolean} [up]
 * @property {boolean} [down]
 * @property {boolean} [boost]
 */

/**
 * A mutable per-run encounter. `at` is the time at which it crosses the
 * player's forward plane; z is derived from that time on every simulation tick.
 * @typedef {object} CourseEntity
 * @property {string} id
 * @property {'gate' | 'rock'} kind
 * @property {number} at Active simulation seconds.
 * @property {number} x Normalized lateral position.
 * @property {number} y Normalized vertical position.
 * @property {number} z World-space forward position.
 * @property {boolean} resolved
 */

/** @typedef {{type: 'phase', phase: FlightPhase}} PhaseEvent */
/** @typedef {{type: 'damage', x: number, y: number, shield: number}} DamageEvent */
/** @typedef {{type: 'pickup', x: number, y: number, score: number}} PickupEvent */
/** @typedef {{type: 'miss'}} MissEvent */
/** @typedef {{type: 'fail', reason: 'shield' | 'fuel'}} FailEvent */
/** @typedef {{type: 'finish'}} FinishEvent */
/** @typedef {PhaseEvent | DamageEvent | PickupEvent | MissEvent | FailEvent | FinishEvent} FlightEvent */

/**
 * The simulation owns this mutable state. UI and renderers receive projections
 * of it; the application must not change gameplay values during an active run.
 * @typedef {object} RunState
 * @property {number} elapsed
 * @property {number} x
 * @property {number} y
 * @property {number} vx
 * @property {number} vy
 * @property {number} shield
 * @property {number} fuel
 * @property {number} rcs
 * @property {number} score
 * @property {number} collected
 * @property {number} missed
 * @property {number} invulnerableUntil
 * @property {number} hitFlash
 * @property {boolean} boost
 * @property {FlightPhase} phase
 * @property {FlightOutcome | null} outcome
 * @property {CourseEntity[]} entities
 * @property {FlightEvent[]} events Reused buffer; valid until the next tick.
 * @property {number} bonus
 */

/**
 * @typedef {object} RunResult
 * @property {FlightOutcome | null} outcome
 * @property {number} score
 * @property {number} collected
 * @property {number} missed
 * @property {number} bonus
 * @property {number} elapsed
 * @property {number} shield
 * @property {string} courseVersion
 */

export {};
