// Supabase Edge Function: videa v Cloudflare R2 (nahrání, přehrání, smazání).
// POST /functions/v1/r2-video  (jen přihlášený uživatel – JWT ověřuje Supabase)
//
//   { action: 'upload', kind: 'challenge' | 'training', mimeType, size, thumbSize?, logId? }
//      → { path, ref, url, thumbRef?, thumbUrl? }   url = dočasná adresa pro PUT (10 min, velikost a typ podepsané)
//   { action: 'check', refs: string[] }  → { ok: true }   po nahrání: soubory jsou opravdu video a náhled, jinak 422, úklid zvlášť
//   { action: 'sign', refs: string[] }  → { urls: { [ref]: url } }   dočasné adresy pro přehrání (15 min)
//   { action: 'cleanup', refs: string[] }  smaže vlastní soubory, na které už neodkazuje žádné video
//
// Odkaz (ref) na soubor v R2: 'r2:challenge/<user_id>/<soubor>' nebo 'r2:training/<athlete_id>/<soubor>'.
// Přístup se ověřuje proti databázi:
//   • video ve výzvě: jen to, které uživatel smí vidět podle RLS (zablokovaní, skryté profily); skryté jen správce
//   • video pro trenéra: jen svěřenec a jeho trenéři (RLS tabulky training_videos)
//
// Secrets: R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET.
// Dokud chybí, funkce vrací 503 { error: 'r2_not_configured' } a nahrávání se zastaví.
import { privateHeaders, readObject, readBytes } from '../_shared/http.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.119.2';
import { presign, r2Config, r2Delete, R2_PREFIX } from '../_shared/r2.ts';
import { looksLikeUpload, SNIFF_BYTES } from '../_shared/sniff.ts';

const MAX_VIDEO = 50 * 1024 * 1024; // stejně jako VIDEO_MAX_MB v aplikaci
const MAX_THUMB = 2 * 1024 * 1024;
const VIDEO_TYPES: Record<string, string> = { 'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/webm': 'webm' };
const PUT_TTL = 10 * 60;
// aplikace si adresy sama obnovuje; kratší platnost = smazané nebo skryté video se přestane přehrávat dřív
const GET_TTL = 15 * 60;

const cors = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
  'access-control-allow-methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, ...privateHeaders } });

