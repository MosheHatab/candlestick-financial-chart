import type { Candle } from '../types';

/** Thrown when a candle dataset fails structural validation. */
export class InvalidCandleDataError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = 'InvalidCandleDataError';
  }
}

function isFiniteValue(value: number): boolean {
  return Number.isFinite(value);
}

/**
 * Validate an OHLC dataset. Throws {@link InvalidCandleDataError} on the first
 * problem found so callers fail fast with a precise, actionable message.
 * An empty array is considered valid (renders an empty chart).
 */
export function validateCandles(candles: readonly Candle[]): void {
  if (!Array.isArray(candles)) {
    throw new InvalidCandleDataError('Candle data must be an array.');
  }

  // `Array.isArray` narrows to `any[]`; restore the precise element type.
  const list = candles as readonly Candle[];
  let previousTime = Number.NEGATIVE_INFINITY;

  for (let i = 0; i < list.length; i++) {
    const candle = list[i];
    if (candle === undefined) {
      throw new InvalidCandleDataError(`Candle at index ${i} is missing.`);
    }

    const { time, open, high, low, close, volume } = candle;
    if (
      !isFiniteValue(time) ||
      !isFiniteValue(open) ||
      !isFiniteValue(high) ||
      !isFiniteValue(low) ||
      !isFiniteValue(close) ||
      !isFiniteValue(volume)
    ) {
      throw new InvalidCandleDataError(`Candle at index ${i} has a non-finite field.`);
    }

    if (high < low) {
      throw new InvalidCandleDataError(`Candle at index ${i} has high (${high}) < low (${low}).`);
    }
    if (high < open || high < close) {
      throw new InvalidCandleDataError(`Candle at index ${i}: high (${high}) is below open/close.`);
    }
    if (low > open || low > close) {
      throw new InvalidCandleDataError(`Candle at index ${i}: low (${low}) is above open/close.`);
    }
    if (time <= previousTime) {
      throw new InvalidCandleDataError(
        `Candle at index ${i} has non-increasing time (${time} <= ${previousTime}).`,
      );
    }
    previousTime = time;
  }
}
