/**
 * One parser for the quick entry and the inbox recognition (PROMPT.md §7.1 "Schnelleingabe", §13.2).
 * Local only, no AI: chrono-node 2.10 (German locale) plus own rules.
 *
 * - `-` or `[]` at the start → task; `!` → task due today
 * - date / time recognized → appointment (without a time: all-day)
 * - `#name` → area, `@name` → person (the name stays in the title)
 * - otherwise → note in the inbox
 *
 * Dates like "12.12." (chrono misses them), durations ("10h" next to a time, "2 Std", "90 min") and
 * partial-word matches ("früh" is not "Fr") are handled here. All times are Europe/Berlin.
 */
import { de as chronoDe, type ParsedResult } from 'chrono-node';

import { addDays, atLocalTime, toWall, today, type Day } from '@/shared/utils/wallTime';

export type CaptureKind = 'event' | 'task' | 'note';

export type Named = { id: string; name: string };

export type Recognized = {
  kind: CaptureKind;
  title: string;
  /** Appointment: start (all-day: start of the day). */
  start: Date | null;
  /** Appointment: explicit end (range or duration), else null (default length). */
  end: Date | null;
  allDay: boolean;
  /** Due day for a task: the recognized date, or today with "!". */
  dueDay: Day | null;
  areaId: string | null;
  /** `#token` without a matching area. */
  unknownArea: string | null;
  personIds: string[];
  /** `@tokens` without a matching person. */
  unknownPeople: string[];
};

const TASK_PREFIX = /^\s*(?:-|\[\s?\])\s*/;
const AREA_TOKEN = /(^|\s)#([\p{L}\p{N}_-]+)/gu;
const PERSON_TOKEN = /(^|\s)@([\p{L}\p{N}_.-]+)/gu;
const BANG = /(^|\s)!(?=\s|$)/g;
const DATE_TOKEN = /(^|[^\d.])(\d{1,2})\.(\d{1,2})\.(\d{4}|\d{2})?(?![\d])/g;
const DURATION_EXPLICIT =
  /(^|\s)(?:für\s+)?(\d{1,2}(?:[.,]\d)?)\s?(std\.?|stunden?|min\.?|minuten)(?=\s|$|[.,;])/giu;
const DURATION_BARE_H = /(^|\s)(\d{1,2}(?:[.,]\d)?)\s?h(?=\s|$|[.,;])/giu;
const TIME_OF_DAY = /\b\d{1,2}[:.]\d{2}\b|\b\d{1,2}\s?uhr\b|\bum\s+\d{1,2}\b/i;
const DAYPART = /(früh|morgens|vormittags?|mittags?|nachmittags?|abends?|nachts?)/i;
const DANGLING = new Set([
  'am',
  'um',
  'ab',
  'von',
  'bis',
  'an',
  'im',
  'uhr',
  'für',
  'zum',
  'mit',
  'und',
  ',',
  '-',
]);
const LETTER = /\p{L}/u;

function normalize(value: string): string {
  return value
    .toLocaleLowerCase('de-DE')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]/gu, '');
}

/** Exact name first, then a unique prefix of the whole name or of one of its words. */
export function matchNamed(token: string, items: Named[]): Named | null {
  const t = normalize(token);
  if (t === '') return null;
  const exact = items.filter((i) => normalize(i.name) === t);
  if (exact.length > 0) return exact[0] ?? null;
  const prefix = items.filter(
    (i) => normalize(i.name).startsWith(t) || i.name.split(/\s+/).some((w) => normalize(w).startsWith(t)),
  );
  return prefix.length === 1 ? (prefix[0] ?? null) : null;
}

/** Replaces [start, end) with spaces so all other indices stay valid. */
function mask(text: string, start: number, end: number): string {
  return text.slice(0, start) + ' '.repeat(end - start) + text.slice(end);
}

function dayString(year: number, month: number, day: number): Day | null {
  const d = new Date(Date.UTC(year, month - 1, day));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) return null;
  return d.toISOString().slice(0, 10);
}

