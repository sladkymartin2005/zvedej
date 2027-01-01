import { describe, expect, test } from '@jest/globals';
import { helpFor } from '../src/data/help';
import { DICTS, type TKey } from '../src/lib/i18n';

const LANGS = ['cs', 'sk', 'en'] as const;
const text = (lang: (typeof LANGS)[number]) =>
  helpFor(lang)
    .flatMap((s) => [s.title, ...s.items.flatMap((i) => [i.q, i.a])])
    .join('\n');

describe('Návod', () => {
  test('má ve všech jazycích stejné části a stejný počet odstavců', () => {
    const shape = (lang: (typeof LANGS)[number]) => helpFor(lang).map((s) => [s.id, s.icon, s.items.map((i) => !!i.nativeOnly)]);
    expect(shape('sk')).toEqual(shape('cs'));
    expect(shape('en')).toEqual(shape('cs'));
  });

  test('ve slovenštině ani v angličtině nezůstala čeština', () => {
    // ě, ř a ů slovenština nemá; angličtina nemá žádnou z českých hlásek
    expect(text('sk')).not.toMatch(/[ěřů]/i);
    expect(text('en')).not.toMatch(/[ěščřžýáíéúůťďňľĺŕôä]/i);
  });

  test('tyká a neslibuje nic navíc', () => {
    expect(text('cs')).not.toMatch(/\b(vaše|vám|můžete|napište|zadejte)\b/i);
    for (const lang of LANGS) expect(text(lang)).not.toMatch(/undefined|100 ?%(?! z)/);
  });

  // když se tlačítko v aplikaci přejmenuje, musí se přejmenovat i v návodu
  const BUTTONS: TKey[] = [
    'help.tourTitle',
    'tab.settings',
    'st.appearance',
    'st.training',
    'tab.csv',
    'home.comps',
    'home.calendarLink',
    'csv.news',
    'csv.lifters',
    'csv.clubs',
    'tr.plans',
    'tr.newPlan',
    'tr.changeFromNextWeek',
    'tr.today',
    'tm.title',
    'tm.startToday',
    'tm.customize',
    'tr.start',
    'tr.freeWorkout',
    'tr.repeatLast',
    'tr.go',
    'rt.addWarmupLong',
    'tr.addExercise',
    'tr.addSet',
    'tr.removeSet',
    'tr.removeExercise',
    'tr.finish',
    'share.title',
    'tr.log',

    'log.write',
    'prog.title',
    'well.title',
    'well.deleteDay',
    'tr.tools',
    'tr.maxes',
    'st.exportPdf',
    'st.exportAll',
    'coach.section',
    'coach.iAmCoach',
    'coach.team',
    'coach.sendToAthletes',
    'coach.groups',
    'coach.groupShort',
    'coach.ranking',
    'tab.profile',
    'pr.edit',
    'pr.showBodyweight',
    'pr.showCategory',
    'pr.showTrainingPrs',
    'soc.deleteMessage',
    'ch.editCaption',
    'meet.title',
    'meet.add',
    'safety.report',
    'st.privacy',
    'notice.listTitle',
    'st.notifications',
    'st.account',
    'st.changePassword',
    'st.changeEmail',
    'st.deleteAccount',
    'legal.contact',
  ];
  test.each(LANGS)('názvy tlačítek odpovídají aplikaci (%s)', (lang) => {
    const all = text(lang);
    expect(BUTTONS.filter((k) => !all.includes(DICTS[lang][k])).map((k) => `${k}: ${DICTS[lang][k]}`)).toEqual([]);
  });
});
