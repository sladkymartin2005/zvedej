import { afterEach, describe, expect, test } from '@jest/globals';
import { mergeTraining, sameTraining } from '../src/lib/training';
import { TrainingStore, type TrainingRemote } from '../src/lib/trainingStore';
import type { TrainingData, WorkoutLog } from '../src/lib/types';

/** Vymyšlená data, úložiště telefonu v paměti a server, který umí vypadnout. */
const log = (id: string, date = '2026-11-20'): WorkoutLog => ({ id, date, planId: null, dayId: null, title: id, exercises: [], createdAt: '' });
const base = (over: Partial<TrainingData> = {}): TrainingData => ({
  version: 1,
  plans: [],
  logs: [],
  maxes: {},
  customExercises: [],
  updatedAt: '2026-11-20T08:00:00.000Z',
  ...over,
});

function phone() {
  const mem = new Map<string, string>();
  return {
    mem,
    getItem: async (k: string) => mem.get(k) ?? null,
    setItem: async (k: string, v: string) => void mem.set(k, v),
    removeItem: async (k: string) => void mem.delete(k),
  };
}

function server(rows: Record<string, TrainingData> = {}) {
  const db = new Map(Object.entries(rows).map(([u, data]) => [u, { data, rev: 1 }]));
  const s = {
    online: true,
    saves: 0,
    loads: 0,
    db,
    ids: (u: string) => (db.get(u)?.data.logs ?? []).map((l) => l.id).sort(),
    remote: {
      rev: async (u: string) => {
        if (!s.online) throw new Error('offline');
        const r = db.get(u);
        return r ? String(r.rev) : null;
      },
      load: async (u: string) => {
        if (!s.online) throw new Error('offline');
        s.loads++;
        const r = db.get(u);
        return r ? { data: JSON.parse(JSON.stringify(r.data)), rev: String(r.rev) } : null;
      },
      save: async (u: string, data: TrainingData, rev: string | null) => {
        if (!s.online) throw new Error('offline');
        const cur = db.get(u);
        if ((cur ? String(cur.rev) : null) !== rev) return null; // mezitím zapsalo jiné zařízení
        s.saves++;
        db.set(u, { data: JSON.parse(JSON.stringify(data)), rev: (cur?.rev ?? 0) + 1 });
        return String((cur?.rev ?? 0) + 1);
      },
    } satisfies TrainingRemote,
  };
  return s;
}

const stores: TrainingStore[] = [];
const makeStore = (...a: ConstructorParameters<typeof TrainingStore>) => {
  const st = new TrainingStore(...a);
  stores.push(st);
  return st;
};
afterEach(() => stores.splice(0).forEach((s) => s.close()));

const add = (id: string) => (d: TrainingData) => ({ ...d, logs: [...d.logs, log(id)] });
const ids = (st: TrainingStore) => st.data.logs.map((l) => l.id).sort();

describe('Ukládání tréninků v telefonu a na serveru', () => {
  test('trénink zapsaný bez signálu nepřepíše tréninky z jiného zařízení', async () => {
    const s = server({ a: base({ logs: [log('pocitac')] }) });
    const st = makeStore(phone(), s.remote);
    s.online = false;
    await st.open('a');
    st.mutate(add('telefon'));
    expect(await st.flush()).toBe(false);
    s.online = true;
    expect(await st.flush()).toBe(true);
    expect(s.ids('a')).toEqual(['pocitac', 'telefon']);
    expect(ids(st)).toEqual(['pocitac', 'telefon']);
  });

  test('zápis dvou zařízení najednou se spojí', async () => {
    const s = server({ a: base() });
    const one = makeStore(phone(), s.remote);
    const two = makeStore(phone(), s.remote);
    await one.open('a');
    await two.open('a');
    one.mutate(add('jedna'));
    two.mutate(add('dva'));
    await one.flush();
    await two.flush();
    expect(s.ids('a')).toEqual(['dva', 'jedna']);
  });

  test('odeslání před načtením z telefonu nic nesmaže', async () => {
    const p = phone();
    p.mem.set('zvedej:training:a', JSON.stringify(base({ logs: [log('x')] })));
    p.mem.set('zvedej:training:pending:a', '1');
    const s = server({ a: base({ logs: [log('y')] }) });
    const st = makeStore(p, s.remote);
    const opened = st.open('a');
    await st.flush();
    await opened;
    expect(s.ids('a')).toEqual(['x', 'y']);
  });

  test('změna provedená před načtením dat z telefonu se neztratí', async () => {
    const p = phone();
    p.mem.set('zvedej:training:a', JSON.stringify(base({ logs: [log('stary')] })));
    const st = makeStore(p, server().remote);
    const opened = st.open('a');
    st.mutate(add('novy'));
    await opened;
    expect(ids(st)).toEqual(['novy', 'stary']);
  });

  test('po přepnutí účtu se data prvního nedostanou do druhého', async () => {
    const p = phone();
    const s = server({ a: base({ logs: [log('tajne')] }), b: base({ logs: [log('b1')] }) });
    const st = makeStore(p, s.remote);
    await st.open('a');
    st.mutate(add('tajne2'));
    const opening = st.open('b');
    expect(ids(st)).toEqual([]);
    st.mutate(add('b2'));
    await opening;
    await st.flush();
    expect(ids(st)).toEqual(['b1', 'b2']);
    expect(s.ids('b')).toEqual(['b1', 'b2']);
    expect(p.mem.get('zvedej:training:b')).not.toContain('tajne');
  });

  test('po návratu do aplikace se stáhne, co přibylo na jiném zařízení – beze změny se nestahuje nic', async () => {
    const s = server({ a: base({ logs: [log('l1')] }) });
    const one = makeStore(phone(), s.remote);
    const two = makeStore(phone(), s.remote);
    await one.open('a');
    await two.open('a');
    const loads = s.loads;
    await one.recheck();
    expect(s.loads).toBe(loads);
    two.mutate(add('l2'));
    await two.flush();
    await one.recheck();
    expect(ids(one)).toEqual(['l1', 'l2']);
  });

  test('neodeslané změny drží příznak, po odeslání zmizí', async () => {
    const p = phone();
    const s = server();
    const st = makeStore(p, s.remote);
    await st.open('a');
    s.online = false;
    st.mutate(add('l'));
    await st.flush();
    expect(st.state).toBe('pending');
    expect(p.mem.get('zvedej:training:pending:a')).toBe('1');
    s.online = true;
    await st.flush();
    expect(st.state).toBe('synced');
    expect(p.mem.has('zvedej:training:pending:a')).toBe(false);
  });

  test('spuštění beze změny na server nic nezapisuje', async () => {
    const data = base({ logs: [log('l')], routines: [], customDrills: [], meets: [], wellness: [], maxHistory: [], deleted: [] });
    const p = phone();
    p.mem.set('zvedej:training:a', JSON.stringify(data));
    // Postgres vrací klíče v jiném pořadí
    const s = server({ a: Object.fromEntries(Object.entries(data).reverse()) as unknown as TrainingData });
    const st = makeStore(p, s.remote);
    await st.open('a');
    await st.flush();
    expect(s.saves).toBe(0);
  });

  test('bez serveru (host bez účtu, demo) ukládá jen do telefonu', async () => {
    const p = phone();
    const st = makeStore(p, null);
    await st.open('anon');
    st.mutate(add('l'));
    expect(await st.flush()).toBe(true);
    expect(st.state).toBe('synced');
    expect(p.mem.get('zvedej:training:anon')).toContain('"l"');
  });
});

