import { describe, expect, it } from 'vitest';

import { MIN_VISIBLE_CANDLES_ON_PAN } from '../src/constants/chart.consts';
import { Viewport } from '../src/core/Viewport';
import { reconnectDelayMs } from '../src/data/binance';
import { generateCandles } from '../src/data/mockData';
import { InvalidCandleDataError, validateCandles } from '../src/data/validate';
import { reserveBottomBand } from '../src/math/scale';
import type { Candle, PlotRect } from '../src/types';

const PLOT: PlotRect = { left: 0, top: 0, width: 1000, height: 500 };

describe('reserveBottomBand', () => {
  it('keeps prices out of the bottom band', () => {
    const range = reserveBottomBand({ min: 100, max: 200 }, 0.2);
    // The old minimum must now sit 20% up from the bottom of the new range.
    expect((100 - range.min) / (range.max - range.min)).toBeCloseTo(0.2, 6);
    expect(range.max).toBe(200);
  });

  it('leaves the range unchanged without a band', () => {
    expect(reserveBottomBand({ min: 1, max: 2 }, 0)).toEqual({ min: 1, max: 2 });
  });
});

describe('Viewport.clampPan', () => {
  it('keeps candles on screen when panned far right', () => {
    const viewport = new Viewport();
    viewport.setPlot(PLOT);
    const candles = generateCandles({ count: 500, seed: 1 });
    viewport.resetToLatest(candles, 100);
    viewport.panBy(1_000_000);
    viewport.clampPan(candles.length);
    const range = viewport.visibleRange(candles.length);
    expect(range.last - range.first + 1).toBeGreaterThanOrEqual(MIN_VISIBLE_CANDLES_ON_PAN);
  });

  it('keeps candles on screen when panned far left', () => {
    const viewport = new Viewport();
    viewport.setPlot(PLOT);
    const candles = generateCandles({ count: 500, seed: 1 });
    viewport.resetToLatest(candles, 100);
    viewport.panBy(-1_000_000);
    viewport.clampPan(candles.length);
    expect(viewport.screenX(candles.length - 1)).toBeGreaterThanOrEqual(PLOT.left);
  });
});

describe('reconnectDelayMs', () => {
  it('grows exponentially and is capped', () => {
    const noJitter = (): number => 0.5;
    expect(reconnectDelayMs(0, noJitter)).toBe(1000);
    expect(reconnectDelayMs(3, noJitter)).toBe(8000);
    expect(reconnectDelayMs(20, noJitter)).toBe(30_000);
  });

  it('adds bounded jitter', () => {
    expect(reconnectDelayMs(2, () => 0)).toBeLessThan(4000);
    expect(reconnectDelayMs(2, () => 1)).toBeGreaterThan(4000);
  });
});

describe('validateCandles', () => {
  const good: Candle = { time: 1, open: 10, high: 12, low: 9, close: 11, volume: 5 };

  it('accepts ordered, consistent candles', () => {
    expect(() => validateCandles([good, { ...good, time: 2 }])).not.toThrow();
  });

  it.each([
    ['non-finite', [{ ...good, close: Number.NaN }]],
    ['high below low', [{ ...good, high: 8 }]],
    ['out-of-order time', [good, { ...good, time: 1 }]],
  ])('rejects %s data', (_label, candles) => {
    expect(() => validateCandles(candles)).toThrow(InvalidCandleDataError);
  });
});
