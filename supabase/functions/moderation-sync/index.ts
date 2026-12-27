// Supabase Edge Function: skrytá videa z výzvy přesune z veřejného bucketu do neveřejného (DSA – odstranění obsahu).
// POST /functions/v1/moderation-sync – volá ji databáze po skrytí videa (trigger) a každou hodinu (cron).
//
// Vyžaduje jednorázové oprávnění od databáze, tělo požadavku se ignoruje.
// Drahé procházení celého úložiště (kroky 4 a 5) proto pustí databáze nejvýš jednou za 50 minut (claim_job).
//   • hidden a ještě nepřesunuté  → soubory do moderated-videos, quarantined_at = now()
//   • znovu viditelné              → soubory zpět do challenge-videos
//   • skryté déle než 365 dní     → soubory smazat (zásady: záznamy o moderaci nejvýše 1 rok)
//   • soubory, na které už nic neodkazuje (vyměněná profilovka, smazaný účet nebo video) → smazat
// Videa v Cloudflare R2 (video_url 'r2:…') se nepřesouvají: neveřejná jsou vždy a skryté video
// edge funkce r2-video nepodepíše nikomu kromě správce. Tady se jim jen nastaví quarantined_at,
// po 365 dnech se smažou a jednou za hodinu se z R2 uklidí soubory, na které už nic neodkazuje.
// SUPABASE_URL a SUPABASE_SERVICE_ROLE_KEY dodává Supabase automaticky, R2_* jsou v Secrets.
//
// Přesun videí do jiného bucketu R2 (třeba do bucketu s jurisdikcí EU), bez výpadku:
//   1. R2_COPY_TO=novy:eu      → při každém volání se do nového bucketu dokopírují používané soubory
//   2. R2_BUCKET=novy, R2_JURISDICTION=eu, R2_COPY_FROM=stary (R2_COPY_TO smazat)
//                              → aplikace už jede z nového, dokopíruje se, co mezitím přibylo ve starém
//   3. odpověď ukazuje copyMissing = 0 → starý bucket smazat ručně v Cloudflare (pak se krok sám vypne;
//      R2_COPY_FROM jde smazat kdykoli později)
// Kopíruje se jen to, na co odkazuje databáze, a jen co v cíli chybí, takže opakované volání nic nepokazí.
import { checkJob } from '../_shared/job.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.119.2';
import { otherBucket, r2Config, r2Copy, r2Delete, r2List, R2_PREFIX, type R2Config } from '../_shared/r2.ts';

const PUB = 'challenge-videos';
const MOD = 'moderated-videos';
const RETAIN_DAYS = 365;
const BATCH = 50;

const sb = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', {
  auth: { persistSession: false },
});

type Row = { id: string; storage_path: string; video_url: string; thumbnail_url: string | null };

const r2 = r2Config((k) => Deno.env.get(k));
const inR2 = (r: Row) => r.video_url.startsWith(R2_PREFIX);
const r2Keys = (r: Row) =>
  [r.video_url, r.thumbnail_url].filter((u): u is string => !!u?.startsWith(R2_PREFIX)).map((u) => u.slice(R2_PREFIX.length));

const thumbOf = (path: string) => path.replace(/\.[A-Za-z0-9]+$/, '') + '.jpg';
const filesOf = (r: Row) => (r.thumbnail_url ? [r.storage_path, thumbOf(r.storage_path)] : [r.storage_path]);

async function exists(bucket: string, path: string) {
  const i = path.lastIndexOf('/');
  const { data, error } = await sb.storage.from(bucket).list(path.slice(0, i), { search: path.slice(i + 1), limit: 10 });
  if (error || !data) throw new Error('storage list');
  return data.some((f) => f.name === path.slice(i + 1));
}

/** Přesune soubor mezi buckety; true = soubor je (už) v cíli nebo nikde není (není co přesouvat). */
async function move(path: string, from: string, to: string): Promise<boolean> {
  const { error } = await sb.storage.from(from).move(path, path, { destinationBucket: to });
  if (!error) return true;
  if (await exists(to, path)) {
    return !(await sb.storage.from(from).remove([path])).error;
  }
  if (!(await exists(from, path))) return true;
  // záložní cesta: stáhnout, nahrát, smazat
  const { data: blob } = await sb.storage.from(from).download(path);
  if (!blob) return false;
  const up = await sb.storage.from(to).upload(path, blob, { contentType: blob.type || undefined, upsert: true });
  if (up.error) return false;
  return !(await sb.storage.from(from).remove([path])).error;
}

