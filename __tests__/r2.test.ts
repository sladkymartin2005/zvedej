import { afterEach, describe, expect, it } from '@jest/globals';
import { otherBucket, presign, r2Config, r2Copy } from '../supabase/functions/_shared/r2';
import { looksLikeUpload } from '../supabase/functions/_shared/sniff';
import { createR2, isR2, normalizeMime, trainingRef } from '../src/lib/api/r2';

type Invoke = (name: string, opts: { body: Record<string, unknown> }) => Promise<{ data: unknown; error: unknown }>;
const fakeSb = (invoke: Invoke) => ({ functions: { invoke } }) as never;

describe('R2 videa', () => {
  it('rozpozná odkazy a sjednotí typ souboru', () => {
    expect(isR2('r2:challenge/a/b.mp4')).toBe(true);
    expect(isR2('https://x.supabase.co/storage/v1/object/public/challenge-videos/a.mp4')).toBe(false);
    expect(isR2(null)).toBe(false);
    expect(trainingRef('u/1.mp4')).toBe('r2:training/u/1.mp4');
    expect(normalizeMime('Video/MP4; codecs=avc1')).toBe('video/mp4');
  });

  it('podepíše odkazy jednou a běžné adresy nechá', async () => {
    const calls: unknown[] = [];
    const r2 = createR2(
      fakeSb(async (_n, { body }) => {
        calls.push(body);
        return { data: { urls: { 'r2:challenge/a/b.mp4': 'https://signed/b' }, expiresIn: 3600 }, error: null };
      }),
    );
    await r2.sign(['r2:challenge/a/b.mp4', 'https://plain/x.mp4', null]);
    await r2.sign(['r2:challenge/a/b.mp4']);
    expect(calls).toHaveLength(1);
    expect(r2.url('r2:challenge/a/b.mp4')).toBe('https://signed/b');
    expect(r2.url('https://plain/x.mp4')).toBe('https://plain/x.mp4');
    expect(r2.url('r2:challenge/a/zakazane.mp4')).toBe('');
  });

  it('velký požadavek rozdělí a po chybě zopakuje jen chybějící část', async () => {
    const calls: string[][] = [];
    const r2 = createR2(
      fakeSb(async (_n, { body }) => {
        const refs = body.refs as string[];
        calls.push(refs);
        if (calls.length === 1) throw new Error('offline');
        const urls = Object.fromEntries(refs.map((ref) => [ref, 'https://test/' + ref.slice(3)]));
        return { data: { urls, expiresIn: 3600 }, error: null };
      }),
    );
    const refs = Array.from({ length: 400 }, (_, i) => `r2:challenge/u${i}/clip.mp4`);
    const first = await r2.resolve(refs);
    expect(first[refs[0]]).toBe('');
    expect(first[refs[399]]).toBeTruthy();
    expect(Math.max(...calls.map((batch) => batch.length))).toBeLessThanOrEqual(32);
    expect(calls.flat()).toHaveLength(400);
    const retry = await r2.resolve(refs);
    expect(Object.values(retry).every(Boolean)).toBe(true);
    expect(calls.flat()).toHaveLength(400 + calls[0].length);
  });

  it('když adresa přestane platit, vyžádá si novou i před koncem mezipaměti', async () => {
    let n = 0;
    const ref = 'r2:challenge/a/b.mp4';
    const r2 = createR2(fakeSb(async () => ({ data: { urls: { [ref]: `https://signed/${++n}` }, expiresIn: 3600 }, error: null })));
    expect((await r2.resolve([ref]))[ref]).toBe('https://signed/1');
    expect((await r2.resolve([ref]))[ref]).toBe('https://signed/1');
    expect((await r2.resolve([ref], true))[ref]).toBe('https://signed/2');
  });

  it('při nedostupném R2 nepřejde na jiné úložiště a dovolí nový pokus', async () => {
    let n = 0;
    const r2 = createR2(fakeSb(async () => {
      if (++n === 1) return { data: null, error: { message: 'r2_not_configured' } };
      return { data: { ref: 'r2:challenge/a/b.mp4', path: 'a/b.mp4', url: 'https://signed/b' }, error: null };
    }));
    const input = { kind: 'challenge' as const, mimeType: 'video/mp4', size: 10 };
    await expect(r2.prepareUpload(input)).rejects.toThrow('r2_not_configured');
    await expect(r2.prepareUpload(input)).resolves.toMatchObject({ path: 'a/b.mp4' });
  });

  it('odhlášení zruší i opožděné odpovědi a nesmaže nový rozpracovaný požadavek', async () => {
    let release!: () => void;
    let calls = 0;
    const ref = 'r2:training/a/b.mp4';
    const r2 = createR2(fakeSb(async () => {
      const n = ++calls;
      if (n === 1) await new Promise<void>((done) => { release = done; });
      return { data: { urls: { [ref]: 'https://signed/' + n }, expiresIn: 3600 }, error: null };
    }));
    const before = r2.sign([ref]);
    r2.reset();
    await r2.sign([ref]);
    release();
    await before;
    expect(r2.url(ref)).toBe('https://signed/2');
    r2.reset();
    expect(r2.url(ref)).toBe('');
  });

  it('kontrola vyžaduje výslovné potvrzení serveru', async () => {
    const r2 = createR2(fakeSb(async () => ({ data: { ok: false }, error: null })));
    await expect(r2.check(['r2:challenge/a/b.mp4'])).rejects.toThrow('UPLOAD_NOT_CHECKED');
  });

  it('jinou chybu serveru (např. limit) ohlásí', async () => {
    const r2 = createR2(
      fakeSb(async () => ({ data: null, error: { message: 'x', context: { json: async () => ({ error: 'quota' }) } } })),
    );
    await expect(r2.prepareUpload({ kind: 'challenge', mimeType: 'video/mp4', size: 10 })).rejects.toThrow('quota');
  });

  it('po nahrání nechá server ověřit obsah a odmítnutý soubor ohlásí', async () => {
    const calls: unknown[] = [];
    const r2 = createR2(fakeSb(async (_n, { body }) => (calls.push(body), { data: { ok: true }, error: null })));
    await r2.check(['r2:challenge/u/1.mp4', null]);
    expect(calls).toEqual([{ action: 'check', refs: ['r2:challenge/u/1.mp4'] }]);
    const bad = createR2(
      fakeSb(async () => ({
        data: null,
        error: { message: 'x', context: new Response(JSON.stringify({ error: 'not_a_video' }), { status: 422 }) },
      })),
    );
    await expect(bad.check(['r2:challenge/u/1.mp4'])).rejects.toThrow('not_a_video');
  });

  it('chybějící funkce na serveru nahrávání zastaví', async () => {
    const r2 = createR2(
      fakeSb(async () => ({
        data: null,
        error: { message: 'x', context: { status: 404, json: async () => ({ code: 'NOT_FOUND', message: 'Requested function was not found' }) } },
      })),
    );
    await expect(r2.prepareUpload({ kind: 'challenge', mimeType: 'video/mp4', size: 10 })).rejects.toThrow();
  });

  it('výpadek sítě video potichu nepošle do veřejného úložiště, ale ohlásí chybu', async () => {
    const r2 = createR2(fakeSb(async () => ({ data: null, error: { message: 'Failed to send a request' } })));
    await expect(r2.prepareUpload({ kind: 'challenge', mimeType: 'video/mp4', size: 10 })).rejects.toThrow();
  });
});

