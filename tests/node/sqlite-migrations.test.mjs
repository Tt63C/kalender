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
  it('apply cleanly and create all 22 synced tables plus sync_state', async () => {
    const db = await migratedDatabase();
    const tables = db
      .prepare(
        `select name from sqlite_master
         where type = 'table' and name not like 'sqlite_%' and name not glob '*_fts*' order by name`,
      )
      .all()
      .map((r) => r.name);
    assert.equal(tables.length, 23);
    assert.ok(tables.includes('templates'));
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

  it('create templates with JSON defaults and lists with an optional event target', async () => {
    const db = await migratedDatabase();
    db.prepare(
      `insert into templates (id, user_id, created_at, updated_at, area_id, title, duration_min)
       values ('t1', 'u1', '2026-12-09T10:00:00.000Z', '2026-12-09T10:00:00.000Z', 'a1', 'Drehtag', 600)`,
    ).run();
    const t = db.prepare(`select reminders, checklist_items, film_defaults, habit_id from templates`).get();
    assert.equal(t.reminders, '[]');
    assert.equal(t.checklist_items, '[]');
    assert.equal(t.film_defaults, null);
    assert.equal(t.habit_id, null);
    db.prepare(
      `insert into lists (id, user_id, created_at, updated_at, area_id, title, kind, target_type, target_ref)
       values ('l1', 'u1', '2026-12-09T10:00:00.000Z', '2026-12-09T10:00:00.000Z', 'a1', 'Packliste',
               'checklist', 'event', 'e1')`,
    ).run();
    assert.equal(db.prepare(`select target_ref from lists`).get().target_ref, 'e1');
    const columns = db
      .prepare(`select name from pragma_table_info('events')`)
      .all()
      .map((r) => r.name);
    assert.ok(columns.includes('template_id'));
  });

  for (const [table, ftsTable, insertSql, updateSql] of [
    [
      'notes',
      'notes_fts',
      `insert into notes (id, user_id, created_at, updated_at, title, body_md)
       values (?, 'u1', '2026-12-09T10:00:00.000Z', '2026-12-09T10:00:00.000Z', ?, '')
       on conflict(id) do update set title = excluded.title`,
    ],
    [
      'people',
      'people_fts',
      `insert into people (id, user_id, created_at, updated_at, name)
       values (?, 'u1', '2026-12-09T10:00:00.000Z', '2026-12-09T10:00:00.000Z', ?)
       on conflict(id) do update set name = excluded.name`,
    ],
    [
      'list_items',
      'list_items_fts',
      `insert into list_items (id, user_id, created_at, updated_at, list_id, text)
       values (?, 'u1', '2026-12-09T10:00:00.000Z', '2026-12-09T10:00:00.000Z', 'l1', ?)
       on conflict(id) do update set text = excluded.text`,
    ],
    [
      'inbox_items',
      'inbox_items_fts',
      `insert into inbox_items (id, user_id, created_at, updated_at, text)
       values (?, 'u1', '2026-12-09T10:00:00.000Z', '2026-12-09T10:00:00.000Z', ?)
       on conflict(id) do update set text = excluded.text`,
    ],
  ]) {
    it(`keep the ${table} full-text index in step with upserts and deletes`, async () => {
      const db = await migratedDatabase();
      const upsert = db.prepare(insertSql);
      const find = (q) =>
        db
          .prepare(
            `select t.id from ${ftsTable} f join ${table} t on t.rowid = f.rowid where ${ftsTable} match ? order by t.id`,
          )
          .all(q)
          .map((r) => r.id);
      upsert.run('r1', 'Café Müller');
      upsert.run('r2', 'Kamera Akkus');
      assert.deepEqual(find('"cafe"*'), ['r1']);
      assert.deepEqual(find('"mull"*'), ['r1']);
      upsert.run('r1', 'Stativ');
      assert.deepEqual(find('"cafe"*'), []);
      assert.deepEqual(find('"stat"*'), ['r1']);
      db.prepare(`delete from ${table} where id = 'r2'`).run();
      assert.deepEqual(find('"kamera"*'), []);
      db.exec(`insert into ${ftsTable}(${ftsTable}) values('integrity-check')`);
    });
  }
});
