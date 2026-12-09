// Global search on the iPhone (PROMPT.md §13.7): the FTS5 queries of src/features/search/sources.native.ts
// over 5,000 entries must answer in under 150 ms in total. Real SQLite (node:sqlite), migrated schema.
// Run: npm run test:node
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const migrationsDir = path.join(root, 'src', 'db', 'migrations');
const TS = '2026-12-09T10:00:00.000Z';
const WORDS = [
  'Kamera',
  'Dreh',
  'Schnitt',
  'Offenbach',
  'Akku',
  'Stativ',
  'Licht',
  'Ton',
  'Musikvideo',
  'Kunde',
  'Rechnung',
  'Probe',
  'Café',
  'Müller',
  'Studio',
  'Werbung',
  'Festival',
  'Interview',
  'Drohne',
  'Mikrofon',
];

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

/** Deterministic pseudo-random text of 3–8 words. */
function phrase(i) {
  let x = (i * 2654435761) >>> 0;
  const n = 3 + (x % 6);
  const out = [];
  for (let k = 0; k < n; k += 1) {
    x = (x * 1103515245 + 12345) >>> 0;
    out.push(WORDS[x % WORDS.length]);
  }
  return `${out.join(' ')} ${i}`;
}

describe('global search performance', () => {
  it('answers a search over 5,000 entries in under 150 ms', async () => {
    const db = await migratedDatabase();
    db.exec('begin');
    const events = db.prepare(
      `insert into events (id, user_id, created_at, updated_at, area_id, title, start_at, end_at, location_text, notes)
       values (?, 'u1', '${TS}', '${TS}', 'a1', ?, '${TS}', '${TS}', ?, ?)`,
    );
    const notes = db.prepare(
      `insert into notes (id, user_id, created_at, updated_at, title, body_md) values (?, 'u1', '${TS}', '${TS}', ?, ?)`,
    );
    const people = db.prepare(
      `insert into people (id, user_id, created_at, updated_at, name, role) values (?, 'u1', '${TS}', '${TS}', ?, ?)`,
    );
    const items = db.prepare(
      `insert into list_items (id, user_id, created_at, updated_at, list_id, text) values (?, 'u1', '${TS}', '${TS}', 'l1', ?)`,
    );
    const inbox = db.prepare(
      `insert into inbox_items (id, user_id, created_at, updated_at, text) values (?, 'u1', '${TS}', '${TS}', ?)`,
    );
    // 5,000 entries in total: 2,000 events, 1,000 notes, 500 people, 1,000 list items, 500 inbox entries.
    for (let i = 0; i < 2000; i += 1) events.run(`e${i}`, phrase(i), phrase(i + 1), phrase(i + 2).repeat(3));
    for (let i = 0; i < 1000; i += 1) notes.run(`n${i}`, phrase(i + 3), `${phrase(i + 4)}\n`.repeat(20));
    for (let i = 0; i < 500; i += 1) people.run(`p${i}`, phrase(i + 5), phrase(i + 6));
    for (let i = 0; i < 1000; i += 1) items.run(`i${i}`, phrase(i + 7));
    for (let i = 0; i < 500; i += 1) inbox.run(`b${i}`, phrase(i + 8));
    // Known entries among the generated ones.
    events.run('known-e', 'Dreh Offenbach', 'Hafen', '');
    notes.run('known-n', 'Café Müller', 'Treffpunkt');
    db.exec('commit');

    const query = (table) =>
      db.prepare(
        `select t.id as id from ${table}_fts join ${table} t on t.rowid = ${table}_fts.rowid
         where ${table}_fts match ? and t.user_id = 'u1' and t.deleted_at is null
         order by bm25(${table}_fts) limit 50`,
      );
    const statements = ['events', 'notes', 'people', 'list_items', 'inbox_items'].map(query);
    const run = (match) => statements.reduce((sum, s) => sum + s.all(match).length, 0);

    run('"kam"*'); // warm-up, like the first keystroke
    for (const match of ['"kamera"*', '"dreh"* "offenbach"*', '"cafe"* "mull"*', '"mikro"*']) {
      const started = performance.now();
      const found = run(match);
      const ms = performance.now() - started;
      assert.ok(found > 0, `${match} finds something`);
      assert.ok(ms < 150, `${match} took ${ms.toFixed(1)} ms`);
    }
  });
});
