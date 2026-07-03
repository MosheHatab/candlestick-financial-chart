import { TARGET_TIME_TICK_PX } from '../constants/chart.consts';
import type { IndexRange } from '../types';

/**
 * Candle-index positions for vertical/time gridlines and labels, spaced so that
 * on-screen gaps are close to `TARGET_TIME_TICK_PX`. Snapped to multiples of the
 * step so labels stay stable while panning.
 */
export function timeTickIndices(range: IndexRange, barSpacing: number): number[] {
  if (range.last < range.first || barSpacing <= 0) {
    return [];
  }
  const step = Math.max(1, Math.round(TARGET_TIME_TICK_PX / barSpacing));
  const start = Math.ceil(range.first / step) * step;
  const indices: number[] = [];
  for (let index = start; index <= range.last; index += step) {
    indices.push(index);
  }
  return indices;
}
