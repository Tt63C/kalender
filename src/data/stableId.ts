/**
 * Deterministic ids (UUID v5) for rows that must be unique per user and key – settings, calendar
 * mappings, iCloud overlay and mirror rows, default areas. iPhone and PC derive the same id for the
 * same key, so a second insert is an update of the same row instead of a unique-constraint conflict.
 */
import { v5 as uuidv5 } from 'uuid';

/** Fixed namespace for this app (random, never change – ids of existing rows depend on it). */
const NAMESPACE = '6d1f3a8e-5c2b-4f7a-9e0d-2b8c4a6f1e39';

export function stableId(userId: string, kind: string, key: string): string {
  return uuidv5(`${userId}:${kind}:${key}`, NAMESPACE);
}
