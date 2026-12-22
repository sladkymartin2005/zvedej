import { describe, expect, test } from '@jest/globals';
import { bestLifts, bestMeet, meetPlates, meetRecords, meetsByYear, meetTotal } from '../src/lib/meets';
import { EMPTY_TRAINING, mergeTraining } from '../src/lib/training';
import type { Meet } from '../src/lib/types';

const meet = (id: string, date: string, snatch: number | null, cleanJerk: number | null, updatedAt = date): Meet => ({
  id,
  date,
  name: id,
  place: 'Plzeň',
  clubId: null,
  clubName: null,
  snatch,
  cleanJerk,
  weightCategory: null,
  rank: null,
  updatedAt,
});

describe('historie závodů', () => {
  test('dvojboj je součet, bez platného pokusu není', () => {
    expect(meetTotal(meet('a', '2026-01-01', 90, 115))).toBe(205);
    expect(meetTotal(meet('a', '2026-01-01', null, 115))).toBeNull();
  });
  test('nejlepší dvojboj je z jednoho závodu, ne součet rekordů', () => {
    const list = [meet('a', '2026-01-01', 100, 110), meet('b', '2026-02-01', 90, 125)];
    expect(bestLifts(list)).toEqual({ snatch: 100, cleanJerk: 125, total: 215 });
    expect(bestLifts([])).toEqual({ snatch: null, cleanJerk: null, total: null });
  });
  test('osobáky se počítají podle data závodu, ne podle pořadí zápisu', () => {
    const r = meetRecords([meet('c', '2026-03-01', 95, 120), meet('a', '2025-01-01', 90, 120), meet('b', '2025-06-01', 88, 125)]);
    expect(r.get('a')).toEqual([]);
    expect(r.get('b')).toEqual(['cleanJerk', 'total']);
    expect(r.get('c')).toEqual(['snatch', 'total']);
  });
  test('nejlepší závod je ten s nejvyšším dvojbojem, při shodě dřívější', () => {
    const list = [meet('a', '2026-01-01', 100, 120), meet('b', '2026-02-01', 95, 125), meet('c', '2026-03-01', 130, null)];
    expect(bestMeet(list)?.id).toBe('a');
    expect(bestMeet([meet('c', '2026-03-01', 130, null)])).toBeNull();
  });
  test('naložení osy počítá s osou a uzávěry', () => {
    expect(meetPlates(106, 'M')).toEqual({ plates: [25, 15, 0.5], collar: true });
    expect(meetPlates(60, 'F').plates).toEqual([20]);
    expect(meetPlates(20, 'M')).toEqual({ plates: [], collar: false });
    expect(meetPlates(5, 'M').plates).toEqual([]);
  });
  test('seskupí po letech od nejnovějšího', () => {
    const g = meetsByYear([meet('a', '2025-01-01', 1, 1), meet('c', '2026-03-01', 1, 1), meet('b', '2025-06-01', 1, 1)]);
    expect(g.map((y) => [y.title, y.data.map((m) => m.id)])).toEqual([
      ['2026', ['c']],
      ['2025', ['b', 'a']],
    ]);
  });
  test('synchronizace: závody z obou zařízení se spojí, novější úprava vyhraje, smazaný se nevrátí', () => {
    const phone = {
      ...EMPTY_TRAINING,
      meets: [meet('a', '2026-01-01', 90, 110, '2026-01-02'), meet('b', '2026-02-01', 80, 100)],
      updatedAt: '2026-03-02',
    };
    const server = {
      ...EMPTY_TRAINING,
      meets: [meet('a', '2026-01-01', 92, 110, '2026-01-05'), meet('c', '2026-02-05', 85, 105), meet('d', '2026-02-06', 1, 1)],
      deleted: ['b'],
      updatedAt: '2026-03-01',
    };
    const m = mergeTraining(phone, server).meets!;
    expect(m.map((x) => x.id).sort()).toEqual(['a', 'c', 'd']);
    expect(m.find((x) => x.id === 'a')?.snatch).toBe(92);
  });
});
