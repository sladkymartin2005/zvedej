import { expect } from '@playwright/test';
import { login, test } from './app';
import { FRIEND_ID } from './backend';

const OTHER = '33333333-3333-4333-8333-333333333333';

test.beforeEach(({ backend }) => {
  backend.coach = true;
  backend.groups = [{ id: 'g1', name: 'Junioři', members: [OTHER] }];
});

test('výpadek při ukládání skupiny nikoho ze skupiny nevyhodí', async ({ page, backend }) => {
  backend.failing = 'POST /rest/v1/coach_group_members';
  await login(page);
  await page.goto('./team/group/g1');
  await page.getByRole('checkbox', { name: /Eva Zkušební/ }).click();
  await page.getByRole('button', { name: 'Uložit', exact: true }).click();
  await expect(page.getByRole('button', { name: 'OK' })).toBeVisible();
  expect(backend.groups[0].members).toEqual([OTHER]);
  backend.failing = undefined;
  await page.getByRole('button', { name: 'OK' }).click();
  await page.getByRole('button', { name: 'Uložit', exact: true }).click();
  await expect.poll(() => backend.groups[0].members).toEqual([OTHER, FRIEND_ID]);
});

test('skupina, která se nenačetla, nejde omylem uložit jako nová', async ({ page, backend }) => {
  backend.failing = 'GET /rest/v1/coach_groups';
  await login(page);
  await page.goto('./team/group/g1');
  await expect(page.getByRole('button', { name: 'Zkusit znovu' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Uložit', exact: true })).toBeHidden();
  backend.failing = undefined;
  await page.getByRole('button', { name: 'Zkusit znovu' }).click();
  await expect(page.getByLabel('Název skupiny')).toHaveValue('Junioři');
  // rozdělaná úprava se neztratí bez ptaní
  await page.getByLabel('Název skupiny').fill('Junioři A');
  await page.getByRole('button', { name: 'Zpět' }).click();
  await expect(page.getByText('Zahodit změny?')).toBeVisible();
});

test('výpadek skupin v týmu nevypadá, jako by žádné nebyly', async ({ page, backend }) => {
  backend.failing = 'GET /rest/v1/coach_groups';
  await login(page);
  await page.goto('./team');
  await page.getByRole('tab', { name: 'Svěřenci' }).click();
  await expect(page.getByRole('button', { name: 'Zkusit znovu' })).toBeVisible();
  backend.failing = undefined;
  await page.getByRole('button', { name: 'Zkusit znovu' }).click();
  await page.getByRole('button', { name: 'Junioři' }).click();
  await expect(page.getByText('V téhle skupině zatím nikdo není.')).toBeVisible();
  await page.getByRole('button', { name: 'Upravit skupinu' }).click();
  await expect(page.getByLabel('Název skupiny')).toHaveValue('Junioři');
});

test('nový plán ze stránky svěřence je rovnou pro něj', async ({ page }) => {
  await login(page);
  await page.goto(`./team/${FRIEND_ID}`);
  await page.getByText('Plány', { exact: true }).last().click();
  await page.getByRole('button', { name: 'Vytvořit nový plán' }).click();
  await page.getByRole('button', { name: 'Další' }).click();
  await page.getByRole('button', { name: 'Pondělí' }).click();
  await page.getByRole('button', { name: 'Další' }).click();
  await page.getByRole('button', { name: 'Uložit a poslat svěřencům' }).click();
  await expect(page.getByRole('checkbox', { name: /Eva Zkušební/ })).toBeChecked();
});

test('trenér se dozví, že se změna plánu ke svěřencům nedostala', async ({ page, backend }) => {
  const at = new Date().toISOString();
  backend.training = {
    updated_at: at,
    data: {
      version: 1,
      logs: [],
      maxes: {},
      customExercises: [],
      updatedAt: at,
      plans: [
        {
          id: 'pl_1',
          name: 'Příprava',
          status: 'draft',
          startDate: '2026-12-01',
          endDate: null,
          weeks: 4,
          days: [],
          createdAt: at,
          updatedAt: at,
        },
      ],
    },
  };
  backend.failing = 'PATCH /rest/v1/assigned_plans';
  await login(page);
  await page.goto('./plan/pl_1?part=basics');
  await page.getByLabel('Název plánu').fill('Příprava 2');
  await expect(page.getByText('změna se k nim zatím nedostala')).toBeVisible();
});
