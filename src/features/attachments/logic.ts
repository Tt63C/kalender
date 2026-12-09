/** Pure rules for attachments (PROMPT.md §7.13). */
import type { CalendarItem } from '@/features/calendar/items';
import { parseExternalKey } from '@/features/ical/externalKey';
import type { Row } from '@/data/types';

export type Attachment = Row<'attachments'>;

/** Longest image edge after resizing. */
export const MAX_IMAGE_EDGE = 1600;
export const JPEG_QUALITY = 0.8;
/** Supabase Free: 50 MB per file. */
export const MAX_FILE_BYTES = 50 * 1024 * 1024;
/** Supabase Free storage: 1 GB; warn from 800 MB. */
export const STORAGE_LIMIT_BYTES = 1024 * 1024 * 1024;
export const STORAGE_WARN_BYTES = 800 * 1024 * 1024;
/** Attachments of appointments within this window are kept on the iPhone. */
export const OFFLINE_WINDOW_HOURS = 48;

/** New size so that the longer edge is at most `max` (never enlarges). */
export function resizeTarget(
  width: number,
  height: number,
  max = MAX_IMAGE_EDGE,
): { width: number; height: number } | null {
  if (width <= 0 || height <= 0 || Math.max(width, height) <= max) return null;
  return width >= height
    ? { width: max, height: Math.round((height * max) / width) }
    : { width: Math.round((width * max) / height), height: max };
}

/** File name safe for storage paths: no slashes or control characters, at most 120 characters. */
export function safeFileName(name: string): string {
  const cleaned = name
    .normalize('NFC')
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_')
    .replace(/\s+/g, ' ')
    .trim();
  const base = cleaned === '' || cleaned === '.' || cleaned === '..' ? 'Datei' : cleaned;
  if (base.length <= 120) return base;
  const dot = base.lastIndexOf('.');
  const ext = dot > 0 && base.length - dot <= 10 ? base.slice(dot) : '';
  return base.slice(0, 120 - ext.length) + ext;
}

/** Name with the extension replaced (resized photos become .jpg). */
export function withExtension(name: string, ext: string): string {
  const dot = name.lastIndexOf('.');
  return `${dot > 0 ? name.slice(0, dot) : name}.${ext}`;
}

/** `<user>/<attachment>/<file>` – the first folder must be the user id (storage RLS). */
export function storagePath(userId: string, attachmentId: string, fileName: string): string {
  return `${userId}/${attachmentId}/${safeFileName(fileName)}`;
}

export function isImage(mime: string): boolean {
  return mime.startsWith('image/');
}

/**
 * Attachments to keep on the iPhone: pinned ones and those of appointments that end after now and start
 * within the next 48 hours (app events by id, iCloud events per series).
 */
export function offlineWanted(attachments: Attachment[], items: CalendarItem[], now: Date): Set<string> {
  const until = now.getTime() + OFFLINE_WINDOW_HOURS * 3_600_000;
  const soon = items.filter((i) => i.end.getTime() > now.getTime() && i.start.getTime() < until);
  const app = new Set(soon.filter((i) => i.source === 'app').map((i) => i.ref));
  const icloud = new Set(
    soon.filter((i) => i.source === 'icloud').map((i) => parseExternalKey(i.ref).externalId),
  );
  const wanted = new Set<string>();
  for (const a of attachments) {
    if (a.deleted_at !== null) continue;
    if (
      a.pinned_offline ||
      (a.owner_type === 'event' && app.has(a.owner_ref)) ||
      (a.owner_type === 'external_event' && icloud.has(a.owner_ref))
    ) {
      wanted.add(a.id);
    }
  }
  return wanted;
}

const units = ['B', 'KB', 'MB', 'GB'] as const;

export function formatBytes(bytes: number): string {
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const text =
    unit === 0
      ? String(Math.round(value))
      : value.toLocaleString('de-DE', { maximumFractionDigits: value < 10 ? 1 : 0 });
  return `${text} ${units[unit]}`;
}

export function storageLevel(totalBytes: number): 'ok' | 'warn' | 'full' {
  if (totalBytes >= STORAGE_LIMIT_BYTES) return 'full';
  return totalBytes >= STORAGE_WARN_BYTES ? 'warn' : 'ok';
}
