import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { msToMidnight, todayISO } from '../lib/date';

/**
 * Dnešní datum, které se samo změní o půlnoci i po návratu do aplikace jiný den.
 * Bez něj by otevřená obrazovka dál nabízela včerejší trénink.
 */
export function useToday() {
  const [today, setToday] = useState(todayISO);
  useEffect(() => {
    const id = setTimeout(() => setToday(todayISO()), msToMidnight() + 500);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && setToday(todayISO()));
    return () => {
      clearTimeout(id);
      sub.remove();
    };
  }, [today]);
  return today;
}
