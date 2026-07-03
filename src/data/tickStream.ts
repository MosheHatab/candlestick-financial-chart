import type { Candle } from '../types';
import { DEFAULT_INTERVAL_MS } from './mockData';

export interface TickUpdate {
  /** True when this tick opened a brand-new candle (append), false when it updated the last one. */
  readonly isNewCandle: boolean;
  readonly candle: Candle;
}

export type TickListener = (update: TickUpdate) => void;

export interface TickStreamOptions {
  readonly intervalMs?: number;
  readonly tickMs?: number;
  readonly volatility?: number;
  readonly seed?: number;
}

const DEFAULT_TICK_MS = 250;
const DEFAULT_TICK_VOLATILITY = 0.003;

/**
 * Simulates a live market feed on top of an existing candle series. On each tick
 * it either mutates the forming (last) candle or, once the candle interval has
 * elapsed, appends a new one. Uses `setInterval`; call {@link stop} to release it.
 */
export class TickStream {
  private readonly intervalMs: number;
  private readonly tickMs: number;
  private readonly volatility: number;
  private readonly listeners = new Set<TickListener>();

  private timer: ReturnType<typeof setInterval> | null = null;
  private last: Candle | null = null;
  private rngState: number;

  public constructor(options: TickStreamOptions = {}) {
    this.intervalMs = options.intervalMs ?? DEFAULT_INTERVAL_MS;
    this.tickMs = options.tickMs ?? DEFAULT_TICK_MS;
    this.volatility = options.volatility ?? DEFAULT_TICK_VOLATILITY;
    this.rngState = (options.seed ?? 7) >>> 0;
  }

  public get isRunning(): boolean {
    return this.timer !== null;
  }

  public onTick(listener: TickListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Seed the stream with the current last candle so continuation is smooth. */
  public seedFrom(lastCandle: Candle): void {
    this.last = lastCandle;
  }

  public start(): void {
    if (this.timer !== null) {
      return;
    }
    this.timer = setInterval(() => this.tick(), this.tickMs);
  }

  public stop(): void {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  /** Full teardown: stop the timer and drop all listeners. */
  public destroy(): void {
    this.stop();
    this.listeners.clear();
    this.last = null;
  }

  private nextRandom(): number {
    this.rngState = (this.rngState + 0x6d2b79f5) | 0;
    let t = Math.imul(this.rngState ^ (this.rngState >>> 15), 1 | this.rngState);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  private tick(): void {
    const previous = this.last;
    if (previous === null) {
      return;
    }

    const now = Date.now();
    const drift = (this.nextRandom() - 0.5) * 2 * this.volatility;

    if (now - previous.time >= this.intervalMs) {
      const open = previous.close;
      const close = Math.max(open * (1 + drift), 0.01);
      const candle: Candle = {
        time: previous.time + this.intervalMs,
        open,
        high: Math.max(open, close),
        low: Math.min(open, close),
        close,
        volume: Math.round(1000 + this.nextRandom() * 9000),
      };
      this.last = candle;
      this.emit({ isNewCandle: true, candle });
      return;
    }

    const close = Math.max(previous.close * (1 + drift), 0.01);
    const candle: Candle = {
      time: previous.time,
      open: previous.open,
      high: Math.max(previous.high, close),
      low: Math.min(previous.low, close),
      close,
      volume: previous.volume + Math.round(this.nextRandom() * 100),
    };
    this.last = candle;
    this.emit({ isNewCandle: false, candle });
  }

  private emit(update: TickUpdate): void {
    for (const listener of this.listeners) {
      listener(update);
    }
  }
}
