import { describe, expect, it } from 'vitest';

import { indexToX, priceToY, xToIndex, yToPrice } from '../src/math/transform';
import type { PlotRect } from '../src/types';

const PLOT: PlotRect = { left: 0, top: 10, width: 800, height: 400 };

describe('transform: x <-> index', () => {
  it('maps index to x and back symmetrically', () => {
    const barSpacing = 8;
    const xOffset = 120;
    for (const index of [0, 1, 50, 999]) {
      const x = indexToX(index, barSpacing, xOffset);
      expect(xToIndex(x, barSpacing, xOffset)).toBeCloseTo(index, 10);
    }
  });

  it('respects the offset', () => {
    expect(indexToX(0, 10, 42)).toBe(42);
    expect(indexToX(3, 10, 0)).toBe(30);
  });
});

describe('transform: price <-> y', () => {
  it('maps price to y and back symmetrically', () => {
    for (const price of [100, 105.5, 110, 99.1]) {
      const y = priceToY(price, 99, 110, PLOT);
      expect(yToPrice(y, 99, 110, PLOT)).toBeCloseTo(price, 8);
    }
  });

  it('inverts the axis: higher price is a smaller y', () => {
    const yHigh = priceToY(110, 100, 110, PLOT);
    const yLow = priceToY(100, 100, 110, PLOT);
    expect(yHigh).toBeLessThan(yLow);
    expect(yHigh).toBeCloseTo(PLOT.top, 6);
    expect(yLow).toBeCloseTo(PLOT.top + PLOT.height, 6);
  });

  it('handles a degenerate price span without dividing by zero', () => {
    const y = priceToY(100, 100, 100, PLOT);
    expect(Number.isFinite(y)).toBe(true);
    expect(y).toBe(PLOT.top + PLOT.height / 2);
  });

  it('handles a zero-height plot', () => {
    const flat: PlotRect = { left: 0, top: 0, width: 100, height: 0 };
    expect(yToPrice(0, 100, 110, flat)).toBe(100);
  });
});
