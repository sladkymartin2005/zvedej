import type { Lang } from './i18n';

/**
 * Naposledy použitý jazyk mimo React: chybová obrazovka nesmí záviset na SettingsProvideru,
 * protože spadnout mohl i on.
 */
let current: Lang = 'cs';

export const setCurrentLang = (lang: Lang) => {
  current = lang;
};
export const currentLang = () => current;
