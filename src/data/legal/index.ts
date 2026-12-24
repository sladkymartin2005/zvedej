/**
 * Zásady ochrany osobních údajů, podmínky, pravidla komunity, smazání účtu a kontakt.
 *
 * DŮLEŽITÉ: Jde o návrh, který před spuštěním pro veřejnost zkontroluje právník.
 * Údaje v [hranatých závorkách] doplní provozovatel (OPERATOR níže). Texty musí odpovídat tomu, co aplikace
 * opravdu dělá: při změně dodavatele, doby uchování nebo viditelnosti je uprav ve všech třech jazycích a posuň LEGAL_UPDATED.
 */
import { WEB_URL } from '../../lib/config';
import type { Lang } from '../../lib/i18n';
import { cs } from './cs';
import { en } from './en';
import { sk } from './sk';
import type { LegalDoc, LegalSection } from './types';

export { LEGAL_DOCS, type LegalDoc, type LegalSection } from './types';

/** veřejný formulář pro nahlášení nezákonného obsahu (DSA čl. 16) */
export const REPORT_URL = `${WEB_URL.replace(/\/$/, '')}/report-content`;

/** Změna data znamená, že si aplikace od přihlášených znovu vyžádá souhlas (TermsGate). */
export const LEGAL_UPDATED = '2026-12-25';

/** Údaje o provozovateli – doplnit před spuštěním. */
export const OPERATOR = {
  name: '[Jméno a příjmení / název provozovatele]',
  address: '[Adresa]',
  id: '[IČO, pokud existuje]',
  email: '[kontaktní e-mail]',
};

const SOURCES = { cs, sk, en };

export function legalDoc(doc: LegalDoc, lang: Lang): LegalSection[] {
  const { name, address, id, email } = OPERATOR;
  // bez IČO se údaj vynechá, ne každý provozovatel ho má
  const op = [name, address, id && `${lang === 'en' ? 'ID' : 'IČO'} ${id}`].filter(Boolean).join(', ');
  return SOURCES[lang]({ op, email, reportUrl: REPORT_URL })[doc];
}
