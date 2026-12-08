/**
 * Sync key for iCloud events (PROMPT.md §7.2). EventKit's device-local eventIdentifier is never
 * used as a key: it differs per device and changes when iCloud re-syncs.
 *
 * - single event:    `<calendarItemExternalIdentifier>`
 * - recurring event: `<calendarItemExternalIdentifier>|<occurrence start as ISO (UTC)>`
 *
 * The occurrence start is EventKit's `occurrenceDate` (the start the rule generated), so moving a
 * single occurrence does not change its key.
 */

const SEPARATOR = '|';

export function externalKey(externalId: string, recurring: boolean, occurrenceStart: Date): string {
  if (externalId === '') throw new Error('Empty external identifier');
  return recurring ? `${externalId}${SEPARATOR}${occurrenceStart.toISOString()}` : externalId;
}

export function parseExternalKey(key: string): { externalId: string; occurrenceStart: Date | null } {
  const index = key.lastIndexOf(SEPARATOR);
  if (index < 0) return { externalId: key, occurrenceStart: null };
  const occurrenceStart = new Date(key.slice(index + 1));
  if (Number.isNaN(occurrenceStart.getTime())) return { externalId: key, occurrenceStart: null };
  return { externalId: key.slice(0, index), occurrenceStart };
}
