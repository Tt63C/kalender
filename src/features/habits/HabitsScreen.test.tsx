import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { RepositoryContext } from '@/data/context';
import { createRepositories } from '@/data/repositories';
import { testContext } from '@/data/testing/context';
import { today } from '@/shared/utils/wallTime';

import { HabitsScreen } from './HabitsScreen';

jest.mock('expo-crypto', () => ({ randomUUID: () => '00000000-0000-4000-8000-000000000999' }));
// lucide ships ESM only; the screen logic does not depend on the drawings.
jest.mock(
  '@/shared/ui/icons',
  () => new Proxy({}, { get: (_t, name) => (name === '__esModule' ? false : () => null) }),
);
jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  useNavigation: () => ({ dispatch: jest.fn() }),
  Stack: { Screen: () => null },
}));

function newRepos() {
  return createRepositories(testContext(new Date().toISOString()).ctx);
}

async function renderScreen(repos = newRepos()) {
  await render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}
    >
      <RepositoryContext.Provider value={repos}>
        <HabitsScreen />
      </RepositoryContext.Provider>
    </SafeAreaProvider>,
  );
  return repos;
}

describe('HabitsScreen', () => {
  it('shows the empty state without habits', async () => {
    await renderScreen();
    expect(await screen.findByText('Noch keine Habits')).toBeTruthy();
  });

  it('ticks a habit off for today and shows the streak', async () => {
    const repos = newRepos();
    await repos.habits.create({
      title: 'Lesen',
      icon: 'book-open',
      color: '#7C9CFF',
      area_id: null,
      schedule_type: 'daily',
      weekdays: [],
      target_per_week: null,
      streak_mode: 'strict',
      freezes_per_week: 1,
      reminder_time: null,
    });
    await renderScreen(repos);
    const check = await screen.findByRole('checkbox', { name: 'Lesen' });
    expect(screen.getByText('0 Tage · 0/7 diese Woche')).toBeTruthy();
    await fireEvent.press(check);
    await waitFor(() => expect(screen.getByText(/^1 Tag · 1\/7/)).toBeTruthy());
    const logs = await repos.habits.listLogs(today());
    expect(logs.map((l) => l.status)).toEqual(['done']);
  });
});
