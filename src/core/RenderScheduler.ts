export type RenderCallback = () => void;

/**
 * Drives rendering with a single `requestAnimationFrame` loop gated by a dirty
 * flag: a frame is only drawn when {@link markDirty} has been called since the
 * last paint. This keeps the chart idle (0% CPU) when nothing changes, while
 * coalescing bursts of input into at most one paint per display refresh.
 */
export class RenderScheduler {
  private readonly render: RenderCallback;
  private dirty = false;
  private running = false;
  private frameHandle = 0;
  private readonly loop: (timestamp: number) => void;

  private lastFrameTimestamp = 0;
  private lastFrameDurationMs = 0;

  public constructor(render: RenderCallback) {
    this.render = render;
    this.loop = (timestamp: number): void => this.tick(timestamp);
  }

  public start(): void {
    if (this.running) {
      return;
    }
    this.running = true;
    this.dirty = true;
    this.frameHandle = requestAnimationFrame(this.loop);
  }

  public stop(): void {
    this.running = false;
    if (this.frameHandle !== 0) {
      cancelAnimationFrame(this.frameHandle);
      this.frameHandle = 0;
    }
  }

  /** Request a paint on the next animation frame. */
  public markDirty(): void {
    this.dirty = true;
  }

  /** Duration of the most recent painted frame, in milliseconds. */
  public get lastFrameMs(): number {
    return this.lastFrameDurationMs;
  }

  private tick(timestamp: number): void {
    if (!this.running) {
      return;
    }
    if (this.dirty) {
      this.dirty = false;
      const start = performance.now();
      this.render();
      this.lastFrameDurationMs = performance.now() - start;
      this.lastFrameTimestamp = timestamp;
    }
    this.frameHandle = requestAnimationFrame(this.loop);
  }

  /** Timestamp (rAF clock) of the last painted frame. */
  public get lastPaintTimestamp(): number {
    return this.lastFrameTimestamp;
  }
}
