import { screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';

import { createRepositories } from '@/data/repositories';
import { testContext } from '@/data/testing/context';
import { renderWithRepos } from '@/data/testing/renderWithRepos';

import { QuickCapture } from './QuickCapture';

jest.mock('expo-crypto', () => ({ randomUUID: () => '00000000-0000-4000-8000-000000000999' }));
// lucide ships ESM only; the screen logic does not depend on the drawings.
jest.mock(
  '@/shared/ui/icons',
  () => new Proxy({}, { get: (_t, name) => (name === '__esModule' ? false : () => null) }),
);
jest.mock('expo-router', () => ({
  router: { canGoBack: jest.fn(() => false), back: jest.fn(), replace: jest.fn() },
}));

describe('QuickCapture', () => {
  it('saves the shortcut text once into the inbox and closes itself', async () => {
    jest.useFakeTimers();
    const repos = createRepositories(testContext().ctx);
    await renderWithRepos(repos, <QuickCapture text="Mikro bestellen" />);
    expect(await screen.findByText('In der Inbox')).toBeTruthy();
    const items = await repos.inbox.listOpen();
    expect(items.map((i) => [i.text, i.source])).toEqual([['Mikro bestellen', 'shortcut']]);
    jest.advanceTimersByTime(1500);
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/'));
    jest.useRealTimers();
  });
});
