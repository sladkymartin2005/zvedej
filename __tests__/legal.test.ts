import { describe, expect, test } from '@jest/globals';
import { readFileSync } from 'fs';
import { LEGAL_DOCS, legalDoc } from '../src/data/legal';
import { VIDEO_MAX_SECONDS } from '../src/lib/config';
import { DICTS } from '../src/lib/i18n';

const text = (doc: (typeof LEGAL_DOCS)[number], lang: 'cs' | 'sk' | 'en') =>
  legalDoc(doc, lang).map((s) => [s.h, ...s.p].join('\n')).join('\n');

describe('Právní texty', () => {
  test.each(LEGAL_DOCS)('%s má ve všech jazycích stejnou stavbu', (doc) => {
    const shape = (lang: 'cs' | 'sk' | 'en') => legalDoc(doc, lang).map((s) => s.p.length);
    expect(shape('sk')).toEqual(shape('cs'));
    if (doc !== 'contact') expect(shape('en')).toEqual(shape('cs'));
  });
  test('zásady vyjmenují každého dodavatele, kterému aplikace posílá údaje', () => {
    for (const lang of ['cs', 'sk', 'en'] as const)
      for (const who of ['Supabase', 'Cloudflare', 'GitHub', 'Resend', 'Expo', 'Apple', 'Google', 'Turnstile']) expect(text('privacy', lang)).toContain(who);
  });
  test('texty tykají a nic neslibují navíc', () => {
    for (const doc of LEGAL_DOCS) {
      expect(text(doc, 'cs')).not.toMatch(/\b(vaše|vás|vám|můžete|souhlasíte|napište)\b/i);
      for (const lang of ['cs', 'sk', 'en'] as const) expect(text(doc, lang)).not.toMatch(/100 ?%|undefined/);
    }
  });
  test('věková hranice je všude stejná a o souhlasu rodiče s účtem se nemluví', () => {
    for (const lang of ['cs', 'sk', 'en'] as const) {
      for (const doc of ['privacy', 'terms'] as const) {
        expect(text(doc, lang)).toMatch(/\b15\b/);
        expect(text(doc, lang)).toMatch(/\b16\b/);
        expect(text(doc, lang)).not.toMatch(/\b13\b|souhlas\S* rodič|súhlas\S* rodič|parental consent/i);
      }
      for (const key of ['auth.underAge', 'guest.startHint'] as const) {
        expect(DICTS[lang][key]).toMatch(/15.*16/);
        expect(DICTS[lang][key]).not.toMatch(/\b13\b/);
      }
    }
  });
  test('délka videa v pravidlech odpovídá aplikaci', () => {
    for (const lang of ['cs', 'sk', 'en'] as const) expect(text('rules', lang)).toContain(String(VIDEO_MAX_SECONDS));
  });
  test('každý dokument má na webu vlastní soubor, aby odkaz z obchodu s aplikacemi nevracel chybu 404', () => {
    expect(JSON.parse(readFileSync('package.json', 'utf8')).scripts['build:web']).toContain('node scripts/seo.mjs');
    const listed = [...readFileSync('scripts/seo.mjs', 'utf8').matchAll(/'legal\/([a-z]+)\/':/g)].map((m) => m[1]);
    expect(listed.sort()).toEqual([...LEGAL_DOCS].sort());
  });
});
