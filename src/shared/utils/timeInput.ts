/**
 * Forgiving time entry (user wish, Phase 2): slightly wrong input is corrected instead of rejected.
 *
 * - Separators `:` `.` `,` `h` or a space; a trailing "Uhr" is ignored: "9.30", "9 30", "9h30", "9 Uhr".
 * - Digits only: 1–2 digits are hours ("9" → 09:00), 3–4 digits are hours + minutes
 *   ("930" → 09:30, "1745" → 17:45).
 * - The digits after a separator are the minutes ("9.5" → 09:05).
 * - Minutes of 60 or more carry into the hour ("9:75" → 10:15).
 * - Hours past 23 are capped at 23 ("25" → 23:00); a result past 23:59 is capped at 23:59.
 *
 * Returns "HH:MM", or null when the text is not a time at all (letters, more than 4 digits, empty).
 */
const MAX_MINUTES = 23 * 60 + 59;

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function split(text: string): [string, string] | null {
  const cleaned = text
    .trim()
    .toLowerCase()
    .replace(/\s*uhr$/, '')
    .trim();
  if (cleaned === '') return null;

  const sep = /^(\d{1,2})\s*[:.,h ]\s*(\d{0,2})$/.exec(cleaned);
  if (sep !== null) return [sep[1] ?? '', sep[2] === undefined || sep[2] === '' ? '0' : sep[2]];

  const digits = /^(\d{1,4})h?$/.exec(cleaned);
  if (digits === null) return null;
  const d = digits[1] ?? '';
  if (d.length <= 2) return [d, '0'];
  return [d.slice(0, d.length - 2), d.slice(-2)];
}

export function parseTimeInput(text: string): string | null {
  const parts = split(text);
  if (parts === null) return null;
  const hours = Math.min(Number(parts[0]), 23);
  const total = Math.min(hours * 60 + Number(parts[1]), MAX_MINUTES);
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}
