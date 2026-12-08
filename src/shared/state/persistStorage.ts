import AsyncStorage from '@react-native-async-storage/async-storage';
import { createJSONStorage } from 'zustand/middleware';

/** Device-local persistence for UI state (iOS: AsyncStorage, web: localStorage via the same API). */
export const uiStateStorage = createJSONStorage(() => AsyncStorage);
