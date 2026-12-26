import { describe, expect, test } from '@jest/globals';
import {
  bestLifts,
  bestMeet,
  bestPoints,
  chartLabels,
  chartValue,
  fillOrganizers,
  formatMetric,
  givesMedals,
  meetPoints,
  meetsByYear,
  meetSinclair,
  meetTotal,
  meetValue,
  profilePrs,
  yearBests,
} from '../src/lib/meets';
import { EMPTY_TRAINING, mergeTraining } from '../src/lib/training';
import { organizer, shortPlace } from '../src/lib/place';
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
  test('výsledky roku skládají maxima z různých závodů, slepené jsou z jednoho', () => {
    const list = [meet('a', '2026-01-01', 100, 110), meet('b', '2026-02-01', 90, 125)];
    expect(bestLifts(list)).toEqual({ snatch: 100, cleanJerk: 125, total: 225 });
    expect(bestLifts([])).toEqual({ snatch: null, cleanJerk: null, total: null });
    expect(bestMeet(list)?.id).toBe('b');
    // při shodě dřívější, závod bez dvojboje se nepočítá
    expect(bestMeet([meet('d', '2026-03-01', 95, 120), ...list])?.id).toBe('b');
    expect(bestMeet([meet('e', '2026-03-01', 130, null)])).toBeNull();
  });
  test('Sinclair se počítá z hmotnosti v den závodu, bez hmotnosti, pohlaví nebo dvojboje není', () => {
    const m = { snatch: 110, cleanJerk: 138, bodyweight: 85 };
    expect(meetSinclair(m, 'M')).toBeCloseTo(248 * Math.pow(10, 0.722762521 * Math.log10(85 / 193.609) ** 2), 6);
    expect(meetSinclair({ ...m, bodyweight: 80.55 }, 'M')!).toBeGreaterThan(meetSinclair(m, 'M')!);
    expect(meetSinclair({ ...m, bodyweight: null }, 'M')).toBeNull();
    expect(meetSinclair({ ...m, snatch: null }, 'M')).toBeNull();
    expect(meetSinclair(m, null)).toBeNull();
  });
  test('Sinclairy trhu a nadhozu dají dohromady Sinclair dvojboje', () => {
    const a = { ...meet('a', '2026-01-01', 100, 110), bodyweight: 80 };
    const b = { ...meet('b', '2026-02-01', 90, 125), bodyweight: 90 };
    const p = meetPoints(a, 'M');
    expect(p.snatch! + p.cleanJerk!).toBeCloseTo(p.total!, 6);
    // jeden pokus má body i bez dvojboje
    expect(meetPoints({ ...a, cleanJerk: null }, 'M')).toEqual({ snatch: p.snatch, cleanJerk: null, total: null });
    // maxima roku: každý výkon podle hmotnosti ze svého závodu
    const best = bestPoints([a, b], 'M');
    expect(best.snatch).toBe(p.snatch);
    expect(best.cleanJerk).toBe(meetPoints(b, 'M').cleanJerk);
    expect(best.total).toBeCloseTo(best.snatch! + best.cleanJerk!, 6);
    expect(bestPoints([a, { ...b, bodyweight: null }], 'M').total).toBeNull();
  });
  test.each([
    ['', true],
    ['Pohár starosty Města Boskovice', true],
    ['Mistrovství ČR ml. žáků + finále ligy ml. žáků', true],
    ['3. kolo extraligy mužů – skupina o titul', true],
    ['3. kolo I. liga žen', true],
    ['Poslední kolo první ligy', true],
    ['1. kolo extraliga mužů - Hellas, Olomouc, Holešov', false],
    ['2. kolo 1. liga mužů', false],
    ['Extraliga žen OST - SUCH - CFD', false],
    ['3. kolo II. liga žen a II. liga mužů sk. E', false],
    ['3. kolo III. liga mužů sk. C', false],
    ['3. kolo IV. liga mužů', false],
    ['Finále IV. ligy mužů', false],
    ['2. liga mužů', false],
    ['Čtvrtá liga', false],
    ['3. kolo ligy juniorů sk. A', false],
    ['3. kolo liga mladších a starších žáků sk. A', false],
    ['1. kolo liga masters', false],
    ['VŠ liga', false],
    ['Finále ligy juniorů', true],
    ['Finále liga starších žáků', true],
    ['Semifinále ligy juniorů', false],
  ])('medaile: „%s“ → %s', (name, medals) => {
    expect(givesMedals(name)).toBe(medals);
  });
  test('hmotnost do grafu je na setiny, bez zapsané (nebo skryté) hmotnosti není', () => {
    const m = { ...meet('a', '2026-01-01', 110, 138), bodyweight: 84.35 };
    expect(formatMetric(meetValue(m, 'weight', null), 'weight', 'kg', { suffix: false })).toBe('84,35');
    expect(formatMetric(308, 'sinclair', 'kg')).toBe('308,0000');
    expect(formatMetric(312.34567, 'sinclair', 'kg')).toBe('312,3457');
    expect(chartValue(312.34567, 'sinclair', 'kg')).toBe('312,3');
    expect(chartValue(68.85, 'weight', 'kg')).toBe('68,9');
    expect(chartValue(70, 'weight', 'kg')).toBe('70,0');
    expect(chartValue(112, 'snatch', 'kg')).toBe('112');
    expect(meetValue(meet('b', '2026-01-01', 110, 138), 'weight', 'M')).toBeNull();
  });
  test('v roce je označený jeden nejlepší trh a jeden nejlepší nadhoz, při shodě dřívější', () => {
    const list = [meet('c', '2026-09-01', 95, 118), meet('a', '2026-01-01', 90, 120), meet('b', '2026-06-01', 95, 120)];
    expect(yearBests(list)).toEqual({ snatch: 'b', cleanJerk: 'a' });
    expect(yearBests([meet('x', '2026-01-01', null, 100)])).toEqual({ snatch: null, cleanJerk: 'x' });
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

describe('osobáky ze závodů na profilu', () => {
  const day = '2026-01-01';
  // totéž, co dělá aplikace: zapíše změnu do profilu a zapamatuje si původ
  const run = (p: { prSnatch: number | null; prCleanJerk: number | null }, meets: Meet[], origin = {}) => {
    const r = profilePrs(p, meets, origin);
    return { p: { ...p, ...r.patch }, origin: r.origin, changed: Object.keys(r.patch).length > 0 };
  };
  test('zvýší jen to, co je lepší než profil, a podruhé už nic nemění', () => {
    const a = run({ prSnatch: 100, prCleanJerk: 130 }, [meet('a', day, 105, 120)]);
    expect(a.p).toEqual({ prSnatch: 105, prCleanJerk: 130 });
    expect(run(a.p, [meet('a', day, 105, 120)], a.origin).changed).toBe(false);
  });
  test('oprava překlepu a smazání vrátí předchozí hodnotu', () => {
    const typo = run({ prSnatch: 100, prCleanJerk: null }, [meet('a', day, 205, 120)]);
    const fixed = run(typo.p, [meet('a', day, 102, 120)], typo.origin);
    expect(fixed.p).toEqual({ prSnatch: 102, prCleanJerk: 120 });
    expect(run(fixed.p, [], fixed.origin).p).toEqual({ prSnatch: 100, prCleanJerk: null });
  });
  test('ručně zadaný vyšší osobák smazání závodu nesníží', () => {
    const a = run({ prSnatch: 100, prCleanJerk: 130 }, [meet('a', day, 105, 120)]);
    expect(run({ ...a.p, prSnatch: 110 }, [], a.origin).p.prSnatch).toBe(110);
  });
  test('zlomky z liber se po uložení na desetiny nezacyklí a nesmyslná váha se nepřevezme', () => {
    const a = run({ prSnatch: null, prCleanJerk: null }, [meet('a', day, 99.79, 400)]);
    expect(a.p).toEqual({ prSnatch: 99.8, prCleanJerk: null });
    expect(run(a.p, [meet('a', day, 99.79, 400)], a.origin).changed).toBe(false);
  });
});

test('oddálený graf ukáže čísla jen tam, kde se nepřekrývají, u vybraného závodu vždy', () => {
  const at = (...a: Parameters<typeof chartLabels>) => chartLabels(...a).flatMap((on, i) => (on ? [i] : []));
  expect(at(4, 60, 3)).toEqual([0, 1, 2, 3]);
  expect(at(7, 25, 6)).toEqual([0, 2, 4, 6]);
  expect(at(7, 25, 3)).toEqual([0, 3, 6]);
});

describe('Pořadatel a místo z kalendáře', () => {
  test.each([
    ['TJ Slavoj Plzeň - Třebízského 2702/12 301 00 Plzeň', 'TJ Slavoj Plzeň', 'Plzeň'],
    ['SKVOZ Horní Suchá - MFC Sušanka - Těrlická 1257/24a Horní Suchá 735 35', 'SKVOZ Horní Suchá', 'Horní Suchá'],
    ['TJ Sokol Nový Hrozenkov - Nový Hrozenkov 437 - 756 04', 'TJ Sokol Nový Hrozenkov', 'Nový Hrozenkov'],
    ['Vzpírání TJ Holešov - Zlínská 991 Holešov 769 01', 'Vzpírání TJ Holešov', 'Holešov'],
    ['Barbell Club Praha - Pod Sychrovem 1575 - Praha 10 - 101 00', 'Barbell Club Praha', 'Praha'],
    ['SK Vzpírání Teplice z.s. - areál Teplických strojíren - Hřbitovní ulice 415 01', 'SK Vzpírání Teplice z.s.', 'Teplice'],
    ['TJ Holešov', 'TJ Holešov', 'Holešov'],
    ['Batumi - Gruzie', null, 'Batumi'],
    ['Fakulta sportovních studií MU Brno', null, 'Brno'],
    [null, null, null],
  ])('%s', (address, club, city) => {
    expect(organizer(address)).toBe(club);
    expect(shortPlace(address)).toBe(city);
  });
  test('dřív vybraným závodům se pořadatel doplní, smazaný se nevrací', () => {
    const e = {
      id: 'e',
      link: '',
      title: 'Liga mužů',
      date: '2026-05-02',
      place: 'TJ Slavoj Plzeň - Třebízského 2702/12 301 00 Plzeň',
    };
    const old = { ...meet('a', '2026-05-02', 90, 110), name: 'Liga mužů' };
    expect(fillOrganizers([old], [e])).toMatchObject([{ organizer: 'TJ Slavoj Plzeň', place: 'Plzeň' }]);
    expect(
      fillOrganizers(
        [
          { ...old, organizer: '' },
          { ...old, name: 'Jiný' },
        ],
        [e],
      ),
    ).toEqual([]);
  });
});
