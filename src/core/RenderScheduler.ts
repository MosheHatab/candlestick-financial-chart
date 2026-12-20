export type RenderCallback = () => void;

/**
 * Coalesces repaint requests into at most one paint per display refresh.
 * A frame is requested only when {@link markDirty} is called, so an idle
 * chart schedules no animation frames at all (0% CPU), instead of polling a
 * dirty flag every frame.
 */
export class RenderScheduler {
  private readonly render: RenderCallback;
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
    this.markDirty();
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
    if (this.running && this.frameHandle === 0) {
      this.frameHandle = requestAnimationFrame(this.loop);
    }
  }

  /** Duration of the most recent painted frame, in milliseconds. */
  public get lastFrameMs(): number {
    return this.lastFrameDurationMs;
  }

  private tick(timestamp: number): void {
    this.frameHandle = 0;
    if (!this.running) {
      return;
    }
    const start = performance.now();
    this.render();
    this.lastFrameDurationMs = performance.now() - start;
    this.lastFrameTimestamp = timestamp;
  }

  /** Timestamp (rAF clock) of the last painted frame. */
  public get lastPaintTimestamp(): number {
    return this.lastFrameTimestamp;
  }
}
