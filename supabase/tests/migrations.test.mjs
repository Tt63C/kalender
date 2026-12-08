// Applies all migrations to an in-process Postgres (PGlite) with Supabase stubs and verifies
// row level security, the server timestamp trigger, grants, storage policies and ping().
// Run: npm run test:node
import { PGlite } from '@electric-sql/pglite';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.join(here, '..', 'migrations');

const USER_A = '00000000-0000-4000-8000-00000000000a';
const USER_B = '00000000-0000-4000-8000-00000000000b';

const EXPECTED_TABLES = [
  'areas',
  'attachments',
  'briefings',
  'calendar_mappings',
  'checkins',
  'event_people',
  'events',
  'external_event_meta',
  'external_event_mirror',
  'habit_logs',
  'habits',
  'inbox_items',
  'list_items',
  'lists',
  'notes',
  'outfit_logs',
  'people',
  'reminders',
  'settings',
  'templates',
  'trash_external',
  'wardrobe_items',
];

/** @type {PGlite} */
let db;

async function asUser(userId, fn) {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${userId}', false);`);
  try {
    return await fn();
  } finally {
    await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false);`);
  }
}

async function asAnon(fn) {
  await db.exec(`set role anon;`);
  try {
    return await fn();
  } finally {
    await db.exec(`reset role;`);
  }
}

function newId() {
  return crypto.randomUUID();
}

async function insertArea(id, extra = '') {
  return db.query(
    `insert into public.areas (id, name, color, icon, scope${extra ? ', user_id' : ''})
     values ($1, 'Arbeit', '#7C9CFF', 'briefcase', 'work'${extra ? `, '${extra}'` : ''})`,
    [id],
  );
}

before(async () => {
  db = new PGlite();
  await db.exec(await readFile(path.join(here, 'supabase-stubs.sql'), 'utf8'));
  await db.exec(`insert into auth.users (id) values ('${USER_A}'), ('${USER_B}');`);
  const files = (await readdir(migrationsDir)).filter((f) => f.endsWith('.sql')).sort();
  assert.ok(files.length > 0, 'no migrations found');
  for (const file of files) {
    await db.exec(await readFile(path.join(migrationsDir, file), 'utf8'));
  }
});

after(async () => {
  await db.close();
});

describe('schema', () => {
  it('creates exactly the expected tables', async () => {
    const { rows } = await db.query(
      `select tablename from pg_tables where schemaname = 'public' order by tablename`,
    );
    assert.deepEqual(
      rows.map((r) => r.tablename),
      EXPECTED_TABLES,
    );
  });

  it('gives every table the shared sync columns', async () => {
    for (const table of EXPECTED_TABLES) {
      const { rows } = await db.query(
        `select column_name from information_schema.columns where table_schema = 'public' and table_name = $1`,
        [table],
      );
      const cols = rows.map((r) => r.column_name);
      for (const c of ['id', 'user_id', 'created_at', 'updated_at', 'server_updated_at', 'deleted_at']) {
        assert.ok(cols.includes(c), `${table} is missing ${c}`);
      }
    }
  });

  it('enables RLS with four owner policies and the trigger on every table', async () => {
    for (const table of EXPECTED_TABLES) {
      const rls = await db.query(`select relrowsecurity from pg_class where oid = $1::regclass`, [
        `public.${table}`,
      ]);
      assert.equal(rls.rows[0].relrowsecurity, true, `${table} has no RLS`);

      const policies = await db.query(
        `select cmd from pg_policies where schemaname = 'public' and tablename = $1`,
        [table],
      );
      assert.deepEqual(
        policies.rows.map((r) => r.cmd).sort(),
        ['DELETE', 'INSERT', 'SELECT', 'UPDATE'],
        `${table} policies`,
      );

      const trigger = await db.query(
        `select 1 from pg_trigger where tgrelid = $1::regclass and tgname = 'set_server_updated_at'`,
        [`public.${table}`],
      );
      assert.equal(trigger.rows.length, 1, `${table} has no server_updated_at trigger`);
    }
  });
});

describe('row level security', () => {
  it('lets a user read and write only their own rows', async () => {
    const id = newId();
    await asUser(USER_A, () => insertArea(id));

    const ownRows = await asUser(USER_A, () =>
      db.query(`select id, user_id from public.areas where id = $1`, [id]),
    );
    assert.equal(ownRows.rows.length, 1);
    assert.equal(ownRows.rows[0].user_id, USER_A, 'user_id defaults to auth.uid()');

    const foreignRows = await asUser(USER_B, () =>
      db.query(`select id from public.areas where id = $1`, [id]),
    );
    assert.equal(foreignRows.rows.length, 0, 'user B must not see user A rows');

    const updated = await asUser(USER_B, () =>
      db.query(`update public.areas set name = 'Hack' where id = $1`, [id]),
    );
    assert.equal(updated.affectedRows, 0, 'user B must not update user A rows');

    const deleted = await asUser(USER_B, () => db.query(`delete from public.areas where id = $1`, [id]));
    assert.equal(deleted.affectedRows, 0, 'user B must not delete user A rows');
  });

  it('rejects inserting rows for another user', async () => {
    await assert.rejects(
      asUser(USER_B, () => insertArea(newId(), USER_A)),
      /row-level security/,
    );
  });

  it('rejects moving a row to another user', async () => {
    const id = newId();
    await asUser(USER_A, () => insertArea(id));
    await assert.rejects(
      asUser(USER_A, () => db.query(`update public.areas set user_id = $2 where id = $1`, [id, USER_B])),
      /row-level security/,
    );
  });

  it('denies anon any access to tables', async () => {
    await assert.rejects(
      asAnon(() => db.query(`select * from public.areas`)),
      /permission denied/,
    );
  });
});

describe('server_updated_at', () => {
  it('is set by the server and ignores client values', async () => {
    const id = newId();
    await asUser(USER_A, () =>
      db.query(
        `insert into public.areas (id, name, color, icon, scope, server_updated_at)
         values ($1, 'Privat', '#7BD88F', 'home', 'private', '2000-01-01T00:00:00Z')`,
        [id],
      ),
    );
    const first = await db.query(`select server_updated_at from public.areas where id = $1`, [id]);
    assert.ok(first.rows[0].server_updated_at.getUTCFullYear() > 2000);

    await asUser(USER_A, () =>
      db.query(
        `update public.areas set name = 'Privatleben', server_updated_at = '2000-01-01T00:00:00Z' where id = $1`,
        [id],
      ),
    );
    const second = await db.query(`select server_updated_at from public.areas where id = $1`, [id]);
    assert.ok(second.rows[0].server_updated_at > first.rows[0].server_updated_at);
  });

  it('is non-decreasing within one transaction (uses clock_timestamp, not now())', async () => {
    const ids = [newId(), newId(), newId()];
    await asUser(USER_A, async () => {
      await db.exec('begin');
      for (const id of ids) {
        await insertArea(id);
        await db.exec('select pg_sleep(0.002)');
      }
      await db.exec('commit');
    });
    // Compare as text: JS Date only has millisecond precision, Postgres stores microseconds.
    const { rows } = await db.query(
      `select id, server_updated_at::text as stamp from public.areas where id = any($1::uuid[])`,
      [ids],
    );
    const byId = new Map(rows.map((r) => [r.id, r.stamp]));
    const stamps = ids.map((id) => byId.get(id));
    assert.ok(stamps[0] < stamps[1] && stamps[1] < stamps[2], `not increasing: ${stamps.join(', ')}`);
  });

  it('has the (user_id, server_updated_at, id) index for keyset paging on every table', async () => {
    for (const table of EXPECTED_TABLES) {
      const { rows } = await db.query(
        `select indexdef from pg_indexes where schemaname = 'public' and indexname = $1`,
        [`${table}_sync_idx`],
      );
      assert.equal(rows.length, 1, `${table}_sync_idx missing`);
      assert.match(rows[0].indexdef, /\(user_id, server_updated_at, id\)/);
    }
  });
});

describe('constraints', () => {
  it('rejects invalid enum values and colors', async () => {
    await assert.rejects(
      asUser(USER_A, () =>
        db.query(
          `insert into public.areas (id, name, color, icon, scope) values ($1, 'X', '#7C9CFF', 'x', 'hobby')`,
          [newId()],
        ),
      ),
      /check constraint/,
    );
    await assert.rejects(
      asUser(USER_A, () =>
        db.query(
          `insert into public.areas (id, name, color, icon, scope) values ($1, 'X', 'blue', 'x', 'work')`,
          [newId()],
        ),
      ),
      /check constraint/,
    );
  });

  it('enforces one log per habit and day', async () => {
    const habitId = newId();
    const insertLog = () =>
      db.query(
        `insert into public.habit_logs (id, habit_id, day, status) values ($1, $2, '2026-12-07', 'done')`,
        [newId(), habitId],
      );
    await asUser(USER_A, insertLog);
    await assert.rejects(asUser(USER_A, insertLog), /duplicate key/);
  });

  it('rejects events that end before they start', async () => {
    await assert.rejects(
      asUser(USER_A, () =>
        db.query(
          `insert into public.events (id, area_id, title, start_at, end_at)
           values ($1, $2, 'Dreh', '2026-12-08T08:00:00Z', '2026-12-08T07:00:00Z')`,
          [newId(), newId()],
        ),
      ),
      /check constraint/,
    );
  });
});

describe('storage', () => {
  it('creates the private attachments bucket', async () => {
    const { rows } = await db.query(`select public from storage.buckets where id = 'attachments'`);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].public, false);
  });

  it('allows uploads only below the user folder', async () => {
    await asUser(USER_A, () =>
      db.query(`insert into storage.objects (bucket_id, name) values ('attachments', $1)`, [
        `${USER_A}/dispo.pdf`,
      ]),
    );
    await assert.rejects(
      asUser(USER_A, () =>
        db.query(`insert into storage.objects (bucket_id, name) values ('attachments', $1)`, [
          `${USER_B}/dispo.pdf`,
        ]),
      ),
      /row-level security/,
    );
    const visibleToB = await asUser(USER_B, () => db.query(`select name from storage.objects`));
    assert.equal(visibleToB.rows.length, 0);
  });
});

describe('ping', () => {
  it('is callable without login', async () => {
    const { rows } = await asAnon(() => db.query(`select public.ping() as result`));
    assert.equal(rows[0].result, 'pong');
  });
});

describe('phase 1 migration', () => {
  it('adds travel_mode to events and external_event_meta and checks its values', async () => {
    const areaId = newId();
    await asUser(USER_A, () => insertArea(areaId));
    const insertEvent = (mode) =>
      asUser(USER_A, () =>
        db.query(
          `insert into public.events (id, area_id, title, start_at, end_at, travel_mode)
           values ($1, $2, 'Dreh', '2026-12-08T06:00:00Z', '2026-12-08T16:00:00Z', $3)`,
          [newId(), areaId, mode],
        ),
      );
    await insertEvent('transit');
    await insertEvent(null);
    await assert.rejects(insertEvent('plane'), /check constraint/);
    await assert.rejects(
      asUser(USER_A, () =>
        db.query(
          `insert into public.external_event_meta (id, external_key, travel_mode) values ($1, 'k', 'boat')`,
          [newId()],
        ),
      ),
      /check constraint/,
    );
  });

  it('stores inbox items with defaults and rejects empty text', async () => {
    const id = newId();
    await asUser(USER_A, () =>
      db.query(`insert into public.inbox_items (id, text) values ($1, 'Idee')`, [id]),
    );
    const { rows } = await db.query(
      `select source, area_id, processed_at from public.inbox_items where id = $1`,
      [id],
    );
    assert.deepEqual(rows[0], { source: 'app', area_id: null, processed_at: null });
    await assert.rejects(
      asUser(USER_A, () => db.query(`insert into public.inbox_items (id, text) values ($1, '')`, [newId()])),
      /check constraint/,
    );
  });

  it('accepts only JSON objects as trash snapshots', async () => {
    await asUser(USER_A, () =>
      db.query(`insert into public.trash_external (id, snapshot) values ($1, '{"title":"Dreh"}')`, [newId()]),
    );
    await assert.rejects(
      asUser(USER_A, () =>
        db.query(`insert into public.trash_external (id, snapshot) values ($1, '[1]')`, [newId()]),
      ),
      /check constraint/,
    );
  });
});

describe('phase 2 additions', () => {
  it('stores templates with JSON defaults and rejects bad durations and non-array lists', async () => {
    const id = newId();
    await asUser(USER_A, () =>
      db.query(
        `insert into public.templates (id, area_id, title, duration_min) values ($1, $2, 'Drehtag', 600)`,
        [id, newId()],
      ),
    );
    const { rows } = await db.query(
      `select reminders, checklist_items, film_defaults, default_start from public.templates where id = $1`,
      [id],
    );
    assert.deepEqual(rows[0], {
      reminders: [],
      checklist_items: [],
      film_defaults: null,
      default_start: null,
    });
    for (const bad of [
      `insert into public.templates (id, area_id, title, duration_min) values ($1, $2, 'x', 0)`,
      `insert into public.templates (id, area_id, title, duration_min, checklist_items) values ($1, $2, 'x', 30, '{}')`,
      `insert into public.templates (id, area_id, title, duration_min, default_start) values ($1, $2, 'x', 30, '24:00')`,
      `insert into public.templates (id, area_id, title, duration_min, film_defaults) values ($1, $2, 'x', 30, '[]')`,
    ]) {
      await assert.rejects(
        asUser(USER_A, () => db.query(bad, [newId(), newId()])),
        /check constraint/,
      );
    }
  });

  it('adds template_id to events and external_event_meta', async () => {
    for (const table of ['events', 'external_event_meta']) {
      const { rows } = await db.query(
        `select 1 from information_schema.columns
         where table_schema = 'public' and table_name = $1 and column_name = 'template_id'`,
        [table],
      );
      assert.equal(rows.length, 1, table);
    }
  });

  it('lets a list belong to an event, with target type and ref set together', async () => {
    await asUser(USER_A, () =>
      db.query(
        `insert into public.lists (id, area_id, title, kind, target_type, target_ref)
         values ($1, $2, 'Packliste', 'checklist', 'event', 'e1')`,
        [newId(), newId()],
      ),
    );
    await assert.rejects(
      asUser(USER_A, () =>
        db.query(
          `insert into public.lists (id, area_id, title, kind, target_type) values ($1, $2, 'x', 'checklist', 'event')`,
          [newId(), newId()],
        ),
      ),
      /check constraint/,
    );
  });
});

describe('last-write-wins guard', () => {
  it('exists on every table and sorts before the timestamp trigger', async () => {
    for (const table of EXPECTED_TABLES) {
      const { rows } = await db.query(
        `select tgname from pg_trigger where tgrelid = $1::regclass and not tgisinternal order by tgname`,
        [`public.${table}`],
      );
      assert.deepEqual(
        rows.map((r) => r.tgname),
        ['keep_newer_row', 'set_server_updated_at'],
        table,
      );
    }
  });

  it('skips an upsert with an older updated_at and keeps the cursor', async () => {
    const id = newId();
    await asUser(USER_A, () =>
      db.query(
        `insert into public.areas (id, name, color, icon, scope, updated_at)
         values ($1, 'Neu', '#7C9CFF', 'briefcase', 'work', '2026-12-08T10:00:00Z')`,
        [id],
      ),
    );
    const before = await db.query(`select server_updated_at from public.areas where id = $1`, [id]);

    const stale = await asUser(USER_A, () =>
      db.query(
        `insert into public.areas (id, name, color, icon, scope, updated_at)
         values ($1, 'Alt', '#7C9CFF', 'briefcase', 'work', '2026-12-08T09:00:00Z')
         on conflict (id) do update set name = excluded.name, updated_at = excluded.updated_at`,
        [id],
      ),
    );
    assert.equal(stale.affectedRows, 0);
    const after = await db.query(`select name, server_updated_at from public.areas where id = $1`, [id]);
    assert.equal(after.rows[0].name, 'Neu');
    assert.deepEqual(after.rows[0].server_updated_at, before.rows[0].server_updated_at);

    await asUser(USER_A, () =>
      db.query(
        `insert into public.areas (id, name, color, icon, scope, updated_at)
         values ($1, 'Neuer', '#7C9CFF', 'briefcase', 'work', '2026-12-08T11:00:00Z')
         on conflict (id) do update set name = excluded.name, updated_at = excluded.updated_at`,
        [id],
      ),
    );
    const newest = await db.query(`select name from public.areas where id = $1`, [id]);
    assert.equal(newest.rows[0].name, 'Neuer');
  });
});

describe('purge_deleted', () => {
  it('removes only the caller’s rows deleted more than 30 days ago', async () => {
    const [oldA, recentA, liveA, oldB] = [newId(), newId(), newId(), newId()];
    const insert = (id, deletedAt) =>
      db.query(`insert into public.inbox_items (id, text, source, deleted_at) values ($1, 'x', 'app', $2)`, [
        id,
        deletedAt,
      ]);
    await asUser(USER_A, async () => {
      await insert(oldA, new Date(Date.now() - 40 * 86400000).toISOString());
      await insert(recentA, new Date(Date.now() - 5 * 86400000).toISOString());
      await insert(liveA, null);
    });
    await asUser(USER_B, () => insert(oldB, new Date(Date.now() - 40 * 86400000).toISOString()));

    await asUser(USER_A, () => db.query(`select public.purge_deleted()`));

    const { rows } = await db.query(`select id from public.inbox_items where id = any($1::uuid[])`, [
      [oldA, recentA, liveA, oldB],
    ]);
    assert.deepEqual(rows.map((r) => r.id).sort(), [recentA, liveA, oldB].sort());
  });

  it('is not callable without login', async () => {
    await assert.rejects(
      asAnon(() => db.query(`select public.purge_deleted()`)),
      /permission denied/,
    );
  });
});
