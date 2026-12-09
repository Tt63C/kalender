import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { RepositoryContext } from '@/data/context';
import { createRepositories } from '@/data/repositories';
import { testContext } from '@/data/testing/context';

import { AreaLists } from './AreaLists';
import { taskListId } from './repository';

jest.mock('expo-crypto', () => ({ randomUUID: () => '00000000-0000-4000-8000-000000000999' }));
// lucide ships ESM only; the list logic does not depend on the drawings.
jest.mock(
  '@/shared/ui/icons',
  () => new Proxy({}, { get: (_t, name) => (name === '__esModule' ? false : () => null) }),
);
// Dragging is covered by dragOrder.test.ts; here the handle only has to render.
jest.mock('react-native-gesture-handler', () => ({
  GestureDetector: ({ children }: { children: unknown }) => children,
  usePanGesture: () => ({}),
}));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

const AREA = '3f0e8a52-6b8e-4f43-9a3a-6f2a9a0c1d12';

describe('AreaLists', () => {
  it('creates the task list, adds and ticks off an item', async () => {
    const { ctx } = testContext(new Date().toISOString());
    const repos = createRepositories(ctx);
    await render(
      <RepositoryContext.Provider value={repos}>
        <AreaLists areaId={AREA} color="#7C9CFF" />
      </RepositoryContext.Provider>,
    );
    const input = await screen.findByLabelText('Punkt zu Aufgaben hinzufügen');
    await fireEvent.changeText(input, 'Akkus laden');
    await fireEvent(input, 'submitEditing');
    const check = await screen.findByRole('checkbox', { name: 'Akkus laden' });
    await fireEvent.press(check);
    await waitFor(async () => {
      const items = await repos.lists.items(taskListId(ctx.store.userId, AREA));
      expect(items.map((i) => [i.text, i.done])).toEqual([['Akkus laden', true]]);
    });
    expect(await screen.findByText('Erledigt (1)')).toBeTruthy();
  });
});
