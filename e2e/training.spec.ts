import { expect } from '@playwright/test';
import type { TrainingData } from '../src/lib/types';
import { FRIEND_ID, USER_ID, type Backend } from './backend';
import { login, test } from './app';

// dnešek podle hodin prohlížeče (Praha): server na GitHubu má UTC a po půlnoci by se o den lišil
const pragueNow = () => new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Prague' }));
const day = (back: number) => {
  const d = pragueNow();
  d.setDate(d.getDate() - back);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const log = {
  id: 'wl_test',
  date: day(3),
  planId: null,
  dayId: null,
  title: 'Těžké trhy',
  exercises: [{ id: 'le_1', exerciseId: 'cx_test', sets: [{ reps: 2, kg: 70, done: true }] }],
  rpe: 7,
  createdAt: `${day(3)}T10:00:00Z`,
};
const seed = (backend: Backend, more: Partial<TrainingData> = {}) => {
  const updatedAt = new Date().toISOString();
  backend.training = {
    updated_at: updatedAt,
    data: {
      version: 1,
      plans: [],
      logs: [log],
      maxes: { snatch: 80 },
      customExercises: [{ id: 'cx_test', name: 'Trh s výdrží' }],
      updatedAt,
      ...more,
    } satisfies TrainingData,
  };
};
const saved = (backend: Backend) => backend.training?.data as TrainingData;

test('uložený trénink jde opravit včetně data, náročnosti a pocitu', async ({ page, backend }) => {
  seed(backend);
  await login(page);
  await page.goto('./log/wl_test');
  await page.getByRole('button', { name: /Datum/ }).click();
  await page.getByRole('button', { name: 'Předchozí měsíc' }).click();
  await page.getByText('15', { exact: true }).last().click();
  await page.getByRole('button', { name: /Délka/ }).click();
  await page.getByRole('button', { name: 'Hotovo' }).click();
  await page.getByText('Pohoda').click();
  await page.getByRole('button', { name: 'Uložit', exact: true }).click();
  await expect.poll(() => saved(backend).logs[0].feeling, { timeout: 15_000 }).toBe('easy');
  expect(saved(backend).logs[0].date).toMatch(/-15$/);
  expect(saved(backend).logs[0].durationMin).toBeGreaterThan(0);
  expect(saved(backend).logs).toHaveLength(1);
});

test('rozdělaná úprava tréninku se neztratí bez ptaní', async ({ page, backend }) => {
  seed(backend);
  await login(page);
  await page.goto('./log/wl_test');
  await page.getByPlaceholder('Název tréninku').fill('Lehké trhy');
  await page.getByRole('button', { name: 'Zpět' }).click();
  await expect(page.getByText('Zahodit změny?')).toBeVisible();
  await page.getByRole('button', { name: 'Upravovat' }).click();
  await expect(page.getByPlaceholder('Název tréninku')).toHaveValue('Lehké trhy');
});

test('zopakování tréninku se nejdřív zeptá, když už jeden běží', async ({ page, backend }) => {
  seed(backend);
  await login(page);
  await page.goto('./log/wl_test');
  await page.getByRole('button', { name: 'Zopakovat' }).click();
  await expect(page.getByRole('button', { name: 'Hotovo' })).toBeVisible();
  await page.getByRole('checkbox').first().click();
  await page.goto('./log/wl_test');
  await page.getByRole('button', { name: 'Zopakovat' }).click();
  await expect(page.getByText('Máš rozdělaný jiný trénink')).toBeVisible();
  await page.getByRole('button', { name: 'Pokračovat v rozdělaném' }).click();
  await expect(page.getByRole('button', { name: 'Hotovo' })).toBeVisible();
  await expect(page.getByText('1/1 nástup').last()).toBeVisible();
});

test('trénink bez odškrtnutého nástupu se neuloží prázdný', async ({ page, backend }) => {
  seed(backend);
  await login(page);
  await page.goto('./log/wl_test');
  await page.getByRole('button', { name: 'Zopakovat' }).click();
  await page.getByRole('button', { name: 'Hotovo' }).click();
  await expect(page.getByText('Zatím nemáš odškrtnutý žádný nástup')).toBeVisible();
  await page.getByRole('button', { name: 'Odškrtnout všechno' }).click();
  await page.getByRole('button', { name: 'Dokončit trénink' }).click();
  await expect.poll(() => saved(backend).logs.length, { timeout: 15_000 }).toBe(2);
  expect(saved(backend).logs[1].exercises[0].sets).toEqual([{ reps: 2, kg: 70, done: true }]); // náročnost nikdo nevybral, uložit se nesmí ani předvyplněná
  expect(saved(backend).logs[1].rpe ?? null).toBeNull();
});

test('náročnost jde při dokončení vybrat', async ({ page, backend }) => {
  seed(backend);
  await login(page);
  await page.goto('./log/wl_test');
  await page.getByRole('button', { name: 'Zopakovat' }).click();
  await page.getByRole('checkbox', { name: 'Úspěšný pokus 1', exact: true }).click();
  await page.getByRole('button', { name: 'Hotovo' }).click();
  await page.getByRole('button', { name: /Přesněji \(RPE\)/ }).click();
  await page.getByRole('button', { name: 'Hotovo' }).last().click();
  await page.getByRole('button', { name: 'Dokončit trénink' }).click();
  await expect.poll(() => saved(backend).logs.length, { timeout: 15_000 }).toBe(2);
  expect(saved(backend).logs[1].rpe).toBe(7);
});

test('přidaný nástup jde odebrat i vrátit a neúspěšný pokus se uloží', async ({ page, backend }) => {
  seed(backend);
  await login(page);
  await page.goto('./log/wl_test');
  await page.getByRole('button', { name: 'Zopakovat' }).click();
  const failed = (n: number) => page.getByRole('checkbox', { name: `Neúspěšný pokus ${n}`, exact: true });
  const done = (n: number) => page.getByRole('checkbox', { name: `Úspěšný pokus ${n}`, exact: true });
  await expect(page.getByRole('button', { name: 'Odebrat nástup' })).toBeHidden();
  await page.getByRole('button', { name: 'Přidat nástup' }).click();
  await page.getByRole('button', { name: 'Přidat nástup' }).click();
  await page.getByRole('button', { name: 'Odebrat nástup' }).click();
  await expect(done(3)).toBeHidden();
  await page.getByRole('button', { name: 'Vrátit' }).click();
  await expect(done(3)).toBeVisible();
  await page.getByRole('button', { name: 'Odebrat nástup' }).click();
  await expect(done(3)).toBeHidden();

  // omylem úspěšný, opravený na neúspěšný; pauza pak čeká na druhý nástup
  await done(1).click();
  await failed(1).click();
  await expect(failed(1)).toBeChecked();
  await expect(done(1)).not.toBeChecked();
  await expect(page.getByText('1/2 nástupy, 1 neúspěšný')).toBeVisible();
  await expect(page.getByRole('button', { name: '+30 s' })).toBeVisible();
  // čekající nástup zmizel, pauza nemá na co čekat
  await page.getByRole('button', { name: 'Odebrat nástup' }).click();
  await expect(page.getByRole('button', { name: '+30 s' })).toBeHidden();
  await page.getByRole('button', { name: 'Přidat nástup' }).click();
  await done(2).click();
  await page.getByRole('button', { name: 'Hotovo' }).click();
  await page.getByRole('button', { name: 'Dokončit trénink' }).click();
  await expect.poll(() => saved(backend).logs.length, { timeout: 15_000 }).toBe(2);
  expect(saved(backend).logs[1].exercises[0].sets).toEqual([
    { reps: 2, kg: 70, done: false, failed: true },
    { reps: 2, kg: 70, done: true },
  ]);
  await expect(page.getByText('Trénink hotový')).toBeVisible();
  await expect(page.getByLabel('50 % úspěšných pokusů')).toBeVisible();
});

test('po posledním nástupu tréninku se pauza nespustí', async ({ page, backend }) => {
  const sets = [{ reps: 2, kg: 70, done: true }];
  seed(backend, {
    logs: [
      {
        ...log,
        exercises: [
          { id: 'le_1', exerciseId: 'cx_test', sets },
          { id: 'le_2', exerciseId: 'back_squat', sets },
        ],
      },
    ],
  });
  await login(page);
  await page.goto('./log/wl_test');
  await page.getByRole('button', { name: 'Zopakovat' }).click();
  const rest = page.getByRole('button', { name: '+30 s' });
  const done = page.getByRole('checkbox', { name: 'Úspěšný pokus 1', exact: true });
  const failed = page.getByRole('checkbox', { name: 'Neúspěšný pokus 1', exact: true });
  // mezi cviky pauza zůstává
  await done.first().click();
  await expect(rest).toBeVisible();
  await done.last().click();
  await expect(rest).toBeHidden();
  // stejně i po neúspěšném pokusu; počkáme, jestli se pauza neukáže opožděně
  await done.last().click();
  await failed.last().click();
  await expect(failed.last()).toBeChecked();
  await page.waitForTimeout(500);
  await expect(rest).toBeHidden();
  // vynechaný dřívější nástup pauzu má
  await done.first().click();
  await failed.last().click();
  await failed.last().click();
  await expect(rest).toBeVisible();
  // hromadné odškrtnutí zbytku ji ukončí
  await page.getByRole('button', { name: 'Odškrtnout všechny nástupy' }).click();
  await expect(rest).toBeHidden();
});

test('týdny v řadě jsou jen v přehledu týdne, na Svazu ne', async ({ page, backend }) => {
  const createdAt = `${day(10)}T10:00:00Z`;
  seed(backend, {
    logs: [
      { ...log, date: day(0) },
      { ...log, id: 'wl_old', date: day(7) },
    ],
    plans: [
      {
        id: 'p1',
        name: 'Blok',
        startDate: day(10),
        endDate: null,
        status: 'active',
        weeks: 6,
        days: [],
        createdAt,
        updatedAt: createdAt,
      },
    ],
  });
  await login(page);
  await page.goto('./svaz');
  await expect(page.getByText('Dneska už hotovo')).toBeVisible();
  await expect(page.getByText(/v řadě/)).toHaveCount(0);
  await page.goto('./training');
  await expect(page.getByText('týdny v řadě')).toBeVisible();
});

test('smazaný cvik jde vrátit na původní místo', async ({ page, backend }) => {
  seed(backend);
  await login(page);
  await page.goto('./log/wl_test');
  await page.getByRole('button', { name: 'Smazat' }).first().click();
  await expect(page.getByText('Trh s výdrží', { exact: true })).toBeHidden();
  await page.getByRole('button', { name: 'Vrátit' }).click();
  await expect(page.getByText('Trh s výdrží', { exact: true })).toBeVisible();
});

test('vlastní cvik jde přejmenovat a odebrat z nabídky', async ({ page, backend }) => {
  seed(backend);
  await login(page);
  await page.goto('./log/wl_test');
  await page.getByRole('button', { name: 'Přidat cvik' }).click();
  await page.getByRole('button', { name: 'Upravit cvik Trh s výdrží' }).click();
  await page.getByLabel('Název cviku').fill('Trh s pauzou');
  await page.getByRole('button', { name: 'Uložit', exact: true }).last().click();
  await page.getByRole('button', { name: 'Upravit cvik Trh s pauzou' }).click();
  await page.getByRole('button', { name: 'Odebrat z nabídky' }).click();
  await expect(page.getByRole('button', { name: 'Upravit cvik Trh s pauzou' })).toBeHidden();
  await expect.poll(() => saved(backend).customExercises[0].hidden, { timeout: 15_000 }).toBe(true);
  // v uloženém tréninku název zůstal
  expect(saved(backend).customExercises[0].name).toBe('Trh s pauzou');
});

test('smazaný den deníku regenerace jde vrátit a pak opravdu zmizí', async ({ page, backend }) => {
  const at = new Date().toISOString();
  seed(backend, {
    wellnessConsentAt: at,
    wellness: [{ date: day(0), sleepHours: 8, sleep: 4, energy: 4, soreness: 4, mood: 4, updatedAt: at }],
  });
  await login(page);
  await page.goto('./wellness');
  await page.getByRole('button', { name: 'Smazat tento den' }).click();
  await expect(page.getByRole('button', { name: 'Smazat tento den' })).toBeHidden();
  await page.getByRole('button', { name: 'Vrátit' }).click();
  await page.getByRole('button', { name: 'Smazat tento den' }).click();
  await expect.poll(() => saved(backend).wellness, { timeout: 15_000 }).toEqual([]);
});

test('odkaz na smazaný plán nebo trénink řekne, že už tu není', async ({ page, backend }) => {
  seed(backend);
  await login(page);
  await page.goto('./plan/neexistuje');
  await expect(page.getByText('Tenhle plán už tu není')).toBeVisible();
  await page.goto('./log/neexistuje');
  await expect(page.getByText('Tenhle trénink už tu není')).toBeVisible();
  await page.goto('./team/assign/neexistuje');
  await expect(page.getByText('Tenhle plán už tu není')).toBeVisible();
});

test('výpadek serveru neodklidí plán od trenéra', async ({ page, backend }) => {
  const createdAt = '2026-12-01T10:00:00Z';
  const today = (pragueNow().getDay() + 6) % 7;
  backend.assigned = [
    {
      id: 'a1',
      coach_id: FRIEND_ID,
      athlete_id: USER_ID,
      source_plan_id: 'p1',
      plan: {
        id: 'p1',
        name: 'Blok od trenérky',
        startDate: '2026-12-01',
        endDate: null,
        status: 'draft',
        days: [
          {
            id: 'd1',
            name: 'Trhy',
            weekdays: [today],
            exercises: [{ id: 'e1', exerciseId: 'snatch', schemes: [{ id: 's1', sets: 3, reps: 2, load: { type: 'none' } }] }],
          },
        ],
        createdAt,
        updatedAt: createdAt,
      },
      updated_at: createdAt,
      seen_at: createdAt,
    },
  ];
  seed(backend);
  await login(page);
  await page.goto('./training');
  await expect(page.getByText('Od trenéra Eva Zkušební')).toBeVisible();
  const asked = () => backend.requests.filter((r) => r === 'GET /rest/v1/assigned_plans').length;
  backend.failing = 'GET /rest/v1/assigned_plans';
  const before = asked();
  await page.reload();
  await expect.poll(asked).toBeGreaterThan(before);
  await expect(page.getByText('Od trenéra Eva Zkušební')).toBeVisible();
  await page.waitForTimeout(1000);
  await expect(page.getByText('Od trenéra Eva Zkušební')).toBeVisible();
});

test('plán z archivu jde smazat, vrátit a od trenéra se už nevrátí', async ({ page, backend }) => {
  const createdAt = `${day(40)}T10:00:00Z`;
  const old = {
    startDate: day(40),
    endDate: day(12),
    status: 'archived' as const,
    statusAt: createdAt,
    days: [],
    createdAt,
    updatedAt: createdAt,
  };
  const plan = { ...old, id: 'p1', name: 'Blok od trenérky' };
  backend.assigned = [
    { id: 'a1', coach_id: FRIEND_ID, athlete_id: USER_ID, source_plan_id: 'p1', plan, updated_at: createdAt, seen_at: createdAt },
  ];
  const fromCoach = { coachId: FRIEND_ID, coachName: 'Eva Zkušební', assignmentId: 'a1' };
  seed(backend, {
    plans: [
      { ...old, id: 'p0', name: 'Letní blok' },
      { ...plan, id: 'coach-a1', fromCoach },
    ],
  });
  await login(page);
  await page.goto('./plans');
  // zmizí hned a „Vrátit“ ho vrátí
  await page.getByRole('button', { name: 'Smazat: Letní blok' }).click();
  await expect(page.getByText('Letní blok')).toBeHidden();
  await page.getByRole('button', { name: 'Vrátit' }).click();
  await expect(page.getByText('Letní blok')).toBeVisible();
  // plán od trenéra se smaže i na serveru
  await page.getByRole('button', { name: 'Smazat: Blok od trenérky' }).click();
  await expect(page.getByText('Blok od trenérky')).toBeHidden();
  await expect.poll(() => backend.assigned.length).toBe(0);
  // po znovunačtení jsou Tréninky zase na Dnes
  await page.reload();
  await page.getByRole('tab', { name: 'Plány' }).click();
  await expect(page.getByText('Letní blok')).toBeVisible();
  await expect(page.getByText('Blok od trenérky')).toBeHidden();
});

test('deník ukazuje vybraný den, celý týden a starší týdny na jednom řádku', async ({ page, backend }) => {
  // středa a pátek minulého týdne a jeden trénink o týden dřív, ať zkouška nezáleží na dnešním dni
  const monday = ((pragueNow().getDay() + 6) % 7) + 7;
  const sets = [
    { reps: 2, kg: 70, done: true },
    { reps: 2, kg: 70, done: true },
    { reps: 1, kg: 90, done: false, failed: true },
  ];
  const logs = [
    { ...log, id: 'wl_st', date: day(monday - 2), title: 'Středeční trhy' },
    { ...log, id: 'wl_pa', date: day(monday - 4), title: 'Páteční nadhozy', exercises: [{ ...log.exercises[0], sets }] },
    { ...log, id: 'wl_old', date: day(monday + 7), title: 'Starší trénink' },
  ];
  seed(backend, { logs });
  await login(page);
  await page.goto('./training');
  await page.getByRole('tab', { name: 'Deník' }).click();
  const wed = page.getByRole('button', { name: /^Středa .*1 trénink$/ });
  // na začátku je vidět jen poslední odtrénovaný den
  await expect(page.getByText('Páteční nadhozy')).toBeVisible();
  await expect(page.getByText('2 × 2  70 kg')).toBeVisible();
  await expect(page.getByText('1 × 1  90 kg')).toHaveCSS('text-decoration-line', 'line-through');
  await expect(page.getByText('Středeční trhy')).toBeHidden();
  await wed.click();
  await expect(page.getByText('Středeční trhy')).toBeVisible();
  await expect(page.getByText('Páteční nadhozy')).toBeHidden();
  await page.getByRole('button', { name: /^Úterý/ }).click();
  await expect(page.getByText('Tento den není zapsaný žádný trénink.')).toBeVisible();
  await page.getByRole('button', { name: 'Celý týden' }).click();
  await expect(page.getByText('Středeční trhy')).toBeVisible();
  await expect(page.getByText('Páteční nadhozy')).toBeVisible();
  // starší týden se otevře až klepnutím
  await expect(page.getByText('Starší trénink')).toBeHidden();
  await page.getByRole('button', { name: /^\d.*1 trénink/ }).click();
  await expect(page.getByText('Starší trénink')).toBeVisible();
  await page.getByText('Středeční trhy').click();
  await expect(page).toHaveURL(/log\/wl_st/);
});

const planFor = (weekdays: number[]) => ({
  plans: [
    {
      id: 'pl_1',
      name: 'Příprava',
      status: 'active' as const,
      startDate: day(30),
      endDate: null,
      days: [
        {
          id: 'd1',
          name: 'Trhy',
          weekdays,
          exercises: [
            {
              id: 'e1',
              exerciseId: 'snatch',
              schemes: [{ id: 's1', sets: 1, reps: 2, load: { type: 'kg' as const, value: 60 } }],
            },
          ],
        },
      ],
      createdAt: `${day(30)}T10:00:00Z`,
      updatedAt: `${day(30)}T10:00:00Z`,
    },
  ],
});
const weekday = () => (pragueNow().getDay() + 6) % 7;

test('plán je součástí karty dnešního tréninku a Plány jsou záložka', async ({ page, backend }) => {
  const { plans } = planFor([weekday()]);
  seed(backend, { plans: [{ ...plans[0], weeks: 8 }] });
  await login(page);
  await page.goto('./training');
  await expect(page.getByRole('button', { name: 'Začít trénink' })).toBeVisible();
  const footer = page.getByRole('button', { name: /^Příprava\s*Týden 5 z 8|^Příprava\s*Týden 6 z 8/ });
  await expect(footer).toHaveCount(1);
  await expect(page.getByText('Aktivní plán')).toHaveCount(0);
  await footer.click();
  await expect(page).toHaveURL(/plan\/pl_1/);
  await page.goBack();
  await page.getByRole('tab', { name: 'Plány' }).click();
  await expect(page.getByRole('button', { name: 'Nový plán' })).toBeVisible();
});

test('po dokončení tréninku už Svaz ani Tréninky nenabízejí dnešní trénink', async ({ page, backend }) => {
  seed(backend, planFor([weekday()]));
  await login(page);
  await page.goto('./svaz');
  await expect(page.getByText('Dnes tě čeká')).toBeVisible();
  await page.getByRole('button', { name: 'Začít trénink' }).click();
  await page.getByRole('checkbox', { name: 'Úspěšný pokus 1', exact: true }).click();
  await page.getByRole('button', { name: 'Hotovo' }).click();
  await page.getByRole('button', { name: 'Dokončit trénink' }).click();
  await expect(page.getByText('Trénink hotový')).toBeVisible();
  await expect.poll(() => saved(backend).logs.length, { timeout: 15_000 }).toBe(2);

  await page.goto('./svaz');
  await expect(page.getByText('Dneska už hotovo')).toBeVisible();
  await expect(page.getByText('Dnes tě čeká')).toBeHidden();

  await page.goto('./training');
  await expect(page.getByText('Dneska už hotovo')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Začít trénink' })).toBeHidden();
  // druhý trénink v jednom dni jde pořád spustit přes výběr dne
  await page.getByRole('button', { name: 'Další možnosti' }).click();
  await page.getByRole('button', { name: /Odcvičit trénink z jiného dne/ }).click();
  await page.getByRole('button', { name: /^Trhy/ }).click();
  await expect(page.getByRole('button', { name: 'Začít trénink' })).toBeVisible();

  // smazaný dnešní trénink zase čeká
  await page.goto('./training');
  await page.getByRole('button', { name: 'Zobrazit trénink' }).click();
  await page.getByRole('button', { name: 'Smazat' }).last().click();
  await expect(page.getByRole('button', { name: 'Začít trénink' })).toBeVisible();
  await expect(page.getByText('Dneska už hotovo')).toBeHidden();
});

test('v den bez tréninku je volno', async ({ page, backend }) => {
  seed(backend, planFor([(weekday() + 1) % 7]));
  await login(page);
  await page.goto('./svaz');
  await expect(page.getByText('Dnes je volno')).toBeVisible();
  await page.goto('./training');
  await expect(page.getByText('Dnes je volno')).toBeVisible();
});

test('karty závodů ve Svazu drží na mobilu šířku vyhledávání', async ({ page, backend, isMobile }) => {
  test.skip(!isMobile, 'na počítači jsou karty v mřížce');
  seed(backend);
  await page.addInitScript(
    (items) => {
      localStorage.setItem('zvedej:feed2:calendar', JSON.stringify({ at: Date.now(), items }));
    },
    ['První závod', 'Druhý závod', 'Třetí závod'].map((title, i) => ({
      id: `z${i}`,
      title,
      link: 'https://www.vzpirani.cz/kalendar/x',
      date: day(-10 - i),
      endDate: null,
      place: 'Havířov',
      kind: null,
      category: 'liga',
    })),
  );
  await login(page);
  await page.goto('./svaz');
  const edges = async (name: string) => {
    const box = await page.getByLabel(name, { exact: true }).boundingBox();
    return { left: Math.round(box!.x), right: Math.round(box!.x + box!.width) };
  };
  await expect(page.getByLabel('Druhý závod', { exact: true })).toBeVisible();
  const [first, second, third] = [await edges('První závod'), await edges('Druhý závod'), await edges('Třetí závod')];
  const width = page.viewportSize()!.width;
  // okraje jako vyhledávání (16 bodů) a třetí karta nekouká useknutá
  expect(first.left).toBe(16);
  expect(second.right).toBe(width - 16);
  expect(third.left).toBeGreaterThanOrEqual(width);
  // dlaždice pod nimi leží přesně ve stejných sloupcích
  expect(await edges('Novinky')).toEqual(first);
  expect(await edges('Výsledky')).toEqual(second);
});

test('označený závod odpočítává ve Svazu a jde zrušit', async ({ page, backend }) => {
  seed(backend);
  const event = (id: string, title: string, inDays: number) => ({
    id,
    title,
    link: 'https://www.vzpirani.cz/kalendar/x',
    date: day(-inDays),
    endDate: null,
    place: 'Havířov',
    kind: null,
    category: 'mcr',
  });
  await page.addInitScript(
    (items) => {
      localStorage.setItem('zvedej:feed2:calendar', JSON.stringify({ at: Date.now(), items }));
    },
    [event('e1', 'MČR juniorů', 23), event('e2', 'Školení rozhodčích', 5)],
  );
  await login(page);
  await page.goto('./calendar');
  await expect(page.getByText('Školení rozhodčích').last()).toBeVisible();
  // na školení se nesoutěží, tam se odpočet nenabízí
  await expect(page.getByRole('button', { name: /^Upozornit na závod:/ })).toHaveCount(1);
  const going = page.getByRole('button', { name: 'Upozornit na závod: MČR juniorů' });
  await going.click();
  await expect(page.getByText(/Odpočet uvidíš ve Svazu/)).toBeVisible();
  await expect(page).toHaveURL(/calendar/);
  await expect
    .poll(() => saved(backend).goingMeets, { timeout: 15_000 })
    .toMatchObject([{ id: 'e1', date: day(-23), place: 'Havířov', going: true }]);

  await page.goto('./svaz');
  await expect(page.getByText('za 23 dní')).toBeVisible();
  await page.goto('./calendar');
  await going.click();
  await expect.poll(() => saved(backend).goingMeets?.[0].going, { timeout: 15_000 }).toBe(false);
  await page.goto('./svaz');
  await expect(
    page
      .getByText('Celý kalendář')
      .or(page.getByText('Závody', { exact: true }))
      .first(),
  ).toBeVisible();
  await expect(page.getByText('za 23 dní')).toHaveCount(0);
});

test('graf Vývoj ukazuje čísla u každého závodu', async ({ page, backend }) => {
  const meet = (id: string, date: string, snatch: number, cleanJerk: number, bodyweight: number) => ({
    id,
    date,
    name: `Liga ${id}`,
    place: 'Plzeň',
    clubId: null,
    clubName: null,
    snatch,
    cleanJerk,
    bodyweight,
    weightCategory: null,
    rank: null,
    updatedAt: date,
  });
  seed(backend, { meets: [meet('1', '2026-05-05', 71, 92, 68.35), meet('2', '2026-10-05', 74, 95, 67.8)] });
  await login(page);
  await page.goto('./meets');
  await page.getByText('Vývoj', { exact: true }).last().click();
  const older = page.getByRole('button', {
    name: /Liga 1, Trh 71 kg, Nadhoz 92 kg, Dvojboj 163 kg, Sinclair \d{3},\d, Hmotnost 68,35 kg/,
  });
  await expect(older).toBeVisible();
  for (const v of ['71', '92', '163', '68,4', '67,8']) await expect(page.getByText(v, { exact: true }).last()).toBeVisible();
  await older.click();
  await expect(page.getByText('Liga 1', { exact: true }).last()).toBeVisible();
  // přiblížení (na touchpadu ho prohlížeč hlásí jako kolečko s Ctrl) rozšíří plochu závodu, oddálení ji vrátí
  const width = async () => (await older.boundingBox())!.width;
  const fit = await width();
  // události chodí rychleji, než se graf stihne překreslit, žádná se nesmí ztratit
  const wheel = (deltaY: number, times: number) =>
    older.evaluate(
      (el, [d, n]) => {
        for (let i = 0; i < n; i++)
          el.dispatchEvent(new WheelEvent('wheel', { ctrlKey: true, deltaY: d, clientX: 60, bubbles: true, cancelable: true }));
      },
      [deltaY, times],
    );
  await wheel(-20, 3);
  await expect.poll(width).toBeGreaterThan(fit * 1.4);
  await wheel(20, 6);
  await expect.poll(width).toBeCloseTo(fit, 0);
  await page.getByRole('checkbox', { name: 'Hmotnost' }).click();
  await expect(page.getByRole('button', { name: /Liga 1, .*Hmotnost/ })).toHaveCount(0);
});

test('karta týdne se pod prstem nakloní a po puštění se vrátí', async ({ page, backend }) => {
  seed(backend);
  await login(page);
  await page.goto('./training');
  const label = page.getByText(/^Týdenní cíl$|^Cíl splněn$/).last();
  await label.scrollIntoViewIfNeeded();
  // [náklon, průhlednost odlesku]
  const state = () =>
    label.evaluate((el) => {
      const card = el.closest('[data-noswipe]')!;
      const m = (n: Element) => new DOMMatrix(getComputedStyle(n).transform);
      const tilt = card.firstElementChild!;
      const shine = tilt.firstElementChild!.firstElementChild!;
      return [Math.abs(m(tilt).m23) + Math.abs(m(tilt.firstElementChild!).m13), Number(getComputedStyle(shine).opacity)];
    });
  const point = (type: string) =>
    label.evaluate((el, name) => {
      const card = el.closest('[data-noswipe]')!;
      const r = card.getBoundingClientRect();
      card.dispatchEvent(new PointerEvent(name, { clientX: r.right - 10, clientY: r.top + 10, pointerType: 'touch' }));
    }, type);
  expect(await state()).toEqual([0, 0]);
  await point('pointerenter');
  await expect.poll(async () => (await state())[0]).toBeGreaterThan(0.15);
  // odlesk ještě nabíhá, hodnota se čte až po chvíli
  await expect.poll(async () => (await state())[1]).toBeGreaterThan(0.5);
  await point('pointercancel');
  await expect.poll(state).toEqual([0, 0]);
});

test('po splnění týdenního cíle je na zlaté kartě velké Cíl splněn a věnec', async ({ page, backend }) => {
  const u = new Date().toISOString();
  const log = { planId: null, dayId: null, title: 'Trh', rpe: 7, createdAt: u, date: day(0) };
  const exercises = [{ id: 'l', exerciseId: 'snatch', sets: [{ reps: 2, kg: 70, done: true }] }];
  const logs = [1, 2, 3].map((n) => ({ ...log, id: `z${n}`, exercises }));
  const data = { version: 1, plans: [], maxes: {}, customExercises: [], updatedAt: u, meets: [], logs };
  backend.training = { updated_at: u, data } as never;
  await login(page);
  await page.goto('./training');
  const card = page.locator('[data-noswipe]').filter({ hasText: '3 tréninky ze 3' }).last();
  await card.scrollIntoViewIfNeeded();
  await expect(card.getByText('Cíl splněn')).toBeVisible();
  await expect(card.getByText('týden v řadě')).toBeVisible();
  // tři tréninky v jednom dni, takže je zvýrazněný jen dnešek
  const weekday = await page.evaluate(() => new Date().toLocaleDateString('cs', { weekday: 'long' }));
  await expect(card.getByRole('img', { name: new RegExp(`^${weekday}$`, 'i') })).toBeVisible();
});

test('trénink na míru: konkrétní problém přidá do plánu svoje cviky', async ({ page, backend }) => {
  seed(backend);
  await login(page);
  await page.goto('./tailored');
  const next = page.getByRole('button', { name: 'Pokračovat' });
  await page.getByRole('radio', { name: /^Trh Trh častěji/ }).click();
  await next.click();
  await page.getByRole('radio', { name: /Rok až tři/ }).click();
  await next.click();
  await page.getByRole('radio', { name: 'Muž' }).click();
  await page.getByRole('textbox', { name: /Věk/ }).fill('27');
  await page.getByRole('textbox', { name: /Váha/ }).fill('84');
  await next.click();
  await next.click();
  // s RPE se na maxima neptáme a jde se rovnou na to, co brzdí
  await page.getByRole('radio', { name: /^RPE/ }).click();
  await next.click();
  await page.getByRole('checkbox', { name: 'Výraz: celá oblast' }).click();
  await page.getByRole('button', { name: 'Trh', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Zadek mi jde od země moc brzo' }).click();
  await next.click();
  await page.getByRole('textbox', { name: /Vlastní poznámka/ }).fill('nemám hrazdu, v pátek končím dřív');
  await expect(page.getByText('Upravíme: Nemám hrazdu.')).toBeVisible();
  await expect(page.getByText(/Jen uložíme k plánu: „v pátek končím dřív“/)).toBeVisible();
  await page.getByRole('button', { name: 'Sestavit trénink' }).click();
  await page.getByRole('button', { name: 'Proč zrovna takhle' }).click();
  await expect(page.getByText('Trh: zadek mi jde od země moc brzo')).toBeVisible();
  await expect(page.getByText('Váhy podle RPE')).toBeVisible();
  await expect(page.getByText(/^\d+ × \d+\s+RPE \d/).first()).toBeVisible();
  await page.getByRole('button', { name: /^Začít/ }).click();
  await expect.poll(() => saved(backend).plans.find((p) => p.status === 'active')?.name, { timeout: 15_000 }).toBe('Trh');
  const ids = saved(backend).plans.flatMap((p) => p.days.flatMap((d) => d.exercises.map((e) => e.exerciseId)));
  expect(ids).toEqual(expect.arrayContaining(['snatch_deadlift', 'jerk_rack']));
  expect(ids).not.toContain('pullups');
});

test('trénink na míru: úplné základy se zeptají, co už umíš', async ({ page, backend }) => {
  seed(backend);
  await login(page);
  await page.goto('./tailored');
  const next = page.getByRole('button', { name: 'Pokračovat' });
  await page.getByRole('radio', { name: /Úplné základy/ }).click();
  await next.click();
  await page.getByRole('radio', { name: /Zvládnu dřep s osou/ }).click();
  await next.click();
  await page.getByRole('radio', { name: 'Žena' }).click();
  await page.getByRole('textbox', { name: /Věk/ }).fill('24');
  await page.getByRole('textbox', { name: /Váha/ }).fill('62');
  await next.click();
  await next.click();
  await page.getByText('Nemám stojany', { exact: true }).click();
  await page.getByRole('button', { name: 'Sestavit trénink' }).click();
  await page.getByRole('button', { name: 'Proč zrovna takhle' }).click();
  await expect(page.getByText('Nemám stojany')).toBeVisible();
  await expect(page.getByText(/Další krok: až budou ve dvou trénincích/)).toBeVisible();
  await page.getByRole('button', { name: /^Začít/ }).click();
  await expect.poll(() => saved(backend).plans.find((p) => p.status === 'active')?.name, { timeout: 15_000 }).toBe('Úplné základy');
});

for (const worked of [false, true])
  test(`nový plán nabídne začít, ne pokračovat ve starém tréninku (${worked ? 'něco odcvičeno' : 'nic odcvičeno'})`, async ({ page, backend }) => {
    const plan = (id: string, name: string, status: 'active' | 'draft') => ({
      id,
      name,
      status,
      weeks: null,
      weeklyIncrementPct: 0,
      startDate: day(status === 'active' ? 7 : 0),
      endDate: null,
      createdAt: `${day(7)}T10:00:00Z`,
      updatedAt: `${day(7)}T10:00:00Z`,
      days: [
        {
          id: `d_${id}`,
          name: `Den ${name}`,
          weekdays: [0, 1, 2, 3, 4, 5, 6],
          exercises: [{ id: `e_${id}`, exerciseId: 'snatch', schemes: [{ id: `s_${id}`, sets: 2, reps: 2, load: { type: 'kg' as const, value: 60 } }] }],
        },
      ],
    });
    seed(backend, { plans: [plan('p_old', 'Starý', 'active'), plan('p_new', 'Nový', 'draft')] });
    await login(page);
    await page.goto('./training');
    await page.getByRole('button', { name: 'Začít trénink' }).click();
    if (worked) await page.getByRole('checkbox', { name: 'Úspěšný pokus 1', exact: true }).click();
    await page.goto('./training');
    await expect(page.getByRole('button', { name: 'Pokračovat v tréninku' })).toBeVisible();
    await page.goto('./plan/p_new');
    await page.getByRole('button', { name: 'Aktivovat' }).click();
    await page.goto('./training');
    await expect(page.getByText('Den Nový').first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Začít trénink' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Pokračovat v tréninku' })).toBeHidden();
    // odcvičené nástupy se neztratí, prázdný trénink deník nezaplní
    await expect.poll(() => saved(backend).plans.find((p) => p.id === 'p_new')?.status, { timeout: 15_000 }).toBe('active');
    expect(saved(backend).logs.filter((l) => l.planId === 'p_old')).toHaveLength(worked ? 1 : 0);
  });

const block = (more: Partial<TrainingData['plans'][number]> = {}): TrainingData['plans'][number] => ({
  id: 'p_blok',
  name: 'Trh i nadhoz',
  status: 'active',
  weeks: 4,
  weeklyIncrementPct: 0,
  startDate: day(28),
  endDate: null,
  createdAt: `${day(28)}T10:00:00Z`,
  updatedAt: `${day(28)}T10:00:00Z`,
  days: [
    {
      id: 'd_blok',
      name: 'Trh',
      weekdays: [0, 1, 2, 3, 4, 5, 6],
      exercises: [
        { id: 'e1', exerciseId: 'snatch', schemes: [{ id: 's1', sets: 5, reps: 2, load: { type: 'percent', value: 75, of: 'snatch' } }] },
        { id: 'e2', exerciseId: 'clean_deadlift', schemes: [{ id: 's2', sets: 4, reps: 3, load: { type: 'percent', value: 90, of: 'clean_jerk' } }] },
        { id: 'e3', exerciseId: 'back_squat', schemes: [{ id: 's3', sets: 5, reps: 5, load: { type: 'percent', value: 72, of: 'back_squat' } }] },
        { id: 'e4', exerciseId: 'core', schemes: [{ id: 's4', sets: 3, reps: 15, load: { type: 'none' } }] },
      ],
    },
  ],
  tailor: { goal: 'total', level: 'mid', gender: 'M', age: 28, heightCm: 0, weightKg: 80, weekdays: [0, 2, 4], minutes: 60, maxes: {}, weak: [] },
  ...more,
});
const maxes = { snatch: 80, clean_jerk: 100, back_squat: 140, front_squat: 120 };
const worked = (id: string, back: number, failed = 0) => ({
  id,
  date: day(back),
  planId: 'p_blok',
  dayId: 'd_blok',
  title: 'Trh',
  createdAt: `${day(back)}T10:00:00Z`,
  exercises: [{ id: `x_${id}`, exerciseId: 'snatch', sets: Array.from({ length: 6 }, (_, i) => ({ reps: 2, kg: 60, done: i >= failed, ...(i < failed ? { failed: true } : {}) })) }],
});

test('konec bloku navrhne maxima a jedním klepnutím spustí další blok', async ({ page, backend }) => {
  seed(backend, { plans: [block()], maxes, logs: [27, 25, 20, 18, 13, 11, 6, 4].map((n) => worked(`w${n}`, n)) });
  await login(page);
  await page.goto('./training');
  await page.getByRole('button', { name: 'Vyhodnotit' }).click();
  await expect(page.getByText('Nová maxima')).toBeVisible();
  await page.getByRole('button', { name: 'Nadhoz: Víc' }).click();
  await page.getByRole('button', { name: 'Začít další blok' }).click();
  await expect.poll(() => saved(backend).plans.length, { timeout: 15_000 }).toBe(2);
  const next = saved(backend).plans.find((p) => p.id !== 'p_blok')!;
  expect(next.status).toBe('active');
  expect(next.tailor?.goal).toBe('total');
  expect(saved(backend).maxes.clean_jerk).toBe(101);
});

test('když nástupy opakovaně nevyjdou, plán nabídne ubrat', async ({ page, backend }) => {
  seed(backend, { plans: [block({ startDate: day(7) })], maxes, logs: [worked('a', 3, 2), worked('b', 1, 2)] });
  await login(page);
  await page.goto('./training');
  await expect(page.getByText('Ubrat váhy?')).toBeVisible();
  await page.getByRole('button', { name: 'Ubrat', exact: true }).click();
  await expect(page.getByText('Ubrat váhy?')).toBeHidden();
  await expect.poll(() => saved(backend).plans[0].days[0].exercises[0].schemes[0].byWeek?.some((w) => w.pct === -5), { timeout: 15_000 }).toBe(true);
});

test('cvik v tréninku jde vyměnit za náhradu', async ({ page, backend }) => {
  seed(backend, { plans: [block({ startDate: day(0) })], maxes, logs: [] });
  await login(page);
  await page.goto('./training');
  await page.getByRole('button', { name: 'Začít trénink' }).click();
  await page.getByRole('button', { name: 'Vyměnit cvik: Trh technický' }).click();
  await page.getByRole('button', { name: 'Trh do polodřepu' }).click();
  await expect(page.getByText('Trh do polodřepu').last()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Vyměnit cvik: Trh technický' })).toBeHidden();
  await expect(page.getByText('53 kg').first()).toBeVisible();
});

test('plán ukáže dny a úprava jednoho dne se uloží sama', async ({ page, backend }) => {
  seed(backend, planFor([weekday()]));
  await login(page);
  await page.goto('./plans');
  await page.getByRole('button', { name: /^Příprava/ }).click();
  await page.getByRole('button', { name: /Trhy/ }).click();
  await page
    .getByRole('button', { name: /^Trh technický|^Trh / })
    .last()
    .click();
  await page.getByPlaceholder(/Poznámka/).fill('pomalu ze země');
  await expect.poll(() => saved(backend).plans[0].days[0].exercises[0].note, { timeout: 15_000 }).toBe('pomalu ze země');
  // smazaný den jde vrátit i po návratu na přehled
  await page.getByRole('button', { name: 'Další možnosti' }).last().click();
  await page.getByText('Smazat', { exact: true }).last().click();
  await expect(page.getByRole('button', { name: /Trhy/ })).toBeHidden();
  await page.getByRole('button', { name: 'Vrátit' }).click();
  await page.getByRole('button', { name: /Trhy/ }).click();
  await expect(page.getByPlaceholder(/Poznámka/)).toBeHidden();
  await expect(page.getByRole('button', { name: /^Trh technický/ }).getByText('pomalu ze země')).toBeVisible();
});

test('v dni volna jde odcvičit trénink z jiného dne a pomůcka se rozbalí v Nástrojích', async ({ page, backend }) => {
  seed(backend, planFor([(weekday() + 1) % 7]));
  await login(page);
  await page.goto('./training');
  await page.getByRole('button', { name: 'Odcvičit trénink z jiného dne' }).click();
  await page.getByRole('button', { name: /^Trhy/ }).click();
  await expect(page.getByRole('button', { name: 'Začít trénink' })).toBeVisible();
  await page.getByRole('tab', { name: 'Nástroje' }).click();
  const sinclair = page.getByRole('button', { name: 'Sinclairovy body' });
  await sinclair.click();
  await expect(page.getByText('Tělesná hmotnost')).toBeVisible();
  await expect(page.getByText('Moje maxima')).toBeVisible();
  await sinclair.click();
  await expect(page.getByText('Tělesná hmotnost')).toBeHidden();
  await page.getByRole('button', { name: 'Rozcvičky' }).click();
  await expect(page.getByRole('button', { name: 'Nová rozcvička' })).toBeVisible();
});

test('plán, který teprve začne, ukáže první trénink místo výzvy k vytvoření plánu', async ({ page, backend }) => {
  const { plans } = planFor([(weekday() + 1) % 7]);
  seed(backend, { plans: [{ ...plans[0], startDate: day(-1) }] });
  await login(page);
  await expect(page).toHaveURL(/\/training$/);
  await expect(page.getByText('Začínáš zítra')).toBeVisible();
  await expect(page.getByText('Trhy', { exact: true })).toBeVisible();
  await expect(page.getByText('Nemáš aktivní tréninkový plán')).toHaveCount(0);
  // trénovat bez plánu jde pořád, jen přes tři tečky
  await page.getByRole('button', { name: 'Další možnosti' }).click();
  await expect(page.getByRole('button', { name: /Volný trénink/ })).toBeVisible();
  await page.goto('./svaz');
  await expect(page.getByText('Začínáš zítra')).toBeVisible();
});

test('Můj pokrok ukazuje závodní rekord, osobák z tréninku i maximum pro výpočet vah', async ({ page, backend }) => {
  seed(backend);
  await login(page);
  await page.goto('./progress');
  for (const name of ['Rekord ze závodů', 'Tréninkový osobák', 'Maximum pro výpočet vah'])
    await expect(page.getByText(name, { exact: true })).toBeVisible();
  await expect(page.getByText('100 kg', { exact: true })).toBeVisible();
});

test('aplikace se otevře na Trénincích a Svaz zůstane i po novém načtení', async ({ page, isMobile }) => {
  await login(page);
  await expect(page).toHaveURL(/\/training$/);
  await page.getByRole(isMobile ? 'tab' : 'link', { name: 'Svaz' }).click();
  await expect(page).toHaveURL(/\/svaz$/);
  await expect(page.getByPlaceholder('Hledat vzpěrače nebo klub').first()).toBeVisible();
  await page.reload();
  await expect(page).toHaveURL(/\/svaz$/);
  await page.goto('./');
  await expect(page).toHaveURL(/\/training$/);
});

test('bez plánu je první vlastní plán, pod ním plán na míru a trénink bez plánu', async ({ page, backend }) => {
  seed(backend);
  await login(page);
  await page.getByRole('button', { name: 'Napsat si vlastní' }).click();
  await expect(page).toHaveURL(/\/plan\/new$/);
  await page.goto('./training');
  await page.getByRole('button', { name: 'Sestavit na míru' }).click();
  await expect(page).toHaveURL(/\/tailored$/);
  await page.goto('./training');
  await page.getByRole('button', { name: 'Trénovat bez plánu' }).click();
  await expect(page).toHaveURL(/\/workout$/);
});

test('dnešní trénink: kila jsou vpravo od cviku a procenta pod nimi', async ({ page, backend }) => {
  const createdAt = `${day(7)}T10:00:00Z`;
  const pct = (id: string, sets: number, reps: number, value: number, of: 'snatch' | 'back_squat') =>
    ({ id, sets, reps, load: { type: 'percent', value, of } }) as const;
  seed(backend, {
    maxes,
    plans: [
      {
        id: 'p1',
        name: 'Trh i nadhoz',
        startDate: day(7),
        endDate: null,
        status: 'active',
        days: [
          {
            id: 'd1',
            name: 'Trh a dřep',
            weekdays: [0, 1, 2, 3, 4, 5, 6],
            exercises: [
              { id: 'e1', exerciseId: 'snatch', schemes: [pct('s1', 5, 2, 80, 'snatch')] },
              { id: 'e2', exerciseId: 'back_squat', schemes: [pct('s2', 2, 3, 75, 'back_squat'), pct('s3', 3, 2, 85, 'back_squat')] },
              { id: 'e3', exerciseId: 'cx_test', schemes: [{ id: 's4', sets: 3, reps: 1, load: { type: 'rpe', value: 8 } }], note: 'Drž záda' },
            ],
          },
        ],
        createdAt,
        updatedAt: createdAt,
      },
    ],
  });
  await login(page);
  await page.goto('./training');
  const box = async (text: string) => (await page.getByText(text, { exact: true }).boundingBox())!;
  const [name, sets, kg, percent] = [await box('Trh technický'), await box('5 × 2'), await box('64 kg'), await box('80 %')];
  expect(kg.x).toBeGreaterThan(name.x + 60);
  expect(kg.y).toBeLessThan(sets.y);
  expect(percent.y).toBeGreaterThanOrEqual(kg.y + kg.height - 1);
  expect(Math.abs(percent.x + percent.width - kg.x - kg.width)).toBeLessThan(3);
  // dva zápisy u jednoho cviku mají každý svoje kila
  await expect(page.getByText('105 kg', { exact: true })).toBeVisible();
  await expect(page.getByText('119 kg', { exact: true })).toBeVisible();
  await expect(page.getByText('RPE 8', { exact: true })).toBeVisible();
});
