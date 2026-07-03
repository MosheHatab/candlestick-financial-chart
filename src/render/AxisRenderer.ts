import { HALF_PIXEL, TARGET_PRICE_TICKS } from '../constants/chart.consts';
import type { Viewport } from '../core/Viewport';
import { generateTicks } from '../math/scale';
import type { Candle, RenderContext } from '../types';
import { formatDate, formatPrice } from '../utils/format';
import { timeTickIndices } from './ticks';

const AXIS_FONT = '11px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const PRICE_LABEL_PADDING = 6;
const TIME_LABEL_BASELINE_OFFSET = 18;
const TICK_MARK_LENGTH = 4;

/** Draws price labels on the right axis and time labels along the bottom axis. */
export class AxisRenderer {
  public draw(viewport: Viewport, context: RenderContext): void {
    const { ctx, plot, theme } = context;

    ctx.font = AXIS_FONT;
    ctx.fillStyle = theme.axisText;
    ctx.strokeStyle = theme.axisLine;

    this.drawPriceAxis(viewport, context);
    this.drawTimeAxis(viewport, context);

    ctx.beginPath();
    ctx.moveTo(plot.left + plot.width + HALF_PIXEL, plot.top);
    ctx.lineTo(plot.left + plot.width + HALF_PIXEL, plot.top + plot.height);
    ctx.moveTo(plot.left, plot.top + plot.height + HALF_PIXEL);
    ctx.lineTo(plot.left + plot.width, plot.top + plot.height + HALF_PIXEL);
    ctx.stroke();
  }

  private drawPriceAxis(viewport: Viewport, context: RenderContext): void {
    const { ctx, plot, theme } = context;
    const ticks = generateTicks(viewport.priceMin, viewport.priceMax, TARGET_PRICE_TICKS);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = theme.axisText;

    const labelX = plot.left + plot.width + PRICE_LABEL_PADDING;
    for (const price of ticks) {
      const y = viewport.screenY(price);
      if (y < plot.top || y > plot.top + plot.height) {
        continue;
      }
      ctx.fillText(formatPrice(price), labelX, y);
    }
  }

  private drawTimeAxis(viewport: Viewport, context: RenderContext): void {
    const { ctx, plot, theme, candles } = context;
    const range = viewport.visibleRange(candles.length);
    const indices = timeTickIndices(range, viewport.barSpacing);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = theme.axisText;

    for (const index of indices) {
      const candle: Candle | undefined = candles[index];
      if (candle === undefined) {
        continue;
      }
      const x = viewport.screenX(index);
      ctx.strokeStyle = theme.axisLine;
      ctx.beginPath();
      ctx.moveTo(x + HALF_PIXEL, plot.top + plot.height);
      ctx.lineTo(x + HALF_PIXEL, plot.top + plot.height + TICK_MARK_LENGTH);
      ctx.stroke();
      ctx.fillText(formatDate(candle.time), x, plot.top + plot.height + TIME_LABEL_BASELINE_OFFSET);
    }
  }
}
