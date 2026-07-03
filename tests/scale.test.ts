import { describe, expect, it } from 'vitest';

import { computePriceRange, generateTicks, niceStep } from '../src/math/scale';
import type { Candle } from '../src/types';

function candle(open: number, high: number, low: number, close: number): Candle {
  return { time: 0, open, high, low, close, volume: 100 };
}

describe('computePriceRange', () => {
  const candles: Candle[] = [
    candle(100, 110, 95, 105),
    candle(105, 120, 100, 115),
    candle(115, 118, 90, 92),
  ];

  it('spans the min low and max high with padding', () => {
    const range = computePriceRange(candles, { first: 0, last: 2 });
    expect(range.min).toBeLessThan(90);
    expect(range.max).toBeGreaterThan(120);
  });

  it('honors the visible sub-range', () => {
    const range = computePriceRange(candles, { first: 0, last: 0 });
    expect(range.min).toBeLessThan(95);
    expect(range.max).toBeGreaterThan(110);
    expect(range.max).toBeLessThan(120);
  });

  it('returns a safe range for empty data', () => {
    const range = computePriceRange([], { first: 0, last: -1 });
    expect(range.max).toBeGreaterThan(range.min);
  });

  it('expands a flat (degenerate) range', () => {
    const flat: Candle[] = [candle(100, 100, 100, 100)];
    const range = computePriceRange(flat, { first: 0, last: 0 });
    expect(range.max).toBeGreaterThan(range.min);
  });
});

describe('niceStep', () => {
  it('rounds up to 1/2/5 * 10^n', () => {
    expect(niceStep(0.8)).toBe(1);
    expect(niceStep(1.5)).toBe(2);
    expect(niceStep(3)).toBe(5);
    expect(niceStep(7)).toBe(10);
    expect(niceStep(23)).toBe(50);
  });

  it('is defensive against non-positive input', () => {
    expect(niceStep(0)).toBe(1);
    expect(niceStep(-5)).toBe(1);
  });
});

describe('generateTicks', () => {
  it('produces ascending ticks within the range', () => {
    const ticks = generateTicks(0, 100, 5);
    expect(ticks.length).toBeGreaterThan(0);
    for (let i = 1; i < ticks.length; i++) {
      expect(ticks[i]!).toBeGreaterThan(ticks[i - 1]!);
    }
    expect(ticks[0]!).toBeGreaterThanOrEqual(0);
    expect(ticks[ticks.length - 1]!).toBeLessThanOrEqual(100);
  });

  it('returns empty for invalid ranges', () => {
    expect(generateTicks(100, 0, 5)).toEqual([]);
    expect(generateTicks(Number.NaN, 10, 5)).toEqual([]);
  });
});
