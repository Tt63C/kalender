/** Display time zone for all user-facing dates (PROMPT.md §5). Storage is always UTC. */
export const DISPLAY_TIME_ZONE = 'Europe/Berlin';

const longDateFormatter = new Intl.DateTimeFormat('de-DE', {
  timeZone: DISPLAY_TIME_ZONE,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

/** e.g. "Montag, 7. Dezember 2026" */
export function formatLongDate(date: Date): string {
  return longDateFormatter.format(date);
}

const hourFormatter = new Intl.DateTimeFormat('de-DE', {
  timeZone: DISPLAY_TIME_ZONE,
  hour: 'numeric',
  hourCycle: 'h23',
});

/** Hour of day (0–23) in the display time zone. */
export function displayHour(date: Date): number {
  const part = hourFormatter.formatToParts(date).find((p) => p.type === 'hour');
  if (part === undefined) {
    throw new Error('Intl.DateTimeFormat returned no hour part');
  }
  return Number(part.value);
}

/** Greeting based on the local hour in the display time zone. */
export function greetingFor(date: Date): string {
  const hour = displayHour(date);
  if (hour >= 5 && hour < 11) return 'Guten Morgen';
  if (hour >= 11 && hour < 18) return 'Hallo';
  if (hour >= 18 && hour < 23) return 'Guten Abend';
  return 'Gute Nacht';
}
