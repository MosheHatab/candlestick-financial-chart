import { MAX_DEVICE_PIXEL_RATIO } from '../constants/chart.consts';

/** Current devicePixelRatio, capped and guarded against non-browser/zero values. */
export function getDevicePixelRatio(): number {
  const ratio = typeof window !== 'undefined' ? window.devicePixelRatio : 1;
  if (!Number.isFinite(ratio) || ratio <= 0) {
    return 1;
  }
  return Math.min(ratio, MAX_DEVICE_PIXEL_RATIO);
}

/** Target display size for a canvas layer, in CSS pixels plus the device pixel ratio. */
export interface DisplaySize {
  readonly cssWidth: number;
  readonly cssHeight: number;
  readonly dpr: number;
}

/**
 * Size a canvas for crisp rendering on high-DPI displays: the backing store is
 * `cssWidth * dpr` device pixels while the element stays `cssWidth` CSS pixels,
 * and the context is scaled so all drawing can use CSS-pixel coordinates.
 *
 * Returns true when the backing-store dimensions actually changed.
 */
export function resizeCanvasToDisplay(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  size: DisplaySize,
): boolean {
  const { cssWidth, cssHeight, dpr } = size;
  const deviceWidth = Math.max(1, Math.round(cssWidth * dpr));
  const deviceHeight = Math.max(1, Math.round(cssHeight * dpr));

  const changed = canvas.width !== deviceWidth || canvas.height !== deviceHeight;
  if (changed) {
    canvas.width = deviceWidth;
    canvas.height = deviceHeight;
    canvas.style.width = `${cssWidth}px`;
    canvas.style.height = `${cssHeight}px`;
  }

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return changed;
}

/** Create an absolutely-positioned canvas plus its 2D context (throws if unavailable). */
export function createLayerCanvas(zIndex: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.style.zIndex = String(zIndex);
  const ctx = canvas.getContext('2d');
  if (ctx === null) {
    throw new Error('Canvas 2D context is not available in this environment.');
  }
  return { canvas, ctx };
}

/**
 * Calls `onChange` when devicePixelRatio changes (window moved to another
 * monitor, browser zoom). A ResizeObserver does not fire for these, so without
 * this the canvases stay at the old resolution and look blurry.
 * Returns a function that stops watching.
 */
export function watchDevicePixelRatio(onChange: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => undefined;
  }
  let query: MediaQueryList | null = null;
  const listener = (): void => {
    subscribe();
    onChange();
  };
  // A resolution query only matches one ratio, so re-subscribe after each change.
  const subscribe = (): void => {
    query?.removeEventListener('change', listener);
    query = window.matchMedia(`(resolution: ${String(window.devicePixelRatio)}dppx)`);
    query.addEventListener('change', listener);
  };
  subscribe();
  return () => {
    query?.removeEventListener('change', listener);
    query = null;
  };
}
