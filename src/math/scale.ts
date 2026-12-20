import { DEGENERATE_PRICE_EPSILON, PRICE_RANGE_PADDING } from '../constants/chart.consts';
import type { Candle, IndexRange, PriceRange } from '../types';

const DECIMAL_BASE = 10;
const NICE_STEP_LOW = 1;
const NICE_STEP_MID = 2;
const NICE_STEP_HIGH = 5;
const NICE_STEP_TOP = 10;

/**
 * Extend a price range downward so the prices use only the top
 * `1 - bottomRatio` of the plot, leaving the bottom band free (the volume panel).
 */
export function reserveBottomBand(range: PriceRange, bottomRatio: number): PriceRange {
  if (bottomRatio <= 0 || bottomRatio >= 1) {
    return range;
  }
  const span = range.max - range.min;
  return { min: range.min - (span * bottomRatio) / (1 - bottomRatio), max: range.max };
}

/**
 * Compute the price range (min/max) spanning the candles in `range`, expanded by
 * a small vertical margin. Handles empty and degenerate (flat) ranges safely.
 */
export function computePriceRange(candles: readonly Candle[], range: IndexRange): PriceRange {
  const first = Math.max(0, range.first);
  const last = Math.min(candles.length - 1, range.last);

  if (candles.length === 0 || last < first) {
    return { min: -DEGENERATE_PRICE_EPSILON, max: DEGENERATE_PRICE_EPSILON };
  }

  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;

  for (let i = first; i <= last; i++) {
    const candle = candles[i];
    if (candle === undefined) {
      continue;
    }
    if (candle.low < min) {
      min = candle.low;
    }
    if (candle.high > max) {
      max = candle.high;
    }
  }

  if (!Number.isFinite(min) || !Number.isFinite(max)) {
    return { min: -DEGENERATE_PRICE_EPSILON, max: DEGENERATE_PRICE_EPSILON };
  }

  if (min === max) {
    return { min: min - DEGENERATE_PRICE_EPSILON, max: max + DEGENERATE_PRICE_EPSILON };
  }

  const padding = (max - min) * PRICE_RANGE_PADDING;
  return { min: min - padding, max: max + padding };
}

/**
 * Return a "nice" step size (1/2/5 * 10^n) that is >= the raw step, so axis
 * ticks land on human-friendly values.
 */
export function niceStep(rawStep: number): number {
  if (rawStep <= 0 || !Number.isFinite(rawStep)) {
    return 1;
  }
  const exponent = Math.floor(Math.log10(rawStep));
  const magnitude = Math.pow(DECIMAL_BASE, exponent);
  const normalized = rawStep / magnitude;

  let niceNormalized: number;
  if (normalized <= NICE_STEP_LOW) {
    niceNormalized = NICE_STEP_LOW;
  } else if (normalized <= NICE_STEP_MID) {
    niceNormalized = NICE_STEP_MID;
  } else if (normalized <= NICE_STEP_HIGH) {
    niceNormalized = NICE_STEP_HIGH;
  } else {
    niceNormalized = NICE_STEP_TOP;
  }
  return niceNormalized * magnitude;
}

/**
 * Generate evenly spaced, nicely-rounded tick values covering [min, max] with
 * roughly `targetCount` ticks.
 */
export function generateTicks(min: number, max: number, targetCount: number): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min || targetCount < 1) {
    return [];
  }
  const step = niceStep((max - min) / targetCount);
  const start = Math.ceil(min / step) * step;
  const ticks: number[] = [];
  for (let value = start; value <= max; value += step) {
    ticks.push(value);
  }
  return ticks;
}
