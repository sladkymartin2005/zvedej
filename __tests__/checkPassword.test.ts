import { afterEach, expect, jest, test } from '@jest/globals';
import { CryptoDigestAlgorithm, digestStringAsync } from 'expo-crypto';
import { checkNewPassword } from '../src/lib/checkPassword';
import { errorKey } from '../src/lib/errors';

jest.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA1: 'SHA-1' },
  digestStringAsync: jest.fn(async () => 'abcde' + 'f'.repeat(35)),
}));

const realFetch = globalThis.fetch;
const suffix = 'F'.repeat(35);
const other = 'E'.repeat(35);
const padding = ('0'.repeat(35) + ':0\r\n').repeat(799);
const secret = '  vymyšlené heslo 🏋️  ';
const reply = (text: string, status = 200) => {
  const request = jest.fn(async (_url: unknown, _options?: RequestInit) => new Response(text, { status }));
  globalThis.fetch = request as unknown as typeof fetch;
  return request;
};

afterEach(() => {
  globalThis.fetch = realFetch;
  jest.useRealTimers();
  jest.clearAllMocks();
});

test('kontrola zachová přesné zadání a odešle jen začátek otisku bez přihlášení', async () => {
  const request = reply(padding + other + ':2\r\n' + suffix + ':0\r\n');
  await checkNewPassword(secret);
  expect(digestStringAsync).toHaveBeenCalledWith(CryptoDigestAlgorithm.SHA1, secret);
  expect(request).toHaveBeenCalledTimes(1);
  expect(request.mock.calls[0][0]).toBe('https://api.pwnedpasswords.com/range/ABCDE');
  const options = request.mock.calls[0][1]!;
  expect(options).toMatchObject({
    headers: { 'Add-Padding': 'true' }, credentials: 'omit', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer',
  });
  expect(options.body).toBeUndefined();
  expect(Object.keys(options.headers!)).toEqual(['Add-Padding']);
});

test('shoda v seznamu má kladný počet a nezávisí na velikosti písmen', async () => {
  reply(padding + other + ':3\n' + suffix.toLowerCase() + ':1\n');
  await expect(checkNewPassword(secret)).rejects.toThrow('PASSWORD_EXPOSED');
  expect(errorKey(new Error('PASSWORD_EXPOSED'))).toBe('err.passwordExposed');
});

test.each([
  ['chyba serveru', 503, padding + other + ':2'],
  ['omezení požadavků', 429, ''],
  ['neplatná odpověď', 200, padding + 'chyba'],
  ['neúplná odpověď', 200, other + ':1'],
  ['samá výplň', 200, padding + other + ':0'],
] as [string, number, string][])('%s neznamená úspěch', async (_, status, text) => {
  reply(text, status);
  await expect(checkNewPassword(secret)).rejects.toThrow('PASSWORD_CHECK_UNAVAILABLE');
  expect(errorKey(new Error('PASSWORD_CHECK_UNAVAILABLE'))).toBe('err.passwordCheckFailed');
});

test('selhání výpočtu nepošle nic a chyba neobsahuje citlivé údaje', async () => {
  const request = reply('');
  jest.mocked(digestStringAsync).mockRejectedValueOnce(new Error(secret));
  await expect(checkNewPassword(secret)).rejects.toThrow(/^PASSWORD_CHECK_UNAVAILABLE$/);
  expect(request).not.toHaveBeenCalled();
});

test('po osmi sekundách se přeruší spojení a neuvede se adresa dotazu', async () => {
  jest.useFakeTimers();
  let aborted = false;
  globalThis.fetch = ((url: unknown, init?: RequestInit) => new Promise<Response>((_, reject) => {
    init?.signal?.addEventListener('abort', () => {
      aborted = true;
      reject(new Error(String(url)));
    });
  })) as typeof fetch;
  const result = expect(checkNewPassword(secret)).rejects.toThrow(/^PASSWORD_CHECK_UNAVAILABLE$/);
  await jest.advanceTimersByTimeAsync(8000);
  await result;
  expect(aborted).toBe(true);
  expect(jest.getTimerCount()).toBe(0);
});
