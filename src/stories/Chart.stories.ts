import type { Meta, StoryObj } from '@storybook/html-vite';

import { DARK_THEME, LIGHT_THEME } from '../constants/chart.consts';
import { ChartController } from '../core/ChartController';
import { generateCandles } from '../data/mockData';
import { TickStream } from '../data/tickStream';
import type { Candle } from '../types';

interface ChartStoryArgs {
  count: number;
  seed: number;
  volatility: number;
  theme: 'dark' | 'light';
  showVolume: boolean;
  showFps: boolean;
  realtime: boolean;
}

interface Mounted {
  chart: ChartController;
  stream: TickStream;
}

let active: Mounted | null = null;

function teardown(): void {
  if (active !== null) {
    active.stream.destroy();
    active.chart.destroy();
    active = null;
  }
}

function mount(args: ChartStoryArgs, candles: readonly Candle[]): HTMLElement {
  teardown();

  const theme = args.theme === 'dark' ? DARK_THEME : LIGHT_THEME;
  document.documentElement.setAttribute('data-theme', theme.name);

  const wrapper = document.createElement('div');
  wrapper.style.cssText = 'position:absolute;inset:0;overflow:hidden;';
  wrapper.setAttribute('tabindex', '0');

  const chart = new ChartController(wrapper, {
    theme,
    showVolume: args.showVolume,
    showFps: args.showFps,
  });
  chart.setData(candles);

  const stream = new TickStream({ seed: args.seed });
  active = { chart, stream };

  if (args.realtime) {
    const last = chart.getLastCandle();
    if (last !== null) {
      stream.onTick((update) => chart.applyTick(update.candle, update.isNewCandle));
      stream.seedFrom(last);
      stream.start();
    }
  }

  return wrapper;
}

const meta: Meta<ChartStoryArgs> = {
  title: 'Chart/Candlestick',
  argTypes: {
    count: { control: { type: 'number', min: 0, step: 100 } },
    seed: { control: { type: 'number' } },
    volatility: { control: { type: 'range', min: 0.005, max: 0.1, step: 0.005 } },
    theme: { control: { type: 'inline-radio' }, options: ['dark', 'light'] },
    showVolume: { control: 'boolean' },
    showFps: { control: 'boolean' },
    realtime: { control: 'boolean' },
  },
  args: {
    count: 500,
    seed: 42,
    volatility: 0.02,
    theme: 'dark',
    showVolume: false,
    showFps: false,
    realtime: false,
  },
  render: (args) =>
    mount(
      args,
      generateCandles({ count: args.count, seed: args.seed, volatility: args.volatility }),
    ),
};

export default meta;

type Story = StoryObj<ChartStoryArgs>;

export const Default: Story = {};

export const Empty: Story = {
  args: { count: 0 },
  render: (args) => mount(args, []),
};

export const SingleCandle: Story = {
  args: { count: 1 },
  render: (args) => mount(args, generateCandles({ count: 1, seed: args.seed })),
};

export const LargeDataset: Story = {
  name: 'Large Dataset (100k)',
  args: { count: 100_000, showFps: true },
};

export const Volatile: Story = {
  args: { volatility: 0.08, count: 800 },
};

export const WithVolume: Story = {
  args: { showVolume: true, count: 300 },
};

export const RealtimeTick: Story = {
  name: 'Real-time Tick',
  args: { realtime: true, count: 200, showFps: true },
};

export const LightTheme: Story = {
  args: { theme: 'light' },
};