/** Náhrada XMLHttpRequest: každé odeslání dopadne podle scénáře. */
type Outcome = number | 'network' | 'hang';
class FakeXhr {
  static script: Outcome[] = [];
  static sent = 0;
  static aborted = 0;
  upload: { onprogress?: (e: unknown) => void } = {};
  status = 0;
  onload?: () => void;
  onerror?: () => void;
  onabort?: () => void;
  open() {}
  setRequestHeader() {}
  abort() {
    FakeXhr.aborted++;
    this.onabort?.();
  }
  send() {
    FakeXhr.sent++;
    const o = FakeXhr.script.shift() ?? 200;
    if (o === 'hang') return;
    setTimeout(() => {
      this.upload.onprogress?.({ lengthComputable: true, loaded: 5, total: 10 });
      if (o === 'network') return this.onerror?.();
      this.status = o;
      this.onload?.();
    }, 0);
  }
}

describe('Odeslání souboru do R2', () => {
  const real = globalThis.XMLHttpRequest;
  const setup = (...script: Outcome[]) => {
    Object.assign(FakeXhr, { script, sent: 0, aborted: 0 });
    globalThis.XMLHttpRequest = FakeXhr as never;
    return createR2(fakeSb(async () => ({ data: null, error: null })), { retryMs: 1 });
  };
  afterEach(() => {
    globalThis.XMLHttpRequest = real;
  });
  const body = new ArrayBuffer(10);

  it('hlásí průběh', async () => {
    const seen: number[] = [];
    await setup(200).put('https://r2/x', body, 'video/mp4', { onProgress: (p) => seen.push(p) });
    expect(seen).toContain(0.5);
  });
  it('po výpadku sítě to zkusí znovu', async () => {
    await setup('network', 503, 200).put('https://r2/x', body, 'video/mp4');
    expect(FakeXhr.sent).toBe(3);
  });
  it('odmítnutí serverem neopakuje', async () => {
    await expect(setup(403).put('https://r2/x', body, 'video/mp4')).rejects.toThrow('403');
    expect(FakeXhr.sent).toBe(1);
  });
  it('po třech výpadcích skončí hláškou o síti', async () => {
    await expect(setup('network', 'network', 'network', 200).put('https://r2/x', body, 'video/mp4')).rejects.toThrow(/network/i);
    expect(FakeXhr.sent).toBe(3);
  });
  it('jde zrušit', async () => {
    const ctl = new AbortController();
    const p = setup('hang').put('https://r2/x', body, 'video/mp4', { signal: ctl.signal });
    ctl.abort();
    await expect(p).rejects.toThrow('ABORTED');
    expect(FakeXhr.aborted).toBe(1);
  });
});

