import { HAS_BACKEND } from '../config';
import { createSupabaseBackend } from './supabase';
import type { Backend } from './types';

/**
 * Zkušební režim bez serveru. Podmínka je přímo nad proměnnou prostředí, aby sestavení se serverem
 * poznalo mrtvou větev a demo do aplikace vůbec nepřibalilo (šetří velikost prvního otevření).
 */
function demoBackend(): Backend {
  if (process.env.EXPO_PUBLIC_SUPABASE_URL && process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY) {
    throw new Error('V sestavení se serverem zkušební režim není.');
  } else {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- import by demo přibalil vždy
    return (require('./demo') as typeof import('./demo')).createDemoBackend();
  }
}

export const api: Backend = HAS_BACKEND ? createSupabaseBackend() : demoBackend();
export type { Backend, Session, VideoSort, UserStats } from './types';
