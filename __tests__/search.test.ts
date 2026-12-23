import { expect, test } from '@jest/globals';
import { matchesSearch } from '../src/lib/search';

test('hledání závodu nezáleží na mezerách, tečkách ani diakritice', () => {
  const title = '3. kolo extraliga mužů Havířov';
  for (const q of ['3.kolo', '3. kolo', '3 kolo', '3kolo', 'EXTRALIGA muzu', 'havirov', '', ' '])
    expect(matchesSearch(title, q)).toBe(true);
  for (const q of ['4.kolo', 'plzeň']) expect(matchesSearch(title, q)).toBe(false);
  expect(matchesSearch('13. kolo', '3.kolo')).toBe(false);
});

test('číslo ligy jde napsat arabsky i římsky a v jakémkoli pádu', () => {
  const second = '3. kolo II. liga žen a II. liga mužů sk. E';
  for (const q of ['3. kolo 2. ligy mužů', '3 kolo 2 liga muzu', '3.kolo 2.liga', '2. lig', '2ligy', 'II. ligy mužů', 'ii', '2. liga 3. kolo', '2. liga sk. E'])
    expect([q, matchesSearch(second, q)]).toEqual([q, true]);
  for (const q of ['3. kolo 3. ligy mužů', '2. kolo 2. ligy', '1. liga', '2. liga sk. B'])
    expect([q, matchesSearch(second, q)]).toEqual([q, false]);
  expect(matchesSearch('3. kolo III. liga mužů sk. A', '3. kolo 2. ligy mužů')).toBe(false);
  expect(matchesSearch('3. kolo III. liga mužů sk. A', '3. ligy')).toBe(true);
  expect(matchesSearch('1. kolo IV. liga mužů', '4. liga')).toBe(true);
  expect(matchesSearch('2. kolo ligy juniorů sk. A', 'liga juniorů sk. A')).toBe(true);
  expect(matchesSearch('2. kolo liga mladších a starších žáků', '2. liga')).toBe(false);
  expect(matchesSearch('Praha 21. 3. II. liga', '2. liga')).toBe(true);
});
