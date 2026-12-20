import { WHEEL_LINE_HEIGHT, WHEEL_PIXELS_PER_LINE, ZOOM_STEP } from '../constants/chart.consts';
import type { Viewport } from '../core/Viewport';
import type { Point } from '../types';

/**
 * Pointer + wheel driven pan and zoom, using the Pointer Events API so mouse,
 * touch, and pen are handled uniformly. One active pointer pans; two active
 * pointers pinch-zoom around their midpoint; the wheel zooms under the cursor.
 * All listeners are removed by {@link destroy}.
 */
export class PanZoomController {
  private readonly element: HTMLElement;
  private readonly viewport: Viewport;
  private readonly onChange: () => void;

  private readonly activePointers = new Map<number, Point>();
  private lastPanX = 0;
  private pinchDistance = 0;

  private readonly handlePointerDown: (event: PointerEvent) => void;
  private readonly handlePointerMove: (event: PointerEvent) => void;
  private readonly handlePointerUp: (event: PointerEvent) => void;
  private readonly handleWheel: (event: WheelEvent) => void;

  public constructor(element: HTMLElement, viewport: Viewport, onChange: () => void) {
    this.element = element;
    this.viewport = viewport;
    this.onChange = onChange;

    this.handlePointerDown = (event): void => this.onPointerDown(event);
    this.handlePointerMove = (event): void => this.onPointerMove(event);
    this.handlePointerUp = (event): void => this.onPointerUp(event);
    this.handleWheel = (event): void => this.onWheel(event);

    element.addEventListener('pointerdown', this.handlePointerDown);
    element.addEventListener('pointermove', this.handlePointerMove);
    element.addEventListener('pointerup', this.handlePointerUp);
    element.addEventListener('pointercancel', this.handlePointerUp);
    element.addEventListener('wheel', this.handleWheel, { passive: false });
  }

  public destroy(): void {
    this.element.removeEventListener('pointerdown', this.handlePointerDown);
    this.element.removeEventListener('pointermove', this.handlePointerMove);
    this.element.removeEventListener('pointerup', this.handlePointerUp);
    this.element.removeEventListener('pointercancel', this.handlePointerUp);
    this.element.removeEventListener('wheel', this.handleWheel);
    this.activePointers.clear();
  }

  private localPoint(event: PointerEvent | WheelEvent): Point {
    const rect = this.element.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  private onPointerDown(event: PointerEvent): void {
    const point = this.localPoint(event);
    this.activePointers.set(event.pointerId, point);
    this.element.setPointerCapture(event.pointerId);

    if (this.activePointers.size === 1) {
      this.lastPanX = point.x;
      this.element.style.cursor = 'grabbing';
    } else if (this.activePointers.size === 2) {
      this.pinchDistance = this.currentPinchDistance();
    }
  }

  private onPointerMove(event: PointerEvent): void {
    if (!this.activePointers.has(event.pointerId)) {
      return;
    }
    const point = this.localPoint(event);
    this.activePointers.set(event.pointerId, point);

    if (this.activePointers.size >= 2) {
      this.handlePinch();
      return;
    }
    this.viewport.panBy(point.x - this.lastPanX);
    this.lastPanX = point.x;
    this.onChange();
  }

  private onPointerUp(event: PointerEvent): void {
    this.activePointers.delete(event.pointerId);
    if (this.element.hasPointerCapture(event.pointerId)) {
      this.element.releasePointerCapture(event.pointerId);
    }
    if (this.activePointers.size < 2) {
      this.pinchDistance = 0;
    }
    if (this.activePointers.size === 0) {
      this.element.style.cursor = '';
    }
  }

  /** Wheel deltas in pixels, whatever unit the browser reported (pixels, lines or pages). */
  private wheelDeltaPixels(event: WheelEvent): { x: number; y: number } {
    let unit = 1;
    if (event.deltaMode === WheelEvent.DOM_DELTA_LINE) {
      unit = WHEEL_PIXELS_PER_LINE;
    } else if (event.deltaMode === WheelEvent.DOM_DELTA_PAGE) {
      unit = this.element.clientHeight;
    }
    return { x: event.deltaX * unit, y: event.deltaY * unit };
  }

  /**
   * Vertical wheel (and trackpad pinch, which browsers send as ctrl+wheel)
   * zooms under the cursor; a mostly-horizontal trackpad swipe pans.
   */
  private onWheel(event: WheelEvent): void {
    event.preventDefault();
    const delta = this.wheelDeltaPixels(event);
    if (!event.ctrlKey && Math.abs(delta.x) > Math.abs(delta.y)) {
      this.viewport.panBy(-delta.x);
    } else {
      const factor = Math.pow(ZOOM_STEP, -delta.y / WHEEL_LINE_HEIGHT);
      this.viewport.zoomAtX(this.localPoint(event).x, factor);
    }
    this.onChange();
  }

  private handlePinch(): void {
    const distance = this.currentPinchDistance();
    if (this.pinchDistance <= 0 || distance <= 0) {
      this.pinchDistance = distance;
      return;
    }
    const factor = distance / this.pinchDistance;
    this.viewport.zoomAtX(this.pinchMidX(), factor);
    this.pinchDistance = distance;
    this.onChange();
  }

  private pointerPositions(): Point[] {
    return [...this.activePointers.values()];
  }

  private currentPinchDistance(): number {
    const points = this.pointerPositions();
    if (points.length < 2) {
      return 0;
    }
    const [a, b] = points as [Point, Point];
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  private pinchMidX(): number {
    const points = this.pointerPositions();
    if (points.length < 2) {
      return 0;
    }
    const [a, b] = points as [Point, Point];
    return (a.x + b.x) / 2;
  }
}