async function moveAll(r: Row, from: string, to: string) {
  let ok = true;
  for (const p of filesOf(r)) ok = (await move(p, from, to)) && ok;
  return ok;
}

Deno.serve(async (req) => {
  const denied = await checkJob(req, 'moderation-sync', (params) => sb.rpc('consume_job_ticket', params));
  if (denied) return denied;
  const out: Record<string, number> = { quarantined: 0, restored: 0, purged: 0, orphans: 0, failed: 0 };
  const now = new Date();

  // 0) přesun mezi buckety R2 (jen když je nastavený R2_COPY_FROM nebo R2_COPY_TO)
  if (r2 && (Deno.env.get('R2_COPY_FROM') || Deno.env.get('R2_COPY_TO'))) {
    try {
      Object.assign(out, await copyBetweenBuckets());
    } catch {
      console.error('r2 copy failed');
      out.failed++;
    }
  }

  // 1) skrytá → neveřejný bucket
  const { data: toHide, error: e1 } = await sb
    .from('challenge_videos')
    .select('id, storage_path, video_url, thumbnail_url')
    .eq('hidden', true)
    .is('quarantined_at', null)
    .is('file_purged_at', null)
    .limit(BATCH);
  if (e1) {
    console.error('select hidden', e1.message);
    return new Response('error', { status: 500 });
  }
  for (const r of (toHide ?? []) as Row[]) {
    if (inR2(r) || (await moveAll(r, PUB, MOD))) {
      const { error } = await sb.from('challenge_videos').update({ quarantined_at: now.toISOString() }).eq('id', r.id);
      if (error) out.failed++;
      else out.quarantined++;
    } else out.failed++;
  }

  // 2) znovu viditelná → zpět do veřejného bucketu
  const { data: toShow, error: showError } = await sb
    .from('challenge_videos')
    .select('id, storage_path, video_url, thumbnail_url')
    .eq('hidden', false)
    .not('quarantined_at', 'is', null)
    .is('file_purged_at', null)
    .limit(BATCH);
  if (showError) return new Response(null, { status: 503 });
  for (const r of (toShow ?? []) as Row[]) {
    if (inR2(r) || (await moveAll(r, MOD, PUB))) {
      const { error } = await sb.from('challenge_videos').update({ quarantined_at: null }).eq('id', r.id);
      if (error) out.failed++;
      else out.restored++;
    } else out.failed++;
  }

  // 3) skrytá déle než RETAIN_DAYS → smazat soubory (řádek zůstane jako záznam o moderaci)
  const limit = new Date(now.getTime() - RETAIN_DAYS * 86400_000).toISOString();
  const { data: toPurge, error: purgeError } = await sb
    .from('challenge_videos')
    .select('id, storage_path, video_url, thumbnail_url')
    .eq('hidden', true)
    .lt('quarantined_at', limit)
    .is('file_purged_at', null)
    .limit(BATCH);
  if (purgeError) return new Response(null, { status: 503 });
  for (const r of (toPurge ?? []) as Row[]) {
    let ok: boolean;
    if (inR2(r)) {
      ok = !!r2;
      if (r2) for (const k of r2Keys(r)) ok = (await r2Delete(r2, k)) && ok;
    } else ok = !(await sb.storage.from(MOD).remove(filesOf(r))).error;
    if (ok) {
      const { error } = await sb.from('challenge_videos').update({ file_purged_at: now.toISOString() }).eq('id', r.id);
      if (error) out.failed++;
      else out.purged++;
    } else out.failed++;
  }

  const { data: claimed, error: claimErr } = await sb.rpc('claim_job', { p_name: 'storage_sweep', p_minutes: 50 });
  if (claimErr) console.error('claim_job', claimErr.message);
  if (claimed !== true) return new Response(JSON.stringify(out), { headers: { 'content-type': 'application/json' } });

  // 4) úklid Supabase Storage: vyměněné profilovky a soubory smazaných účtů a videí (vybírá databáze)
  const { data: gone, error: goneErr } = await sb.rpc('storage_orphans', { p_limit: 500 });
  if (goneErr) console.error('storage_orphans', goneErr.message);
  const byBucket = Map.groupBy((gone ?? []) as { bucket: string; path: string }[], (x) => x.bucket);
  for (const [bucket, files] of byBucket) {
    const { error } = await sb.storage.from(bucket).remove(files.map((x) => x.path));
    if (error) out.failed++;
    else out.orphans += files.length;
  }

  // 5) úklid R2: soubory starší než den, na které neodkazuje žádné video (smazané video / účet, nedokončené nahrání)
  if (r2) {
    try {
      out.orphans += await sweepR2(now);
    } catch {
      console.error('r2 sweep failed');
      out.failed++;
    }
  }

  return new Response(JSON.stringify(out), { headers: { 'content-type': 'application/json' } });
});

