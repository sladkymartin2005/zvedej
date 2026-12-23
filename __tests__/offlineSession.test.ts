import { afterAll, beforeEach, describe, expect, jest, test } from '@jest/globals';

/**
 * Posilovna bez signálu: přihlášení vydrží hodinu, pak se obnovuje přes síť. Když síť není,
 * aplikace musí dál ukazovat tréninky přihlášeného, ne přihlašovací obrazovku.
 */
const mockStore = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: async (k: string) => mockStore.get(k) ?? null,
    setItem: async (k: string, v: string) => void mockStore.set(k, v),
    removeItem: async (k: string) => void mockStore.delete(k),
    getAllKeys: async () => [...mockStore.keys()],
    multiRemove: async (ks: string[]) => ks.forEach((k) => mockStore.delete(k)),
  },
}));
jest.mock('../src/lib/authStorage', () => ({ authStorage: jest.requireActual<typeof import('../src/lib/authStorage.web')>('../src/lib/authStorage.web').authStorage }));
jest.mock('../src/lib/config', () => ({
  SUPABASE_URL: 'https://test-projekt.supabase.co',
  SUPABASE_ANON_KEY: 'test',
  WEB_URL: 'https://example.test/',
  HAS_BACKEND: true,
}));

const KEY = 'sb-test-projekt-auth-token';
const session = (expiresIn: number) =>
  JSON.stringify({
    access_token: 'a.b.c',
    refresh_token: 'r',
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + expiresIn,
    user: { id: 'u1', email: 'test@example.test', is_anonymous: false, user_metadata: {} },
  });
const within = <T,>(p: Promise<T>, ms: number) =>
  Promise.race([p, new Promise<'pozdě'>((r) => setTimeout(() => r('pozdě'), ms))]);

const realFetch = globalThis.fetch;
const make = () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('../src/lib/api/supabase').createSupabaseBackend();
};

describe('Start aplikace bez signálu', () => {
  beforeEach(() => {
    mockStore.clear();
    globalThis.fetch = jest.fn(async () => {
      throw new TypeError('Network request failed');
    }) as unknown as typeof fetch;
  });
  afterAll(() => {
    globalThis.fetch = realFetch;
  });

  test('s prošlým přihlášením zůstane uživatel přihlášený a nečeká se na síť', async () => {
    mockStore.set(KEY, session(-7200));
    const api = make();
    expect(await within(api.getSession(), 1000)).toMatchObject({ userId: 'u1', isAnonymous: false });
  });

  test('nedostupný server přihlášení neruší', async () => {
    mockStore.set(KEY, session(-7200));
    jest.useFakeTimers();
    try {
      const api = make();
      const seen: unknown[] = [];
      const off = api.onAuthChange((s: { userId: string } | null) => seen.push(s?.userId ?? null));
      await jest.advanceTimersByTimeAsync(60000); // knihovna to zkouší 30 s, pak se vzdá
      off();
      expect(seen).not.toContain(null);
      expect(mockStore.has(KEY)).toBe(true);
    } finally {
      jest.useRealTimers();
    }
  });

  test('odhlášení funguje i bez signálu a uklidí data účtu', async () => {
    mockStore.set(KEY, session(1800));
    mockStore.set('zvedej:training:u1', '{}');
    mockStore.set('zvedej:settings:v1', '{}');
    const api = make();
    await api.signOut();
    expect(mockStore.has(KEY)).toBe(false);
    expect([...mockStore.keys()]).toEqual(['zvedej:settings:v1']);
  });

  test('bez uloženého přihlášení je uživatel nepřihlášený', async () => {
    expect(await make().getSession()).toBeNull();
  });
});
