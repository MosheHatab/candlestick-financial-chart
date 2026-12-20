import {
  DARK_THEME,
  DEFAULT_LAYOUT,
  DEFAULT_VISIBLE_CANDLES,
  VOLUME_PANEL_GAP_RATIO,
  VOLUME_PANEL_RATIO,
} from '../constants/chart.consts';
import { validateCandles } from '../data/validate';
import { CrosshairController } from '../interaction/CrosshairController';
import { KeyboardController } from '../interaction/KeyboardController';
import { PanZoomController } from '../interaction/PanZoomController';
import { AxisRenderer } from '../render/AxisRenderer';
import { CandleRenderer } from '../render/CandleRenderer';
import { CrosshairRenderer } from '../render/CrosshairRenderer';
import { FpsOverlay } from '../render/FpsOverlay';
import { GridRenderer } from '../render/GridRenderer';
import type {
  Candle,
  ChartLayout,
  ChartOptions,
  ChartTheme,
  CrosshairState,
  PlotRect,
  RenderContext,
} from '../types';
import {
  createLayerCanvas,
  getDevicePixelRatio,
  resizeCanvasToDisplay,
  watchDevicePixelRatio,
} from '../utils/dpr';
import { RenderScheduler } from './RenderScheduler';
import { Viewport } from './Viewport';

const BASE_Z_INDEX = 1;
const OVERLAY_Z_INDEX = 2;

/**
 * Top-level orchestrator: owns the canvases, the viewport transform, the render
 * loop, the layer renderers, and the interaction controllers. Wires data ->
 * viewport -> renderers -> scheduler and cleans up everything in {@link destroy}.
 */
export class ChartController {
  private readonly container: HTMLElement;
  private readonly baseCtx: CanvasRenderingContext2D;
  private readonly overlayCtx: CanvasRenderingContext2D;
  private readonly baseCanvas: HTMLCanvasElement;
  private readonly overlayCanvas: HTMLCanvasElement;

  private readonly viewport = new Viewport();
  private readonly scheduler: RenderScheduler;
  /** Crosshair layer: pointer moves are coalesced to one draw per frame. */
  private readonly overlayScheduler: RenderScheduler;
  private readonly stopWatchingDpr: () => void;
  private readonly grid = new GridRenderer();
  private readonly candlesRenderer = new CandleRenderer();
  private readonly axis = new AxisRenderer();
  private readonly crosshair = new CrosshairRenderer();
  private readonly fpsOverlay: FpsOverlay;

  private readonly panZoom: PanZoomController;
  private readonly crosshairController: CrosshairController;
  private readonly keyboard: KeyboardController;
  private readonly resizeObserver: ResizeObserver;

  private candles: Candle[] = [];
  private theme: ChartTheme;
  private readonly layout: ChartLayout;
  private showVolume: boolean;
  private plot: PlotRect = { left: 0, top: 0, width: 0, height: 0 };
  private crosshairState: CrosshairState | null = null;
  private pendingReset = false;

  public constructor(container: HTMLElement, options: ChartOptions = {}) {
    this.container = container;
    this.theme = options.theme ?? DARK_THEME;
    this.layout = { ...DEFAULT_LAYOUT, ...options.layout };
    this.showVolume = options.showVolume ?? false;

    const base = createLayerCanvas(BASE_Z_INDEX);
    const overlay = createLayerCanvas(OVERLAY_Z_INDEX);
    this.baseCanvas = base.canvas;
    this.baseCtx = base.ctx;
    this.overlayCanvas = overlay.canvas;
    this.overlayCtx = overlay.ctx;
    container.appendChild(this.baseCanvas);
    container.appendChild(this.overlayCanvas);

    this.fpsOverlay = new FpsOverlay(container);
    this.fpsOverlay.setVisible(options.showFps ?? false);

    if (!container.hasAttribute('tabindex')) {
      container.setAttribute('tabindex', '0');
    }

    this.scheduler = new RenderScheduler(() => this.renderBase());
    this.overlayScheduler = new RenderScheduler(() => this.drawOverlay());
    this.panZoom = new PanZoomController(container, this.viewport, () => this.onViewportChange());
    this.crosshairController = new CrosshairController(
      container,
      this.viewport,
      () => this.candles,
      {
        onMove: (state) => this.onCrosshairMove(state),
        onLeave: () => this.onCrosshairLeave(),
      },
    );
    this.keyboard = new KeyboardController(container, this.viewport, {
      onChange: () => this.onViewportChange(),
      onJumpStart: () => this.jumpToStart(),
      onJumpEnd: () => this.reset(),
    });

    this.resizeObserver = new ResizeObserver(() => this.relayout());
    this.resizeObserver.observe(container);
    this.stopWatchingDpr = watchDevicePixelRatio(() => this.relayout());

    this.relayout();
    this.scheduler.start();
    this.overlayScheduler.start();
  }

  /** Replace the dataset. Invalid candles are rejected with a descriptive error. */
  public setData(candles: readonly Candle[]): void {
    validateCandles(candles);
    this.candles = [...candles];
    if (this.plot.width > 0) {
      this.reset();
    } else {
      this.pendingReset = true;
      this.scheduler.markDirty();
    }
  }

  public setTheme(theme: ChartTheme): void {
    this.theme = theme;
    this.scheduler.markDirty();
    this.overlayScheduler.markDirty();
  }

