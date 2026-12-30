import { describe, expect, it } from '@jest/globals';
import { type SchemeParts, schemeParts, summarizeSets } from '../src/components/training/format';
import type { SetScheme, TrainingData } from '../src/lib/types';

const joined = (p: SchemeParts) => [p.base, p.load, p.extra].filter(Boolean).join(' ').replace(/\s/g, ' ');
const data = (maxes: Record<string, number>) => ({ maxes }) as unknown as TrainingData;
const label = (load: SetScheme['load'], maxes: Record<string, number> = { snatch: 100 }) =>
  joined(schemeParts({ id: 's', sets: 3, reps: 2, load } as SetScheme, data(maxes), null, 1, 'kg', 2.5));

describe('zápis nástupů bez zavináče', () => {
  it('procenta: nástupy × opakování, váha a procenta v závorce', () => {
    expect(label({ type: 'percent', value: 70, of: 'snatch' })).toBe('3 × 2 70 kg (70 %)');
  });
  it('bez zadaného maxima zůstanou jen procenta', () => {
    expect(label({ type: 'percent', value: 70, of: 'snatch' }, {})).toBe('3 × 2 70 %');
  });
  it('přesná kila', () => {
    expect(label({ type: 'kg', value: 80 })).toBe('3 × 2 80 kg');
  });
  it('RPE bez procent', () => {
    expect(label({ type: 'rpe', value: 8 })).toBe('3 × 2 RPE 8');
  });
  it('bez vah jen nástupy × opakování', () => {
    expect(label({ type: 'none' } as SetScheme['load'])).toBe('3 × 2');
  });
  it('rychlý zápis sloučí stejné nástupy', () => {
    const sets = [
      { reps: 2, kg: 70 },
      { reps: 2, kg: 70 },
      { reps: 2, kg: 75 },
      { reps: 10, kg: 0 },
    ];
    expect(summarizeSets(sets, 'kg').map(joined).join('|')).toBe('2 × 2 70 kg|1 × 2 75 kg|1 × 10');
  });
});
