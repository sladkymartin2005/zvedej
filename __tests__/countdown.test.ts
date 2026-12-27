import { describe, expect, test } from '@jest/globals';
import { daysTo, isGoing, markGoing, nextGoing, refreshGoing } from '../src/lib/countdown';
import { mergeTraining } from '../src/lib/training';
import type { FeedItem, TrainingData } from '../src/lib/types';

const event = (id: string, date: string, more: Partial<FeedItem> = {}): FeedItem => ({
  id,
  title: `Závod ${id}`,
  link: 'https://www.vzpirani.cz/x',
  date,
  place: 'Vzpírání Boskovice - Slovákova 2006/8 680 01 Boskovice',
  ...more,
});
const now = new Date('2026-12-26T10:00:00Z');

describe('Odpočet do závodu', () => {
  test('počítá dny i přes změnu času', () => {
    expect(daysTo('2027-01-24', '2026-12-26')).toBe(29);
    expect(daysTo('2027-03-29', '2027-03-27')).toBe(2);
    expect(daysTo('2026-11-01', '2026-10-24')).toBe(8);
    expect(daysTo('2026-12-25', '2026-12-26')).toBe(0);
  });

  test('ukáže nejbližší označený závod, i když právě probíhá', () => {
    let list = markGoing(undefined, event('a', '2027-02-10'), true, now);
    list = markGoing(list, event('b', '2026-12-25', { endDate: '2026-12-27' }), true, now);
    expect(nextGoing(list, '2026-12-26')?.id).toBe('b');
    expect(nextGoing(list, '2026-12-28')?.id).toBe('a');
    expect(nextGoing(markGoing(list, event('a', '2027-02-10'), false, now), '2026-12-28')).toBeNull();
    expect(list[0].place).toBe('Boskovice');
  });

  test('dávno proběhlé závody se zapomenou', () => {
    const old = markGoing(undefined, event('a', '2026-09-01'), true, new Date('2026-08-20T10:00:00Z'));
    expect(markGoing(old, event('b', '2027-02-10'), true, now).map((m) => m.id)).toEqual(['b']);
  });

  test('přesunutý závod se opraví, beze změny zůstane stejný seznam', () => {
    const list = markGoing(undefined, event('a', '2027-02-10'), true, now);
    expect(refreshGoing(list, [event('a', '2027-02-10')])).toBe(list);
    expect(refreshGoing(list, [])).toBe(list);
    expect(refreshGoing(list, [event('a', '2027-02-17')])?.[0]).toMatchObject({ date: '2027-02-17', going: true });
  });

  test('zrušené označení se nevrátí z druhého zařízení a jde znovu zapnout', () => {
    const data = (goingMeets: TrainingData['goingMeets'], updatedAt: string): TrainingData => ({
      version: 1, plans: [], logs: [], maxes: {}, customExercises: [], goingMeets, updatedAt,
    });
    const e = event('a', '2027-02-10');
    const on = markGoing(undefined, e, true, now);
    const off = markGoing(on, e, false, new Date('2026-12-26T11:00:00Z'));
    const again = markGoing(off, e, true, new Date('2026-12-26T12:00:00Z'));
    // druhé zařízení má novější jiná data, ale starší označení
    expect(isGoing(mergeTraining(data(off, '1'), data(on, '2')).goingMeets, 'a')).toBe(false);
    expect(isGoing(mergeTraining(data(off, '2'), data(again, '1')).goingMeets, 'a')).toBe(true);
  });
});
