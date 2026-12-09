import type { CalendarItem } from '@/features/calendar/items';
import { externalKey } from '@/features/ical/externalKey';

import {
  formatBytes,
  offlineWanted,
  resizeTarget,
  safeFileName,
  storageLevel,
  storagePath,
  withExtension,
  type Attachment,
} from './logic';

const attachment = (id: string, patch: Partial<Attachment>): Attachment =>
  ({
    id,
    owner_type: 'event',
    owner_ref: 'e1',
    pinned_offline: false,
    deleted_at: null,
    ...patch,
  }) as Attachment;

const item = (ref: string, start: string, source: 'app' | 'icloud' = 'app') =>
  ({
    source,
    ref,
    start: new Date(start),
    end: new Date(new Date(start).getTime() + 3_600_000),
  }) as CalendarItem;

describe('attachment logic', () => {
  it('resizes images to at most 1600 px on the long edge', () => {
    expect(resizeTarget(4032, 3024)).toEqual({ width: 1600, height: 1200 });
    expect(resizeTarget(3024, 4032)).toEqual({ width: 1200, height: 1600 });
    expect(resizeTarget(1200, 800)).toBeNull();
    expect(resizeTarget(0, 10)).toBeNull();
  });

  it('cleans file names and builds storage paths', () => {
    expect(safeFileName(' Dispo/Tag 1:  final?.pdf ')).toBe('Dispo_Tag 1_ final_.pdf');
    expect(safeFileName('..')).toBe('Datei');
    expect(safeFileName(`${'a'.repeat(200)}.pdf`)).toHaveLength(120);
    expect(safeFileName(`${'a'.repeat(200)}.pdf`).endsWith('.pdf')).toBe(true);
    expect(withExtension('IMG_1.HEIC', 'jpg')).toBe('IMG_1.jpg');
    expect(storagePath('u1', 'a1', 'Plan.pdf')).toBe('u1/a1/Plan.pdf');
  });

  it('keeps pinned files and those of appointments in the next 48 hours', () => {
    const now = new Date('2026-12-09T10:00:00Z');
    const series = externalKey('X1', true, new Date('2026-12-10T09:00:00Z'));
    const items = [
      item('e1', '2026-12-10T09:00:00Z'),
      item('e2', '2026-12-12T09:00:00Z'),
      item('e3', '2026-12-08T09:00:00Z'),
      item(series, '2026-12-10T09:00:00Z', 'icloud'),
    ];
    const wanted = offlineWanted(
      [
        attachment('a1', { owner_ref: 'e1' }),
        attachment('a2', { owner_ref: 'e2' }),
        attachment('a3', { owner_ref: 'e2', pinned_offline: true }),
        attachment('a4', { owner_ref: 'e3' }),
        attachment('a5', { owner_type: 'external_event', owner_ref: 'X1' }),
        attachment('a6', { owner_type: 'note', owner_ref: 'n1' }),
        attachment('a7', { owner_ref: 'e1', deleted_at: '2026-12-09T09:00:00Z' }),
      ],
      items,
      now,
    );
    expect([...wanted].sort()).toEqual(['a1', 'a3', 'a5']);
  });

  it('formats sizes and warns from 800 MB', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1536)).toBe('1,5 KB');
    expect(formatBytes(250 * 1024 * 1024)).toBe('250 MB');
    expect(storageLevel(700 * 1024 * 1024)).toBe('ok');
    expect(storageLevel(800 * 1024 * 1024)).toBe('warn');
    expect(storageLevel(1024 * 1024 * 1024)).toBe('full');
  });
});
