import './style.css';

import { DARK_THEME, LIGHT_THEME } from './constants/chart.consts';
import { ChartController } from './core/ChartController';
import { BinanceTickStream, fetchBinanceCandles } from './data/binance';
import { generateCandles } from './data/mockData';
import { TickStream, type TickUpdate } from './data/tickStream';
import type { Candle, ChartTheme } from './types';

const LIVE_SYMBOL = 'BTCUSDT';
const LIVE_INTERVAL = '1m';
const LIVE_LIMIT = 1000;

/** Common surface shared by the mock {@link TickStream} and {@link BinanceTickStream}. */
interface LiveFeed {
  readonly isRunning: boolean;
  onTick(listener: (update: TickUpdate) => void): () => void;
  seedFrom(last: Candle): void;
  start(): void;
  stop(): void;
  destroy(): void;
}

function requireElement<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (element === null) {
    throw new Error(`Required element #${id} was not found in the document.`);
  }
  return element as T;
}

function bootstrap(): void {
  const container = requireElement<HTMLElement>('chart-container');
  const sourceSelect = requireElement<HTMLSelectElement>('source-select');
  const datasetSelect = requireElement<HTMLSelectElement>('dataset-select');
  const realtimeToggle = requireElement<HTMLButtonElement>('realtime-toggle');
  const resetButton = requireElement<HTMLButtonElement>('reset-view');
  const volumeToggle = requireElement<HTMLButtonElement>('volume-toggle');
  const fpsToggle = requireElement<HTMLButtonElement>('fps-toggle');
  const themeToggle = requireElement<HTMLButtonElement>('theme-toggle');
  const status = requireElement<HTMLParagraphElement>('status');

  let currentTheme: ChartTheme = DARK_THEME;
  document.documentElement.setAttribute('data-theme', currentTheme.name);

  const chart = new ChartController(container, { theme: currentTheme, showVolume: true });
  const mockFeed = new TickStream();
  const binanceFeed = new BinanceTickStream({ symbol: LIVE_SYMBOL, interval: LIVE_INTERVAL });
  let activeFeed: LiveFeed = mockFeed;

  const setStatus = (message: string): void => {
    status.textContent = message;
  };

  const stopFeed = (): void => {
    activeFeed.stop();
    realtimeToggle.setAttribute('aria-pressed', 'false');
    realtimeToggle.textContent = 'Start live feed';
  };

  const startFeed = (): void => {
    if (activeFeed.isRunning) {
      return;
    }
    const last = chart.getLastCandle();
    if (last === null) {
      return;
    }
    activeFeed.seedFrom(last);
    activeFeed.start();
    realtimeToggle.setAttribute('aria-pressed', 'true');
    realtimeToggle.textContent = 'Stop live feed';
  };

  const loadMock = (count: number): void => {
    stopFeed();
    activeFeed = mockFeed;
    datasetSelect.disabled = false;
    chart.setData(generateCandles({ count, seed: count }));
    setStatus('Showing deterministic mock data.');
  };

  const loadLive = async (): Promise<void> => {
    stopFeed();
    activeFeed = binanceFeed;
    datasetSelect.disabled = true;
    realtimeToggle.disabled = true;
    setStatus(`Loading live ${LIVE_SYMBOL} candles from Binance...`);
    try {
      const candles = await fetchBinanceCandles({
        symbol: LIVE_SYMBOL,
        interval: LIVE_INTERVAL,
        limit: LIVE_LIMIT,
      });
      chart.setData(candles);
      setStatus(
        `Live ${LIVE_SYMBOL} - ${LIVE_INTERVAL} candles. Start the feed for realtime ticks.`,
      );
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'unknown error';
      setStatus(
        `Could not reach Binance (${detail}). It may be blocked on your network/region - showing mock data.`,
      );
      sourceSelect.value = 'mock';
      loadMock(Number(datasetSelect.value));
    } finally {
      realtimeToggle.disabled = false;
    }
  };

  mockFeed.onTick((update) => chart.applyTick(update.candle, update.isNewCandle));
  binanceFeed.onTick((update) => chart.applyTick(update.candle, update.isNewCandle));

  sourceSelect.value = 'live';
  void loadLive().then(startFeed);

  sourceSelect.addEventListener('change', () => {
    if (sourceSelect.value === 'live') {
      void loadLive();
    } else {
      loadMock(Number(datasetSelect.value));
    }
  });

  datasetSelect.addEventListener('change', () => {
    if (sourceSelect.value === 'mock') {
      loadMock(Number(datasetSelect.value));
    }
  });

  resetButton.addEventListener('click', () => chart.reset());

  realtimeToggle.addEventListener('click', () => {
    if (activeFeed.isRunning) {
      stopFeed();
    } else {
      startFeed();
    }
  });

  volumeToggle.addEventListener('click', () => {
    const next = volumeToggle.getAttribute('aria-pressed') !== 'true';
    volumeToggle.setAttribute('aria-pressed', String(next));
    chart.setShowVolume(next);
  });

  fpsToggle.addEventListener('click', () => {
    const next = fpsToggle.getAttribute('aria-pressed') !== 'true';
    fpsToggle.setAttribute('aria-pressed', String(next));
    chart.setShowFps(next);
  });

  themeToggle.addEventListener('click', () => {
    currentTheme = currentTheme.name === 'dark' ? LIGHT_THEME : DARK_THEME;
    document.documentElement.setAttribute('data-theme', currentTheme.name);
    chart.setTheme(currentTheme);
  });

  window.addEventListener('beforeunload', () => {
    mockFeed.destroy();
    binanceFeed.destroy();
    chart.destroy();
  });
}

bootstrap();
