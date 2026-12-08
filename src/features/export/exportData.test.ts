import { testContext } from '@/data/testing/context';
import { createInboxRepository } from '@/features/inbox/repository';
import { TABLE_NAMES } from '@/shared/models/tables';

import { collectExport, exportFileName, rowCount } from './exportData';

describe('export', () => {
  it('contains every table, deleted rows included', async () => {
    const { ctx, store } = testContext();
    const inbox = createInboxRepository(ctx);
    const a = await inbox.add('Behalten', 'app');
    const b = await inbox.add('Gelöscht', 'app');
    await inbox.remove(b?.id ?? '');
    const file = await collectExport(store, new Date('2026-12-08T23:30:00Z'));
    expect(Object.keys(file.tables).sort()).toEqual([...TABLE_NAMES].sort());
    expect(file.tables.inbox_items.map((r) => r.id)).toEqual([a?.id, b?.id].sort());
    expect(rowCount(file)).toBe(2);
    expect(file.files).toEqual([]);
    expect(JSON.parse(JSON.stringify(file))).toEqual(file);
  });

  it('names the file by the Berlin date', () => {
    expect(exportFileName(new Date('2026-12-08T23:30:00Z'))).toBe('kalender-export-2026-12-09.json');
  });
});