  public setShowVolume(showVolume: boolean): void {
    this.showVolume = showVolume;
    this.scheduler.markDirty();
  }

  public setShowFps(showFps: boolean): void {
    this.fpsOverlay.setVisible(showFps);
  }

  /**
   * Append a live candle (new bar) or replace the forming last candle (tick
   * update). Ticks older than the last candle (late or replayed messages) are
   * ignored, so the series stays strictly time-ordered.
   */
  public applyTick(candle: Candle, isNewCandle: boolean): void {
    const last = this.getLastCandle();
    if (last !== null && candle.time < last.time) {
      return;
    }
    // Same open time as the last bar: it is an update of that bar, not a new one.
    const appendsNewBar = isNewCandle && (last === null || candle.time > last.time);
    if (appendsNewBar) {
      const wasAtEnd =
        this.viewport.visibleRange(this.candles.length).last >= this.candles.length - 1;
      this.candles.push(candle);
      if (wasAtEnd) {
        this.viewport.panBy(-this.viewport.barSpacing);
      }
    } else if (this.candles.length > 0) {
      this.candles[this.candles.length - 1] = candle;
    }
    this.onViewportChange();
  }

  public getLastCandle(): Candle | null {
    return this.candles.length > 0 ? (this.candles[this.candles.length - 1] ?? null) : null;
  }

  /** Reset pan/zoom to show the most recent candles. */
  public reset(): void {
    this.pendingReset = false;
    this.viewport.resetToLatest(this.candles, DEFAULT_VISIBLE_CANDLES);
    this.onViewportChange();
  }

  public destroy(): void {
    this.scheduler.stop();
    this.overlayScheduler.stop();
    this.stopWatchingDpr();
    this.resizeObserver.disconnect();
    this.panZoom.destroy();
    this.crosshairController.destroy();
    this.keyboard.destroy();
    this.fpsOverlay.destroy();
    this.baseCanvas.remove();
    this.overlayCanvas.remove();
    this.candles = [];
  }

  private jumpToStart(): void {
    if (this.candles.length === 0) {
      return;
    }
    this.viewport.resetToLatest(this.candles, this.candles.length);
    this.onViewportChange();
  }

  private onViewportChange(): void {
    this.viewport.clampPan(this.candles.length);
    this.scheduler.markDirty();
    this.crosshairController.refresh();
  }

  private onCrosshairMove(state: CrosshairState): void {
    this.crosshairState = state;
    this.overlayScheduler.markDirty();
  }

  private onCrosshairLeave(): void {
    this.crosshairState = null;
    this.overlayScheduler.markDirty();
  }

  private buildContext(ctx: CanvasRenderingContext2D): RenderContext {
    return {
      ctx,
      candles: this.candles,
      plot: this.plot,
      theme: this.theme,
      layout: this.layout,
      devicePixelRatio: getDevicePixelRatio(),
      showVolume: this.showVolume,
    };
  }

  private renderBase(): void {
    // Keep candles out of the volume panel at the bottom of the plot.
    const volumeReserve = this.showVolume ? VOLUME_PANEL_RATIO + VOLUME_PANEL_GAP_RATIO : 0;
    this.viewport.fitPriceToVisible(this.candles, volumeReserve);
    const context = this.buildContext(this.baseCtx);
    this.clearBaseCanvas();
    this.grid.draw(this.viewport, context);
    // Clip to the plot so edge candles never paint into the axis areas.
    const { ctx } = context;
    ctx.save();
    ctx.beginPath();
    ctx.rect(this.plot.left, this.plot.top, this.plot.width, this.plot.height);
    ctx.clip();
    this.candlesRenderer.draw(this.viewport, context);
    ctx.restore();
    this.axis.draw(this.viewport, context);
    this.fpsOverlay.record(performance.now(), this.scheduler.lastFrameMs);
  }

  /**
   * Clear the whole base canvas, axis areas included. The grid fills only the
   * plot, so without this old axis labels pile up while panning.
   */
  private clearBaseCanvas(): void {
    const ctx = this.baseCtx;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.baseCanvas.width, this.baseCanvas.height);
    ctx.restore();
  }

  private drawOverlay(): void {
    const context = this.buildContext(this.overlayCtx);
    if (this.crosshairState === null) {
      this.crosshair.clear(context);
      return;
    }
    this.crosshair.draw(this.viewport, context, this.crosshairState);
  }

  private relayout(): void {
    const cssWidth = this.container.clientWidth;
    const cssHeight = this.container.clientHeight;
    if (cssWidth <= 0 || cssHeight <= 0) {
      return;
    }

    this.plot = {
      left: 0,
      top: this.layout.paddingTop,
      width: Math.max(0, cssWidth - this.layout.priceAxisWidth - this.layout.paddingRight),
      height: Math.max(0, cssHeight - this.layout.timeAxisHeight - this.layout.paddingTop),
    };
    this.viewport.setPlot(this.plot);

    const size = { cssWidth, cssHeight, dpr: getDevicePixelRatio() };
    resizeCanvasToDisplay(this.baseCanvas, this.baseCtx, size);
    resizeCanvasToDisplay(this.overlayCanvas, this.overlayCtx, size);

    if (this.pendingReset) {
      this.reset();
      return;
    }
    this.scheduler.markDirty();
    this.overlayScheduler.markDirty();
    this.crosshairController.refresh();
  }
}
