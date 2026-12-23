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

/** nahrání zrušil uživatel */
export const ABORTED = 'ABORTED';
/** kolikrát zkusit odeslání souboru při výpadku sítě nebo serveru */
const PUT_TRIES = 3;

export interface PutOptions {
  /** 0–1 podle skutečně odeslaných dat */
  onProgress?: (p: number) => void;
  signal?: AbortSignal;
}

/** Jedno odeslání souboru. XMLHttpRequest místo fetch: umí hlásit průběh na webu i v mobilní aplikaci. */
function putOnce(url: string, body: Blob | ArrayBuffer, mimeType: string, { onProgress, signal }: PutOptions) {
  return new Promise<number>((resolve, reject) => {
    if (signal?.aborted) return reject(new Error(ABORTED));
    const xhr = new XMLHttpRequest();
    const cancel = () => xhr.abort();
    const finish = (fn: () => void) => {
      signal?.removeEventListener('abort', cancel);
      fn();
    };
    signal?.addEventListener('abort', cancel);
    xhr.open('PUT', url);
    xhr.setRequestHeader('content-type', normalizeMime(mimeType));
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && e.total > 0) onProgress?.(e.loaded / e.total);
    };
    xhr.onload = () => finish(() => resolve(xhr.status));
    xhr.onerror = () => finish(() => resolve(0));
    xhr.onabort = () => finish(() => reject(new Error(ABORTED)));
    xhr.send(body as XMLHttpRequestBodyInit);
  });
}

export function createR2(sb: SupabaseClient, { retryMs = 1500 }: { retryMs?: number } = {}) {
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
    // R2 není nastavené nebo funkce není nasazená → aplikace jede bez něj
    if (msg === NOT_CONFIGURED || res?.status === 404) {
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

  /** `fresh` = adresa z mezipaměti nefunguje (vypršela dřív, posunuté hodiny v telefonu) → vyžádat novou */
  async function resolve(refs: string[], fresh = false) {
    if (fresh) for (const ref of refs) cache.delete(ref);
    await sign(refs);
    return Object.fromEntries(refs.map((ref) => [ref, url(ref)]));
  }

  /**
   * Adresy pro nahrání; null = R2 na serveru není zapnuté → nahrát postaru do Supabase Storage.
   * Výpadek sítě null nevrací: video by jinak potichu skončilo ve veřejném úložišti.
   */
  async function prepareUpload(input: {
    kind: 'challenge' | 'training';
    mimeType: string;
    size: number;
    thumbSize?: number | null;
    logId?: string;
  }) {
    return call<R2Upload>({ action: 'upload', ...input, mimeType: normalizeMime(input.mimeType) });
  }

  /** Odešle soubor na podepsanou adresu; při výpadku to zkusí znovu (PUT jde bezpečně opakovat). */
  async function put(url: string, body: Blob | ArrayBuffer, mimeType: string, opts: PutOptions = {}) {
    for (let i = 1; ; i++) {
      const status = await putOnce(url, body, mimeType, opts);
      if (status >= 200 && status < 300) return;
      const temporary = status === 0 || status === 429 || status >= 500;
      if (!temporary || i === PUT_TRIES) throw new Error(status === 0 ? 'network' : `upload failed (${status})`);
      await new Promise((r) => setTimeout(r, retryMs * i));
    }
  }

  /** Server přečte začátek nahraných souborů. Co není video, smaže a vyhodí chybu; databáze bez kontroly video nepřijme. */
  async function check(refs: (string | null | undefined)[]) {
    await call({ action: 'check', refs: refs.filter(isR2) });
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

  return { sign, url, resolve, prepareUpload, put, check, cleanup };
}