describe('Slučování verzí', () => {
  test('maximum zapsané v telefonu nezmizí, když je na počítači novější jiná změna', () => {
    const p = base({ maxes: { snatch: 90 }, stamps: { 'max:snatch': '2026-11-20T10:00:00.000Z' }, updatedAt: '2026-11-20T10:00:00.000Z' });
    const pc = base({ maxes: { snatch: 85, cj: 110 }, updatedAt: '2026-11-20T11:00:00.000Z' });
    expect(mergeTraining(p, pc).maxes).toEqual({ snatch: 90, cj: 110 });
    expect(mergeTraining(pc, p).maxes).toEqual({ snatch: 90, cj: 110 });
  });

  test('smazané maximum se z druhého zařízení nevrátí', () => {
    const p = base({ maxes: {}, stamps: { 'max:snatch': '2026-11-20T10:00:00.000Z' }, updatedAt: '2026-11-20T10:00:00.000Z' });
    const pc = base({ maxes: { snatch: 85 }, stamps: { 'max:snatch': '2026-11-19T10:00:00.000Z' }, updatedAt: '2026-11-20T11:00:00.000Z' });
    expect(mergeTraining(p, pc).maxes).toEqual({});
  });

  test('odvolaný souhlas se zdravotními údaji platí, i když je druhé zařízení novější', () => {
    const w = { date: '2026-11-19', sleepHours: 7, sleep: 3, energy: 3, soreness: 3, mood: 3, updatedAt: '' };
    const revoked = base({
      wellness: [],
      wellnessConsentAt: null,
      stamps: { consent: '2026-11-20T10:00:00.000Z' },
      updatedAt: '2026-11-20T10:00:00.000Z',
    });
    const other = base({ wellness: [w], wellnessConsentAt: '2026-11-01T10:00:00.000Z', updatedAt: '2026-11-20T11:00:00.000Z' });
    const m = mergeTraining(revoked, other);
    expect(m.wellnessConsentAt).toBeNull();
    expect(m.wellness).toEqual([]);
  });

  test('vypnuté sdílení s trenérem platí, i když je druhé zařízení novější', () => {
    const off = base({ wellnessShareCoach: false, stamps: { share: '2026-11-20T10:00:00.000Z' }, updatedAt: '2026-11-20T10:00:00.000Z' });
    const other = base({ wellnessShareCoach: true, updatedAt: '2026-11-20T11:00:00.000Z' });
    expect(mergeTraining(off, other).wellnessShareCoach).toBe(false);
  });

  test('u upraveného tréninku platí pozdější úprava', () => {
    const p = base({ logs: [{ ...log('l'), title: 'nový', updatedAt: '2026-11-20T10:00:00.000Z' }], updatedAt: '2026-11-20T10:00:00.000Z' });
    const pc = base({ logs: [{ ...log('l'), title: 'starý' }], updatedAt: '2026-11-20T11:00:00.000Z' });
    expect(mergeTraining(p, pc).logs[0].title).toBe('nový');
  });

  test('porovnání nezávisí na pořadí klíčů', () => {
    expect(sameTraining(base({ maxes: { a: 1, b: 2 } }), base({ maxes: { b: 2, a: 1 } }))).toBe(true);
    expect(sameTraining(base({ maxes: { a: 1 } }), base({ maxes: { a: 2 } }))).toBe(false);
  });
});
