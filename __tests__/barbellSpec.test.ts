import { expect, test } from '@jest/globals';
import { BAR, BARBELL_RATIO, barbellRects } from '../src/lib/barbellSpec';

const rects = barbellRects(3);
const of = (part: string) => rects.filter((r) => r.part === part);

test('činka má skutečné poměry: osa 2200 mm, kotouč 450 mm, mezi přírubami 1310 mm', () => {
  expect(BARBELL_RATIO).toBeCloseTo(4.89, 2);
  expect(of('shaft')[0].h / of('plate')[0].h).toBeCloseTo(28 / 450);
  const [l, r] = of('flange');
  expect(r.x - (l.x + l.w)).toBe(1310);
});

test('kotouče a uzávěr se vejdou na nakládací část a obě strany jsou souměrné', () => {
  expect(of('plate')).toHaveLength(6);
  const left = rects.filter((r) => r.part !== 'shaft' && r.x + r.w <= BAR.length / 2);
  for (const p of left.filter((r) => r.part === 'plate' || r.part === 'collar')) {
    expect(p.x).toBeGreaterThan(0);
    expect(p.x + p.w).toBeLessThanOrEqual(BAR.sleeveLength);
  }
  const mirrored = left.map((r) => BAR.length - r.x - r.w).sort((a, b) => a - b);
  const right = rects.filter((r) => r.part !== 'shaft' && r.x > BAR.length / 2).map((r) => r.x);
  expect(right.sort((a, b) => a - b)).toEqual(mirrored);
});
