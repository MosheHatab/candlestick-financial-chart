# Candlestick Financial Chart

> High-performance interactive candlestick (OHLC) chart engine in TypeScript + HTML5 Canvas — 60fps viewport-windowed rendering with pointer pan/zoom, pinch, and a live price/time crosshair.

![Candlestick chart demo](docs/demo.gif)

### [Live Demo Link](https://candlestick-financial-chart.vercel.app/)

## Overview

A high-performance, framework-free candlestick chart engine for financial/crypto OHLC data,
built from scratch on the HTML5 Canvas API. It renders large datasets (100,000+ candles) at
60fps by drawing only the candles inside the current viewport, and layers a crosshair with
exact price/time read-outs on a separate canvas so hover never repaints the chart. Built with
a focus on clean architecture, performance optimization, and robust, strictly-typed
TypeScript.

## Key Features

- **60fps viewport rendering:** Only the candles inside the visible index window are drawn
  each frame, and a dirty-flag `requestAnimationFrame` loop keeps the chart idle when nothing
  changes.
- **Robust pan & zoom:** Pointer-Events-based drag pan, wheel zoom-under-cursor, and two-finger
  pinch zoom — plus full keyboard control (arrows, `+`/`-`, `Home`/`End`).
- **Live crosshair + OHLC tooltip:** Hover lines snap to the nearest candle and show exact
  price and timestamp, drawn on a dedicated overlay canvas.
- **Live & mock data:** Switch the **Source** between a deterministic mock generator and
  **live BTC/USDT** candles from Binance's key-less public market-data API (REST history +
  websocket ticks). If Binance is unreachable (e.g. region-blocked), it falls back to mock
  data with a status message so the app never breaks.
- **Real-time feed:** Whether mock or live, the tick stream updates the forming candle and
  appends new bars, with the view auto-following the latest price when anchored to the right
  edge.
- **Crisp on any display:** All canvases are `devicePixelRatio`-aware; light/dark themes with
  contrast-safe, industry-aligned OHLC colors.

## Architectural Highlights & Challenges Solved

> **Challenge:** Rendering 100k+ OHLC candles with smooth pan/zoom without freezing the UI.
>
> **Solution:** A `Viewport` transform is the single source of truth mapping data space
> (candle index, price) to screen space. Each frame it computes the visible index range
> (`first`/`last`) and renderers iterate _only_ that slice — the cost scales with the plot
> width, not the dataset size. Zoom keeps the data point under the cursor fixed by solving the
> transform for `xOffset` after changing `barSpacing`. Rendering is split across two stacked
> canvases (base = grid/candles/axes, overlay = crosshair) so pointer movement repaints only
> the lightweight overlay, and a dirty-flag scheduler coalesces input bursts into one paint
> per display refresh.

```mermaid
flowchart LR
  pointer[Pointer / wheel / keyboard] --> controllers[Interaction controllers]
  controllers -->|mutate| viewport[Viewport transform SSOT]
  viewport --> scheduler[RenderScheduler dirty flag]
  scheduler -->|rAF| base[Base canvas: grid / candles / axis]
  base --> window["visibleRange(count) windowing"]
  controllers --> overlay[Overlay canvas: crosshair + tooltip]
```

## Tech Stack

- **Frontend:** TypeScript (strict), Vanilla JS (framework-free engine), CSS
- **Core APIs:** HTML5 Canvas 2D, Pointer Events, ResizeObserver, requestAnimationFrame
- **Tooling:** Vite, ESLint (+ Prettier), Vitest, Storybook

## Project Structure

```
src/
├── core/         # ChartController (orchestrator), Viewport (transform SSOT), RenderScheduler
├── math/         # pure transforms, price scale + nice ticks, clamp/lerp (DOM-free, tested)
├── data/         # mock OHLC generator, mock + Binance (REST/WS) feeds, validation
├── render/       # Grid / Axis / Candle / Crosshair renderers, FPS overlay
├── interaction/  # PanZoom, Crosshair, Keyboard controllers
├── constants/    # design tokens (OHLC colors, themes) + tunables
├── types/        # shared interfaces
└── stories/      # Storybook states
```

## Installation & Setup

```bash
# Clone the repository
git clone https://github.com/MosheHatab/candlestick-financial-chart.git
cd candlestick-financial-chart

# Install dependencies
npm install

# Run the development server
npm run dev
```

## Scripts

| Script              | Description                         |
| ------------------- | ----------------------------------- |
| `npm run dev`       | Start the Vite dev server           |
| `npm run build`     | Type-check and build for production |
| `npm run preview`   | Preview the production build        |
| `npm run typecheck` | Run `tsc --noEmit`                  |
| `npm run lint`      | Lint with ESLint (zero warnings)    |
| `npm run format`    | Format with Prettier                |
| `npm test`          | Run the Vitest unit suite           |
| `npm run storybook` | Launch Storybook (chart states)     |

## Controls

- **Pan:** drag with mouse/touch, or `Left`/`Right` arrows
- **Zoom:** mouse wheel / trackpad, pinch on touch, or `+` / `-` (also `Up`/`Down`)
- **Jump:** `Home` (oldest) / `End` (latest); "Reset view" button
- **Source:** switch between mock data (500 / 5,000 / 100,000 candles) and live BTC/USDT
- **Toggles:** live feed, volume panel, FPS overlay, light/dark theme

## Design Guidance

UI/UX decisions (OHLC color tokens, contrast, accessibility) are guided by the bundled
`ui-ux-pro-max` Cursor skill under `.cursor/skills/`. Its search engine is a design-time aid
and requires Python; it is not a runtime dependency of the chart.

## License

[MIT](LICENSE) © 2026 Moshe Hatab
