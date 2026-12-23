import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';
import { errorText } from '../lib/errors';
import { notify } from '../lib/dialog';
import { useSettings } from '../providers/SettingsProvider';

/**
 * Data ze serveru pro obrazovku. `data` null = zatím nic, `failed` = hláška, proč se nenačetla.
 * Chyba nesmí vypadat jako prázdný seznam („nemáš přátele“) a už načtená data při výpadku zůstanou.
 * `load` musí být stálá funkce (useCallback nebo mimo komponentu).
 */
export function useRemote<T>(load: () => Promise<T>) {
  const { t } = useSettings();
  const [data, setData] = useState<T | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const turn = useRef(0);

  const reload = useCallback(() => {
    const mine = ++turn.current;
    load()
      .then((v) => {
        if (mine !== turn.current) return;
        setData(v);
        setFailed(null);
      })
      .catch((e) => {
        if (mine === turn.current) setFailed(errorText(e, t, 'common.netError'));
      });
  }, [load, t]);

  // po opuštění obrazovky už pozdní odpověď nic nemění
  useEffect(() => {
    const ref = turn;
    return () => {
      ref.current++;
    };
  }, []);

  return { data, setData, failed, reload };
}

/**
 * Akce na serveru z tlačítka: vrátí true, když se povedla, jinak řekne proč.
 * Bez toho by třeba „zablokováno“ svítilo i po výpadku sítě.
 */
export function useAttempt() {
  const { t } = useSettings();
  return useCallback(
    async (action: Promise<unknown>) => {
      try {
        await action;
        return true;
      } catch (e) {
        notify(errorText(e, t));
        return false;
      }
    },
    [t],
  );
}

/** Svěřenci, kteří pozvánku přijali. */
export const acceptedTeam = async () => (await api.coachTeam()).filter((m) => m.status === 'accepted');
