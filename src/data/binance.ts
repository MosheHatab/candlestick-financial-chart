import type { Candle } from '../types';
import type { TickListener, TickUpdate } from './tickStream';

/**
 * Live BTC/USDT (or any symbol) market data from Binance's public market-data
 * mirror. Both endpoints are key-less and CORS-enabled, so they work directly
 * from the browser on a static host (e.g. Vercel / GitHub Pages) with no
 * backend. Availability still depends on the visitor's own network/region.
 *
 *  - REST klines:  https://data-api.binance.vision/api/v3/klines
 *  - WS klines:    wss://data-stream.binance.vision/ws/<symbol>@kline_<interval>
 */

const REST_URL = 'https://data-api.binance.vision/api/v3/klines';
const WS_BASE = 'wss://data-stream.binance.vision/ws';

const DEFAULT_SYMBOL = 'BTCUSDT';
const DEFAULT_INTERVAL = '1m';
const DEFAULT_LIMIT = 1000;
/** Abort a REST request that has not answered in this time. */
const FETCH_TIMEOUT_MS = 10_000;
/** Reconnect backoff: doubles from the base up to the cap, with random jitter. */
const RECONNECT_BASE_DELAY_MS = 1000;
const RECONNECT_MAX_DELAY_MS = 30_000;
const RECONNECT_JITTER_RATIO = 0.3;

export interface BinanceOptions {
  readonly symbol?: string;
  readonly interval?: string;
  readonly limit?: number;
  /** Only candles that open at or after this time (epoch ms). */
  readonly startTime?: number;
  /** Cancels the request (e.g. the user switched data source). */
  readonly signal?: AbortSignal;
}

/** Exponential backoff with jitter, so many clients do not reconnect in lockstep. */
export function reconnectDelayMs(attempt: number, random: () => number = Math.random): number {
  const exponential = Math.min(RECONNECT_MAX_DELAY_MS, RECONNECT_BASE_DELAY_MS * 2 ** attempt);
  const jitter = exponential * RECONNECT_JITTER_RATIO * (random() * 2 - 1);
  return Math.max(0, Math.round(exponential + jitter));
}

/**
 * A Binance kline REST row is a fixed-order tuple; these are the indices we use.
 * See https://developers.binance.com/docs/binance-spot-api-docs (Kline/Candlestick).
 */
const REST_INDEX = {
  openTime: 0,
  open: 1,
  high: 2,
  low: 3,
  close: 4,
  volume: 5,
} as const;

function rowToCandle(row: readonly unknown[]): Candle | null {
  const time = Number(row[REST_INDEX.openTime]);
  const open = Number(row[REST_INDEX.open]);
  const high = Number(row[REST_INDEX.high]);
  const low = Number(row[REST_INDEX.low]);
  const close = Number(row[REST_INDEX.close]);
  const volume = Number(row[REST_INDEX.volume]);

  const values = [time, open, high, low, close, volume];
  if (!values.every((value) => Number.isFinite(value))) {
    return null;
  }
  return { time, open, high, low, close, volume };
}

function extractKline(message: unknown): Candle | null {
  if (typeof message !== 'object' || message === null) {
    return null;
  }
  const kline = (message as { k?: unknown }).k;
  if (typeof kline !== 'object' || kline === null) {
    return null;
  }
  const k = kline as Record<string, unknown>;
  const time = Number(k.t);
  const open = Number(k.o);
  const high = Number(k.h);
  const low = Number(k.l);
  const close = Number(k.c);
  const volume = Number(k.v);

  const values = [time, open, high, low, close, volume];
  if (!values.every((value) => Number.isFinite(value))) {
    return null;
  }
  return { time, open, high, low, close, volume };
}

/**
 * Fetch the most recent `limit` historical candles for a symbol/interval.
 * Rejects with a descriptive error if the network/region blocks Binance or the
 * response is malformed, so callers can fall back to mock data.
 */
