import { FPS_SAMPLE_SIZE, MS_PER_SECOND } from '../constants/chart.consts';

const OVERLAY_STYLE = [
  'position:absolute',
  'top:8px',
  'right:8px',
  'z-index:10',
  'padding:4px 8px',
  'font:11px ui-monospace,SFMono-Regular,Menlo,monospace',
  'color:#e6e9ef',
  'background:rgba(19,23,34,0.8)',
  'border:1px solid #2a2e39',
  'border-radius:6px',
  'pointer-events:none',
  'white-space:nowrap',
].join(';');

/**
 * A lightweight, dev-only overlay showing smoothed FPS and last frame time.
 * Averages frame intervals over a small ring buffer to keep the reading stable.
 */
export class FpsOverlay {
  private readonly element: HTMLDivElement;
  private readonly samples: number[] = [];
  private lastTimestamp = 0;
  private visible = false;

  public constructor(parent: HTMLElement) {
    this.element = document.createElement('div');
    this.element.setAttribute('style', OVERLAY_STYLE);
    this.element.setAttribute('aria-hidden', 'true');
    this.element.hidden = true;
    parent.appendChild(this.element);
  }

  public setVisible(visible: boolean): void {
    this.visible = visible;
    this.element.hidden = !visible;
    if (!visible) {
      this.samples.length = 0;
      this.lastTimestamp = 0;
    }
  }

  public get isVisible(): boolean {
    return this.visible;
  }

  /** Record one painted frame; `frameMs` is the render-only cost for that frame. */
  public record(timestamp: number, frameMs: number): void {
    if (!this.visible) {
      return;
    }
    if (this.lastTimestamp > 0) {
      const delta = timestamp - this.lastTimestamp;
      if (delta > 0) {
        this.samples.push(delta);
        if (this.samples.length > FPS_SAMPLE_SIZE) {
          this.samples.shift();
        }
      }
    }
    this.lastTimestamp = timestamp;
    this.render(frameMs);
  }

  public destroy(): void {
    this.element.remove();
  }

  private render(frameMs: number): void {
    if (this.samples.length === 0) {
      this.element.textContent = 'FPS --';
      return;
    }
    const average = this.samples.reduce((sum, value) => sum + value, 0) / this.samples.length;
    const fps = average > 0 ? MS_PER_SECOND / average : 0;
    this.element.textContent = `FPS ${fps.toFixed(0)} · ${frameMs.toFixed(1)}ms`;
  }
}
