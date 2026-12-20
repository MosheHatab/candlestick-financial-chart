import type { ChartLayout, ChartTheme } from '../types';

/**
 * Design tokens for the OHLC chart: bullish gold (#FFD700), bearish blue (#4984B8),
 * volume drawn at ~40% opacity. Wick colors are darker shades of the body colors,
 * and grid / axis / crosshair colors keep >= 4.5:1 contrast in each theme.
 *
 * Bright gold is hard to see on a white background, so the light theme uses a
 * deeper gold (#B8860B) for bull bodies/wicks/volume while dark mode keeps #FFD700.
 */

export const BULL_COLOR = '#FFD700';
export const BEAR_COLOR = '#4984B8';
export const BULL_WICK_COLOR = '#ccac00';
export const BEAR_WICK_COLOR = '#3a6a93';

export const BULL_COLOR_LIGHT = '#B8860B';
export const BULL_WICK_COLOR_LIGHT = '#8a6600';

export const VOLUME_OPACITY = 0.4;

export const DARK_THEME: ChartTheme = {
  name: 'dark',
  background: '#0b0e14',
  grid: '#1c2230',
  axisText: '#9aa4b2',
  axisLine: '#2a2e39',
  bull: BULL_COLOR,
  bear: BEAR_COLOR,
  bullWick: BULL_WICK_COLOR,
  bearWick: BEAR_WICK_COLOR,
  volumeBull: 'rgba(255, 215, 0, 0.4)',
  volumeBear: 'rgba(73, 132, 184, 0.4)',
  crosshair: '#8a94a6',
  crosshairLabelBg: '#2a2e39',
  crosshairLabelText: '#e6e9ef',
  tooltipBg: 'rgba(19, 23, 34, 0.95)',
  tooltipBorder: '#2a2e39',
  tooltipText: '#e6e9ef',
  tooltipTextMuted: '#9aa4b2',
};

export const LIGHT_THEME: ChartTheme = {
  name: 'light',
  background: '#ffffff',
  grid: '#eef1f6',
  axisText: '#475569',
  axisLine: '#d5dce6',
  bull: BULL_COLOR_LIGHT,
  bear: BEAR_COLOR,
  bullWick: BULL_WICK_COLOR_LIGHT,
  bearWick: BEAR_WICK_COLOR,
  volumeBull: 'rgba(184, 134, 11, 0.4)',
  volumeBear: 'rgba(73, 132, 184, 0.4)',
  crosshair: '#64748b',
  crosshairLabelBg: '#0f172a',
  crosshairLabelText: '#ffffff',
  tooltipBg: 'rgba(255, 255, 255, 0.97)',
  tooltipBorder: '#d5dce6',
  tooltipText: '#0f172a',
  tooltipTextMuted: '#475569',
};

export const DEFAULT_LAYOUT: ChartLayout = {
  priceAxisWidth: 64,
  timeAxisHeight: 28,
  paddingTop: 12,
  paddingRight: 12,
};

/** Zoom / spacing bounds (CSS pixels per candle). */
export const MIN_BAR_SPACING = 1;
export const MAX_BAR_SPACING = 64;
export const DEFAULT_BAR_SPACING = 8;

/** Number of most-recent candles shown when the view is reset. */
export const DEFAULT_VISIBLE_CANDLES = 120;

/** Fraction of `barSpacing` used for the candle body width (rest is the gap). */
export const CANDLE_BODY_RATIO = 0.72;
export const MIN_CANDLE_BODY_WIDTH = 1;

/** Wheel zoom multiplier per notch; pixels-to-notches divisor for trackpads. */
export const ZOOM_STEP = 1.1;
export const WHEEL_LINE_HEIGHT = 100;
/**
 * Pixels per wheel "line" (WheelEvent.DOM_DELTA_LINE, e.g. Firefox mouse
 * wheels report ~3 lines per notch). Page deltas use the element height.
 */
export const WHEEL_PIXELS_PER_LINE = 16;

/** Fewest candles that must stay on screen while panning (no panning into emptiness). */
export const MIN_VISIBLE_CANDLES_ON_PAN = 5;

/** Below this bar spacing (CSS px) candles are drawn as a single high-low line (LOD). */
export const LOD_LINE_ONLY_BAR_SPACING = 3;

/** Keyboard interaction steps. */
export const KEYBOARD_PAN_STEP = 40;
export const KEYBOARD_ZOOM_STEP = 1.2;

/** Vertical padding applied to the auto-fitted price range, as a fraction. */
export const PRICE_RANGE_PADDING = 0.08;
/** Fallback half-range used when all visible candles share one price. */
export const DEGENERATE_PRICE_EPSILON = 0.5;

/** Cap devicePixelRatio to bound memory use on very high-DPI displays. */
export const MAX_DEVICE_PIXEL_RATIO = 3;

/** Half a pixel — added to integer coordinates for crisp 1px canvas strokes. */
export const HALF_PIXEL = 0.5;

/** Target number of horizontal grid lines / price ticks. */
export const TARGET_PRICE_TICKS = 6;
/** Target pixel spacing between vertical time grid lines. */
export const TARGET_TIME_TICK_PX = 120;

/** Fraction of the plot height reserved for the volume sub-panel when shown. */
export const VOLUME_PANEL_RATIO = 0.18;
/** Gap between the lowest candle and the top of the volume panel, as a fraction of plot height. */
export const VOLUME_PANEL_GAP_RATIO = 0.02;

/** Number of trailing frames used to smooth the FPS overlay reading. */
export const FPS_SAMPLE_SIZE = 30;
export const MS_PER_SECOND = 1000;
