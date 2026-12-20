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
