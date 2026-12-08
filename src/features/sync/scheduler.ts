/**
 * When to sync (PROMPT.md §6): app start, app to foreground, 2 s after a local change (debounced),
 * every 5 min in the foreground, network back. Failures retry with exponential backoff.
 * Only one run at a time; a request during a run schedules one more run afterwards.
 */
import { SyncAbortedError, type SyncReport } from './engine';
import type { SyncState } from './statusStore';

export const LOCAL_CHANGE_DELAY_MS = 2_000;
export const FOREGROUND_INTERVAL_MS = 5 * 60_000;
const BACKOFF_BASE_MS = 5_000;
const BACKOFF_MAX_MS = 5 * 60_000;

export function backoffDelay(failures: number): number {
  return Math.min(BACKOFF_BASE_MS * 2 ** Math.max(0, failures - 1), BACKOFF_MAX_MS);
}

type Deps = {
  run: (signal: AbortSignal) => Promise<SyncReport>;
  countDirty: () => Promise<number>;
  update: (patch: Partial<SyncState>) => void;
  onReport?: (report: SyncReport) => void;
  now?: () => Date;
};

export class SyncScheduler {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private dueAt = Infinity;
  private debounced = false;
  private interval: ReturnType<typeof setInterval> | null = null;
  private running: Promise<void> | null = null;
  private again = false;
  private retryDelay: number | null = null;
  private failures = 0;
  private online = true;
  private stopped = false;
  private controller: AbortController | null = null;

  constructor(private readonly deps: Deps) {}

  private now(): Date {
    return this.deps.now?.() ?? new Date();
  }

  /**
   * Schedules a run in `delayMs`. An earlier pending run is kept; with `debounce` a pending
   * debounced run is pushed back instead (several quick edits → one push).
   */
  request(delayMs = 0, debounce = false): void {
    if (this.stopped || !this.online) return;
    if (this.running !== null) {
      this.again = true;
      return;
    }
    const at = Date.now() + delayMs;
    if (this.timer !== null && at >= this.dueAt && !(debounce && this.debounced)) return;
    if (this.timer !== null) clearTimeout(this.timer);
    this.dueAt = at;
    this.debounced = debounce;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.dueAt = Infinity;
      void this.execute();
    }, delayMs);
  }

  /** A local change: refresh the pending count now, push after the debounce. */
  localChange(): void {
    void this.refreshPending();
    this.request(LOCAL_CHANGE_DELAY_MS, true);
  }

  setOnline(online: boolean): void {
    const wasOffline = !this.online;
    this.online = online;
    this.deps.update({ online });
    if (!online) {
      this.clearTimer();
      return;
    }
    if (wasOffline) {
      this.failures = 0;
      this.request();
    }
  }

  setForeground(active: boolean): void {
    if (this.interval !== null) clearInterval(this.interval);
    this.interval = null;
    if (!active || this.stopped) return;
    this.request();
    this.interval = setInterval(() => this.request(), FOREGROUND_INTERVAL_MS);
  }

  stop(): void {
    this.stopped = true;
    this.clearTimer();
    if (this.interval !== null) clearInterval(this.interval);
    this.interval = null;
    this.controller?.abort();
  }

  /** Resolves when the current run (if any) has finished – for tests. */
  async idle(): Promise<void> {
    while (this.running !== null) await this.running;
  }

  private clearTimer(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
    this.dueAt = Infinity;
  }

  private async refreshPending(): Promise<void> {
    try {
      this.deps.update({ pending: await this.deps.countDirty() });
    } catch (e) {
      console.warn('[sync] counting pending changes failed', e);
    }
  }

  private async execute(): Promise<void> {
    if (this.stopped || this.running !== null) return;
    this.running = this.runOnce();
    try {
      await this.running;
    } finally {
      this.running = null;
    }
    const retry = this.retryDelay;
    const again = this.again;
    this.retryDelay = null;
    this.again = false;
    // After a failure wait for the backoff, even if changes arrived meanwhile.
    if (retry !== null) this.request(retry);
    else if (again) this.request();
  }

  private async runOnce(): Promise<void> {
    this.controller = new AbortController();
    this.deps.update({ running: true, nextRetryAt: null });
    try {
      const report = await this.deps.run(this.controller.signal);
      this.failures = 0;
      this.deps.update({
        running: false,
        lastError: null,
        lastSuccessAt: this.now().toISOString(),
        lastReport: {
          pushed: report.pushed,
          pulled: report.pulled,
          rejected: report.rejected,
          invalid: report.invalid,
        },
      });
      this.deps.onReport?.(report);
    } catch (e) {
      if (e instanceof SyncAbortedError) {
        this.deps.update({ running: false });
      } else {
        this.failures += 1;
        const delay = backoffDelay(this.failures);
        this.deps.update({
          running: false,
          lastError: e instanceof Error ? e.message : String(e),
          nextRetryAt: new Date(this.now().getTime() + delay).toISOString(),
        });
        this.retryDelay = delay;
      }
    } finally {
      this.controller = null;
      await this.refreshPending();
    }
  }
}
