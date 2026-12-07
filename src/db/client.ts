/**
 * Local SQLite database (iOS only; the web build talks to Supabase directly).
 */
import { drizzle } from 'drizzle-orm/expo-sqlite';
import { openDatabaseSync } from 'expo-sqlite';

import * as schema from './schema';

export const DATABASE_NAME = 'kalender.db';

const sqlite = openDatabaseSync(DATABASE_NAME);
// WAL: readers do not block the writer (UI reads while the sync engine writes).
sqlite.execSync('PRAGMA journal_mode = WAL;');

export const db = drizzle(sqlite, { schema });
export type Database = typeof db;
