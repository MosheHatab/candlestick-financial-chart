import {
  CANDLE_BODY_RATIO,
  HALF_PIXEL,
  LOD_LINE_ONLY_BAR_SPACING,
  MIN_CANDLE_BODY_WIDTH,
  VOLUME_PANEL_RATIO,
} from '../constants/chart.consts';
import type { Viewport } from '../core/Viewport';
import type { Candle, IndexRange, RenderContext } from '../types';

const MIN_BODY_HEIGHT = 1;
const WICK_WIDTH = 1;

/**
 * Draws candles for the visible index range only (viewport windowing). Bull and
 * bear candles are drawn in separate batched passes to minimize canvas state
 * changes (`fillStyle`/`strokeStyle`), which dominates cost on large datasets.
 */
export class CandleRenderer {
  public draw(viewport: Viewport, context: RenderContext): void {
    const { candles } = context;
    const range = viewport.visibleRange(candles.length);
    if (range.last < range.first) {
      return;
    }

    if (context.showVolume) {
      this.drawVolume(viewport, context, range);
    }
    this.drawWicks(viewport, context, range, true);
    this.drawWicks(viewport, context, range, false);
    // Zoomed far out, bodies are 1px and indistinguishable from the wick:
    // the high-low line alone looks the same and halves the draw calls.
    if (viewport.barSpacing >= LOD_LINE_ONLY_BAR_SPACING) {
      this.drawBodies(viewport, context, range, true);
      this.drawBodies(viewport, context, range, false);
    }
  }

  private bodyWidth(barSpacing: number): number {
    return Math.max(MIN_CANDLE_BODY_WIDTH, Math.floor(barSpacing * CANDLE_BODY_RATIO));
  }

  private drawWicks(
    viewport: Viewport,
    context: RenderContext,
    range: IndexRange,
    bull: boolean,
  ): void {
    const { ctx, candles, theme } = context;
    ctx.strokeStyle = bull ? theme.bullWick : theme.bearWick;
    ctx.lineWidth = WICK_WIDTH;
    ctx.beginPath();

    for (let i = range.first; i <= range.last; i++) {
      const candle = candles[i];
      if (candle === undefined || candle.close >= candle.open !== bull) {
        continue;
      }
      const x = Math.round(viewport.screenX(i)) + HALF_PIXEL;
      ctx.moveTo(x, viewport.screenY(candle.high));
      ctx.lineTo(x, viewport.screenY(candle.low));
    }
    ctx.stroke();
  }

  private drawBodies(
    viewport: Viewport,
    context: RenderContext,
    range: IndexRange,
    bull: boolean,
  ): void {
    const { ctx, candles, theme } = context;
    ctx.fillStyle = bull ? theme.bull : theme.bear;
    const width = this.bodyWidth(viewport.barSpacing);
    const halfWidth = width / 2;

    for (let i = range.first; i <= range.last; i++) {
      const candle = candles[i];
      if (candle === undefined || candle.close >= candle.open !== bull) {
        continue;
      }
      const centerX = viewport.screenX(i);
      const yOpen = viewport.screenY(candle.open);
      const yClose = viewport.screenY(candle.close);
      const top = Math.min(yOpen, yClose);
      const height = Math.max(MIN_BODY_HEIGHT, Math.abs(yClose - yOpen));
      ctx.fillRect(Math.round(centerX - halfWidth), Math.round(top), width, Math.round(height));
    }
  }

  private drawVolume(viewport: Viewport, context: RenderContext, range: IndexRange): void {
    const { ctx, candles, plot, theme } = context;
    const maxVolume = this.maxVolume(candles, range);
    if (maxVolume <= 0) {
      return;
    }

    const panelHeight = plot.height * VOLUME_PANEL_RATIO;
    const baseY = plot.top + plot.height;
    const width = this.bodyWidth(viewport.barSpacing);
    const halfWidth = width / 2;

    // One pass per color: fillStyle changes once per pass, not once per bar.
    for (const bull of [true, false]) {
      ctx.fillStyle = bull ? theme.volumeBull : theme.volumeBear;
      for (let i = range.first; i <= range.last; i++) {
        const candle = candles[i];
        if (candle === undefined || candle.close >= candle.open !== bull) {
          continue;
        }
        const barHeight = Math.round((candle.volume / maxVolume) * panelHeight);
        const left = Math.round(viewport.screenX(i) - halfWidth);
        ctx.fillRect(left, baseY - barHeight, width, barHeight);
      }
    }
  }

  private maxVolume(candles: readonly Candle[], range: IndexRange): number {
    let max = 0;
    for (let i = range.first; i <= range.last; i++) {
      const candle = candles[i];
      if (candle !== undefined && candle.volume > max) {
        max = candle.volume;
      }
    }
    return max;
  }
}
