/** Samostatné testy bez sítě a tajných údajů. Node 22+ s --experimental-strip-types. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { readBytes, readObject, privateHeaders } from '../supabase/functions/_shared/http.ts';
import { checkJob, trustedPushEndpoint } from '../supabase/functions/_shared/job.ts';
import { looksLikeUpload, SNIFF_BYTES } from '../supabase/functions/_shared/sniff.ts';
import { createR2 } from '../src/lib/api/r2.ts';
import { isSafeAppPath, safeMailto } from '../src/lib/safePath.ts';
import { errorReport } from '../src/lib/errorReport.ts';

const source = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('konfigurace odmítne neveřejný klíč před sestavením', () => {
  const configure = (env) => {
    const mod = {};
    runInNewContext(source('app.config.js'), { module: mod, process: { env }, URL, Buffer });
    mod.exports({ config: {} });
  };
  const key = (role) => 'x.' + Buffer.from(JSON.stringify({ role })).toString('base64url') + '.x';
  configure({ EXPO_PUBLIC_SUPABASE_ANON_KEY: key('anon') });
  configure({ EXPO_PUBLIC_SUPABASE_ANON_KEY: 'sb_publishable_test' });
  assert.throws(() => configure({ EXPO_PUBLIC_SUPABASE_ANON_KEY: key('service_role') }));
  assert.throws(() => configure({ EXPO_PUBLIC_SECRET: 'test' }));
});

test('server uplatní limit i bez hlavičky velikosti a vyžaduje objekt', async () => {
  assert.equal((await readObject(new Response('{"ok":true}'), 11)).ok, true);
  await assert.rejects(readObject(new Response('null'), 10));
  await assert.rejects(readObject(new Response('[]'), 10));
  await assert.rejects(readBytes(new Response('žž'), 3), RangeError);
  await assert.rejects(readBytes(new Response('x', { headers: { 'content-length': '99' } }), 16), RangeError);
});

test('oprávnění je jednorázové a chyba databáze úlohu zastaví', async () => {
  let calls = 0;
  const consume = async ({ p_job }) => ({ data: p_job === 'web-push' && ++calls === 1, error: null });
  const request = (method, ticket = '') => new Request('https://test.invalid/', { method, headers: { 'x-zvedej-job': ticket } });
  const req = request('POST', 'b270f96e-11f9-4c63-bb88-724194c605fb');
  assert.equal((await checkJob(request('GET'), 'web-push', consume)).status, 405);
  assert.equal((await checkJob(request('POST'), 'web-push', consume)).status, 401);
  assert.equal((await checkJob(req, 'moderation-sync', consume)).status, 403);
  assert.equal(await checkJob(req, 'web-push', consume), null);
  assert.equal((await checkJob(req, 'web-push', consume)).status, 403);
  assert.equal((await checkJob(req, 'web-push', async () => { throw new Error('offline'); })).status, 503);
});

test('Web Push před odesláním znovu ověří poskytovatele', () => {
  for (const host of ['fcm.googleapis.com', 'web.push.apple.com', 'updates.push.services.mozilla.com', 'wns2.notify.windows.com']) {
    assert.equal(trustedPushEndpoint('https://' + host + '/id'), true);
  }
  for (const host of ['unknown.invalid', 'push.apple.com.invalid', 'user@fcm.googleapis.com', 'push.apple.com:8888']) {
    assert.equal(trustedPushEndpoint('https://' + host + '/id'), false);
  }
});

test('při přepnutí účtu se opožděná adresa neuloží', async () => {
  const ref = 'r2:training/test/test.mp4';
  let finish;
  const r2 = createR2({ functions: { invoke: () => new Promise((resolve) => { finish = resolve; }) } });
  const first = r2.resolve([ref]);
  r2.reset();
  finish({ data: { urls: { [ref]: 'https://test.invalid/signed' }, expiresIn: 3600 }, error: null });
  assert.equal((await first)[ref], '');
  assert.equal(r2.url(ref), '');
});

test('chyba úložiště nespustí náhradní veřejné nahrání', async () => {
  const r2 = createR2({ functions: { invoke: async () => ({ error: { message: 'not_uploaded', context: { status: 404 } } }) } });
  await assert.rejects(r2.prepareUpload({ kind: 'challenge', size: 2, mimeType: 'video/mp4' }));
  await assert.rejects(r2.check(['r2:training/test/video.mp4']));
});

test('formát odpovídá příponě a nepodporované typy se odmítají', () => {
  const header = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 1]);
  assert.equal(looksLikeUpload('test.webm', header), true);
  assert.equal(looksLikeUpload('test.mp4', header), false);
  assert.equal(looksLikeUpload('test.unknown', header), false);
});

test('hlášení odstraní osobní údaje z popisu, zásobníku i cesty', () => {
  const e = new Error('redacted@example.test https://test.invalid/url?token=redacted');
  e.stack = 'Bearer redacted\n{"password":"redacted value"}\nrefresh_token=redacted';
  const report = errorReport(e, '/zvedej/user/redacted#token=redacted', 'web', '1');
  assert.doesNotMatch(JSON.stringify(report), /redacted|example\.test|https:|Bearer/);
  assert.equal(safeMailto('a%0Ab@example.cz', 'test'), null);
});

test('service worker drží odkazy a soubory v mezích aplikace', async () => {
  const events = {};
  const deleted = [];
  const ctx = {
    URL, self: {
      location: new URL('https://test.invalid/zvedej/sw.js'),
      addEventListener(name, fn) { events[name] = fn; },
      clients: { claim() {} },
    },
    caches: {
      keys: async () => ['other-site','zvedej-v1','zvedej-v3','zvedej-c3d0406921'],
      delete: async (name) => deleted.push(name),
    },
  };
  runInNewContext(source('public/sw.js'), ctx);
  let work;
  events.activate({ waitUntil(task) { work = task; } });
  await work;
  assert.deepEqual(deleted, ['zvedej-v1', 'zvedej-c3d0406921']);
  for (const input of ['../other/assets/img.png', './invite?a=1', './assets/a.jpg?token=test', 'https://other.invalid/', 'http://[']) {
    assert.equal(ctx.asset(input), null);
  }
  assert.ok(ctx.asset('./_expo/static/js/web/entry-abc.js'));
  assert.ok(ctx.asset('./pwa-boot.js?r=4'));
  for (const path of ['/\\other.invalid', '//other.invalid', '/chat/../admin', '/team-other', '/log/a?token=x']) {
    assert.equal(ctx.safePath(path), '/');
    assert.equal(isSafeAppPath(path), false);
  }
  for (const path of ['/training', '/log/wl_1', '/team/log?athlete=a-1&log=wl2', '/chat/user-1']) {
    assert.equal(ctx.safePath(path), path);
    assert.ok(isSafeAppPath(path));
  }
});

// Spustíme skutečný handler s náhradou Deno, databáze i úložiště. Žádné volání mimo tento proces.
function handler(name, mocks) {
  const code = source('supabase/functions/' + name + '/index.ts').replace(/^import .*;$/gm, '');
  let serve;
  runInNewContext(stripTypeScriptTypes(code), {
    Deno: { env: { get: () => 'test' }, serve: (fn) => { serve = fn; } },
    Request, Response, URL, FormData, AbortSignal, TextDecoder, readObject, readBytes, privateHeaders,
    looksLikeUpload, SNIFF_BYTES, checkJob, R2_PREFIX: 'r2:', r2Config: () => ({}), ...mocks,
  });
  return serve;
}

test('úklid R2 při neúplných výsledcích nesmaže žádný soubor', async () => {
  const me = 'b270f96e-11f9-4c63-bb88-724194c605fb';
  const used = 'r2:challenge/' + me + '/used.mp4';
  const free = 'r2:challenge/' + me + '/free.mp4';
  const removed = [];
  let offline = true;
  const client = {
    auth: { getUser: async () => ({ data: { user: { id: me } } }) },
    from: () => ({ select: (col) => ({ in: async () => offline && col === 'thumbnail_url'
      ? { data: null, error: {} }
      : { data: col === 'video_url' ? [{ video_url: used }] : [], error: null } }) }),
  };
  const serve = handler('r2-video', { createClient: () => client, r2Delete: async (_, key) => removed.push(key) });
  const call = () => serve(new Request('https://test.invalid', {
    method: 'POST', headers: { authorization: 'Bearer test' }, body: JSON.stringify({ action: 'cleanup', refs: [used, free] }),
  }));
  assert.equal((await call()).status, 503);
  assert.deepEqual(removed, []);
  offline = false;
  assert.equal((await call()).status, 200);
  assert.deepEqual(removed, [free.slice(3)]);
});

test('formulář vyžaduje ověření pro správnou doménu', async () => {
  let hostname = 'example.invalid';
  let writes = 0;
  const serve = handler('submit-report', { fetch: async (url) => {
    if (url.includes('siteverify')) return Response.json({ success: true, hostname });
    writes++;
    return Response.json({});
  } });
  const call = () => serve(new Request('https://test.invalid', {
    method: 'POST', body: JSON.stringify({ location: 'test', category: 'test', explanation: 'test', name: '', email: '', goodFaith: true, captchaToken: 'test' }),
  }));
  assert.equal((await call()).status, 400);
  assert.equal(writes, 0);
  hostname = 'zvedej.com';
  assert.equal((await call()).status, 200);
  assert.equal(writes, 1);
});
