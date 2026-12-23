import { describe, expect, it } from '@jest/globals';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const root = path.join(__dirname, '..');

describe('Licence knihoven a písem', () => {
  it('soubor pro uživatele uvádí každou přímo použitou knihovnu i s textem licence', () => {
    const out = path.join(mkdtempSync(path.join(tmpdir(), 'licence-')), 'licence.txt');
    execFileSync('node', ['scripts/licences.mjs', out], { cwd: root, stdio: 'pipe' });
    const text = readFileSync(out, 'utf8');
    const deps = Object.keys(JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')).dependencies);
    expect(deps.filter((d) => !text.includes(`\n${d} `))).toEqual([]);
    expect(text).toContain('SIL OPEN FONT LICENSE');
    expect(text).toContain('Permission is hereby granted, free of charge');
    expect(text).toContain('Mozilla Public License');
  });
});
