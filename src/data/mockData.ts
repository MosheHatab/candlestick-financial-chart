import type { Candle } from '../types';

/** One minute in milliseconds — default candle interval. */
export const DEFAULT_INTERVAL_MS = 60_000;

export interface MockDataOptions {
  readonly count: number;
  readonly seed?: number;
  readonly startPrice?: number;
  readonly startTime?: number;
  readonly intervalMs?: number;
  readonly volatility?: number;
}

/**
 * Mulberry32 — a tiny, fast, deterministic PRNG. Same seed always yields the
 * same sequence, so generated datasets are reproducible across runs and tests.
 */
function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return function next(): number {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generate a deterministic series of OHLC candles using a seeded random walk.
 * The output is guaranteed valid: finite values, `high >= max(open, close)`,
 * `low <= min(open, close)`, and strictly increasing timestamps.
 */
export function generateCandles(options: MockDataOptions): Candle[] {
  const {
    count,
    seed = 1,
    startPrice = 100,
    intervalMs = DEFAULT_INTERVAL_MS,
    volatility = 0.02,
  } = options;

  if (!Number.isInteger(count) || count < 0) {
    throw new RangeError(`generateCandles: count must be a non-negative integer, got ${count}`);
  }
  if (intervalMs <= 0) {
    throw new RangeError(`generateCandles: intervalMs must be positive, got ${intervalMs}`);
  }

  const startTime = options.startTime ?? Date.now() - count * intervalMs;
  const rng = createRng(seed);
  const candles: Candle[] = new Array<Candle>(count);
  let previousClose = Math.max(startPrice, 0.01);

  for (let i = 0; i < count; i++) {
    const drift = (rng() - 0.5) * 2 * volatility;
    const open = previousClose;
    const close = Math.max(open * (1 + drift), 0.01);
    const wickHigh = Math.max(open, close) * (1 + rng() * volatility);
    const wickLow = Math.min(open, close) * (1 - rng() * volatility);
    const high = Math.max(open, close, wickHigh);
    const low = Math.min(open, close, Math.max(wickLow, 0.01));
    const volume = Math.round(1000 + rng() * 9000);

    candles[i] = {
      time: startTime + i * intervalMs,
      open,
      high,
      low,
      close,
      volume,
    };
    previousClose = close;
  }

  return candles;
}
