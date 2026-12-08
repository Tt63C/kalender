/**
 * "vor 5 Minuten", "gestern" … for past times. Hand-written because Hermes (the iPhone's JS engine)
 * has no Intl.RelativeTimeFormat.
 */
export function agoLabel(at: string | Date, now: number): string {
  const minutes = Math.floor((now - new Date(at).getTime()) / 60000);
  if (minutes < 1) return 'gerade eben';
  if (minutes < 60) return minutes === 1 ? 'vor 1 Minute' : `vor ${minutes} Minuten`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours === 1 ? 'vor 1 Stunde' : `vor ${hours} Stunden`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'gestern';
  return `vor ${days} Tagen`;
}
