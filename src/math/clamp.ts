/**
 * Clamp `value` into the inclusive range [min, max].
 * If `min > max` the bounds are swapped so the function never returns NaN ordering.
 */
export function clamp(value: number, min: number, max: number): number {
  const lo = Math.min(min, max);
  const hi = Math.max(min, max);
  if (value < lo) {
    return lo;
  }
  if (value > hi) {
    return hi;
  }
  return value;
}

/** Linear interpolation between `a` and `b` by fraction `t` (t is not clamped). */
export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Inverse lerp: the fraction of `value` within [a, b].
 * Returns 0 when the range is degenerate (a === b) to avoid division by zero.
 */
export function inverseLerp(a: number, b: number, value: number): number {
  if (a === b) {
    return 0;
  }
  return (value - a) / (b - a);
}

/** True when a number is finite (not NaN, not +/-Infinity). */
export function isFiniteNumber(value: number): boolean {
  return Number.isFinite(value);
}
