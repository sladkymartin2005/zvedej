import { beforeEach, describe, expect, jest, test } from '@jest/globals';

/** Přihlášení v mobilní aplikaci leží v systémové klíčence, ne v běžném úložišti aplikace. */
const mockPlain = new Map<string, string>();
const mockSecure = new Map<string, string>();
const mockFail = { set: false, get: false };
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: async (k: string) => mockPlain.get(k) ?? null,
    setItem: async (k: string, v: string) => void mockPlain.set(k, v),
    removeItem: async (k: string) => void mockPlain.delete(k),
  },
}));
jest.mock('expo-secure-store', () => ({
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 1,
  getItemAsync: async (k: string) => {
    if (mockFail.get) throw new Error('keystore');
    return mockSecure.get(k) ?? null;
  },
  setItemAsync: async (k: string, v: string) => {
    if (mockFail.set) throw new Error('too large');
    mockSecure.set(k, v);
  },
  deleteItemAsync: async (k: string) => void mockSecure.delete(k),
}));

const KEY = 'sb-test-auth-token';
/** každé zavolání = nové spuštění aplikace */
const start = () => {
  jest.resetModules();
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('../src/lib/authStorage').authStorage as typeof import('../src/lib/authStorage').authStorage;
};

describe('Uložení přihlášení v telefonu', () => {
  beforeEach(() => {
    mockPlain.clear();
    mockSecure.clear();
    Object.assign(mockFail, { set: false, get: false });
  });

  test('přihlášení přežije restart a v běžném úložišti není', async () => {
    await start().setItem(KEY, 'tajne');
    expect(await start().getItem(KEY)).toBe('tajne');
    expect([...mockPlain.values()]).not.toContain('tajne');
  });

  test('odhlášení ho smaže i z klíčenky', async () => {
    const s = start();
    await s.setItem(KEY, 'tajne');
    await s.removeItem(KEY);
    expect(await s.getItem(KEY)).toBeNull();
    expect(mockSecure.has(KEY)).toBe(false);
  });

  test('po odinstalování a nové instalaci nikdo přihlášený není (klíčenka iPhonu odinstalování přežije)', async () => {
    await start().setItem(KEY, 'tajne');
    mockPlain.clear();
    expect(await start().getItem(KEY)).toBeNull();
    expect(mockSecure.has(KEY)).toBe(false);
  });

  test('když klíčenka selže, aplikace běží dál', async () => {
    mockFail.set = true;
    const s = start();
    await s.setItem(KEY, 'tajne');
    expect(await s.getItem(KEY)).toBe('tajne');
    mockFail.get = true;
    expect(await start().getItem(KEY)).toBeNull();
  });
});
