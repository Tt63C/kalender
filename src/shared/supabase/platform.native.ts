// supabase-js needs a complete URL implementation, which React Native does not ship.
import 'react-native-url-polyfill/auto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SupportedStorage } from '@supabase/supabase-js';
import { getRandomBytes } from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

import { SecureSessionStorage } from '@/features/auth/secure-session-storage';

/** iOS: session encrypted at rest, key in the Keychain. */
export const authStorage: SupportedStorage | undefined = new SecureSessionStorage({
  data: AsyncStorage,
  secrets: SecureStore,
  randomBytes: getRandomBytes,
});

export const isNative = true;
