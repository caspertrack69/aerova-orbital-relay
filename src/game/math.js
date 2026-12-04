/** @returns {number} The supplied value restricted to the inclusive interval. */
export function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

/**
 * Squared minimum distance from the origin to segment A–B. Passing the rock's
 * relative start/end positions catches collisions between simulation ticks,
 * including fast motion where neither endpoint overlaps the rock.
 */
export function segmentDistanceSquared(ax, ay, az, bx, by, bz) {
  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;
  const lengthSquared = dx * dx + dy * dy + dz * dz;
  const progress =
    lengthSquared > 0 ? clamp(-(ax * dx + ay * dy + az * dz) / lengthSquared, 0, 1) : 0;

  return (ax + progress * dx) ** 2 + (ay + progress * dy) ** 2 + (az + progress * dz) ** 2;
}