function cleanTitle(text: string): string {
  const words = text.replace(/\s+/g, ' ').trim().split(' ');
  while (words.length > 0 && DANGLING.has((words[0] ?? '').toLocaleLowerCase('de-DE'))) words.shift();
  while (words.length > 0 && DANGLING.has((words[words.length - 1] ?? '').toLocaleLowerCase('de-DE')))
    words.pop();
  return words
    .join(' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/^[,.;:\s]+|[,;:\s]+$/g, '');
}

function fullWord(text: string, r: ParsedResult): boolean {
  const before = text[r.index - 1];
  const after = text[r.index + r.text.length];
  return !(before !== undefined && LETTER.test(before)) && !(after !== undefined && LETTER.test(after));
}

export function recognize(
  input: string,
  context: { now: Date; areas: Named[]; people: Named[] },
): Recognized {
  const todayDay = today(context.now);
  let text = input.replace(/\s+/g, ' ');
  let kind: CaptureKind | null = null;

  const prefix = TASK_PREFIX.exec(text);
  if (prefix !== null && text.trim() !== prefix[0].trim()) {
    kind = 'task';
    text = mask(text, 0, prefix[0].length);
  }

  // #area: removed from the title.
  let areaId: string | null = null;
  let unknownArea: string | null = null;
  for (const m of text.matchAll(AREA_TOKEN)) {
    const start = m.index + (m[1] ?? '').length;
    const token = m[2] ?? '';
    const area = matchNamed(token, context.areas);
    if (areaId === null && area !== null) areaId = area.id;
    else if (area === null && unknownArea === null) unknownArea = token;
    text = mask(text, start, start + token.length + 1);
  }

  // @person: linked, the name stays in the title.
  const personIds: string[] = [];
  const unknownPeople: string[] = [];
  for (const m of text.matchAll(PERSON_TOKEN)) {
    const at = m.index + (m[1] ?? '').length;
    const token = m[2] ?? '';
    const person = matchNamed(token, context.people);
    if (person === null) unknownPeople.push(token);
    else if (!personIds.includes(person.id)) personIds.push(person.id);
    text = mask(text, at, at + 1);
  }

  let bang = false;
  for (const m of text.matchAll(BANG)) {
    bang = true;
    const at = m.index + (m[1] ?? '').length;
    text = mask(text, at, at + 1);
  }

  // Own date tokens "12.12." / "12.12.27" / "12.12.2027".
  let ownDay: Day | null = null;
  for (const m of text.matchAll(DATE_TOKEN)) {
    const start = m.index + (m[1] ?? '').length;
    const dayNo = Number(m[2]);
    const month = Number(m[3]);
    let year = m[4] === undefined ? Number(todayDay.slice(0, 4)) : Number(m[4]);
    if (m[4] !== undefined && m[4].length === 2) year += 2000;
    let candidate = dayString(year, month, dayNo);
    if (candidate !== null && m[4] === undefined && candidate < todayDay)
      candidate = dayString(year + 1, month, dayNo);
    if (candidate === null) continue;
    if (ownDay === null) ownDay = candidate;
    text = mask(text, start, start + m[0].length - (m[1] ?? '').length);
  }

  // Durations: explicit units always; bare "10h" only next to another time of day.
  let durationMin: number | null = null;
  for (const m of text.matchAll(DURATION_EXPLICIT)) {
    const value = Number((m[2] ?? '0').replace(',', '.'));
    const minutes = /^min/i.test(m[3] ?? '') ? value : value * 60;
    durationMin ??= Math.round(minutes);
    const start = m.index + (m[1] ?? '').length;
    text = mask(text, start, start + m[0].length - (m[1] ?? '').length);
  }
  const withoutBare = text.replace(
    DURATION_BARE_H,
    (all, lead: string) => lead + ' '.repeat(all.length - lead.length),
  );
  if (TIME_OF_DAY.test(withoutBare)) {
    for (const m of text.matchAll(DURATION_BARE_H)) {
      durationMin ??= Math.round(Number((m[2] ?? '0').replace(',', '.')) * 60);
      const start = m.index + (m[1] ?? '').length;
      text = mask(text, start, start + m[0].length - (m[1] ?? '').length);
    }
  }

  // chrono: reference with the Berlin wall-clock fields as a local date.
  const wall = toWall(context.now);
  const ref = new Date(
    wall.getUTCFullYear(),
    wall.getUTCMonth(),
    wall.getUTCDate(),
    wall.getUTCHours(),
    wall.getUTCMinutes(),
  );
  const results = chronoDe.parse(text, ref, { forwardDate: true }).filter((r) => fullWord(text, r));
  const dateResult = results.find((r) => r.start.isCertain('day') || r.start.isCertain('weekday'));
  const timeResult = results.find((r) => r.start.isCertain('hour'));
  // "… bis 4 Uhr" after a start time: chrono reports the end as its own result.
  const untilResult = results.find(
    (r) =>
      r !== timeResult &&
      r !== dateResult &&
      r.start.isCertain('hour') &&
      /\bbis\s*$/i.test(text.slice(0, r.index)),
  );
  const used = [dateResult, timeResult, untilResult].filter((r): r is ParsedResult => r !== undefined);
  for (const r of used) text = mask(text, r.index, r.index + r.text.length);

  const componentsDay = (r: ParsedResult): Day | null =>
    dayString(r.start.get('year') ?? 0, r.start.get('month') ?? 0, r.start.get('day') ?? 0);
  let day: Day | null = ownDay ?? (dateResult !== undefined ? componentsDay(dateResult) : null);
  let hour: number | null = null;
  let minute = 0;
  if (timeResult !== undefined) {
    hour = timeResult.start.get('hour');
    minute = timeResult.start.get('minute') ?? 0;
    day ??= componentsDay(timeResult);
  } else if (dateResult !== undefined && DAYPART.test(dateResult.text)) {
    hour = dateResult.start.get('hour');
    minute = dateResult.start.get('minute') ?? 0;
  }

  let start: Date | null = null;
  let end: Date | null = null;
  const allDay = day !== null && hour === null;
  if (day !== null) {
    start = hour === null ? atLocalTime(day, 0, 0) : atLocalTime(day, hour, minute);
    const endComponents = timeResult?.end ?? untilResult?.start;
    if (hour !== null && endComponents?.isCertain('hour') === true) {
      const endHour = endComponents.get('hour') ?? hour;
      const endMinute = endComponents.get('minute') ?? 0;
      end = atLocalTime(day, endHour, endMinute);
      if (end.getTime() <= start.getTime()) end = atLocalTime(addDays(day, 1), endHour, endMinute);
    } else if (hour !== null && durationMin !== null && durationMin > 0) {
      end = new Date(start.getTime() + durationMin * 60_000);
    }
  }

  if (kind === null) kind = start !== null ? 'event' : bang ? 'task' : 'note';
  // Kept for every kind: switching the type before saving reuses them.
  const dueDay = day ?? (bang ? todayDay : null);

  return {
    kind,
    title: cleanTitle(text),
    start,
    end,
    allDay,
    dueDay,
    areaId,
    unknownArea,
    personIds,
    unknownPeople,
  };
}
