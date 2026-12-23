import { useCallback, useState } from 'react';
import { usePreventRemove } from 'expo-router';

import { confirm } from '../lib/dialog';
import type { TKey } from '../lib/i18n';
import { useSettings } from '../providers/SettingsProvider';

/**
 * Chrání rozpracovaný formulář: když má obrazovka neuložené změny, zpět / zavření / gesto
 * (a na webu i obnovení stránky) se nejdřív zeptá, jestli je zahodit.
 * `title` = jiná otázka (např. běžící nahrávání). Vrací `allowLeave` — zavolej ho po uložení těsně před odchodem z obrazovky.
 */
export function useUnsavedGuard(dirty: boolean, title: TKey = 'unsaved.title') {
  const { t } = useSettings();
  const [allowed, setAllowed] = useState(false);
  const disable = usePreventRemove(dirty && !allowed, ({ repeat }) => {
    confirm(t(title), { ok: t('unsaved.discard'), cancel: t('unsaved.keep'), destructive: true }).then((ok) => {
      if (!ok) return;
      setAllowed(true);
      repeat();
    });
  });
  return useCallback(() => {
    setAllowed(true);
    disable();
  }, [disable]);
}
