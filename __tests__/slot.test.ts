import { describe, expect, test } from '@jest/globals';
import { slotCells, slotDirection } from '../src/lib/slot';

const keys = (text: string) => Object.fromEntries(slotCells(text).map((c) => [c.key, c.char]));

describe('protáčení čísel', () => {
  test('jednotky zůstanou jednotkami, i když číslice přibude', () => {
    const [a, b] = [keys('95 kg'), keys('105 kg')];
    expect(a.d0).toBe('5');
    expect(b.d0).toBe('5');
    expect(a.d1).toBe('9');
    expect(b.d1).toBe('0');
    expect(b.d2).toBe('1');
  });

  test('desetinná místa se nepletou s celými', () => {
    const [a, b] = [keys('99,5'), keys('100,5')];
    expect(a.d0).toBe('9');
    expect(b.d0).toBe('0');
    expect(a['d-2']).toBe('5');
    expect(b['d-2']).toBe('5');
    expect(a['c-1']).toBe(',');
  });

  test('klíče se v jednom čísle neopakují', () => {
    for (const t of ['1 234,56 bodu', '–', '72 kg', '']) {
      const all = slotCells(t).map((c) => c.key);
      expect(new Set(all).size).toBe(all.length);
    }
  });

  test('směr podle hodnoty', () => {
    expect(slotDirection('199 kg', '200 kg')).toBe(true);
    expect(slotDirection('72,5 kg', '72 kg')).toBe(false);
    expect(slotDirection('–', '180 kg')).toBe(true);
    expect(slotDirection('180 kg', '–')).toBe(false);
  });
});
