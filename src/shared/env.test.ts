import { readSupabaseConfig } from './env';

describe('readSupabaseConfig', () => {
  it('accepts a complete configuration and trims trailing slashes', () => {
    expect(readSupabaseConfig(' https://abc.supabase.co/ ', ' sb_publishable_x ')).toEqual({
      ok: true,
      url: 'https://abc.supabase.co',
      publishableKey: 'sb_publishable_x',
    });
  });

  it('reports missing values', () => {
    expect(readSupabaseConfig(undefined, '')).toEqual({
      ok: false,
      missing: ['EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY'],
    });
  });

  it('rejects non-https URLs', () => {
    expect(readSupabaseConfig('http://abc.supabase.co', 'key')).toEqual({
      ok: false,
      missing: ['EXPO_PUBLIC_SUPABASE_URL'],
    });
  });
});
