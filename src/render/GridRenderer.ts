import { HALF_PIXEL, TARGET_PRICE_TICKS } from '../constants/chart.consts';
import type { Viewport } from '../core/Viewport';
import { generateTicks } from '../math/scale';
import type { RenderContext } from '../types';
import { timeTickIndices } from './ticks';

const GRID_LINE_WIDTH = 1;

/** Draws the plot background fill and the horizontal (price) / vertical (time) grid. */
export class GridRenderer {
  public draw(viewport: Viewport, context: RenderContext): void {
    const { ctx, plot, theme, candles } = context;

    ctx.fillStyle = theme.background;
    ctx.fillRect(0, 0, plot.left + plot.width, plot.top + plot.height);

    ctx.lineWidth = GRID_LINE_WIDTH;
    ctx.strokeStyle = theme.grid;
    ctx.beginPath();

    const priceTicks = generateTicks(viewport.priceMin, viewport.priceMax, TARGET_PRICE_TICKS);
    for (const price of priceTicks) {
      const y = Math.round(viewport.screenY(price)) + HALF_PIXEL;
      ctx.moveTo(plot.left, y);
      ctx.lineTo(plot.left + plot.width, y);
    }

    const range = viewport.visibleRange(candles.length);
    const timeIndices = timeTickIndices(range, viewport.barSpacing);
    for (const index of timeIndices) {
      const x = Math.round(viewport.screenX(index)) + HALF_PIXEL;
      ctx.moveTo(x, plot.top);
      ctx.lineTo(x, plot.top + plot.height);
    }

    ctx.stroke();
  }
}
