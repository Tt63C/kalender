/**
 * Markdown notes (PROMPT.md §7.11), optionally linked to an area and to an event, iCloud event or person.
 * iCloud events are linked per series (external id), like reminders.
 */
import {
  baseColumns,
  commit,
  load,
  softDelete,
  touched,
  write,
  type ChangeSet,
  type RepoContext,
} from '@/data/rows';
import type { Row } from '@/data/types';
import type { NOTE_TARGET_TYPES } from '@/shared/models/enums';

export type Note = Row<'notes'>;
export type NoteTarget = { type: (typeof NOTE_TARGET_TYPES)[number]; ref: string };
export type NoteInput = { title: string; body_md: string; area_id: string | null; target: NoteTarget | null };

export const NOTE_TITLE_MAX = 200;
export const NOTE_BODY_MAX = 100_000;

/** Title shown for a note: its title, else its first line. */
export function noteTitle(note: Pick<Note, 'title' | 'body_md'>): string {
  if (note.title.trim() !== '') return note.title.trim();
  const first = note.body_md
    .split('\n')
    .map((l) => l.replace(/^\s*(#{1,3}|[-*+](\s+\[[ xX]\])?|>|\d+[.)])\s*/, '').trim())
    .find((l) => l !== '');
  return first === undefined ? 'Neue Notiz' : first.slice(0, 80);
}

function clean(input: NoteInput) {
  return {
    title: input.title.trim().slice(0, NOTE_TITLE_MAX),
    body_md: input.body_md.slice(0, NOTE_BODY_MAX),
    area_id: input.area_id,
    target_type: input.target?.type ?? null,
    target_ref: input.target?.ref ?? null,
  };
}

export function createNoteRepository(ctx: RepoContext) {
  return {
    /** Notes, last edited first. Optional filters: area, linked target, text. */
    async list(filter: { areaId?: string; target?: NoteTarget; text?: string } = {}): Promise<Note[]> {
      const eq: Record<string, string> = {};
      if (filter.areaId !== undefined) eq.area_id = filter.areaId;
      if (filter.target !== undefined) {
        eq.target_type = filter.target.type;
        eq.target_ref = filter.target.ref;
      }
      const text = filter.text?.trim() ?? '';
      return ctx.store.list('notes', {
        eq,
        ...(text !== '' ? { search: { columns: ['title', 'body_md'], text } } : {}),
        orderBy: { column: 'updated_at', desc: true },
      });
    },

    get(id: string): Promise<Note | null> {
      return ctx.store.get('notes', id);
    },

    async create(input: NoteInput): Promise<{ id: string; changes: ChangeSet }> {
      const row: Note = { ...baseColumns(ctx), ...clean(input) };
      return { id: row.id, changes: await commit(ctx, [write('notes', row)]) };
    },

    async update(id: string, input: NoteInput): Promise<ChangeSet> {
      const row = await load(ctx, 'notes', id);
      const next = clean(input);
      const same = (Object.keys(next) as (keyof typeof next)[]).every((k) => row[k] === next[k]);
      if (same) return { entries: [] };
      return commit(ctx, [write('notes', touched(ctx, row, next))]);
    },

    remove(id: string): Promise<ChangeSet> {
      return softDelete(ctx, 'notes', [id]);
    },
  };
}

export type NoteRepository = ReturnType<typeof createNoteRepository>;
