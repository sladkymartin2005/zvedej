import { describe, expect, it } from '@jest/globals';
import { translate, type Lang, type TKey } from '../src/lib/i18n';
import { activityLabel, isOnline } from '../src/lib/presence';

const t = (k: string, v?: Record<string, string | number>) => (v ? `${k}:${v.n}` : k);
const now = Date.parse('2026-12-16T12:00:00Z');
const ago = (min: number) => new Date(now - min * 60000).toISOString();

describe('aktivita přátel', () => {
  it('do 2,5 min je aktivní teď', () => {
    expect(isOnline(ago(1), now)).toBe(true);
    expect(activityLabel(ago(1), t as never, now)).toBe('soc.activeNow');
  });
  it('potom v minutách a hodinách', () => {
    expect(isOnline(ago(5), now)).toBe(false);
    expect(activityLabel(ago(12), t as never, now)).toBe('soc.activeMin:12');
    expect(activityLabel(ago(150), t as never, now)).toBe('soc.activeHours:3');
  });
  it('po dni ve dnech, jeden den má vlastní tvar', () => {
    expect(activityLabel(ago(60 * 24), t as never, now)).toBe('soc.activeDay');
    expect(activityLabel(ago(60 * 30), t as never, now)).toBe('soc.activeDay');
    expect(activityLabel(ago(60 * 24 * 2), t as never, now)).toBe('soc.activeDays:2');
    expect(activityLabel(ago(60 * 24 * 45), t as never, now)).toBe('soc.activeDays:45');
  });
  it('na přelomu neukáže 60 min ani 24 h', () => {
    expect(activityLabel(ago(59.7), t as never, now)).toBe('soc.activeHours:1');
    expect(activityLabel(ago(60 * 23.4), t as never, now)).toBe('soc.activeHours:23');
    expect(activityLabel(ago(60 * 23.7), t as never, now)).toBe('soc.activeDay');
  });
  it('dny se skloňují ve všech jazycích', () => {
    const say = (lang: Lang, days: number) =>
      activityLabel(ago(60 * 24 * days), (k: TKey, v?: Record<string, string | number>) => translate(lang, k, v), now);
    expect([1, 2, 5].map((n) => say('cs', n))).toEqual(['Aktivní před 1 dnem', 'Aktivní před 2 dny', 'Aktivní před 5 dny']);
    expect([1, 2, 5].map((n) => say('sk', n))).toEqual(['Aktívny pred 1 dňom', 'Aktívny pred 2 dňami', 'Aktívny pred 5 dňami']);
    expect([1, 2, 5].map((n) => say('en', n))).toEqual(['Active 1 day ago', 'Active 2 days ago', 'Active 5 days ago']);
  });
  it('bez údaje se neukazuje nic', () => {
    expect(activityLabel(null, t as never, now)).toBeNull();
  });
});
