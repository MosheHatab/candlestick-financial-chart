import type { Viewport } from '../core/Viewport';
import { clamp } from '../math/clamp';
import type { Candle, CrosshairState, Point } from '../types';

export interface CrosshairCallbacks {
  readonly onMove: (state: CrosshairState) => void;
  readonly onLeave: () => void;
}

export type CandleAccessor = () => readonly Candle[];

/**
 * Tracks pointer hover over the plot area and maps it to the nearest candle plus
 * the price under the cursor, emitting a {@link CrosshairState} for the overlay
 * layer. Emits `onLeave` when the pointer exits the plot or the window.
 */
export class CrosshairController {
  private readonly element: HTMLElement;
  private readonly viewport: Viewport;
  private readonly getCandles: CandleAccessor;
  private readonly callbacks: CrosshairCallbacks;
  private inside = false;
  private lastPoint: Point | null = null;

  private readonly handleMove: (event: PointerEvent) => void;
  private readonly handleLeave: () => void;

  public constructor(
    element: HTMLElement,
    viewport: Viewport,
    getCandles: CandleAccessor,
    callbacks: CrosshairCallbacks,
  ) {
    this.element = element;
    this.viewport = viewport;
    this.getCandles = getCandles;
    this.callbacks = callbacks;

    this.handleMove = (event): void => this.onMove(event);
    this.handleLeave = (): void => this.onLeave();

    element.addEventListener('pointermove', this.handleMove);
    element.addEventListener('pointerleave', this.handleLeave);
  }

  public destroy(): void {
    this.element.removeEventListener('pointermove', this.handleMove);
    this.element.removeEventListener('pointerleave', this.handleLeave);
  }

  private localPoint(event: PointerEvent): Point {
    const rect = this.element.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  /** Recompute and re-emit the crosshair from the last known pointer (after pan/zoom). */
  public refresh(): void {
    if (this.lastPoint !== null) {
      this.process(this.lastPoint);
    }
  }

  private onMove(event: PointerEvent): void {
    this.process(this.localPoint(event));
  }

  private process(point: Point): void {
    const candles = this.getCandles();
    const plot = this.viewport.getPlot();
    this.lastPoint = point;

    const outside =
      candles.length === 0 ||
      point.x < plot.left ||
      point.x > plot.left + plot.width ||
      point.y < plot.top ||
      point.y > plot.top + plot.height;

    if (outside) {
      this.onLeave();
      return;
    }

    const index = clamp(Math.round(this.viewport.indexAt(point.x)), 0, candles.length - 1);
    const candle = candles[index];
    if (candle === undefined) {
      this.onLeave();
      return;
    }

    this.inside = true;
    this.callbacks.onMove({
      pointer: point,
      candleIndex: index,
      candle,
      price: this.viewport.priceAt(point.y),
    });
  }

  private onLeave(): void {
    this.lastPoint = null;
    if (!this.inside) {
      return;
    }
    this.inside = false;
    this.callbacks.onLeave();
  }
}
