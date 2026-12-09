import { randomBytes } from 'node:crypto';

import aesjs from 'aes-js';

import { AppSessionStorage, type KeyValueStore, type LegacySecretStore } from './session-storage';

function createStorage() {
  const data = new Map<string, string>();
  const secrets = new Map<string, string>();
  const kv: KeyValueStore = {
    getItem: async (k) => data.get(k) ?? null,
    setItem: async (k, v) => void data.set(k, v),
    removeItem: async (k) => void data.delete(k),
  };
  const legacySecrets: LegacySecretStore = {
    getItemAsync: async (k) => secrets.get(k) ?? null,
    deleteItemAsync: async (k) => void secrets.delete(k),
  };
  return { storage: new AppSessionStorage({ data: kv, legacySecrets }), data, secrets };
}

const SESSION = JSON.stringify({ access_token: 'a'.repeat(3000), refresh_token: 'r', user: { id: 'u1' } });

/** Writes a session the way Phase 0/1 did (AES-256-CTR, key in the Keychain). */
function writeLegacy(data: Map<string, string>, secrets: Map<string, string>, key: string, value: string) {
  const encryptionKey = new Uint8Array(randomBytes(32));
  const cipher = new aesjs.ModeOfOperation.ctr(encryptionKey, new aesjs.Counter(1));
  data.set(key, aesjs.utils.hex.fromBytes(cipher.encrypt(aesjs.utils.utf8.toBytes(value))));
  secrets.set(key, aesjs.utils.hex.fromBytes(encryptionKey));
}

describe('AppSessionStorage', () => {
  it('round-trips large sessions in the app storage', async () => {
    const { storage, data } = createStorage();
    await storage.setItem('sb-auth', SESSION);
    await expect(storage.getItem('sb-auth')).resolves.toBe(SESSION);
    expect(data.get('sb-auth')).toBe(SESSION);
  });

  it('keeps the session when the Keychain is emptied (re-install with Sideloadly)', async () => {
    const { storage, secrets } = createStorage();
    await storage.setItem('sb-auth', SESSION);
    secrets.clear();
    await expect(storage.getItem('sb-auth')).resolves.toBe(SESSION);
  });

  it('migrates an old encrypted session once and deletes its Keychain key', async () => {
    const { storage, data, secrets } = createStorage();
    writeLegacy(data, secrets, 'sb-auth', SESSION);
    await expect(storage.getItem('sb-auth')).resolves.toBe(SESSION);
    expect(data.get('sb-auth')).toBe(SESSION);
    expect(secrets.has('sb-auth')).toBe(false);
    await expect(storage.getItem('sb-auth')).resolves.toBe(SESSION);
  });

  it('drops an old encrypted session whose Keychain key is gone', async () => {
    const { storage, data, secrets } = createStorage();
    writeLegacy(data, secrets, 'sb-auth', SESSION);
    secrets.clear();
    await expect(storage.getItem('sb-auth')).resolves.toBeNull();
    expect(data.has('sb-auth')).toBe(false);
  });

  it('returns null for unknown keys and removes leftovers on sign-out', async () => {
    const { storage, data, secrets } = createStorage();
    await expect(storage.getItem('missing')).resolves.toBeNull();
    writeLegacy(data, secrets, 'sb-auth', SESSION);
    await storage.removeItem('sb-auth');
    expect(data.size).toBe(0);
    expect(secrets.size).toBe(0);
  });
});
