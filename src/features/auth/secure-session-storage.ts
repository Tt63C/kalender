/**
 * Encrypted session storage for supabase-js on iOS, following Supabase's Expo guide
 * ("LargeSecureStore"): the Keychain (SecureStore) is size-limited, so the session is
 * AES-256-CTR encrypted, the ciphertext goes to AsyncStorage and only the key to the Keychain.
 * A fresh key is generated for every write, so a key/counter pair is never reused.
 * https://supabase.com/docs/guides/getting-started/tutorials/with-expo-react-native
 */
import aesjs from 'aes-js';

export type KeyValueStore = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
};

export type SecretStore = {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
};

export type SecureSessionStorageDeps = {
  secrets: SecretStore;
  data: KeyValueStore;
  randomBytes: (length: number) => Uint8Array;
};

const KEY_BYTES = 32; // AES-256

export class SecureSessionStorage {
  constructor(private readonly deps: SecureSessionStorageDeps) {}

  async getItem(key: string): Promise<string | null> {
    const encryptedHex = await this.deps.data.getItem(key);
    if (encryptedHex === null) return null;
    const keyHex = await this.deps.secrets.getItemAsync(key);
    if (keyHex === null) {
      // Ciphertext without key (e.g. Keychain reset): unusable, treat as signed out.
      await this.deps.data.removeItem(key);
      return null;
    }
    const cipher = new aesjs.ModeOfOperation.ctr(aesjs.utils.hex.toBytes(keyHex), new aesjs.Counter(1));
    return aesjs.utils.utf8.fromBytes(cipher.decrypt(aesjs.utils.hex.toBytes(encryptedHex)));
  }

  async setItem(key: string, value: string): Promise<void> {
    const encryptionKey = this.deps.randomBytes(KEY_BYTES);
    const cipher = new aesjs.ModeOfOperation.ctr(encryptionKey, new aesjs.Counter(1));
    const encrypted = cipher.encrypt(aesjs.utils.utf8.toBytes(value));
    await this.deps.secrets.setItemAsync(key, aesjs.utils.hex.fromBytes(encryptionKey));
    await this.deps.data.setItem(key, aesjs.utils.hex.fromBytes(encrypted));
  }

  async removeItem(key: string): Promise<void> {
    await this.deps.data.removeItem(key);
    await this.deps.secrets.deleteItemAsync(key);
  }
}