async function sweepR2(now: Date) {
  if (!r2) return 0;
  const old = now.getTime() - 86400_000;
  const objects = [...(await r2List(r2, 'challenge/')), ...(await r2List(r2, 'training/'))].filter(
    (o) => o.lastModified.getTime() < old,
  );
  if (!objects.length) return 0;
  const used = await usedR2Keys();
  let n = 0;
  for (const o of objects) if (!used.has(o.key) && n < 500 && (await r2Delete(r2, o.key))) n++;
  return n;
}

/** Klíče v R2, na které odkazuje databáze (videa ve výzvě, náhledy, videa pro trenéra). */
async function usedR2Keys() {
  const used = new Set<string>();
  for (let last = ''; ;) {
    const query = sb
      .from('challenge_videos')
      .select('id, video_url, thumbnail_url')
      .like('video_url', `${R2_PREFIX}%`)
      .order('id')
      .limit(500);
    // Řazení podle posledního ID funguje i při smazání řádku na předchozí stránce.
    const { data, error } = await (last ? query.gt('id', last) : query);
    if (error || !data) throw new Error('storage references');
    if (!data.length) break;
    last = data[data.length - 1].id;
    for (const r of data ?? []) for (const u of [r.video_url, r.thumbnail_url]) if (u?.startsWith(R2_PREFIX)) used.add(u.slice(R2_PREFIX.length));
  }
  for (let last = ''; ;) {
    const query = sb
      .from('training_videos')
      .select('id, storage_path')
      .eq('in_r2', true)
      .order('id')
      .limit(500);
    // Řazení podle posledního ID funguje i při smazání řádku na předchozí stránce.
    const { data, error } = await (last ? query.gt('id', last) : query);
    if (error || !data) throw new Error('storage references');
    if (!data.length) break;
    last = data[data.length - 1].id;
    for (const r of data ?? []) used.add(`training/${r.storage_path}`);
  }
  return used;
}

/** Dokopíruje používané soubory z R2_COPY_FROM (výchozí = aktuální bucket) do R2_COPY_TO (výchozí = aktuální). */
async function copyBetweenBuckets() {
  if (!r2) return {};
  const from = otherBucket(r2, Deno.env.get('R2_COPY_FROM')) ?? r2;
  const to = otherBucket(r2, Deno.env.get('R2_COPY_TO')) ?? r2;
  if (from.bucket === to.bucket && from.jurisdiction === to.jurisdiction) return {};
  const list = async (c: R2Config) => [...(await r2List(c, 'challenge/')), ...(await r2List(c, 'training/'))];
  let src: Awaited<ReturnType<typeof list>>;
  try {
    src = await list(from);
  } catch (e) {
    // starý bucket už je smazaný → přesun je hotový, nic nehlásit
    if (/NoSuchBucket|R2 list 404/.test(String(e))) return {};
    throw e;
  }
  const [dst, used] = await Promise.all([list(to), usedR2Keys()]);
  const have = new Map(dst.map((o) => [o.key, o.size]));
  const srcSize = new Map(src.map((o) => [o.key, o.size]));
  const deadline = Date.now() + 90_000; // zbytek dokopíruje další volání
  let copied = 0;
  let failed = 0;
  for (const key of used) {
    const size = srcSize.get(key);
    if (size === undefined || have.get(key) === size) continue;
    if (Date.now() > deadline) break;
    if (await r2Copy(from, to, key)) {
      have.set(key, size);
      copied++;
    } else failed++;
  }
  // používané soubory, které v cíli pořád nejsou (lost = nejsou ani ve zdroji)
  const missing = [...used].filter((k) => !have.has(k));
  const lost = missing.filter((k) => !srcSize.has(k));
  if (lost.length) console.error('r2 copy: chybí i ve zdroji', lost.slice(0, 20).join(', '));
  return { copied, copyFailed: failed, copyMissing: missing.length - lost.length, copyLost: lost.length, copyUsed: used.size };
}
