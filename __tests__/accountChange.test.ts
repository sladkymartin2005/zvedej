import { afterAll, beforeEach, describe, expect, jest, test } from '@jest/globals';

/** Změna hesla a e-mailu: nejdřív současné heslo, teprve potom se smí na účet sáhnout. */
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
jest.mock('../src/lib/authStorage', () => ({
  authStorage: jest.requireActual<typeof import('../src/lib/authStorage.web')>('../src/lib/authStorage.web').authStorage,
}));
jest.mock('../src/lib/config', () => ({
  SUPABASE_URL: 'https://test-projekt.supabase.co',
  SUPABASE_ANON_KEY: 'test',
  WEB_URL: 'https://example.test/',
  HAS_BACKEND: true,
}));

const mockCheckPassword = jest.fn<(password: string) => Promise<void>>();
jest.mock('../src/lib/checkPassword', () => ({
  checkNewPassword: (password: string) => mockCheckPassword(password),
}));

const KEY = 'sb-test-projekt-auth-token';
const ME = '11111111-1111-4111-8111-111111111111';
const realFetch = globalThis.fetch;
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
const session = (aal = 'aal1', factors: unknown[] = []) => ({
  access_token: `${b64({ alg: 'HS256' })}.${b64({ sub: ME, aal, exp: Math.floor(Date.now() / 1000) + 3600, amr: [] })}.c2ln`,
  refresh_token: 'r',
  token_type: 'bearer',
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  user: { id: ME, email: 'jana@example.test', is_anonymous: false, user_metadata: {}, factors },
});

type Call = { method: string; path: string; body: Record<string, unknown> | null; token: string };
let calls: Call[] = [];
const paths = () => calls.map((c) => `${c.method} ${c.path}`);
const of = (path: string) => calls.find((c) => `${c.method} ${c.path}` === path);

const make = (stored = session()) => {
  mockStore.set(KEY, JSON.stringify(stored));
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('../src/lib/api/supabase').createSupabaseBackend();
};

beforeEach(() => {
  calls = [];
  mockCheckPassword.mockReset().mockResolvedValue(undefined);
  mockStore.clear();
  globalThis.fetch = jest.fn(async (input: unknown, init?: { method?: string; body?: string; headers?: HeadersInit }) => {
    const url = new URL(String((input as Request).url ?? input));
    const body = init?.body ? JSON.parse(String(init.body)) : null;
    const token = new Headers(init?.headers).get('authorization') ?? '';
    calls.push({ method: init?.method ?? 'GET', path: url.pathname, body, token });
    if (url.pathname === '/auth/v1/token')
      return body.password === 'spravne-heslo'
        ? json(200, session())
        : json(400, { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' });
    if (url.pathname === '/auth/v1/user') return json(200, session().user);
    return json(200, {});
  }) as unknown as typeof fetch;
});
afterAll(() => {
  globalThis.fetch = realFetch;
});

describe('Změna hesla', () => {
  test('špatné současné heslo nic nezmění', async () => {
    await expect(make().changePassword('spatne-heslo', 'nove-heslo-1', 'captcha')).rejects.toThrow('Invalid login credentials');
    expect(paths()).toEqual(['POST /auth/v1/token']);
    expect(mockCheckPassword).not.toHaveBeenCalled();
    expect(mockStore.has(KEY)).toBe(true);
  });

  test('kontrola se týká jen nového hesla a při nálezu nedojde k zápisu ani odhlášení', async () => {
    mockCheckPassword.mockRejectedValueOnce(new Error('PASSWORD_EXPOSED'));
    await expect(make().changePassword('spravne-heslo', 'nove-heslo-1')).rejects.toThrow('PASSWORD_EXPOSED');
    expect(mockCheckPassword.mock.calls).toEqual([['nove-heslo-1']]);
    expect(paths()).toEqual(['POST /auth/v1/token']);
  });

  test('po přepnutí účtu během kontroly se heslo do jiného účtu neuloží', async () => {
    mockCheckPassword.mockImplementationOnce(async () => {
      const other = session();
      other.user.id = '22222222-2222-4222-8222-222222222222';
      mockStore.set(KEY, JSON.stringify(other));
    });
    await expect(make().setPassword('nove-heslo-1')).rejects.toThrow('not signed in');
    expect(paths()).not.toContain('PUT /auth/v1/user');
  });

  test('nedostupná kontrola nezmění heslo po obnově ani nezaloží účet', async () => {
    mockCheckPassword.mockRejectedValue(new Error('PASSWORD_CHECK_UNAVAILABLE'));
    const api = make();
    await expect(api.setPassword('nove-heslo-1')).rejects.toThrow('PASSWORD_CHECK_UNAVAILABLE');
    await expect(api.signUp({ email: 'jana@example.test', password: 'nove-heslo-2' })).rejects.toThrow('PASSWORD_CHECK_UNAVAILABLE');
    expect(mockCheckPassword.mock.calls).toEqual([['nove-heslo-1'], ['nove-heslo-2']]);
    expect(paths()).not.toContain('PUT /auth/v1/user');
    expect(paths()).not.toContain('POST /auth/v1/signup');
  });

  test('správné heslo uloží nové a odhlásí ostatní zařízení', async () => {
    await make().changePassword('spravne-heslo', 'nove-heslo-1', 'captcha');
    expect(of('POST /auth/v1/token')?.body).toMatchObject({
      email: 'jana@example.test',
      gotrue_meta_security: { captcha_token: 'captcha' },
    });
    expect(of('PUT /auth/v1/user')?.body).toMatchObject({ password: 'nove-heslo-1', current_password: 'spravne-heslo' });
    expect(paths()).toContain('POST /auth/v1/logout');
  });

  test('správce s ověřeným kódem o ověření nepřijde', async () => {
    const verified = session('aal2', [{ id: 'f', status: 'verified', factor_type: 'totp' }]);
    await make(verified).changePassword('spravne-heslo', 'nove-heslo-1', null);
    // nové přihlášení heslem by mělo jen aal1 a server by změnu odmítl
    expect(of('PUT /auth/v1/user')?.token).toBe(`Bearer ${verified.access_token}`);
  });
});

describe('Změna e-mailu', () => {
  test('špatné heslo nic nezmění', async () => {
    await expect(make().changeEmail('spatne-heslo', 'nova@example.test', null)).rejects.toThrow('Invalid login credentials');
    expect(paths()).toEqual(['POST /auth/v1/token']);
  });

  test('po ověření hesla pošle potvrzovací odkaz na novou adresu', async () => {
    await make().changeEmail('spravne-heslo', ' nova@example.test ', null);
    expect(of('PUT /auth/v1/user')?.body).toMatchObject({ email: 'nova@example.test' });
    expect(of('PUT /auth/v1/user')?.body).not.toHaveProperty('password');
  });
});

test('potvrzovací e-mail jde poslat znovu', async () => {
  await make().resendConfirmation(' jana@example.test ', 'captcha');
  expect(of('POST /auth/v1/resend')?.body).toMatchObject({
    type: 'signup',
    email: 'jana@example.test',
    gotrue_meta_security: { captcha_token: 'captcha' },
  });
});