const URL_ = Deno.env.get('SUPABASE_URL') ?? '';
const ANON = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
const admin = createClient(URL_, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', { auth: { persistSession: false } });

type Parsed = { kind: 'challenge' | 'training'; owner: string; key: string; path: string };

/** 'r2:challenge/<uid>/<soubor>' → části; cokoli jiného (cizí předpona, '..', podsložky) = null */
function parseRef(ref: unknown): Parsed | null {
  if (typeof ref !== 'string' || !ref.startsWith(R2_PREFIX) || ref.length > 300) return null;
  const key = ref.slice(R2_PREFIX.length);
  const m = /^(challenge|training)\/([0-9a-f-]{36})\/([A-Za-z0-9._-]+)$/.exec(key);
  if (!m || m[3].includes('..') || !/\.(mp4|mov|webm|m4v|jpg)$/.test(m[3])) return null;
  return { kind: m[1] as Parsed['kind'], owner: m[2], key, path: `${m[2]}/${m[3]}` };
}

const rand = () => crypto.randomUUID();

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);

  const cfg = r2Config((k) => Deno.env.get(k));
  if (!cfg) return json({ error: 'r2_not_configured' }, 503);

  const auth = req.headers.get('authorization') ?? '';
  if (!/^Bearer [^\s]+$/i.test(auth)) return json({ error: 'unauthorized' }, 401);
  const user = createClient(URL_, ANON, { global: { headers: { authorization: auth } }, auth: { persistSession: false } });
  // ověření tokenu přes service role (nezávisí na anon klíči v prostředí)
  const { data: who } = await admin.auth.getUser(auth.replace(/^Bearer\s+/i, ''));
  const me = who?.user?.id;
  if (!me) {
    return json({ error: 'unauthorized' }, 401);
  }

  let b: Record<string, unknown>;
  try {
    b = await readObject(req, 96 * 1024);
  } catch (e) {
    return json({ error: 'bad request' }, e instanceof RangeError ? 413 : 400);
  }

  // ---------------------------------------------------------------- nahrání
  if (b.action === 'upload') {
    const kind = b.kind === 'training' ? 'training' : b.kind === 'challenge' ? 'challenge' : null;
    const mime = typeof b.mimeType === 'string' ? b.mimeType.split(';')[0].trim().toLowerCase() : '';
    const size = b.size;
    if (!kind || !Object.hasOwn(VIDEO_TYPES, mime)) return json({ error: 'bad_type' }, 400);
    const ext = VIDEO_TYPES[mime];
    if (typeof size !== 'number' || !Number.isInteger(size) || size <= 0) return json({ error: 'bad_size' }, 400);
    if (size > MAX_VIDEO) return json({ error: 'too_large' }, 413);
    const thumbSize = b.thumbSize;
    if (thumbSize != null && (kind !== 'challenge' || typeof thumbSize !== 'number' || !Number.isInteger(thumbSize) || thumbSize <= 0 || thumbSize > MAX_THUMB))
      return json({ error: 'bad_thumb' }, 400);

    // host, dítě bez souhlasu, zablokovaný účet, limit 20 nahrání denně (počítá se s právy uživatele)
    const { data: denied, error: qe } = await user.rpc('r2_upload_check');
    if (qe) return json({ error: 'storage' }, 503);
    if (denied) return json({ error: String(denied) }, 403);

    const logPart = typeof b.logId === 'string' ? b.logId.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40) : '';
    const base = `${logPart ? logPart + '-' : ''}${Date.now()}-${rand()}`;
    const path = `${me}/${base}.${ext}`;
    const key = `${kind}/${path}`;
    const url = await presign(cfg, 'PUT', key, PUT_TTL, { 'content-length': String(size), 'content-type': mime });
    const out: Record<string, string> = { path, ref: R2_PREFIX + key, url };
    if (thumbSize != null) {
      const tKey = `${kind}/${me}/${base}.jpg`;
      out.thumbRef = R2_PREFIX + tKey;
      out.thumbUrl = await presign(cfg, 'PUT', tKey, PUT_TTL, {
        'content-length': String(thumbSize),
        'content-type': 'image/jpeg',
      });
    }
    return json(out);
  }

  // ---------------------------------------------------------------- kontrola obsahu
  // Databáze přijme jen video, které tudy prošlo (tabulka checked_uploads).
  if (b.action === 'check') {
    if (!Array.isArray(b.refs) || b.refs.length > 2 || new Set(b.refs).size !== b.refs.length) return json({ error: 'bad request' }, 400);
    const files = b.refs.map(parseRef);
    if (!files.length || files.some((p) => p?.owner !== me)) return json({ error: 'bad request' }, 400);
    for (const p of files as Parsed[]) {
      const res = await fetch(await presign(cfg, 'GET', p.key, 60), {
        headers: { range: 'bytes=0-' + (SNIFF_BYTES - 1) },
        signal: AbortSignal.timeout(10000),
        redirect: 'error',
      });
      if (!res.ok) {
        await res.body?.cancel();
        return json({ error: res.status === 404 ? 'not_uploaded' : 'storage' }, res.status === 404 ? 404 : 502);
      }
      if (res.status !== 206) {
        await res.body?.cancel();
        return json({ error: 'storage' }, 502);
      }
      // Vadný soubor nikdy neopravňuje ke smazání dalšího souboru z požadavku.
      // Nepoužité soubory uklidí kontrolovaný úklid.
      if (!looksLikeUpload(p.path, await readBytes(res, SNIFF_BYTES))) {
        return json({ error: 'not_a_video' }, 422);
      }
    }
    const { error } = await admin
      .from('checked_uploads')
      .upsert((files as Parsed[]).map((p) => ({ ref: R2_PREFIX + p.key, user_id: me })));
    if (error) return json({ error: 'storage' }, 500);
    return json({ ok: true });
  }

  // ---------------------------------------------------------------- přehrání
  if (b.action === 'sign') {
    if (!Array.isArray(b.refs) || b.refs.length > 64) return json({ error: 'bad request' }, 400);
    const refs: unknown[] = b.refs;
    const parsed = new Map<string, Parsed>();
    for (const r of refs) {
      const p = parseRef(r);
      if (p) parsed.set(r as string, p);
    }
    const allowed = new Set<string>();
    const ch = [...parsed.entries()].filter(([, p]) => p.kind === 'challenge').map(([r]) => r);
    if (ch.length) {
      // dotaz s právy uživatele: co nesmí vidět v aplikaci, k tomu nedostane ani adresu souboru
      const [{ data: a }, { data: t }, { data: isAdmin }] = await Promise.all([
        user.from('challenge_videos').select('user_id, hidden, video_url, thumbnail_url').in('video_url', ch),
        user.from('challenge_videos').select('user_id, hidden, video_url, thumbnail_url').in('thumbnail_url', ch),
        user.rpc('is_admin'),
      ]);
      for (const row of [...(a ?? []), ...(t ?? [])]) {
        if (row.hidden && isAdmin !== true) continue;
        for (const r of [row.video_url, row.thumbnail_url]) {
          const p = r && parsed.get(r);
          if (p && p.owner === row.user_id) allowed.add(r);
        }
      }
    }
    const tr = [...parsed.values()].filter((p) => p.kind === 'training');
    if (tr.length) {
      // dotaz s právy uživatele: RLS pustí jen svěřence a jeho trenéry
      const { data } = await user
        .from('training_videos')
        .select('athlete_id, storage_path')
        .eq('in_r2', true)
        .in(
          'storage_path',
          tr.map((p) => p.path),
        );
      for (const row of data ?? []) {
        if (String(row.storage_path).startsWith(`${row.athlete_id}/`))
          allowed.add(`${R2_PREFIX}training/${row.storage_path}`);
      }
    }
    const urls: Record<string, string> = {};
    for (const r of allowed) urls[r] = await presign(cfg, 'GET', parsed.get(r)!.key, GET_TTL);
    return json({ urls, expiresIn: GET_TTL });
  }

  // ---------------------------------------------------------------- úklid vlastních souborů
  if (b.action === 'cleanup') {
    // Klient posílá jen konkrétní soubory. Plošný výpis patří pouze plánované úloze.
    if (!Array.isArray(b.refs) || !b.refs.length || b.refs.length > 32) return json({ error: 'bad request' }, 400);
    const refs: string[] = [];
    const paths: string[] = [];
    for (const ref of new Set<unknown>(b.refs)) {
      const p = parseRef(ref);
      if (!p || p.owner !== me) return json({ error: 'bad request' }, 400);
      refs.push(R2_PREFIX + p.key);
      if (p.kind === 'training') paths.push(p.path);
    }
    const [videos, thumbs, training] = await Promise.all([
      admin.from('challenge_videos').select('video_url').in('video_url', refs),
      admin.from('challenge_videos').select('thumbnail_url').in('thumbnail_url', refs),
      paths.length
        ? admin.from('training_videos').select('storage_path').eq('in_r2', true).in('storage_path', paths)
        : Promise.resolve({ data: [] as { storage_path: string }[], error: null }),
    ]);
    if (videos.error || thumbs.error || training.error || !videos.data || !thumbs.data || !training.data) {
      return json({ error: 'storage' }, 503);
    }
    const used = new Set([
      ...videos.data.map((r) => r.video_url),
      ...thumbs.data.map((r) => r.thumbnail_url),
      ...training.data.map((r) => R2_PREFIX + 'training/' + r.storage_path),
    ]);
    let deleted = 0;
    for (const ref of refs) {
      if (!used.has(ref) && await r2Delete(cfg, ref.slice(R2_PREFIX.length))) deleted++;
    }
    return json({ deleted });
  }

  return json({ error: 'bad action' }, 400);
});
