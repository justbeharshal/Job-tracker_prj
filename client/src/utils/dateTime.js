const STATUS_HISTORY_TIME_FORMAT = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: true,
});

function parseUtcTimestamp(value) {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value !== 'string' || !value.trim()) return null;

  const timestamp = value.trim();
  const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(timestamp);
  const normalized = timestamp.includes(' ') && !timestamp.includes('T')
    ? timestamp.replace(' ', 'T')
    : timestamp;
  const date = new Date(hasTimezone ? normalized : `${normalized}Z`);

  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatStatusHistoryTimestamp(value) {
  if (!value) return 'Time unavailable';

  const date = parseUtcTimestamp(value);
  return date ? STATUS_HISTORY_TIME_FORMAT.format(date) : String(value);
}
