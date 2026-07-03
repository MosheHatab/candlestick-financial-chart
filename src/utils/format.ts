const priceFormatter = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const compactFormatter = new Intl.NumberFormat('en-US', {
  notation: 'compact',
  maximumFractionDigits: 1,
});

const timeFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

const dateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: '2-digit',
});

/** Format a price with two fixed decimals (e.g. "1234.50"). */
export function formatPrice(value: number): string {
  if (!Number.isFinite(value)) {
    return '--';
  }
  return priceFormatter.format(value);
}

/** Format a large number compactly (e.g. "12.3K"). */
export function formatCompact(value: number): string {
  if (!Number.isFinite(value)) {
    return '--';
  }
  return compactFormatter.format(value);
}

/** Format a Unix-ms timestamp as a short date + time (e.g. "Jul 04, 14:30"). */
export function formatTimestamp(timeMs: number): string {
  if (!Number.isFinite(timeMs)) {
    return '--';
  }
  return timeFormatter.format(new Date(timeMs));
}

/** Format a Unix-ms timestamp as a short date only (e.g. "Jul 04"). */
export function formatDate(timeMs: number): string {
  if (!Number.isFinite(timeMs)) {
    return '--';
  }
  return dateFormatter.format(new Date(timeMs));
}
