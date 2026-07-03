import './style.css';

import { DARK_THEME, LIGHT_THEME } from './constants/chart.consts';
import { ChartController } from './core/ChartController';
import { generateCandles } from './data/mockData';
import { TickStream } from './data/tickStream';
import type { ChartTheme } from './types';

function requireElement<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (element === null) {
    throw new Error(`Required element #${id} was not found in the document.`);
  }
  return element as T;
}

function bootstrap(): void {
  const container = requireElement<HTMLElement>('chart-container');
  const datasetSelect = requireElement<HTMLSelectElement>('dataset-select');
  const realtimeToggle = requireElement<HTMLButtonElement>('realtime-toggle');
  const resetButton = requireElement<HTMLButtonElement>('reset-view');
  const fpsToggle = requireElement<HTMLButtonElement>('fps-toggle');
  const themeToggle = requireElement<HTMLButtonElement>('theme-toggle');

  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  let currentTheme: ChartTheme = prefersDark ? DARK_THEME : LIGHT_THEME;
  document.documentElement.setAttribute('data-theme', currentTheme.name);

  const chart = new ChartController(container, { theme: currentTheme });
  const tickStream = new TickStream();

  const loadDataset = (count: number): void => {
    tickStream.stop();
    realtimeToggle.setAttribute('aria-pressed', 'false');
    realtimeToggle.textContent = 'Start live feed';
    chart.setData(generateCandles({ count, seed: count }));
  };

  loadDataset(Number(datasetSelect.value));

  const unsubscribeTick = tickStream.onTick((update) => {
    chart.applyTick(update.candle, update.isNewCandle);
  });

  datasetSelect.addEventListener('change', () => {
    loadDataset(Number(datasetSelect.value));
  });

  resetButton.addEventListener('click', () => chart.reset());

  realtimeToggle.addEventListener('click', () => {
    if (tickStream.isRunning) {
      tickStream.stop();
      realtimeToggle.setAttribute('aria-pressed', 'false');
      realtimeToggle.textContent = 'Start live feed';
      return;
    }
    const last = chart.getLastCandle();
    if (last === null) {
      return;
    }
    tickStream.seedFrom(last);
    tickStream.start();
    realtimeToggle.setAttribute('aria-pressed', 'true');
    realtimeToggle.textContent = 'Stop live feed';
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
    unsubscribeTick();
    tickStream.destroy();
    chart.destroy();
  });
}

bootstrap();
