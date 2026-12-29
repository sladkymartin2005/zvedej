import { expect, test } from '@jest/globals';
import { readdirSync, readFileSync } from 'fs';
import { join, relative } from 'path';

/** Obrazovka mimo seznam v _layout.tsx by šla otevřít i bez přihlášení a hostovi by se ukázala místo založení účtu. */
test('každá obrazovka je v _layout.tsx', () => {
  const app = join(__dirname, '../src/app');
  const layout = readFileSync(join(app, '_layout.tsx'), 'utf8');
  const screens = (readdirSync(app, { recursive: true, withFileTypes: true }) as import('fs').Dirent[])
    .filter((f) => f.isFile() && f.name.endsWith('.tsx') && !f.name.startsWith('_') && !f.name.startsWith('+'))
    .map((f) => relative(app, join(f.parentPath, f.name)).replace(/\.tsx$/, ''))
    .filter((r) => !r.startsWith('(tabs)'));
  expect(screens.length).toBeGreaterThan(30);
  expect(screens.filter((r) => !layout.includes(`name="${r}"`))).toEqual([]);
});
