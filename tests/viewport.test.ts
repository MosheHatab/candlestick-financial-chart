import { beforeEach, describe, expect, it } from 'vitest';

import { MAX_BAR_SPACING, MIN_BAR_SPACING } from '../src/constants/chart.consts';
import { Viewport } from '../src/core/Viewport';
import { generateCandles } from '../src/data/mockData';
import type { PlotRect } from '../src/types';

const PLOT: PlotRect = { left: 0, top: 0, width: 1000, height: 500 };

describe('Viewport', () => {
  let viewport: Viewport;

  beforeEach(() => {
    viewport = new Viewport();
    viewport.setPlot(PLOT);
  });

  it('keeps the data index under the cursor fixed while zooming', () => {
    const anchorX = 640;
    const indexBefore = viewport.indexAt(anchorX);
    viewport.zoomAtX(anchorX, 1.5);
    const indexAfter = viewport.indexAt(anchorX);
    expect(indexAfter).toBeCloseTo(indexBefore, 6);
  });

  it('clamps bar spacing to its bounds', () => {
    for (let i = 0; i < 100; i++) {
      viewport.zoomAtX(500, 2);
    }
    expect(viewport.barSpacing).toBeLessThanOrEqual(MAX_BAR_SPACING);
    for (let i = 0; i < 100; i++) {
      viewport.zoomAtX(500, 0.5);
    }
    expect(viewport.barSpacing).toBeGreaterThanOrEqual(MIN_BAR_SPACING);
  });

  it('pans by a pixel delta', () => {
    const before = viewport.screenX(0);
    viewport.panBy(50);
    expect(viewport.screenX(0)).toBeCloseTo(before + 50, 6);
  });

  it('computes a visible range clamped to the dataset', () => {
    const candles = generateCandles({ count: 1000, seed: 1 });
    viewport.resetToLatest(candles, 120);
    const range = viewport.visibleRange(candles.length);
    expect(range.first).toBeGreaterThanOrEqual(0);
    expect(range.last).toBeLessThanOrEqual(candles.length - 1);
    expect(range.last).toBeGreaterThanOrEqual(range.first);
  });

  it('returns an empty range when there are no candles', () => {
    const range = viewport.visibleRange(0);
    expect(range.last).toBeLessThan(range.first);
  });

  it('resets to show the latest candles anchored to the right edge', () => {
    const candles = generateCandles({ count: 500, seed: 2 });
    viewport.resetToLatest(candles, 120);
    const lastX = viewport.screenX(candles.length - 1);
    expect(lastX).toBeGreaterThan(PLOT.left + PLOT.width / 2);
    expect(lastX).toBeLessThanOrEqual(PLOT.left + PLOT.width + 1);
  });

  it('fits the price range to the visible candles', () => {
    const candles = generateCandles({ count: 300, seed: 3 });
    viewport.resetToLatest(candles, 120);
    expect(viewport.priceMax).toBeGreaterThan(viewport.priceMin);
  });
});
