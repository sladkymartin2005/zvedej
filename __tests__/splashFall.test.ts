import { expect, test } from '@jest/globals';
import { FALL_PHASES, FALL_TOTAL_MS, HOLD_MS, fallKeyframes } from '../src/lib/splashFall';

test('činka začne nahoře, po každém odrazu dopadne na zem a odrazy se zmenšují', () => {
  expect(FALL_PHASES[0].to).toBe(0);
  expect(FALL_PHASES[FALL_PHASES.length - 1].to).toBe(0);
  const tops = FALL_PHASES.map((p) => p.to).filter((h) => h > 0);
  expect(tops).toEqual([...tops].sort((a, b) => b - a));
  expect(tops[0]).toBeLessThan(1);
});

test('klíčové snímky pro web navazují a pokrývají celou dobu pádu', () => {
  const frames = fallKeyframes((h) => ({ opacity: h }));
  const offsets = frames.map((f) => Number(f.offset));
  expect(offsets[0]).toBe(0);
  expect(offsets[1]).toBeCloseTo(HOLD_MS / FALL_TOTAL_MS);
  expect(offsets[offsets.length - 1]).toBe(1);
  offsets.slice(1).forEach((o, i) => expect(o).toBeGreaterThan(offsets[i]));
  expect(frames.map((f) => f.opacity)).toEqual([1, 1, ...FALL_PHASES.map((p) => p.to)]);
});
