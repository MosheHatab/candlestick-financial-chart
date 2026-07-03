/**
 * A single OHLC (open-high-low-close) candle.
 * `time` is a Unix epoch in milliseconds. Candles are assumed to be sorted
 * ascending by `time` and evenly spaced by `intervalMs`.
 */
export interface Candle {
  readonly time: number;
  readonly open: number;
  readonly high: number;
  readonly low: number;
  readonly close: number;
  readonly volume: number;
}

/** A point in screen (pixel) space. */
export interface Point {
  readonly x: number;
  readonly y: number;
}

/** A pixel-space rectangle describing the plot (drawable) area. */
export interface PlotRect {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** Inclusive range of candle indices currently visible on screen. */
export interface IndexRange {
  readonly first: number;
  readonly last: number;
}

/** A closed numeric range [min, max]. */
export interface PriceRange {
  readonly min: number;
  readonly max: number;
}

/** Serializable snapshot of the viewport transform state. */
export interface ViewportState {
  readonly barSpacing: number;
  readonly xOffset: number;
  readonly priceMin: number;
  readonly priceMax: number;
}

/** Color tokens for a single theme (chart-internal, canvas-drawn). */
export interface ChartTheme {
  readonly name: 'light' | 'dark';
  readonly background: string;
  readonly grid: string;
  readonly axisText: string;
  readonly axisLine: string;
  readonly bull: string;
  readonly bear: string;
  readonly bullWick: string;
  readonly bearWick: string;
  readonly volumeBull: string;
  readonly volumeBear: string;
  readonly crosshair: string;
  readonly crosshairLabelBg: string;
  readonly crosshairLabelText: string;
  readonly tooltipBg: string;
  readonly tooltipBorder: string;
  readonly tooltipText: string;
  readonly tooltipTextMuted: string;
}

/** Layout metrics (in CSS pixels) used to compute the plot rectangle. */
export interface ChartLayout {
  readonly priceAxisWidth: number;
  readonly timeAxisHeight: number;
  readonly paddingTop: number;
  readonly paddingRight: number;
}

/** Options accepted by the chart controller. All fields optional at the call site. */
export interface ChartOptions {
  readonly theme?: ChartTheme;
  readonly layout?: Partial<ChartLayout>;
  readonly showVolume?: boolean;
  readonly showFps?: boolean;
}

/** Data passed to a layer renderer for a single frame. */
export interface RenderContext {
  readonly ctx: CanvasRenderingContext2D;
  readonly candles: readonly Candle[];
  readonly plot: PlotRect;
  readonly theme: ChartTheme;
  readonly layout: ChartLayout;
  readonly devicePixelRatio: number;
  readonly showVolume: boolean;
}

/** State describing the crosshair position for the overlay layer. */
export interface CrosshairState {
  readonly pointer: Point;
  readonly candleIndex: number;
  readonly candle: Candle;
  readonly price: number;
}
