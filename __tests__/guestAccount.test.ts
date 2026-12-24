import { afterAll, beforeEach, describe, expect, jest, test } from '@jest/globals';

/** Bez registrace už se začít nedá. Dosavadní host si založí účet a po potvrzení e-mailu v něm má svoje tréninky. */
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

const ME = '11111111-1111-4111-8111-111111111111';
const realFetch = globalThis.fetch;
const session = (guest: boolean) => ({
  access_token: 'a.b.c',
  refresh_token: 'r',
  token_type: 'bearer',
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  user: { id: ME, email: guest ? null : 'jana@example.test', is_anonymous: guest, user_metadata: guest ? {} : { needs_password: true } },
});

/** server po obnovení přihlášení odpoví, jestli už je e-mail potvrzený */
const make = (confirmed: boolean) => {
  mockStore.clear();
  mockStore.set('sb-test-projekt-auth-token', JSON.stringify(session(true)));
  globalThis.fetch = (async () =>
    new Response(JSON.stringify(session(!confirmed)), { status: 200, headers: { 'content-type': 'application/json' } })) as typeof fetch;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('../src/lib/api/supabase').createSupabaseBackend();
};

describe('Dosavadní host', () => {
  beforeEach(() => {
    jest.resetModules();
  });
  afterAll(() => {
    globalThis.fetch = realFetch;
  });

  test('po potvrzení e-mailu má účet se stejným id, takže i svoje tréninky', async () => {
    const api = make(true);
    await expect(api.guestConfirmed()).resolves.toBe(true);
    await expect(api.getSession()).resolves.toMatchObject({ userId: ME, isAnonymous: false, needsPassword: true });
  });
  test('dokud e-mail nepotvrdí, zůstává hostem', async () => {
    const api = make(false);
    await expect(api.guestConfirmed()).resolves.toBe(false);
    await expect(api.getSession()).resolves.toMatchObject({ userId: ME, isAnonymous: true });
  });
  test('nový host vzniknout nemůže', () => {
    expect(make(true).signInGuest).toBeUndefined();
  });
});
