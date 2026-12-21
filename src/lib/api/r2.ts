// Videa v Cloudflare R2: nahrání a přehrání přes Edge Function r2-video (podepsané dočasné adresy).
// V databázi je místo adresy odkaz 'r2:challenge/<uid>/<soubor>' (výzva) nebo in_r2 = true (videa pro trenéra).
// Dokud R2 není na serveru nastavené (funkce vrátí 503 r2_not_configured), nahrává se jako dřív do Supabase Storage.
import type { SupabaseClient } from '@supabase/supabase-js';

export const R2_PREFIX = 'r2:';
export const isR2 = (u?: string | null): u is string => !!u && u.startsWith(R2_PREFIX);
export const trainingRef = (storagePath: string) => `${R2_PREFIX}training/${storagePath}`;

/** Typ souboru tak, jak ho podepisuje server (bez parametrů, malými písmeny). */
export const normalizeMime = (mime: string) => mime.split(';')[0].trim().toLowerCase();

export type R2Upload = { path: string; ref: string; url: string; thumbRef?: string; thumbUrl?: string };

const NOT_CONFIGURED = 'r2_not_configured';
// Edge funkce používá odkazy v URL filtrů IN. Neposílat stovky cest v jednom filtru.
const SIGN_BATCH = 32;
const UPLOAD_REFUSALS = ['too_large', 'quota', 'BANNED', 'restricted', 'bad_type', 'bad_size', 'unauthorized'];

export function createR2(sb: SupabaseClient) {
  let disabled = false;
  const cache = new Map<string, { url: string; exp: number }>();
  const pending = new Map<string, Promise<void>>();

  async function call<T>(body: Record<string, unknown>): Promise<T | null> {
    if (disabled) return null;
    const { data, error } = await sb.functions.invoke('r2-video', { body });
    if (!error) return data as T;
    const res = (error as { context?: Response }).context;
    let msg = error.message;
    if (res && typeof res.json === 'function') {
      const j = await res.json().catch(() => null);
      if (j?.error) msg = String(j.error);
    }
    if (msg === NOT_CONFIGURED) {
      disabled = true;
      return null;
    }
    throw new Error(msg);
  }

  async function signBatch(refs: string[]) {
    try {
      const res = await call<{ urls: Record<string, string>; expiresIn: number }>({ action: 'sign', refs });
      if (!res) return;
      const exp = Date.now() + Math.max(60, (res.expiresIn ?? 3600) - 300) * 1000;
      for (const [ref, url] of Object.entries(res.urls ?? {})) cache.set(ref, { url, exp });
    } catch {
      // Selhání jedné dávky nesmí zablokovat seznam ani další pokus.
    } finally {
      for (const ref of refs) pending.delete(ref);
    }
  }

  /** Překrývající se skupiny videí sdílejí rozpracované požadavky. */
  async function sign(refs: (string | null | undefined)[]) {
    const now = Date.now();
    for (const [ref, entry] of cache) if (entry.exp <= now) cache.delete(ref);
    const need = [...new Set(refs.filter(isR2))].filter((ref) => !cache.has(ref));
    for (let i = 0; i < need.length; i += SIGN_BATCH) {
      const batch = need.slice(i, i + SIGN_BATCH);
      const missing = batch.filter((ref) => !pending.has(ref) && !cache.has(ref));
      if (missing.length) {
        const request = signBatch(missing);
        for (const ref of missing) pending.set(ref, request);
      }
      await Promise.all(batch.map((ref) => pending.get(ref)));
    }
  }

  /** Adresa k přehrání: běžná URL beze změny, odkaz r2:… → podepsaná adresa (po sign), jinak ''. */
  const url = (u: string | null | undefined): string => (isR2(u) ? (cache.get(u)?.url ?? '') : (u ?? ''));

  async function resolve(refs: string[]) {
    await sign(refs);
    return Object.fromEntries(refs.map((ref) => [ref, url(ref)]));
  }

  /** Adresy pro nahrání; null = R2 není zapnuté nebo dostupné → nahrát postaru do Supabase Storage. */
  async function prepareUpload(input: {
    kind: 'challenge' | 'training';
    mimeType: string;
    size: number;
    thumbSize?: number | null;
    logId?: string;
  }) {
    try {
      return await call<R2Upload>({ action: 'upload', ...input, mimeType: normalizeMime(input.mimeType) });
    } catch (e) {
      // odmítnutí serverem (velikost, denní limit, blokace…) se ukáže uživateli, jiná chyba = postaru
      if (UPLOAD_REFUSALS.includes((e as Error).message)) throw e;
      return null;
    }
  }

  async function put(url: string, body: Blob | ArrayBuffer, mimeType: string) {
    const res = await fetch(url, { method: 'PUT', headers: { 'content-type': normalizeMime(mimeType) }, body });
    if (!res.ok) throw new Error(`upload failed (${res.status})`);
  }

  /** Smaže soubory, na které už neodkazuje žádné video (server to ověří). */
  async function cleanup(refs: (string | null | undefined)[]) {
    const list = refs.filter(isR2);
    if (!list.length) return;
    try {
      await call({ action: 'cleanup', refs: list });
    } catch {
      // co se nesmaže hned, uklidí server do druhého dne
    }
  }

  return { sign, url, resolve, prepareUpload, put, cleanup };
}
