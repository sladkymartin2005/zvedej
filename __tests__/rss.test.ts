import { describe, expect, test } from '@jest/globals';
import { isHiddenEvent, isNonCompetition } from '../src/lib/rss';

describe('kalendář svazu', () => {
  test('oponentura SCM se v kalendáři neukazuje', () => {
    expect(isHiddenEvent('Oponentura SCM')).toBe(true);
    expect(isHiddenEvent('GP Plzně')).toBe(false);
    expect(isHiddenEvent('VH ČSV')).toBe(false);
  });
  test('při zápisu závodu se nabízejí jen soutěže', () => {
    for (const e of ['Oponentura SCM', 'VELIKONOCE', 'VH ČSV', 'Antidopingový webinář']) expect(isNonCompetition(e)).toBe(true);
    for (const e of ['VŠ liga', 'MVC Holešova', 'Memoriál Karla Saitla', 'ME masters']) expect(isNonCompetition(e)).toBe(false);
  });
});
