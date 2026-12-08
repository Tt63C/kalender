import type { Row } from '@/data/types';

import { PULL_PAGE, runSync, shouldApply, SyncAbortedError } from './engine';
import { FakeLocal, FakeServer } from './testing';

const USER = '11111111-1111-4111-8111-111111111111';
const NOW = new Date('2026-12-08T12:00:00Z');
const T = ['inbox_items'] as const;

function uuid(n: number): string {
  return `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
}

function item(n: number, overrides: Partial<Row<'inbox_items'>> = {}): Row<'inbox_items'> {
  return {
    id: uuid(n),
    user_id: USER,
    created_at: '2026-12-01T00:00:00.000Z',
    updated_at: '2026-12-01T00:00:00.000Z',
    server_updated_at: null,
    deleted_at: null,
    text: `Eintrag ${n}`,
    source: 'app',
    area_id: null,
    processed_at: null,
    ...overrides,
  };
}

function sync(local: FakeLocal, server: FakeServer, signal?: AbortSignal) {
  return runSync(local, server, { tables: T, now: () => NOW, signal });
}

function localText(local: FakeLocal, n: number) {
  return (local.rowOf('inbox_items', uuid(n))?.row as Row<'inbox_items'> | undefined)?.text;
}

function serverText(server: FakeServer, n: number) {
  return server.table('inbox_items').get(uuid(n))?.text;
}

describe('sync engine', () => {
  it('queues changes while offline and pushes them later', async () => {
    const local = new FakeLocal();
    const server = new FakeServer();
    local.write('inbox_items', item(1));
    local.write('inbox_items', item(2));
    server.offline = true;

    await expect(sync(local, server)).rejects.toThrow('Network request failed');
    expect(await local.countDirty()).toBe(2);

    server.offline = false;
    const report = await sync(local, server);
    expect(report.pushed).toBe(2);
    expect(await local.countDirty()).toBe(0);
    expect(serverText(server, 1)).toBe('Eintrag 1');
    // The pull brings back the server timestamp.
    expect(local.rowOf('inbox_items', uuid(1))?.row.server_updated_at).toMatch(/\+00:00$/);
  });

  it('pulls rows from the server, including deletions', async () => {
    const local = new FakeLocal();
    const server = new FakeServer();
    server.put('inbox_items', item(1));
    await sync(local, server);
    expect(localText(local, 1)).toBe('Eintrag 1');

    server.put(
      'inbox_items',
      item(1, { updated_at: '2026-12-02T00:00:00.000Z', deleted_at: '2026-12-02T00:00:00.000Z' }),
    );
    const report = await sync(local, server);
    expect(local.rowOf('inbox_items', uuid(1))?.row.deleted_at).toBe('2026-12-02T00:00:00.000Z');
    expect(report.changedTables.has('inbox_items')).toBe(true);
  });

  describe('conflicts (last write wins)', () => {
    it('a newer local change wins on both sides', async () => {
      const local = new FakeLocal();
      const server = new FakeServer();
      server.put('inbox_items', item(1, { text: 'PC', updated_at: '2026-12-02T00:00:00.000Z' }));
      local.write('inbox_items', item(1, { text: 'iPhone', updated_at: '2026-12-03T00:00:00.000Z' }));
      await sync(local, server);
      expect(serverText(server, 1)).toBe('iPhone');
      expect(localText(local, 1)).toBe('iPhone');
    });

    it('a newer server change wins over an older offline edit', async () => {
      const local = new FakeLocal();
      const server = new FakeServer();
      server.put('inbox_items', item(1, { text: 'PC', updated_at: '2026-12-03T00:00:00.000Z' }));
      local.write('inbox_items', item(1, { text: 'iPhone', updated_at: '2026-12-02T00:00:00.000Z' }));
      await sync(local, server);
      expect(serverText(server, 1)).toBe('PC');
      expect(local.rowOf('inbox_items', uuid(1))).toEqual(expect.objectContaining({ dirty: false }));
      expect(localText(local, 1)).toBe('PC');
    });

    it('never overwrites a local edit made while a page was in flight', () => {
      const remote = item(1, { updated_at: '2026-12-02T00:00:00.000Z' });
      expect(shouldApply(null, remote)).toBe(true);
      expect(shouldApply({ row: item(1), dirty: false }, remote)).toBe(true);
      expect(
        shouldApply({ row: item(1, { updated_at: '2026-12-05T00:00:00.000Z' }), dirty: true }, remote),
      ).toBe(false);
    });

    it('keeps a row dirty when it was edited during the push', async () => {
      const local = new FakeLocal();
      const server = new FakeServer();
      local.write('inbox_items', item(1));
      const upsert = server.upsert.bind(server);
      server.upsert = async (table, rows) => {
        await upsert(table, rows);
        local.write('inbox_items', item(1, { text: 'neu', updated_at: '2026-12-09T00:00:00.000Z' }));
      };
      await sync(local, server);
      expect(local.rowOf('inbox_items', uuid(1))).toEqual(expect.objectContaining({ dirty: true }));
      expect(localText(local, 1)).toBe('neu');
    });
  });

  it('pages through ties in server_updated_at without skipping rows', async () => {
    const local = new FakeLocal();
    const server = new FakeServer();
    server.tieBatches = true;
    const rows = Array.from({ length: PULL_PAGE * 2 + 17 }, (_, i) => item(i + 1));
    await server.upsert('inbox_items', rows); // one timestamp for all rows
    const report = await sync(local, server);
    expect(report.pulled).toBe(rows.length);
    expect(local.table('inbox_items').size).toBe(rows.length);
    expect(server.pullCalls).toBe(3);
  });

  it('continues after an interrupted pull without starting over', async () => {
    const local = new FakeLocal();
    const server = new FakeServer();
    for (let i = 1; i <= PULL_PAGE + 10; i += 1) server.put('inbox_items', item(i));
    server.failPullAt = 2;

    await expect(sync(local, server)).rejects.toThrow();
    expect(local.table('inbox_items').size).toBe(PULL_PAGE);
    expect((await local.getState('inbox_items')).cursor).not.toBeNull();

    const report = await sync(local, server);
    expect(report.pulled).toBe(10);
    expect(local.table('inbox_items').size).toBe(PULL_PAGE + 10);
  });

  it('stops when aborted', async () => {
    const local = new FakeLocal();
    const server = new FakeServer();
    local.write('inbox_items', item(1));
    const controller = new AbortController();
    controller.abort();
    await expect(sync(local, server, controller.signal)).rejects.toBeInstanceOf(SyncAbortedError);
    expect(await local.countDirty()).toBe(1);
  });

  it('pushes the other rows when the server rejects one, and keeps the rejected one', async () => {
    const local = new FakeLocal();
    const server = new FakeServer();
    for (let i = 1; i <= 3; i += 1) local.write('inbox_items', item(i));
    server.rejectIds.add(uuid(2));
    const report = await sync(local, server);
    expect(report.pushed).toBe(2);
    expect(report.rejected).toEqual([expect.objectContaining({ id: uuid(2) })]);
    expect(local.rowOf('inbox_items', uuid(2))).toEqual(expect.objectContaining({ dirty: true }));
    expect(serverText(server, 3)).toBe('Eintrag 3');
  });

  it('skips and reports invalid server rows but keeps going', async () => {
    const local = new FakeLocal();
    const server = new FakeServer();
    server.put('inbox_items', item(1));
    server.put('inbox_items', { ...item(2), source: 'fax' } as unknown as Row<'inbox_items'>);
    server.put('inbox_items', item(3));
    const spy = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const report = await sync(local, server);
    spy.mockRestore();
    expect(report.invalid).toEqual([expect.objectContaining({ id: uuid(2) })]);
    expect(local.table('inbox_items').size).toBe(2);
  });

  it('normalizes pulled timestamps but keeps the exact server_updated_at', async () => {
    const local = new FakeLocal();
    const server = new FakeServer();
    server.put('inbox_items', item(1, { created_at: '2026-12-01T01:00:00.123456+01:00' }));
    await sync(local, server);
    const row = local.rowOf('inbox_items', uuid(1))?.row;
    expect(row?.created_at).toBe('2026-12-01T00:00:00.123Z');
    expect(row?.server_updated_at).toBe(server.table('inbox_items').get(uuid(1))?.server_updated_at);
  });

  it('purges rows deleted more than 30 days ago, at most once a day', async () => {
    const local = new FakeLocal();
    const server = new FakeServer();
    const old = item(1, { deleted_at: '2026-10-01T00:00:00.000Z', updated_at: '2026-10-01T00:00:00.000Z' });
    const recent = item(2, {
      deleted_at: '2026-12-01T00:00:00.000Z',
      updated_at: '2026-12-01T00:00:00.000Z',
    });
    server.put('inbox_items', old);
    server.put('inbox_items', recent);
    await sync(local, server);
    expect(server.table('inbox_items').has(uuid(1))).toBe(false);
    expect(local.table('inbox_items').has(uuid(1))).toBe(false);
    expect(local.table('inbox_items').has(uuid(2))).toBe(true);
    expect(local.lastPurge).toBe(NOW.toISOString());

    const purge = jest.spyOn(server, 'purgeDeleted');
    await sync(local, server);
    expect(purge).not.toHaveBeenCalled();
  });

  it('removes rows purged on the server while the device was away for over 30 days', async () => {
    const local = new FakeLocal();
    const server = new FakeServer();
    server.put('inbox_items', item(1));
    server.put('inbox_items', item(2));
    await runSync(local, server, { tables: T, now: () => new Date('2026-10-01T00:00:00Z') });
    local.write('inbox_items', item(3)); // unpushed – must survive

    server.table('inbox_items').delete(uuid(1)); // deleted and purged meanwhile
    const report = await sync(local, server);
    expect(report.fullResync).toEqual(['inbox_items']);
    expect(local.table('inbox_items').has(uuid(1))).toBe(false);
    expect(local.table('inbox_items').has(uuid(2))).toBe(true);
    expect(serverText(server, 3)).toBe('Eintrag 3');
  });
});
