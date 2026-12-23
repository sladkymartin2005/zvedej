import { afterAll, beforeEach, describe, expect, jest, test } from '@jest/globals';

/** Smazání účtu: nejdřív heslo, teprve potom se smí na cokoli sáhnout. */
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
const ME = '11111111-1111-4111-8111-111111111111';
const realFetch = globalThis.fetch;
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const session = (guest: boolean) => ({
  access_token: 'a.b.c',
  refresh_token: 'r',
  token_type: 'bearer',
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  user: { id: ME, email: guest ? null : 'jana@example.test', is_anonymous: guest, user_metadata: {} },
});

let calls: string[] = [];
let sent: unknown = null;

const make = (guest = false) => {
  mockStore.set(KEY, JSON.stringify(session(guest)));
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('../src/lib/api/supabase').createSupabaseBackend();
};

describe('Smazání účtu', () => {
  beforeEach(() => {
    calls = [];
    sent = null;
    mockStore.clear();
    globalThis.fetch = jest.fn(async (input: unknown, init?: { body?: string }) => {
      const url = new URL(String((input as Request).url ?? input));
      calls.push(url.pathname);
      if (url.pathname === '/auth/v1/token') {
        sent = JSON.parse(String(init?.body));
        return (sent as { password: string }).password === 'spravne-heslo'
          ? json(200, session(false))
          : json(400, { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' });
      }
      return json(200, []);
    }) as unknown as typeof fetch;
  });
  afterAll(() => {
    globalThis.fetch = realFetch;
  });

  test('špatné heslo nic nesmaže', async () => {
    await expect(make().deleteAccount('spatne-heslo', 'captcha')).rejects.toThrow('Invalid login credentials');
    expect(calls).toEqual(['/auth/v1/token']);
    expect(mockStore.has(KEY)).toBe(true);
  });

  test('správné heslo se ověří u přihlášeného účtu a účet se smaže', async () => {
    await make().deleteAccount('spravne-heslo', 'captcha');
    expect(sent).toMatchObject({ email: 'jana@example.test', gotrue_meta_security: { captcha_token: 'captcha' } });
    expect(calls[0]).toBe('/auth/v1/token');
    expect(calls).toContain('/rest/v1/rpc/delete_my_account');
    expect(mockStore.has(KEY)).toBe(false);
  });

  test('host heslo nemá, smaže se rovnou', async () => {
    await make(true).deleteAccount();
    expect(calls).not.toContain('/auth/v1/token');
    expect(calls).toContain('/rest/v1/rpc/delete_my_account');
  });
});
