import { describe, expect, it } from '@jest/globals';
import { coverSize, GROUP_SIZE, reelMode, reelRefs, reelUrl } from '../src/components/reels/reelWindow';
import { createR2 } from '../src/lib/api/r2';

const videos = Array.from({ length: 200 }, (_, i) => ({
  videoUrl: `r2:challenge/u${i}/video.mp4`,
  thumbnailUrl: `r2:challenge/u${i}/thumb.jpg`,
}));

describe('Dlouhý seznam videí ve výzvě', () => {
  it('na kterékoli pozici má jediný přehrávač a nejvýše dva sousední náhledy', () => {
    for (let active = 0; active < videos.length; active++) {
      const modes = videos.map((_, i) => reelMode(i, active, true));
      expect(modes[active]).toBe('play');
      expect(modes.filter((m) => m === 'play')).toHaveLength(1);
      expect(modes.filter((m) => m === 'preview').length).toBeLessThanOrEqual(2);
      expect(reelMode(active, active, false)).toBe('empty');
      expect(reelMode(active + 1, active, false)).toBe('empty');
    }
  });

  it('připraví oba sousedy i přes hranici skupiny a nepodepisuje stejné adresy dvakrát', async () => {
    const calls: string[][] = [];
    const r2 = createR2({
      functions: {
        async invoke(_name: string, { body }: { body: { refs: string[] } }) {
          calls.push(body.refs);
          const urls = Object.fromEntries(body.refs.map((ref) => [ref, 'https://test/' + ref.slice(3)]));
          return { data: { urls, expiresIn: 3600 }, error: null };
        },
      },
    } as never);
    const group = (i: number) => reelRefs(videos, Math.floor(i / GROUP_SIZE));
    expect(group(0)).toHaveLength(20);
    const [, next] = await Promise.all([r2.resolve(group(0)), r2.resolve(group(GROUP_SIZE))]);
    expect(next[videos[GROUP_SIZE].videoUrl]).toBeTruthy();
    for (const i of [...videos.keys(), ...Array.from(videos.keys()).reverse()]) {
      const refs = group(i);
      expect(refs.length).toBeLessThanOrEqual(24);
      const urls = await r2.resolve(refs);
      for (const v of videos.slice(Math.max(0, i - 1), i + 2)) {
        expect(reelUrl(v.videoUrl, urls)).toBeTruthy();
        expect(reelUrl(v.thumbnailUrl, urls)).toBeTruthy();
      }
    }
    expect(calls.flat()).toHaveLength(400);
    expect(new Set(calls.flat()).size).toBe(400);
  });

  it('rozliší čekání a chybu, běžné adresy fungují i bez R2', () => {
    const ref = videos[0].videoUrl;
    expect(reelUrl(ref, {})).toBeUndefined();
    expect(reelUrl(ref, { [ref]: '' })).toBe('');
    const videoUrl = 'https://test/video.mp4';
    expect(reelRefs([{ videoUrl, thumbnailUrl: null }], 0)).toEqual([]);
    expect(reelUrl(videoUrl, {})).toBe(videoUrl);
  });
});

describe('Video přes celou plochu', () => {
  it('zachová poměr stran a vyplní celou plochu bez pruhů', () => {
    for (const [width, height] of [[320, 506], [375, 557], [390, 844], [844, 390]]) {
      const box = { width, height };
      expect(coverSize(box, null)).toEqual(box);
      for (const [w, h] of [[720, 1280], [1280, 720], [1080, 1080], [1080, 1440]]) {
        const size = coverSize(box, { width: w, height: h });
        expect(size.width / size.height).toBeCloseTo(w / h);
        // vyplní celou plochu bez pruhů: jeden rozměr přesně sedí, druhý přesahuje
        expect(Math.min(size.width / width, size.height / height)).toBeCloseTo(1);
      }
    }
  });
});
