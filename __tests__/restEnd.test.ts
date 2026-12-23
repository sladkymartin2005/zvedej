import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { keepAwake } from '../src/lib/keepAwake.web';
import { restoreSettings } from '../src/lib/savedSettings';

const root = path.join(__dirname, '..');

describe('Konec pauzy bez vlastních zvuků', () => {
  it('aplikace s sebou nenese žádný zvukový soubor', () => {
    const expo = JSON.parse(readFileSync(path.join(root, 'app.json'), 'utf8')).expo;
    expect(existsSync(path.join(root, 'assets/sounds'))).toBe(false);
    expect(JSON.stringify(expo.plugins)).not.toContain('.wav');
  });

  it('z dřív uloženého nastavení zmizí volba zvuku, ostatní zůstane', () => {
    expect(restoreSettings({ theme: 'dark', restSec: 90, restSound: 'gong' }, 'light')).toEqual({ theme: 'dark', restSec: 90 });
  });

  it('zrušený vzhled „Systém“ se dál převezme z telefonu', () => {
    expect(restoreSettings({ theme: 'system' }, 'dark')).toEqual({ theme: 'dark' });
    expect(restoreSettings({ theme: 'system' }, 'light')).toEqual({ theme: 'light' });
  });
});

describe('Displej během pauzy nezhasne (web)', () => {
  const g = globalThis as unknown as { document?: unknown; navigator: { wakeLock?: unknown } };
  const originalDocument = g.document;
  let visible: () => void = () => {};
  let doc: { visibilityState: string; addEventListener: unknown; removeEventListener: unknown };
  let locks: { released: boolean; release: () => Promise<void> }[];
  const request = jest.fn<() => Promise<unknown>>();
  const flush = () => jest.advanceTimersByTimeAsync(0);

  beforeEach(() => {
    jest.useFakeTimers();
    locks = [];
    request.mockReset().mockImplementation(async () => {
      const lock = { released: false, release: async () => void (lock.released = true) };
      locks.push(lock);
      return lock;
    });
    doc = {
      visibilityState: 'visible',
      addEventListener: (_: string, f: () => void) => (visible = f),
      removeEventListener: () => (visible = () => {}),
    };
    g.document = doc;
    g.navigator.wakeLock = { request };
  });

  afterEach(() => {
    jest.useRealTimers();
    g.document = originalDocument;
    delete g.navigator.wakeLock;
  });

  it('svítí do zadaného času a pak displej zase smí zhasnout', async () => {
    keepAwake(Date.now() + 120_000);
    await flush();
    expect(locks.map((l) => l.released)).toEqual([false]);
    await jest.advanceTimersByTimeAsync(120_000);
    expect(locks.map((l) => l.released)).toEqual([true]);
  });

  it('po návratu do aplikace si o svícení řekne znovu, prohlížeč ho při odchodu ruší', async () => {
    keepAwake(Date.now() + 120_000);
    await flush();
    locks[0].released = true;
    doc.visibilityState = 'hidden';
    visible();
    await flush();
    expect(locks).toHaveLength(1);
    doc.visibilityState = 'visible';
    visible();
    await flush();
    expect(locks.map((l) => l.released)).toEqual([true, false]);
  });

  it('zrušení dřív, než prohlížeč odpoví, nenechá displej svítit napořád', async () => {
    keepAwake(Date.now() + 120_000)();
    await flush();
    expect(locks.map((l) => l.released)).toEqual([true]);
  });

  it('starší prohlížeč bez téhle funkce ani odmítnutí aplikaci neshodí', async () => {
    request.mockRejectedValue(new Error('NotAllowedError'));
    keepAwake(Date.now() + 1000)();
    delete g.navigator.wakeLock;
    keepAwake(Date.now() + 1000)();
    await flush();
    expect(locks).toEqual([]);
  });
});
