/**
 * Public runtime configuration. Expo inlines EXPO_PUBLIC_* variables at build time, so they must be
 * referenced literally (no dynamic process.env access). Values come from .env (see .env.example).
 * Only public values belong here – the publishable key is safe to ship; row level security protects data.
 */

export type SupabaseConfig =
  { ok: true; url: string; publishableKey: string } | { ok: false; missing: string[] };

export function readSupabaseConfig(
  url: string | undefined,
  publishableKey: string | undefined,
): SupabaseConfig {
  const missing: string[] = [];
  const cleanUrl = url?.trim() ?? '';
  const cleanKey = publishableKey?.trim() ?? '';
  if (!/^https:\/\/\S+$/.test(cleanUrl)) missing.push('EXPO_PUBLIC_SUPABASE_URL');
  if (cleanKey === '') missing.push('EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY');
  if (missing.length > 0) return { ok: false, missing };
  return { ok: true, url: cleanUrl.replace(/\/+$/, ''), publishableKey: cleanKey };
}

export const supabaseConfig = readSupabaseConfig(
  process.env.EXPO_PUBLIC_SUPABASE_URL,
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
);
