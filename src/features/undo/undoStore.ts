/**
 * Undo (PROMPT.md §13.6): session stack of the last 10 actions. The newest one is offered in a
 * bar for 6 seconds ("Gelöscht · Rückgängig"); older ones stay undoable from the stack.
 */
import { create } from 'zustand';

import { undoChanges, type ChangeSet, type RepoContext } from '@/data/rows';

export const UNDO_STACK_SIZE = 10;
export const UNDO_BAR_MS = 6000;

export type UndoEntry = {
  id: number;
  label: string;
  changes: ChangeSet;
  /** Reverts a change outside the app database first (e.g. an iCloud event in EventKit). */
  revert: (() => Promise<void>) | null;
  at: number;
};

type UndoState = {
  stack: UndoEntry[];
  /** Entry currently shown in the bar, null when hidden. */
  visible: UndoEntry | null;
  push: (label: string, changes: ChangeSet, revert?: (() => Promise<void>) | null) => void;
  hideBar: () => void;
  /** Reverts the newest entry (or the given one) and removes it from the stack. */
  undo: (ctx: RepoContext, entryId?: number) => Promise<void>;
};

let nextId = 1;

export const useUndoStore = create<UndoState>()((set, get) => ({
  stack: [],
  visible: null,
  push: (label, changes, revert = null) => {
    if (changes.entries.length === 0 && revert === null) return;
    const entry: UndoEntry = { id: nextId++, label, changes, revert, at: Date.now() };
    set((s) => ({ stack: [entry, ...s.stack].slice(0, UNDO_STACK_SIZE), visible: entry }));
  },
  hideBar: () => set({ visible: null }),
  undo: async (ctx, entryId) => {
    const entry = entryId === undefined ? get().stack[0] : get().stack.find((e) => e.id === entryId);
    if (entry === undefined) return;
    set((s) => ({
      stack: s.stack.filter((e) => e.id !== entry.id),
      visible: s.visible?.id === entry.id ? null : s.visible,
    }));
    if (entry.revert !== null) await entry.revert();
    await undoChanges(ctx, entry.changes);
  },
}));
