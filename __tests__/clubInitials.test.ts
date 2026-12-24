import { describe, expect, it } from '@jest/globals';
import { CLUBS } from '../src/data/clubs';
import { clubInitials } from '../src/lib/clubs';

describe('Iniciály klubu', () => {
  it.each([
    // právní formu klubu vynechá
    ['TJ Slavoj Plzeň', 'SP'],
    ['SKV Baník Havířov', 'BH'],
    ['C.S.S.K. Havířov', 'HA'],
    // obecná slova o klubu nic neříkají, rozhoduje jméno nebo město
    ['Vzpírání Olomouc', 'OL'],
    ['Vzpírání Opava', 'OP'],
    ['SK vzpírání Sokolov', 'SO'],
    ['Weightlifting club Brno', 'BR'],
    ['Barbell Club Praha', 'BP'],
    ['Spolek přátel činek Olomouc', 'PČ'],
    // předložky, čísla ani dovětek v závorce se nepočítají
    ['Vzpírání Brandýs nad Labem', 'BL'],
    ['TJ při Domu dětí a mládeže VALMEZ', 'DD'],
    ['TJ Sokol Plzeň 1', 'SP'],
    ['Weightlifting České Budějovice (AÚS ČB)', 'ČB'],
    // jediné slovo dá první dvě písmena
    ['TJ Holešov', 'HO'],
    ['TJ Šumperk', 'ŠU'],
    // když nezbude nic, vezme se název tak, jak je
    ['Weightlifting club 2020', 'WE'],
    ['TJ', 'TJ'],
    ['', '?'],
  ])('%s → %s', (name, initials) => {
    expect(clubInitials(name)).toBe(initials);
  });

  it('každý klub ze seznamu má dvě velká písmena a žádná nevhodná', () => {
    const all = CLUBS.map((c) => clubInitials(c.name));
    expect(all.filter((i) => !/^\p{Lu}{2}$/u.test(i))).toEqual([]);
    expect(all.filter((i) => ['WC', 'SS', 'KK'].includes(i))).toEqual([]);
  });
});