describe('Umístění úložiště videí', () => {
  const env = (extra: Record<string, string>) => (k: string) =>
    ({ R2_ACCOUNT_ID: 'ucet', R2_ACCESS_KEY_ID: 'klic', R2_SECRET_ACCESS_KEY: 'tajne', R2_BUCKET: 'videa', ...extra })[k];
  it('bez nastavení se adresa nemění, s EU jurisdikcí vede do Evropské unie', async () => {
    const host = async (extra: Record<string, string>) =>
      new URL(await presign(r2Config(env(extra))!, 'GET', 'challenge/a/b.mp4', 60)).host;
    expect(await host({})).toBe('ucet.r2.cloudflarestorage.com');
    expect(await host({ R2_JURISDICTION: 'eu' })).toBe('ucet.eu.r2.cloudflarestorage.com');
  });

  it('při přesunu pozná cílový bucket i s jurisdikcí', () => {
    const c = r2Config(env({}))!;
    expect(otherBucket(c, 'videa-eu:EU')).toEqual({ ...c, bucket: 'videa-eu', jurisdiction: 'eu' });
    expect(otherBucket(c, 'stara')).toEqual({ ...c, bucket: 'stara', jurisdiction: undefined });
    expect(otherBucket(c, '')).toBeNull();
    expect(otherBucket(c, undefined)).toBeNull();
  });

  describe('kopírování mezi buckety', () => {
    const realFetch = globalThis.fetch;
    afterEach(() => {
      globalThis.fetch = realFetch;
    });
    const from = r2Config(env({}))!;
    const to = otherBucket(from, 'videa-eu:eu')!;

    it('stáhne soubor ze starého a nahraje ho do nového se stejným typem', async () => {
      const calls: { url: string; method?: string; type?: string; size?: number }[] = [];
      globalThis.fetch = (async (url: string, init: RequestInit) => {
        const h = init.headers as Record<string, string>;
        calls.push({ url, method: init.method, type: h['content-type'], size: (init.body as ArrayBuffer | undefined)?.byteLength });
        if (init.method === 'GET') return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'video/mp4' } });
        return new Response(null, { status: 200 });
      }) as typeof fetch;
      expect(await r2Copy(from, to, 'challenge/u/a.mp4')).toBe(true);
      expect(calls[0]).toMatchObject({ url: 'https://ucet.r2.cloudflarestorage.com/videa/challenge/u/a.mp4', method: 'GET' });
      expect(calls[1]).toMatchObject({
        url: 'https://ucet.eu.r2.cloudflarestorage.com/videa-eu/challenge/u/a.mp4',
        method: 'PUT',
        type: 'video/mp4',
        size: 3,
      });
    });

    it('když soubor ve starém není, nic nenahraje', async () => {
      const methods: (string | undefined)[] = [];
      globalThis.fetch = (async (_url: string, init: RequestInit) => {
        methods.push(init.method);
        return new Response('missing', { status: 404 });
      }) as typeof fetch;
      expect(await r2Copy(from, to, 'challenge/u/a.mp4')).toBe(false);
      expect(methods).toEqual(['GET']);
    });
  });
});

describe('Obsah nahraného souboru', () => {
  const bytes = (...parts: (string | number[])[]) =>
    new Uint8Array(parts.flatMap((p) => (typeof p === 'string' ? [...p].map((c) => c.charCodeAt(0)) : p)));

  it('pozná video z iPhonu, Androidu i prohlížeče', () => {
    expect(looksLikeUpload('u/1.mp4', bytes([0, 0, 0, 24], 'ftypisom'))).toBe(true);
    expect(looksLikeUpload('u/1.mov', bytes([0, 0, 0, 20], 'ftypqt  '))).toBe(true);
    expect(looksLikeUpload('u/1.mov', bytes([0, 0, 0, 8], 'wide', [0, 0, 1, 0], 'mdat'))).toBe(true);
    expect(looksLikeUpload('u/1.webm', bytes([0x1a, 0x45, 0xdf, 0xa3, 1]))).toBe(true);
  });
  it('náhled musí být obrázek JPEG', () => {
    expect(looksLikeUpload('u/1.jpg', bytes([0xff, 0xd8, 0xff, 0xe0]))).toBe(true);
    expect(looksLikeUpload('u/1.jpg', bytes([0, 0, 0, 24], 'ftypisom'))).toBe(false);
  });
  it('cokoli jiného odmítne', () => {
    for (const x of ['<!doctype html><script>', 'PK\x03\x04 archiv', '%PDF-1.7', 'MZ program', ''])
      expect(looksLikeUpload('u/1.mp4', bytes(x))).toBe(false);
    expect(looksLikeUpload('u/1.mp4', bytes([0xff, 0xd8, 0xff, 0xe0]))).toBe(false);
  });
});
