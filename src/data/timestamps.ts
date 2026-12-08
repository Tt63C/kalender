/**
 * Supabase returns timestamps like "2026-12-08T06:00:00+00:00" or with microseconds; the app writes
 * Date.toISOString() ("…T06:00:00.000Z"). SQLite compares timestamps as text, so all timestamps are
 * normalized to the toISOString() form before they are stored locally – except server_updated_at,
 * which must stay the exact server string (microsecond cursor, see docs/DECISIONS.md).
 */

const ISO_WITH_OFFSET = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;

export function normalizeTimestamp(value: string): string {
  if (!ISO_WITH_OFFSET.test(value)) return value;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? value : new Date(ms).toISOString();
}

/** Normalizes every timestamp-looking string field and string array (e.g. exdates) of a row. */
export function normalizeRow<R extends Record<string, unknown>>(row: R): R {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    if (key === 'server_updated_at') {
      out[key] = value;
    } else if (typeof value === 'string') {
      out[key] = normalizeTimestamp(value);
    } else if (Array.isArray(value) && value.every((v) => typeof v === 'string')) {
      out[key] = value.map((v: string) => normalizeTimestamp(v));
    } else {
      out[key] = value;
    }
  }
  return out as R;
}
