import type { SyncReport } from './engine';
import { backoffDelay, FOREGROUND_INTERVAL_MS, LOCAL_CHANGE_DELAY_MS, SyncScheduler } from './scheduler';
import type { SyncState } from './statusStore';

function emptyReport(): SyncReport {
  return { pushed: 0, pulled: 0, rejected: [], invalid: [], changedTables: new Set(), fullResync: [] };
}

function setup(run: jest.Mock = jest.fn(async () => emptyReport())) {
  const state: Partial<SyncState> = {};
  const scheduler = new SyncScheduler({
    run,
    countDirty: async () => 0,
    update: (patch) => Object.assign(state, patch),
  });
  return { scheduler, run, state };
}

/** Advances fake time; zero-delay timers created at the end of the range run in the follow-up steps. */
async function flush(scheduler: SyncScheduler, ms = 0) {
  await jest.advanceTimersByTimeAsync(ms);
  for (let i = 0; i < 3; i += 1) {
    await scheduler.idle();
    await jest.advanceTimersByTimeAsync(1);
  }
  await scheduler.idle();
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('sync scheduler', () => {
  it('debounces local changes by 2 s', async () => {
    const { scheduler, run } = setup();
    scheduler.localChange();
    await flush(scheduler, LOCAL_CHANGE_DELAY_MS / 2);
    scheduler.localChange();
    await flush(scheduler, LOCAL_CHANGE_DELAY_MS - 100);
    expect(run).not.toHaveBeenCalled();
    await flush(scheduler, 200);
    expect(run).toHaveBeenCalledTimes(1);
    scheduler.stop();
  });

  it('syncs on foreground and every 5 minutes, not in the background', async () => {
    const { scheduler, run } = setup();
    scheduler.setForeground(true);
    await flush(scheduler);
    expect(run).toHaveBeenCalledTimes(1);
    await flush(scheduler, FOREGROUND_INTERVAL_MS);
    expect(run).toHaveBeenCalledTimes(2);
    scheduler.setForeground(false);
    await flush(scheduler, FOREGROUND_INTERVAL_MS * 3);
    expect(run).toHaveBeenCalledTimes(2);
    scheduler.stop();
  });

  it('waits while offline and syncs when the network is back', async () => {
    const { scheduler, run, state } = setup();
    scheduler.setOnline(false);
    scheduler.localChange();
    await flush(scheduler, 60_000);
    expect(run).not.toHaveBeenCalled();
    expect(state.online).toBe(false);
    scheduler.setOnline(true);
    await flush(scheduler);
    expect(run).toHaveBeenCalledTimes(1);
    scheduler.stop();
  });

  it('retries failures with exponential backoff and reports the error', async () => {
    const run = jest
      .fn()
      .mockRejectedValueOnce(new Error('Network request failed'))
      .mockResolvedValue(emptyReport());
    const { scheduler, state } = setup(run);
    scheduler.request();
    await flush(scheduler);
    expect(state.lastError).toBe('Network request failed');
    expect(state.nextRetryAt).not.toBeNull();
    await flush(scheduler, backoffDelay(1));
    expect(run).toHaveBeenCalledTimes(2);
    expect(state.lastError).toBeNull();
    expect(state.lastSuccessAt).not.toBeNull();
    scheduler.stop();
  });

  it('runs once more when a change arrives during a run', async () => {
    const releases: (() => void)[] = [];
    const run = jest.fn(
      () =>
        new Promise<SyncReport>((resolve) => {
          releases.push(() => resolve(emptyReport()));
        }),
    );
    const { scheduler } = setup(run);
    scheduler.request();
    await jest.advanceTimersByTimeAsync(0);
    expect(run).toHaveBeenCalledTimes(1);
    scheduler.request();
    scheduler.request();
    releases[0]!();
    for (let i = 0; i < 5; i += 1) await jest.advanceTimersByTimeAsync(1);
    expect(run).toHaveBeenCalledTimes(2);
    releases[1]!();
    await flush(scheduler);
    expect(run).toHaveBeenCalledTimes(2);
    scheduler.stop();
  });

  it('caps the backoff at 5 minutes', () => {
    expect(backoffDelay(1)).toBe(5_000);
    expect(backoffDelay(3)).toBe(20_000);
    expect(backoffDelay(20)).toBe(5 * 60_000);
  });
});
