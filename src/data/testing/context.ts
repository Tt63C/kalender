import type { RepoContext } from '../rows';

import { MemoryStore } from './memoryStore';

export const TEST_USER = '9b2f6c1e-2d4a-4c7e-8f10-1a2b3c4d5e6f';

/** Repository context with a memory store, a controllable clock and sequential valid UUIDs. */
export function testContext(start = '2026-12-08T10:00:00.000Z') {
  let now = new Date(start);
  let counter = 0;
  const store = new MemoryStore(TEST_USER);
  const ctx: RepoContext = {
    store,
    now: () => now,
    newId: () => {
      counter += 1;
      return `00000000-0000-4000-8000-${String(counter).padStart(12, '0')}`;
    },
  };
  return {
    ctx,
    store,
    /** Moves the clock forward. */
    advance(ms: number) {
      now = new Date(now.getTime() + ms);
    },
  };
}
