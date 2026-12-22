import { expect, test } from '@jest/globals';
import { matchesSearch } from '../src/lib/search';

test('hledání závodu nezáleží na mezerách, tečkách ani diakritice', () => {
  const title = '3. kolo extraliga mužů Havířov';
  for (const q of ['3.kolo', '3. kolo', '3 kolo', '3kolo', 'EXTRALIGA muzu', 'havirov', '', ' '])
    expect(matchesSearch(title, q)).toBe(true);
  for (const q of ['4.kolo', 'plzeň']) expect(matchesSearch(title, q)).toBe(false);
  expect(matchesSearch('13. kolo', '3.kolo')).toBe(false);
});
