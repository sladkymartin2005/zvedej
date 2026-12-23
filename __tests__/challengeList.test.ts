import { describe, expect, test } from '@jest/globals';
import { createLikeQueue, keepOrder, randomPage, reportText, shuffle } from '../src/lib/challenge';

const v = (id: string, likesCount = 0) => ({ id, likesCount });

describe('Seznam videí výzvy', () => {
  test('po návratu z profilu zůstane pořadí a rozkoukané video na místě', () => {
    const r = keepOrder([v('b', 1), v('a'), v('c')], [v('a'), v('b', 2), v('c'), v('d')]);
    expect(r.map((x) => x.id)).toEqual(['b', 'a', 'c', 'd']);
    expect(r[0].likesCount).toBe(2);
  });
  test('smazané nebo skryté video ze seznamu zmizí', () => {
    expect(keepOrder([v('a'), v('b')], [v('b')]).map((x) => x.id)).toEqual(['b']);
  });
  test('první načtení nechá pořadí ze serveru', () => {
    expect(keepOrder(null, [v('b'), v('a')]).map((x) => x.id)).toEqual(['b', 'a']);
  });
});

describe('Lajky', () => {
  const setup = (fail = 0) => {
    const sent: string[] = [];
    let release: (() => void)[] = [];
    let left = fail;
    const queue = createLikeQueue(async (id, liked) => {
      await new Promise<void>((r) => release.push(r));
      if (left-- > 0) throw new Error('offline');
      sent.push(`${id}:${liked}`);
    });
    const go = async () => {
      for (let i = 0; i < 6; i++) {
        release.splice(0).forEach((r) => r());
        await new Promise((r) => setTimeout(r, 0));
      }
    };
    return { sent, queue, go };
  };

  test('rychlé klepání pošle jen první a poslední stav, nikdy dva najednou', async () => {
    const { sent, queue, go } = setup();
    const all = [queue('x', true), queue('x', false), queue('x', true), queue('x', false)];
    await go();
    await Promise.all(all);
    expect(sent).toEqual(['x:true', 'x:false']);
  });
  test('když konečný stav odpovídá odeslanému, nic dalšího se neposílá', async () => {
    const { sent, queue, go } = setup();
    const all = [queue('x', true), queue('x', false), queue('x', true)];
    await go();
    await Promise.all(all);
    expect(sent).toEqual(['x:true']);
  });
  test('při chybě se vrátí stav, který opravdu platí na serveru', async () => {
    const { queue, go } = setup(1);
    // nelajknuté → klepnutí → rychle další klepnutí, první odeslání selže
    const all = [queue('x', true), queue('x', false)];
    await go();
    for (const r of await Promise.all(all)) expect(r).toMatchObject({ ok: false, state: false });
  });
  test('různá videa na sebe nečekají', async () => {
    const { sent, queue, go } = setup();
    const all = [queue('x', true), queue('y', true)];
    await go();
    await Promise.all(all);
    expect(sent.sort()).toEqual(['x:true', 'y:true']);
  });
});

describe('Text nahlášení', () => {
  test('důvod, podrobnosti a prohlášení se vejdou do limitu databáze', () => {
    expect(reportText(['Spam', '  opakovaně  ', ''])).toBe('Spam – opakovaně');
    expect(reportText(['Spam', 'x'.repeat(900)]).length).toBe(500);
  });
});

describe('Náhodný výběr videí', () => {
  // stránka seřazená podle id jako na serveru: od daného id včetně, nebo jen před ním
  const ids = Array.from({ length: 10 }, (_, i) => String(i));
  const page = (r: { from?: string; before?: string }, limit: number) =>
    Promise.resolve(ids.filter((id) => (r.from ? id >= r.from : id < r.before!)).slice(0, limit));

  test('bere videa od náhodného místa a přes konec pokračuje od začátku', async () => {
    expect(await randomPage(page, '7', 5)).toEqual(['7', '8', '9', '0', '1']);
  });
  test('stejné místo vrátí stejný výběr, seznam se po návratu nezmění', async () => {
    expect(await randomPage(page, '4', 3)).toEqual(await randomPage(page, '4', 3));
  });
  test('když je videí málo, vrátí každé právě jednou', async () => {
    expect((await randomPage(page, '3', 200)).sort()).toEqual(ids);
  });
  test('míchání dá každému videu stejnou šanci být první', () => {
    const first: Record<string, number> = {};
    for (let i = 0; i < 6000; i++) {
      const [a] = shuffle(['a', 'b', 'c']);
      first[a] = (first[a] ?? 0) + 1;
    }
    for (const n of Object.values(first)) expect(Math.abs(n - 2000)).toBeLessThan(250);
  });
});
