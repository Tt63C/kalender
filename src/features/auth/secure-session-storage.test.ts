import { randomBytes } from 'node:crypto';

import { SecureSessionStorage, type KeyValueStore, type SecretStore } from './secure-session-storage';

function memoryStores() {
  const data = new Map<string, string>();
  const secrets = new Map<string, string>();
  const kv: KeyValueStore = {
    getItem: async (k) => data.get(k) ?? null,
    setItem: async (k, v) => void data.set(k, v),
    removeItem: async (k) => void data.delete(k),
  };
  const secretStore: SecretStore = {
    getItemAsync: async (k) => secrets.get(k) ?? null,
    setItemAsync: async (k, v) => void secrets.set(k, v),
    deleteItemAsync: async (k) => void secrets.delete(k),
  };
  return { data, secrets, kv, secretStore };
}

function createStorage() {
  const stores = memoryStores();
  const storage = new SecureSessionStorage({
    data: stores.kv,
    secrets: stores.secretStore,
    randomBytes: (n) => new Uint8Array(randomBytes(n)),
  });
  return { storage, ...stores };
}

const SESSION = JSON.stringify({ access_token: 'a'.repeat(3000), user: { email: 'ich@example.de' } });

describe('SecureSessionStorage', () => {
  it('round-trips large values', async () => {
    const { storage } = createStorage();
    await storage.setItem('sb-auth', SESSION);
    await expect(storage.getItem('sb-auth')).resolves.toBe(SESSION);
  });

  it('never stores plaintext in the data store', async () => {
    const { storage, data } = createStorage();
    await storage.setItem('sb-auth', SESSION);
    expect(data.get('sb-auth')).not.toContain('ich@example.de');
    expect(data.get('sb-auth')).toMatch(/^[0-9a-f]+$/);
  });

  it('keeps only a 256-bit key in the secret store', async () => {
    const { storage, secrets } = createStorage();
    await storage.setItem('sb-auth', SESSION);
    expect(secrets.get('sb-auth')).toMatch(/^[0-9a-f]{64}$/);
  });

  it('uses a new key for every write', async () => {
    const { storage, secrets } = createStorage();
    await storage.setItem('sb-auth', SESSION);
    const firstKey = secrets.get('sb-auth');
    await storage.setItem('sb-auth', SESSION);
    expect(secrets.get('sb-auth')).not.toBe(firstKey);
  });

  it('returns null for unknown keys', async () => {
    const { storage } = createStorage();
    await expect(storage.getItem('missing')).resolves.toBeNull();
  });

  it('drops ciphertext whose key is gone', async () => {
    const { storage, data, secrets } = createStorage();
    await storage.setItem('sb-auth', SESSION);
    secrets.clear();
    await expect(storage.getItem('sb-auth')).resolves.toBeNull();
    expect(data.has('sb-auth')).toBe(false);
  });

  it('removes both parts', async () => {
    const { storage, data, secrets } = createStorage();
    await storage.setItem('sb-auth', SESSION);
    await storage.removeItem('sb-auth');
    expect(data.size).toBe(0);
    expect(secrets.size).toBe(0);
  });
});
