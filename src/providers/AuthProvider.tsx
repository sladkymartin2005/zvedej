import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Network from 'expo-network';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { api, type Session } from '../lib/api';
import type { Profile } from '../lib/types';

interface Ctx {
  session: Session | null;
  profile: Profile | null;
  ready: boolean;
  refreshProfile: () => Promise<void>;
  saveProfile: (patch: Partial<Profile>) => Promise<Profile>;
}

/** poslední známý profil v zařízení – aplikace se s ním otevře i bez signálu (maže se při odhlášení) */
const profileKey = (u: string) => `zvedej:profile:${u}`;
/** jak dlouho smí první načtení profilu zdržet otevření aplikace */
const PROFILE_WAIT_MS = 4000;

const AuthContext = createContext<Ctx | null>(null);

async function readCached(userId: string): Promise<Profile | null> {
  try {
    const raw = await AsyncStorage.getItem(profileKey(userId));
    return raw ? (JSON.parse(raw) as Profile) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [ready, setReady] = useState(false);
  /** profil je jen kopie ze zařízení, ze serveru se zatím nenačetl */
  const [stale, setStale] = useState(false);

  // čí profil právě chceme: odpověď pro předchozí účet se zahodí
  const wanted = useRef<string | null>(null);

  const loadProfile = useCallback(async (s: Session | null) => {
    const id = s?.userId ?? null;
    if (wanted.current !== id) {
      wanted.current = id;
      setProfile(null); // profil jiného účtu nesmí ani chvíli zůstat (práva správce, nezletilý…)
    }
    if (!id) return;
    try {
      const p = await api.getProfile(id);
      if (wanted.current !== id) return;
      setStale(false);
      setProfile(p);
      if (p) AsyncStorage.setItem(profileKey(id), JSON.stringify(p)).catch(() => {});
      else AsyncStorage.removeItem(profileKey(id)).catch(() => {});
    } catch {
      // bez signálu – zkusí se znovu po připojení nebo návratu do aplikace
      if (wanted.current === id) setStale(true);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    let current: Session | null = null;
    let changedDuringStart = false;
    api
      .getSession()
      .then(async (s) => {
        if (!alive || (changedDuringStart && current?.userId !== s?.userId)) return;
        current = s;
        const cached = s ? await readCached(s.userId) : null;
        if (!alive || (changedDuringStart && current?.userId !== s?.userId)) return;
        setSession(s);
        const fresh = loadProfile(s);
        if (cached) setProfile((p) => p ?? cached);
        else await Promise.race([fresh, new Promise((r) => setTimeout(r, PROFILE_WAIT_MS))]);
      })
      // nečitelné uložené přihlášení = nepřihlášený, ne věčné načítání
      .catch(() => {})
      .finally(() => alive && setReady(true));
    const off = api.onAuthChange((s) => {
      if (!alive) return;
      const changed = current?.userId !== s?.userId;
      if (changed || !s) changedDuringStart = true;
      current = s;
      setSession(s);
      if (changed) loadProfile(s);
    });
    return () => {
      alive = false;
      off();
    };
  }, [loadProfile]);

  // profil se kvůli výpadku nenačetl → znovu po připojení nebo návratu do aplikace
  const missing = ready && !!session && (!profile || stale);
  useEffect(() => {
    if (!missing) return;
    const again = () => {
      loadProfile(session);
    };
    const net = Network.addNetworkStateListener((e) => e.isConnected && again());
    const app = AppState.addEventListener('change', (st) => st === 'active' && again());
    return () => {
      net.remove();
      app.remove();
    };
  }, [missing, session, loadProfile]);

  const value = useMemo<Ctx>(
    () => ({
      session,
      profile,
      ready,
      refreshProfile: () => loadProfile(session),
      saveProfile: async (patch) => {
        if (!session) throw new Error('not signed in');
        const p = await api.updateProfile(session.userId, patch);
        if (wanted.current === session.userId) {
          setProfile(p);
          AsyncStorage.setItem(profileKey(p.id), JSON.stringify(p)).catch(() => {});
        }
        return p;
      },
    }),
    [session, profile, ready, loadProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const c = useContext(AuthContext);
  if (!c) throw new Error('useAuth outside provider');
  return c;
}
