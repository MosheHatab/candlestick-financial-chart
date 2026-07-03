import type { PlotRect } from '../types';

/**
 * Pure coordinate transforms between data space (candle index, price) and
 * screen space (pixels). These functions are DOM-free and fully unit-testable.
 *
 * X model: screenX(i) = i * barSpacing + xOffset
 * Y model (canvas Y grows downward, so price is inverted):
 *   screenY(p) = top + (1 - (p - priceMin) / (priceMax - priceMin)) * height
 */

/** Map a candle index to a horizontal pixel coordinate (candle center). */
export function indexToX(index: number, barSpacing: number, xOffset: number): number {
  return index * barSpacing + xOffset;
}

/** Map a horizontal pixel coordinate to a fractional candle index. */
export function xToIndex(x: number, barSpacing: number, xOffset: number): number {
  return (x - xOffset) / barSpacing;
}

/** Map a price to a vertical pixel coordinate within the plot rectangle. */
export function priceToY(
  price: number,
  priceMin: number,
  priceMax: number,
  plot: PlotRect,
): number {
  const span = priceMax - priceMin;
  if (span <= 0) {
    return plot.top + plot.height / 2;
  }
  const fraction = (price - priceMin) / span;
  return plot.top + (1 - fraction) * plot.height;
}

/** Map a vertical pixel coordinate to a price. */
export function yToPrice(y: number, priceMin: number, priceMax: number, plot: PlotRect): number {
  const span = priceMax - priceMin;
  if (plot.height <= 0) {
    return priceMin;
  }
  const fraction = (plot.top + plot.height - y) / plot.height;
  return priceMin + fraction * span;
}
