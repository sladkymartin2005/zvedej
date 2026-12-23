import { afterAll, beforeEach, describe, expect, jest, test } from '@jest/globals';

/** Zpráva dorazí na server, ale odpověď se cestou ztratí. Druhé odeslání ji nesmí zdvojit. */
const mockStore = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: async (k: string) => mockStore.get(k) ?? null,
    setItem: async (k: string, v: string) => void mockStore.set(k, v),
    removeItem: async (k: string) => void mockStore.delete(k),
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
const JANA = '33333333-3333-4333-8333-333333333333';
const ID = '22222222-2222-4222-8222-222222222222';
const realFetch = globalThis.fetch;

/** vymyšlený server: tabulka zpráv s jedinečným id; `lose` = odpověď na zápis se ztratí */
const db = { rows: [] as Record<string, unknown>[], lose: false, down: false };
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const make = () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('../src/lib/api/supabase').createSupabaseBackend();
};

describe('Odeslání zprávy při výpadku', () => {
  beforeEach(() => {
    Object.assign(db, { rows: [], lose: false, down: false });
    mockStore.set(
      'sb-test-projekt-auth-token',
      JSON.stringify({
        access_token: 'a.b.c',
        refresh_token: 'r',
        token_type: 'bearer',
        expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        user: { id: ME, is_anonymous: false, user_metadata: {} },
      }),
    );
    globalThis.fetch = jest.fn(async (input: unknown, init?: { method?: string; body?: string }) => {
      if (db.down) throw new TypeError('Network request failed');
      const url = new URL(String((input as Request).url ?? input));
      if (init?.method === 'POST') {
        const row = JSON.parse(String(init.body));
        if (db.rows.some((r) => r.id === row.id)) return json(409, { code: '23505', message: 'duplicate key' });
        db.rows.push({ created_at: '2026-12-24T10:00:00Z', read_at: null, ...row });
        if (db.lose) throw new TypeError('Network request failed');
        return json(201, db.rows.at(-1));
      }
      const id = url.searchParams.get('id')?.replace('eq.', '');
      return json(200, db.rows.filter((r) => r.id === id));
    }) as unknown as typeof fetch;
  });
  afterAll(() => {
    globalThis.fetch = realFetch;
  });

  test('ztracená odpověď není chyba, když zpráva na server dorazila', async () => {
    db.lose = true;
    expect(await make().sendMessage(JANA, 'ahoj', null, ID)).toMatchObject({ id: ID, body: 'ahoj' });
    expect(db.rows).toHaveLength(1);
  });

  test('nové odeslání téže zprávy ji nezdvojí', async () => {
    const api = make();
    await api.sendMessage(JANA, 'ahoj', null, ID);
    expect(await api.sendMessage(JANA, 'ahoj', null, ID)).toMatchObject({ id: ID });
    expect(db.rows).toHaveLength(1);
  });

  test('bez signálu se odeslání ohlásí jako nepovedené', async () => {
    db.down = true;
    await expect(make().sendMessage(JANA, 'ahoj', null, ID)).rejects.toBeTruthy();
  });
});
