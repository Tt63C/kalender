// Applies the generated Drizzle migrations to a real SQLite database (node:sqlite) the same way
// drizzle-orm/expo-sqlite does (statements split at "--> statement-breakpoint").
// Run: npm run test:node
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const migrationsDir = path.join(root, 'src', 'db', 'migrations');

async function migratedDatabase() {
  const journal = JSON.parse(await readFile(path.join(migrationsDir, 'meta', '_journal.json'), 'utf8'));
  const db = new DatabaseSync(':memory:');
  for (const entry of journal.entries) {
    const sql = await readFile(path.join(migrationsDir, `${entry.tag}.sql`), 'utf8');
    for (const statement of sql.split('--> statement-breakpoint')) {
      if (statement.trim() !== '') db.exec(statement);
    }
  }
  return db;
}

describe('local SQLite migrations', () => {
  it('apply cleanly and create all 21 synced tables plus sync_state', async () => {
    const db = await migratedDatabase();
    const tables = db
      .prepare(
        `select name from sqlite_master
         where type = 'table' and name not like 'sqlite_%' and name not like 'events_fts%' order by name`,
      )
      .all()
      .map((r) => r.name);
    assert.equal(tables.length, 22);
    assert.ok(tables.includes('sync_state'));
    assert.ok(tables.includes('inbox_items'));
    assert.ok(tables.includes('trash_external'));
    assert.ok(tables.includes('events'));
  });

  it('apply defaults for booleans, JSON arrays and the dirty flag', async () => {
    const db = await migratedDatabase();
    db.prepare(
      `insert into events (id, user_id, created_at, updated_at, area_id, title, start_at, end_at)
       values ('e1', 'u1', '2026-12-07T10:00:00.000Z', '2026-12-07T10:00:00.000Z', 'a1', 'Dreh',
               '2026-12-08T06:00:00.000Z', '2026-12-08T16:00:00.000Z')`,
    ).run();
    const row = db
      .prepare(`select smart_wake, all_day, exdates, _dirty, server_updated_at from events`)
      .get();
    assert.equal(row.smart_wake, 1);
    assert.equal(row.all_day, 0);
    assert.equal(row.exdates, '[]');
    assert.equal(row._dirty, 0);
    assert.equal(row.server_updated_at, null);
  });

  it('keep the events full-text index in step with inserts, updates and deletes', async () => {
    const db = await migratedDatabase();
    const insert = db.prepare(
      `insert into events (id, user_id, created_at, updated_at, area_id, title, start_at, end_at, location_text)
       values (?, 'u1', '2026-12-07T10:00:00.000Z', '2026-12-07T10:00:00.000Z', 'a1', ?,
               '2026-12-08T06:00:00.000Z', '2026-12-08T16:00:00.000Z', ?)
       on conflict(id) do update set title = excluded.title, location_text = excluded.location_text`,
    );
    const find = (q) =>
      db
        .prepare(
          `select e.id from events_fts join events e on e.rowid = events_fts.rowid
           where events_fts match ? order by e.id`,
        )
        .all(q)
        .map((r) => r.id);
    insert.run('e1', 'Dreh Musikvideo', 'Café Offenbach');
    insert.run('e2', 'Zahnarzt', null);
    assert.deepEqual(find('"cafe"*'), ['e1']);
    assert.deepEqual(find('"musik"*'), ['e1']);
    insert.run('e1', 'Schnitt', 'Studio');
    assert.deepEqual(find('"dreh"*'), []);
    assert.deepEqual(find('"schnitt"*'), ['e1']);
    db.prepare(`delete from events where id = 'e2'`).run();
    assert.deepEqual(find('"zahnarzt"*'), []);
    db.exec(`insert into events_fts(events_fts) values('integrity-check')`);
  });

  it('enforce one habit log per habit and day', async () => {
    const db = await migratedDatabase();
    const insert = db.prepare(
      `insert into habit_logs (id, user_id, created_at, updated_at, habit_id, day, status)
       values (?, 'u1', '2026-12-07T10:00:00.000Z', '2026-12-07T10:00:00.000Z', 'h1', '2026-12-07', 'done')`,
    );
    insert.run('l1');
    assert.throws(() => insert.run('l2'), /UNIQUE constraint failed/);
  });
});
