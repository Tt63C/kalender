import type { SupportedStorage } from '@supabase/supabase-js';

/**
 * Web (PWA): `undefined` lets supabase-js use its built-in browser localStorage persistence.
 * The iOS implementation lives in platform.native.ts.
 */
export const authStorage: SupportedStorage | undefined = undefined;

export const isNative = false;
