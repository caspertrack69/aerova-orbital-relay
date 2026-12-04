import { CONFIG } from './config.js';
import { clamp, segmentDistanceSquared } from './math.js';

/** @typedef {import('./types.js').RunState} RunState */

/**
 * Resolves debris before any pickup or finish reward. A contact may damage the
 * craft only once; other contacts respect the one-second invulnerability window.
 * @param {RunState} run
 * @param {number} previousTime
 * @param {number} previousX
 * @param {number} previousY
 */
export function resolveDebris(run, previousTime, previousX, previousY) {
  for (const entity of run.entities) {
    if (entity.kind !== 'rock' || entity.resolved) {
      continue;
    }

    const previousZ = (previousTime - entity.at) * CONFIG.worldSpeed;
    if (previousZ > CONFIG.collisionWindow || entity.z < -CONFIG.collisionWindow) {
      continue;
    }

    const distanceSquared = segmentDistanceSquared(
      (previousX - entity.x) * CONFIG.xScale,
      (previousY - entity.y) * CONFIG.yScale,
      -previousZ,
      (run.x - entity.x) * CONFIG.xScale,
      (run.y - entity.y) * CONFIG.yScale,
      -entity.z,
    );
    const colliding = distanceSquared < CONFIG.rockRadius ** 2;

    if (colliding && run.elapsed >= run.invulnerableUntil) {
      entity.resolved = true;
      run.shield -= 1;
      run.fuel = Math.max(0, run.fuel - CONFIG.fuelPerImpact);
      run.hitFlash = 1;
      run.invulnerableUntil = run.elapsed + CONFIG.invulnerability;
      run.events.push({ type: 'damage', x: run.x, y: run.y, shield: run.shield });
    } else if (entity.z > CONFIG.collisionWindow) {
      entity.resolved = true;
    }
  }
}

/**
 * Samples craft position at the exact gate-plane crossing within the tick.
 * A resolved gate cannot score again. A miss affects collection count only.
 * @param {RunState} run
 * @param {number} previousTime
 * @param {number} previousX
 * @param {number} previousY
 */
export function resolveGates(run, previousTime, previousX, previousY) {
  for (const entity of run.entities) {
    if (
      entity.kind !== 'gate' ||
      entity.resolved ||
      previousTime >= entity.at ||
      run.elapsed < entity.at
    ) {
      continue;
    }

    entity.resolved = true;
    const progress = clamp((entity.at - previousTime) / (run.elapsed - previousTime), 0, 1);
    const crossingX = previousX + (run.x - previousX) * progress;
    const crossingY = previousY + (run.y - previousY) * progress;
    const distance = Math.hypot(
      (crossingX - entity.x) * CONFIG.xScale,
      (crossingY - entity.y) * CONFIG.yScale,
    );

    if (distance <= CONFIG.gateRadius) {
      run.collected += 1;
      run.score += CONFIG.scorePerGate;
      run.fuel = Math.min(CONFIG.resourceCapacity, run.fuel + CONFIG.fuelPerGate);
      run.rcs = Math.min(CONFIG.resourceCapacity, run.rcs + CONFIG.rcsPerGate);
      run.events.push({ type: 'pickup', x: entity.x, y: entity.y, score: run.score });
    } else {
      run.missed += 1;
      run.events.push({ type: 'miss' });
    }
  }
}
