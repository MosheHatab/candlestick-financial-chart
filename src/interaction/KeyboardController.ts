import { KEYBOARD_PAN_STEP, KEYBOARD_ZOOM_STEP } from '../constants/chart.consts';
import type { Viewport } from '../core/Viewport';

export interface KeyboardCallbacks {
  readonly onChange: () => void;
  readonly onJumpStart: () => void;
  readonly onJumpEnd: () => void;
}

/**
 * Keyboard accessibility for pan/zoom. Arrow left/right pan, arrow up/down and
 * +/- zoom around the plot center, Home/End jump to the first/last candle.
 * The host element must be focusable (tabindex). Removed via {@link destroy}.
 */
export class KeyboardController {
  private readonly element: HTMLElement;
  private readonly viewport: Viewport;
  private readonly callbacks: KeyboardCallbacks;
  private readonly handleKeyDown: (event: KeyboardEvent) => void;

  public constructor(element: HTMLElement, viewport: Viewport, callbacks: KeyboardCallbacks) {
    this.element = element;
    this.viewport = viewport;
    this.callbacks = callbacks;
    this.handleKeyDown = (event): void => this.onKeyDown(event);
    element.addEventListener('keydown', this.handleKeyDown);
  }

  public destroy(): void {
    this.element.removeEventListener('keydown', this.handleKeyDown);
  }

  private centerX(): number {
    const plot = this.viewport.getPlot();
    return plot.left + plot.width / 2;
  }

  private onKeyDown(event: KeyboardEvent): void {
    if (!this.dispatch(event.key)) {
      return;
    }
    event.preventDefault();
    this.callbacks.onChange();
  }

  private dispatch(key: string): boolean {
    switch (key) {
      case 'ArrowLeft':
        this.viewport.panBy(KEYBOARD_PAN_STEP);
        return true;
      case 'ArrowRight':
        this.viewport.panBy(-KEYBOARD_PAN_STEP);
        return true;
      case 'ArrowUp':
      case '+':
      case '=':
        this.viewport.zoomAtX(this.centerX(), KEYBOARD_ZOOM_STEP);
        return true;
      case 'ArrowDown':
      case '-':
      case '_':
        this.viewport.zoomAtX(this.centerX(), 1 / KEYBOARD_ZOOM_STEP);
        return true;
      case 'Home':
        this.callbacks.onJumpStart();
        return true;
      case 'End':
        this.callbacks.onJumpEnd();
        return true;
      default:
        return false;
    }
  }
}
