import { testContext } from '@/data/testing/context';
import { createInboxRepository } from '@/features/inbox/repository';

import { UNDO_STACK_SIZE, useUndoStore } from './undoStore';

describe('undo store', () => {
  beforeEach(() => useUndoStore.setState({ stack: [], visible: null }));

  it('keeps the last 10 actions and shows the newest', () => {
    for (let i = 0; i < 12; i++) {
      useUndoStore
        .getState()
        .push(`Aktion ${i}`, { entries: [{ table: 'areas', id: `a${i}`, before: null }] });
    }
    const { stack, visible } = useUndoStore.getState();
    expect(stack).toHaveLength(UNDO_STACK_SIZE);
    expect(visible?.label).toBe('Aktion 11');
    expect(stack[9]?.label).toBe('Aktion 2');
  });

  it('ignores empty change sets', () => {
    useUndoStore.getState().push('Nichts', { entries: [] });
    expect(useUndoStore.getState().stack).toHaveLength(0);
  });

  it('undoes a delete and removes the entry', async () => {
    const { ctx, advance } = testContext();
    const inbox = createInboxRepository(ctx);
    const added = await inbox.add('Idee', 'app');
    advance(1000);
    useUndoStore.getState().push('Gelöscht', await inbox.remove(added?.id ?? ''));
    expect(await inbox.listOpen()).toHaveLength(0);
    advance(1000);
    await useUndoStore.getState().undo(ctx);
    expect((await inbox.listOpen()).map((i) => i.text)).toEqual(['Idee']);
    expect(useUndoStore.getState().stack).toHaveLength(0);
    expect(useUndoStore.getState().visible).toBeNull();
  });

  it('runs an external revert (e.g. EventKit) before undoing the app rows', async () => {
    const { ctx } = testContext();
    const calls: string[] = [];
    useUndoStore.getState().push('iCloud-Termin geändert', { entries: [] }, async () => {
      calls.push('revert');
    });
    expect(useUndoStore.getState().stack).toHaveLength(1);
    await useUndoStore.getState().undo(ctx);
    expect(calls).toEqual(['revert']);
    expect(useUndoStore.getState().stack).toHaveLength(0);
  });
});
