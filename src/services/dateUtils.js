const HAS_OFFSET = /(Z|[+-]\d{2}:?\d{2})$/i;

// The API sends UTC timestamps; treat a value without an offset as UTC.
export function parseUtc(value) {
  if (!value) return null;
  const text = String(value);
  return new Date(HAS_OFFSET.test(text) ? text : `${text}Z`);
}

export function formatDateTime(value) {
  const date = parseUtc(value);
  if (!date || Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

function pad(n) {
  return String(n).padStart(2, '0');
}

// Value format used by <input type="datetime-local"> (local time, no seconds).
export function toLocalInputValue(value) {
  const date = value instanceof Date ? value : parseUtc(value);
  if (!date || Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
