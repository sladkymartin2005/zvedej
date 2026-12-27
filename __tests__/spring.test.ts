import { describe, expect, it } from '@jest/globals';
import { mapRange, springAt, springFrames } from '../src/lib/spring';

describe('springAt', () => {
  it('začíná v aktuálním místě s aktuální rychlostí', () => {
    for (const damping of [1, 0.8]) {
      const s = springAt(10, 100, -250, 0, { damping });
      expect(s.x).toBeCloseTo(10);
      expect(s.v).toBeCloseTo(-250);
    }
  });

  it('rychlost odpovídá změně polohy', () => {
    for (const damping of [1, 0.8]) {
      const at = (t: number) => springAt(0, 100, 400, t, { response: 0.4, damping });
      const h = 1e-5;
      expect(at(0.1).v).toBeCloseTo((at(0.1 + h).x - at(0.1 - h).x) / (2 * h), 1);
    }
  });

  it('bez překmitu nepřejede cíl', () => {
    for (let t = 0; t < 1; t += 0.01) expect(springAt(0, 100, 0, t, { damping: 1 }).x).toBeLessThanOrEqual(100);
  });

  it('jde přerušit: pokračování z půlky je stejné jako celý pohyb', () => {
    const half = springAt(0, 100, 0, 0.1);
    expect(springAt(half.x, 100, half.v, 0.1).x).toBeCloseTo(springAt(0, 100, 0, 0.2).x);
  });
});

describe('springFrames', () => {
  it('končí přesně v cíli a hned, jak už není rozdíl vidět', () => {
    const f = springFrames(0, 300, 0, { response: 0.35 }, 0.3);
    expect(f[0]).toBe(0);
    expect(f[f.length - 1]).toBe(300);
    expect(f.length).toBeLessThan(45);
  });

  it('má aspoň dva snímky i bez pohybu', () => {
    expect(springFrames(5, 5, 0, {}, 0.3)).toEqual([5, 5]);
  });
});

describe('mapRange', () => {
  it('mezi body počítá poměrně a za kraji stojí', () => {
    expect(mapRange(0.5, [0, 1, 2], [0, 10, 40])).toBe(5);
    expect(mapRange(1.5, [0, 1, 2], [0, 10, 40])).toBe(25);
    expect(mapRange(-1, [0, 1, 2], [0, 10, 40])).toBe(0);
    expect(mapRange(3, [0, 1, 2], [0, 10, 40])).toBe(40);
  });

  it('s extend pokračuje za kraj', () => {
    expect(mapRange(-1, [0, 1], [0, 10], true)).toBe(-10);
    expect(mapRange(3, [0, 1, 2], [0, 10, 40], true)).toBe(70);
  });
});
