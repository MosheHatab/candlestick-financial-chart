import {
  DEFAULT_BAR_SPACING,
  MAX_BAR_SPACING,
  MIN_BAR_SPACING,
  MIN_VISIBLE_CANDLES_ON_PAN,
} from '../constants/chart.consts';
import { clamp } from '../math/clamp';
import { computePriceRange, reserveBottomBand } from '../math/scale';
import { indexToX, priceToY, xToIndex, yToPrice } from '../math/transform';
import type { Candle, IndexRange, PlotRect, PriceRange, ViewportState } from '../types';

/**
 * Single source of truth for the chart transform. Holds the pan/zoom state
 * (`barSpacing`, `xOffset`) and the current price range, and exposes pure-ish
 * coordinate conversions plus mutation helpers (pan, zoom-under-cursor, price fit).
 *
 * The viewport is DOM-free: it only knows about the plot rectangle it is told
 * about via {@link setPlot}.
 */
export class Viewport {
  private barSpacingValue = DEFAULT_BAR_SPACING;
  private xOffsetValue = 0;
  private priceMinValue = 0;
  private priceMaxValue = 1;
  private plot: PlotRect = { left: 0, top: 0, width: 0, height: 0 };

  public get barSpacing(): number {
    return this.barSpacingValue;
  }

  public get xOffset(): number {
    return this.xOffsetValue;
  }

  public get priceMin(): number {
    return this.priceMinValue;
  }

  public get priceMax(): number {
    return this.priceMaxValue;
  }

  public getState(): ViewportState {
    return {
      barSpacing: this.barSpacingValue,
      xOffset: this.xOffsetValue,
      priceMin: this.priceMinValue,
      priceMax: this.priceMaxValue,
    };
  }

  public setPlot(plot: PlotRect): void {
    this.plot = plot;
  }

  public getPlot(): PlotRect {
    return this.plot;
  }

  /** Screen X (pixels) for a candle index. */
  public screenX(index: number): number {
    return indexToX(index, this.barSpacingValue, this.xOffsetValue);
  }

  /** Fractional candle index at a screen X (pixels). */
  public indexAt(x: number): number {
    return xToIndex(x, this.barSpacingValue, this.xOffsetValue);
  }

  /** Screen Y (pixels) for a price. */
  public screenY(price: number): number {
    return priceToY(price, this.priceMinValue, this.priceMaxValue, this.plot);
  }

  /** Price at a screen Y (pixels). */
  public priceAt(y: number): number {
    return yToPrice(y, this.priceMinValue, this.priceMaxValue, this.plot);
  }

  /** Pan horizontally by a pixel delta. */
  public panBy(deltaX: number): void {
    this.xOffsetValue += deltaX;
  }

  /**
   * Zoom around a screen X anchor, keeping the data index under the cursor fixed.
   * `factor > 1` zooms in (wider candles), `factor < 1` zooms out.
   */
  public zoomAtX(anchorX: number, factor: number): void {
    const indexUnderCursor = this.indexAt(anchorX);
    const nextSpacing = clamp(this.barSpacingValue * factor, MIN_BAR_SPACING, MAX_BAR_SPACING);
    this.barSpacingValue = nextSpacing;
    this.xOffsetValue = anchorX - indexUnderCursor * nextSpacing;
  }

  /**
   * Keep at least a few candles on screen: without this, panning can push all
   * data out of view and leave a blank chart.
   */
  public clampPan(candleCount: number): void {
    if (candleCount <= 0 || this.plot.width <= 0) {
      return;
    }
    const keep = Math.min(MIN_VISIBLE_CANDLES_ON_PAN, candleCount) * this.barSpacingValue;
    // Last candle may not move left of (left + keep); first candle not right of (right - keep).
    const minOffset = this.plot.left + keep - (candleCount - 1) * this.barSpacingValue;
    const maxOffset = this.plot.left + this.plot.width - keep;
    this.xOffsetValue = clamp(this.xOffsetValue, minOffset, Math.max(minOffset, maxOffset));
  }

  /** Compute the inclusive range of candle indices visible in the plot width. */
  public visibleRange(candleCount: number): IndexRange {
    if (candleCount <= 0 || this.plot.width <= 0) {
      return { first: 0, last: -1 };
    }
    const rawFirst = Math.floor(this.indexAt(this.plot.left));
    const rawLast = Math.ceil(this.indexAt(this.plot.left + this.plot.width));
    const first = clamp(rawFirst, 0, candleCount - 1);
    const last = clamp(rawLast, 0, candleCount - 1);
    return { first, last };
  }

  /** Set the price range explicitly (e.g. for manual Y zoom). */
  public setPriceRange(range: PriceRange): void {
    if (range.max > range.min) {
      this.priceMinValue = range.min;
      this.priceMaxValue = range.max;
    }
  }

  /**
   * Auto-fit the price range to the visible candles. `bottomReserveRatio`
   * keeps that fraction of the plot free at the bottom (the volume panel), so
   * candles are never drawn over volume bars.
   */
  public fitPriceToVisible(candles: readonly Candle[], bottomReserveRatio = 0): void {
    const range = this.visibleRange(candles.length);
    this.setPriceRange(reserveBottomBand(computePriceRange(candles, range), bottomReserveRatio));
  }

  /**
   * Reset pan/zoom so the most recent `visibleCount` candles fill the plot width,
   * anchored to the right edge, then fit the price range.
   */
  public resetToLatest(candles: readonly Candle[], visibleCount: number): void {
    const count = candles.length;
    if (count === 0 || this.plot.width <= 0) {
      this.barSpacingValue = DEFAULT_BAR_SPACING;
      this.xOffsetValue = 0;
      return;
    }
    const target = Math.min(visibleCount, count);
    this.barSpacingValue = clamp(this.plot.width / target, MIN_BAR_SPACING, MAX_BAR_SPACING);
    const lastIndex = count - 1;
    this.xOffsetValue = this.plot.left + this.plot.width - lastIndex * this.barSpacingValue;
    this.fitPriceToVisible(candles);
  }
}
