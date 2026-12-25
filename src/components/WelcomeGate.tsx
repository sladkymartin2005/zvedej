import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useSegments } from 'expo-router';
import { useEffect, useRef } from 'react';
import { useAuth } from '../providers/AuthProvider';
import { useTraining } from '../providers/TrainingProvider';

export const welcomeKey = (userId: string) => `zvedej:welcomeSeen:${userId}`;

/** Novému uživateli (bez tréninků a plánů) jednou ukáže úvodního průvodce. */
export function WelcomeGate() {
  const { session } = useAuth();
  const { ready, data } = useTraining();
  const checked = useRef<string | null>(null);
  // po odkazu „obnovit heslo“ má přednost nové heslo
  const userId = session?.recovery ? null : (session?.userId ?? null);
  // kdo přišel rovnou na pozvánku od trenéra nebo do zpráv, toho průvodce nesmí odvést pryč
  const onTabs = (useSegments()[0] as string) === '(tabs)';
  const known = data.logs.length > 0 || data.plans.length > 0;

  useEffect(() => {
    if (!userId || !ready || !onTabs || checked.current === userId) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let alive = true;
    const key = welcomeKey(userId);
    AsyncStorage.getItem(key)
      .then((seen) => {
        if (!alive) return;
        if (seen || known) {
          checked.current = userId;
          // stávající uživatel – průvodce nepotřebuje
          if (!seen) AsyncStorage.setItem(key, '1').catch(() => {});
          return;
        }
        timer = setTimeout(() => {
          checked.current = userId;
          router.push('/welcome');
        }, 300);
      })
      .catch(() => {});
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [userId, ready, onTabs, known]);
  return null;
}
