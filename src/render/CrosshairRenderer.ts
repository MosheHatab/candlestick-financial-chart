import { HALF_PIXEL } from '../constants/chart.consts';
import type { Viewport } from '../core/Viewport';
import type { CrosshairState, PlotRect, RenderContext } from '../types';
import { formatCompact, formatPrice, formatTimestamp } from '../utils/format';

const DASH_SEGMENT = 4;
const DASH: readonly number[] = [DASH_SEGMENT, DASH_SEGMENT];
const LABEL_FONT = '11px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const TOOLTIP_FONT = '12px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const LABEL_PAD_X = 6;
const LABEL_PAD_Y = 3;
const LABEL_HEIGHT = 16;
const TOOLTIP_PAD = 10;
const TOOLTIP_LINE_HEIGHT = 17;
const TOOLTIP_MARGIN = 12;
const TOOLTIP_WIDTH = 168;
const TOOLTIP_RADIUS = 6;

/** Draws the hover crosshair, axis value labels, and an OHLC tooltip on the overlay canvas. */
export class CrosshairRenderer {
  public clear(context: RenderContext): void {
    const { ctx, plot, layout } = context;
    const width = plot.left + plot.width + layout.priceAxisWidth;
    const height = plot.top + plot.height + layout.timeAxisHeight;
    ctx.clearRect(0, 0, width, height);
  }

  public draw(viewport: Viewport, context: RenderContext, state: CrosshairState): void {
    this.clear(context);
    const { ctx, plot, theme } = context;
    const snappedX = Math.round(viewport.screenX(state.candleIndex)) + HALF_PIXEL;
    const pointerY = Math.round(state.pointer.y) + HALF_PIXEL;

    ctx.save();
    ctx.setLineDash([...DASH]);
    ctx.strokeStyle = theme.crosshair;
    ctx.lineWidth = 1;

    ctx.beginPath();
    ctx.moveTo(snappedX, plot.top);
    ctx.lineTo(snappedX, plot.top + plot.height);
    ctx.moveTo(plot.left, pointerY);
    ctx.lineTo(plot.left + plot.width, pointerY);
    ctx.stroke();
    ctx.restore();

    this.drawPriceLabel(context, state.price, state.pointer.y);
    this.drawTimeLabel(context, state.candle.time, viewport.screenX(state.candleIndex));
    this.drawTooltip(context, state);
  }

  private drawPriceLabel(context: RenderContext, price: number, y: number): void {
    const { ctx, plot, theme } = context;
    const text = formatPrice(price);
    ctx.font = LABEL_FONT;
    const width = ctx.measureText(text).width + LABEL_PAD_X * 2;
    const boxX = plot.left + plot.width;
    const boxY = y - LABEL_HEIGHT / 2;

    ctx.fillStyle = theme.crosshairLabelBg;
    ctx.fillRect(boxX, boxY, width, LABEL_HEIGHT);
    ctx.fillStyle = theme.crosshairLabelText;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, boxX + LABEL_PAD_X, y);
  }

  private drawTimeLabel(context: RenderContext, timeMs: number, x: number): void {
    const { ctx, plot, theme } = context;
    const text = formatTimestamp(timeMs);
    ctx.font = LABEL_FONT;
    const width = ctx.measureText(text).width + LABEL_PAD_X * 2;
    const boxX = x - width / 2;
    const boxY = plot.top + plot.height;

    ctx.fillStyle = theme.crosshairLabelBg;
    ctx.fillRect(boxX, boxY, width, LABEL_HEIGHT + LABEL_PAD_Y);
    ctx.fillStyle = theme.crosshairLabelText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, boxY + (LABEL_HEIGHT + LABEL_PAD_Y) / 2);
  }

  private drawTooltip(context: RenderContext, state: CrosshairState): void {
    const { ctx, plot, theme } = context;
    const { candle } = state;
    const rows: ReadonlyArray<readonly [string, string]> = [
      ['O', formatPrice(candle.open)],
      ['H', formatPrice(candle.high)],
      ['L', formatPrice(candle.low)],
      ['C', formatPrice(candle.close)],
      ['Vol', formatCompact(candle.volume)],
    ];
    const height = TOOLTIP_PAD * 2 + TOOLTIP_LINE_HEIGHT * (rows.length + 1);
    const boxX = plot.left + TOOLTIP_MARGIN;
    const boxY = plot.top + TOOLTIP_MARGIN;

    this.roundedRect(ctx, { left: boxX, top: boxY, width: TOOLTIP_WIDTH, height }, TOOLTIP_RADIUS);
    ctx.fillStyle = theme.tooltipBg;
    ctx.fill();
    ctx.strokeStyle = theme.tooltipBorder;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = TOOLTIP_FONT;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = theme.tooltipTextMuted;
    ctx.fillText(
      formatTimestamp(candle.time),
      boxX + TOOLTIP_PAD,
      boxY + TOOLTIP_PAD + TOOLTIP_LINE_HEIGHT / 2,
    );

    let rowY = boxY + TOOLTIP_PAD + TOOLTIP_LINE_HEIGHT + TOOLTIP_LINE_HEIGHT / 2;
    for (const [label, value] of rows) {
      ctx.fillStyle = theme.tooltipTextMuted;
      ctx.textAlign = 'left';
      ctx.fillText(label, boxX + TOOLTIP_PAD, rowY);
      ctx.fillStyle = theme.tooltipText;
      ctx.textAlign = 'right';
      ctx.fillText(value, boxX + TOOLTIP_WIDTH - TOOLTIP_PAD, rowY);
      rowY += TOOLTIP_LINE_HEIGHT;
    }
  }

  private roundedRect(ctx: CanvasRenderingContext2D, rect: PlotRect, radius: number): void {
    const { left: x, top: y, width, height } = rect;
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + width, y, x + width, y + height, radius);
    ctx.arcTo(x + width, y + height, x, y + height, radius);
    ctx.arcTo(x, y + height, x, y, radius);
    ctx.arcTo(x, y, x + width, y, radius);
    ctx.closePath();
  }
}
