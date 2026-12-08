/**
 * Web: no sync engine – the PWA reads and writes Supabase directly (PROMPT.md §4); the status store
 * stays disabled. iOS: useSyncEngine.native.ts.
 */
export function useSyncEngine(_userId: string): void {}
