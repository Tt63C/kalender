// supabase-js needs a complete URL implementation, which React Native does not ship.
import 'react-native-url-polyfill/auto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SupportedStorage } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';

import { AppSessionStorage } from '@/features/auth/session-storage';

/** iOS: session in the app sandbox, survives re-installs (see session-storage.ts). */
export const authStorage: SupportedStorage | undefined = new AppSessionStorage({
  data: AsyncStorage,
  legacySecrets: SecureStore,
});

export const isNative = true;
