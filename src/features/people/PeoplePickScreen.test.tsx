import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { createRepositories } from '@/data/repositories';
import { testContext } from '@/data/testing/context';
import { renderWithRepos } from '@/data/testing/renderWithRepos';

import { PeoplePickScreen } from './PeoplePickScreen';

jest.mock('expo-crypto', () => ({ randomUUID: () => '00000000-0000-4000-8000-000000000999' }));
// lucide ships ESM only; the screen logic does not depend on the drawings.
jest.mock(
  '@/shared/ui/icons',
  () => new Proxy({}, { get: (_t, name) => (name === '__esModule' ? false : () => null) }),
);
jest.mock('./contacts', () => ({
  contactsAvailable: false,
  pickContact: jest.fn(),
  ContactsDeniedError: Error,
}));
jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn() },
  Stack: { Screen: () => null },
}));

describe('PeoplePickScreen', () => {
  it('links an existing person and creates a new one by name', async () => {
    const repos = createRepositories(testContext().ctx);
    await repos.people.create({ name: 'Anna', emails: [], phones: [], role: 'Regie', notes: null });
    const target = { type: 'event' as const, ref: 'e1' };
    await renderWithRepos(repos, <PeoplePickScreen target={target} />);
    await fireEvent.press(await screen.findByText('Anna'));
    await waitFor(async () =>
      expect((await repos.people.forTarget(target)).map((p) => p.name)).toEqual(['Anna']),
    );
    await fireEvent.changeText(screen.getByLabelText('Suchen oder neuen Namen eingeben'), 'Ben');
    await fireEvent.press(await screen.findByText('„Ben“ neu anlegen'));
    await waitFor(async () =>
      expect((await repos.people.forTarget(target)).map((p) => p.name)).toEqual(['Anna', 'Ben']),
    );
  });
});