export async function fetchBinanceCandles(options: BinanceOptions = {}): Promise<Candle[]> {
  const symbol = options.symbol ?? DEFAULT_SYMBOL;
  const interval = options.interval ?? DEFAULT_INTERVAL;
  const limit = options.limit ?? DEFAULT_LIMIT;

  const url =
    `${REST_URL}?symbol=${encodeURIComponent(symbol)}` +
    `&interval=${encodeURIComponent(interval)}&limit=${String(limit)}` +
    (options.startTime === undefined ? '' : `&startTime=${String(options.startTime)}`);

  const timeout = AbortSignal.timeout(FETCH_TIMEOUT_MS);
  const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`Binance REST request failed with status ${String(response.status)}.`);
  }

  const payload: unknown = await response.json();
  if (!Array.isArray(payload)) {
    throw new Error('Binance REST response was not an array of klines.');
  }

  const candles: Candle[] = [];
  for (const row of payload as readonly unknown[]) {
    if (!Array.isArray(row)) {
      continue;
    }
    const candle = rowToCandle(row as readonly unknown[]);
    if (candle !== null) {
      candles.push(candle);
    }
  }

  if (candles.length === 0) {
    throw new Error('Binance REST returned no usable candles.');
  }
  return candles;
}

/**
 * Streams live kline updates over a Binance websocket. Shares the
 * {@link TickUpdate} shape and public surface of the mock `TickStream`, so the
 * demo can swap feeds behind one interface. Auto-reconnects while running.
 */
export class BinanceTickStream {
  private readonly symbol: string;
  private readonly interval: string;
  private readonly listeners = new Set<TickListener>();

  private socket: WebSocket | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private lastTime: number | null = null;
  private running = false;
  private reconnectAttempt = 0;
  /** Cancels an in-flight gap backfill when the stream stops. */
  private backfill: AbortController | null = null;

  public constructor(options: BinanceOptions = {}) {
    this.symbol = options.symbol ?? DEFAULT_SYMBOL;
    this.interval = options.interval ?? DEFAULT_INTERVAL;
  }

  public get isRunning(): boolean {
    return this.running;
  }

  public onTick(listener: TickListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Align the stream with the last known candle so continuation is seamless. */
  public seedFrom(lastCandle: Candle): void {
    this.lastTime = lastCandle.time;
  }

  public start(): void {
    if (this.running) {
      return;
    }
    this.running = true;
    this.connect();
  }

  public stop(): void {
    this.running = false;
    this.reconnectAttempt = 0;
    this.backfill?.abort();
    this.backfill = null;
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.socket !== null) {
      this.socket.onclose = null;
      this.socket.onerror = null;
      this.socket.onmessage = null;
      this.socket.close();
      this.socket = null;
    }
  }

  public destroy(): void {
    this.stop();
    this.listeners.clear();
    this.lastTime = null;
  }

  private connect(): void {
    const stream = `${this.symbol.toLowerCase()}@kline_${this.interval}`;
    const socket = new WebSocket(`${WS_BASE}/${stream}`);
    this.socket = socket;

    const isReconnect = this.reconnectAttempt > 0;
    socket.onopen = (): void => {
      this.reconnectAttempt = 0;
      if (isReconnect) {
        void this.fillGap();
      }
    };
    socket.onmessage = (event: MessageEvent): void => {
      this.handleMessage(event.data);
    };
    socket.onerror = (): void => {
      socket.close();
    };
    socket.onclose = (): void => {
      if (this.running) {
        const delay = reconnectDelayMs(this.reconnectAttempt);
        this.reconnectAttempt += 1;
        this.reconnectTimer = setTimeout(() => this.connect(), delay);
      }
    };
  }

  /**
   * After a reconnect, fetch the candles missed while disconnected so the
   * chart has no silent hole (x is index-based, so a gap would be invisible).
   */
  private async fillGap(): Promise<void> {
    if (this.lastTime === null) {
      return;
    }
    this.backfill?.abort();
    const controller = new AbortController();
    this.backfill = controller;
    try {
      const missed = await fetchBinanceCandles({
        symbol: this.symbol,
        interval: this.interval,
        startTime: this.lastTime,
        signal: controller.signal,
      });
      for (const candle of missed) {
        this.acceptCandle(candle);
      }
    } catch {
      // Best effort: live ticks continue even if the backfill fails.
    }
  }

  private handleMessage(data: unknown): void {
    if (typeof data !== 'string') {
      return;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(data);
    } catch {
      return;
    }
    const candle = extractKline(parsed);
    if (candle !== null) {
      this.acceptCandle(candle);
    }
  }

  /** Emits a candle unless it is older than the newest one seen (late/replayed message). */
  private acceptCandle(candle: Candle): void {
    if (this.lastTime !== null && candle.time < this.lastTime) {
      return;
    }
    const isNewCandle = this.lastTime === null || candle.time > this.lastTime;
    this.lastTime = candle.time;
    this.emit({ isNewCandle, candle });
  }

  private emit(update: TickUpdate): void {
    for (const listener of this.listeners) {
      listener(update);
    }
  }
}
