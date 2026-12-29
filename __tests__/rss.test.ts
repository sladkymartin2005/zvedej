import { describe, expect, test } from '@jest/globals';
import { groupResults, isHiddenEvent, isNonCompetition, resultTitle, withLastSeason } from '../src/lib/rss';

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

describe('výsledky svazu na přelomu roku', () => {
  const item = (year: number, id: number, title = 'Extraliga mužů') => {
    const link = `https://www.vzpirani.cz/rok-${year}?id=${id}&action=detail`;
    return { id: link, title, link, updated: null };
  };
  const saved = [item(2026, 2), item(2026, 3), item(2025, 2)];

  test('v lednu, než svaz něco vydá, zůstane loňská sezóna', () => {
    expect(withLastSeason([], saved, 2027)).toEqual([item(2026, 2), item(2026, 3)]);
  });
  test('letošní výsledky jsou první a loňské pod nimi', () => {
    expect(withLastSeason([item(2027, 2)], saved, 2027)).toEqual([item(2027, 2), item(2026, 2), item(2026, 3)]);
  });
  test('během roku se nic nezdvojí', () => {
    expect(withLastSeason([item(2026, 2)], [item(2026, 2), item(2026, 3)], 2026)).toEqual([item(2026, 2)]);
  });
  test('loňský výsledek má v názvu rok, letošní ne', () => {
    expect(resultTitle(item(2026, 2), 2027)).toBe('Extraliga mužů 2026');
    expect(resultTitle(item(2027, 2), 2027)).toBe('Extraliga mužů');
    expect(resultTitle(item(2026, 2, 'MČR 2026'), 2027)).toBe('MČR 2026');
  });
});

test('výsledky se dělí do skupin a pohárové závody nikam nezapadnou omylem', () => {
  const r = (title: string) => ({ id: title, title, link: title, updated: null });
  const titles = [
    'Extraliga mužů',
    '2. liga žen',
    'Liga ml. a st. žáků',
    'Liga Masters',
    'MČR',
    'Český pohár mužů a žen',
    'Velká cena Plzně',
  ];
  expect(groupResults(titles.map(r)).map((g) => [g.key, g.items.map((i) => i.title)])).toEqual([
    ['mcr', ['MČR']],
    ['men', ['Extraliga mužů']],
    ['women', ['2. liga žen']],
    ['youth', ['Liga ml. a st. žáků', 'Liga Masters']],
    ['other', ['Český pohár mužů a žen', 'Velká cena Plzně']],
  ]);
});
