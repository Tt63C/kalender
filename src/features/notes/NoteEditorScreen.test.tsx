import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { createRepositories } from '@/data/repositories';
import { testContext } from '@/data/testing/context';
import { renderWithRepos } from '@/data/testing/renderWithRepos';

import { NoteEditorScreen } from './NoteEditorScreen';

// Attachments have their own test; their native file modules are not loaded here.
jest.mock('@/features/attachments/AttachmentsCard', () => ({ AttachmentsCard: () => null }));
jest.mock('expo-crypto', () => ({ randomUUID: () => '00000000-0000-4000-8000-000000000999' }));
// lucide ships ESM only; the editor logic does not depend on the drawings.
jest.mock(
  '@/shared/ui/icons',
  () => new Proxy({}, { get: (_t, name) => (name === '__esModule' ? false : () => null) }),
);
jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn() },
  Stack: { Screen: () => null },
}));

describe('NoteEditorScreen', () => {
  it('creates the note on the first save and keeps saving into it', async () => {
    const repos = createRepositories(testContext().ctx);
    await renderWithRepos(
      repos,
      <NoteEditorScreen noteId={undefined} target={{ type: 'event', ref: 'e1' }} />,
    );
    await fireEvent.changeText(screen.getByLabelText('Text der Notiz'), '- [ ] Licht');
    await waitFor(async () => expect(await repos.notes.list()).toHaveLength(1), { timeout: 3000 });
    await fireEvent.changeText(screen.getByLabelText('Titel'), 'Drehtag');
    await waitFor(
      async () =>
        expect((await repos.notes.list())[0]).toMatchObject({
          title: 'Drehtag',
          body_md: '- [ ] Licht',
          target_type: 'event',
          target_ref: 'e1',
        }),
      { timeout: 3000 },
    );
    expect(await repos.notes.list()).toHaveLength(1);
  });

  it('does not create empty notes', async () => {
    const repos = createRepositories(testContext().ctx);
    const view = await renderWithRepos(repos, <NoteEditorScreen noteId={undefined} />);
    await fireEvent.changeText(screen.getByLabelText('Titel'), '   ');
    await new Promise((r) => setTimeout(r, 900));
    await view.unmount();
    expect(await repos.notes.list()).toEqual([]);
  });
});
