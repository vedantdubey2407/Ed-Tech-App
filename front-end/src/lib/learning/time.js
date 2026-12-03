export const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Normalise the timestamp shapes this app meets (Firestore Timestamp,
 * {seconds}, Date, ISO string, epoch ms) to epoch milliseconds.
 * Returns null when the value cannot be interpreted.
 */
export function toMillis(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'string') {
    const t = Date.parse(value);
    return Number.isNaN(t) ? null : t;
  }
  if (typeof value.toMillis === 'function') return value.toMillis();
  if (typeof value.seconds === 'number') {
    return value.seconds * 1000 + Math.floor((value.nanoseconds || 0) / 1e6);
  }
  return null;
}

export function formatDate(value, opts = { day: 'numeric', month: 'short', year: 'numeric' }) {
  const ms = toMillis(value);
  if (ms === null) return '—';
  return new Date(ms).toLocaleDateString(undefined, opts);
}

/** "in 3 days", "2 hours ago", "today" style relative time. */
export function relativeTime(value, now = Date.now()) {
  const ms = toMillis(value);
  if (ms === null) return '—';
  const diff = ms - now;
  const abs = Math.abs(diff);
  const units = [
    ['year', 365 * DAY_MS],
    ['month', 30 * DAY_MS],
    ['week', 7 * DAY_MS],
    ['day', DAY_MS],
    ['hour', 60 * 60 * 1000],
    ['minute', 60 * 1000],
  ];
  const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });
  for (const [unit, size] of units) {
    if (abs >= size) return rtf.format(Math.round(diff / size), unit);
  }
  return 'just now';
}

export function formatDuration(totalSeconds) {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return '—';
  const s = Math.round(totalSeconds);
  const m = Math.floor(s / 60);
  const rest = s % 60;
  if (m >= 60) return `${Math.floor(m / 60)}h ${m % 60}m`;
  return m > 0 ? `${m}m ${String(rest).padStart(2, '0')}s` : `${rest}s`;
}
