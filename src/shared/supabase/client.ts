import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { supabaseConfig } from '@/shared/env';

import { authStorage } from './platform';

/**
 * The single Supabase client, or `null` when the app was built without Supabase configuration
 * (the root layout then shows setup instructions instead of crashing).
 */
export const supabase: SupabaseClient | null = supabaseConfig.ok
  ? createClient(supabaseConfig.url, supabaseConfig.publishableKey, {
      auth: {
        storage: authStorage,
        persistSession: true,
        autoRefreshToken: true,
        // OTP codes only, no magic links → no URL handling (and no Associated Domains).
        detectSessionInUrl: false,
      },
    })
  : null;
