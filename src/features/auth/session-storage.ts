/**
 * Session storage for supabase-js on iOS (docs/DECISIONS.md "Anmeldung übersteht Neuinstallation").
 *
 * The session lives in the app's own storage (AsyncStorage), like all other app data: iOS keeps it inside the
 * app sandbox, encrypts it at rest with the device passcode (Data Protection) and no other app can read it.
 * It survives re-installing the app with Sideloadly; Keychain entries did not, so a Keychain key forced a new
 * login after every build and every 7-day re-signing.
 *
 * Migration: Phase 0/1 stored the session AES-encrypted with its key in the Keychain ("LargeSecureStore").
 * Such a value is decrypted once, saved in plain form and its Keychain key deleted. Without the key (the case
 * after a re-install) it cannot be read and counts as signed out.
 */
import aesjs from 'aes-js';

export type KeyValueStore = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
};

/** Legacy Keychain access, only for the one-time migration. */
export type LegacySecretStore = {
  getItemAsync(key: string): Promise<string | null>;
  deleteItemAsync(key: string): Promise<void>;
};

/** The old format: hex ciphertext. A session in plain form is JSON and starts with "{". */
const LEGACY_CIPHERTEXT = /^[0-9a-f]+$/;

function decryptLegacy(encryptedHex: string, keyHex: string): string {
  const cipher = new aesjs.ModeOfOperation.ctr(aesjs.utils.hex.toBytes(keyHex), new aesjs.Counter(1));
  return aesjs.utils.utf8.fromBytes(cipher.decrypt(aesjs.utils.hex.toBytes(encryptedHex)));
}

export class AppSessionStorage {
  constructor(private readonly deps: { data: KeyValueStore; legacySecrets: LegacySecretStore }) {}

  async getItem(key: string): Promise<string | null> {
    const stored = await this.deps.data.getItem(key);
    if (stored === null || !LEGACY_CIPHERTEXT.test(stored)) return stored;

    const keyHex = await this.deps.legacySecrets.getItemAsync(key);
    if (keyHex === null) {
      await this.deps.data.removeItem(key);
      return null;
    }
    const session = decryptLegacy(stored, keyHex);
    await this.deps.data.setItem(key, session);
    await this.deps.legacySecrets.deleteItemAsync(key);
    return session;
  }

  setItem(key: string, value: string): Promise<void> {
    return this.deps.data.setItem(key, value);
  }

  async removeItem(key: string): Promise<void> {
    await this.deps.data.removeItem(key);
    await this.deps.legacySecrets.deleteItemAsync(key);
  }
}
