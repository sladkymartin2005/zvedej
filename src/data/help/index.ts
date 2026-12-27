import type { Lang } from '../../lib/i18n';
import { HELP_CS } from './cs';
import { HELP_EN } from './en';
import { HELP_SK } from './sk';
import type { HelpSection } from './types';

export type { HelpItem, HelpSection } from './types';

const HELP: Record<Lang, HelpSection[]> = { cs: HELP_CS, sk: HELP_SK, en: HELP_EN };

/** Návod k aplikaci (Nastavení → Návod). Stejnou stavbu a názvy tlačítek podle slovníku hlídá __tests__/help.test.ts. */
export const helpFor = (lang: Lang): HelpSection[] => HELP[lang];
