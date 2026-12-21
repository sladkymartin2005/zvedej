import { describe, expect, it } from '@jest/globals';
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

  it('bez nastaveného R2 vrátí null (nahrává se postaru) a dál se neptá', async () => {
    let n = 0;
    const r2 = createR2(
      fakeSb(async () => {
        n++;
        return {
          data: null,
          error: { message: 'Edge Function returned a non-2xx status code', context: { json: async () => ({ error: 'r2_not_configured' }) } },
        };
      }),
    );
    expect(await r2.prepareUpload({ kind: 'challenge', mimeType: 'video/mp4', size: 10 })).toBeNull();
    expect(await r2.prepareUpload({ kind: 'training', mimeType: 'video/mp4', size: 10 })).toBeNull();
    expect(n).toBe(1);
  });

  it('jinou chybu serveru (např. limit) ohlásí', async () => {
    const r2 = createR2(
      fakeSb(async () => ({ data: null, error: { message: 'x', context: { json: async () => ({ error: 'quota' }) } } })),
    );
    await expect(r2.prepareUpload({ kind: 'challenge', mimeType: 'video/mp4', size: 10 })).rejects.toThrow('quota');
  });

  it('když funkce chybí nebo nejde, nahraje se postaru', async () => {
    const r2 = createR2(fakeSb(async () => ({ data: null, error: { message: 'Failed to send a request' } })));
    expect(await r2.prepareUpload({ kind: 'challenge', mimeType: 'video/mp4', size: 10 })).toBeNull();
  });
});
