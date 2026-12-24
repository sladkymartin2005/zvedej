// Cloudflare R2 (S3 kompatibilní API) – podepisování požadavků AWS Signature V4 bez knihoven.
// Používají ho edge funkce r2-video (nahrávání a přehrávání videí) a moderation-sync (úklid).
// Tajné údaje jsou v Supabase Edge Function Secrets:
//   R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET
// Nepovinně R2_JURISDICTION=eu, když má bucket při založení zvolenou jurisdikci EU (pak má jinou adresu
// a Cloudflare zaručí, že soubory neopustí Evropskou unii; dodatečně to u bucketu změnit nejde).

export type R2Config = { accountId: string; accessKeyId: string; secretAccessKey: string; bucket: string; jurisdiction?: string };

export function r2Config(env: (k: string) => string | undefined): R2Config | null {
  const accountId = env('R2_ACCOUNT_ID')?.trim();
  const accessKeyId = env('R2_ACCESS_KEY_ID')?.trim();
  const secretAccessKey = env('R2_SECRET_ACCESS_KEY')?.trim();
  const bucket = env('R2_BUCKET')?.trim();
  if (!accountId || !accessKeyId || !secretAccessKey || !bucket) return null;
  return { accountId, accessKeyId, secretAccessKey, bucket, jurisdiction: env('R2_JURISDICTION')?.trim().toLowerCase() || undefined };
}

const enc = new TextEncoder();

async function hmac(key: BufferSource, data: string): Promise<ArrayBuffer> {
  const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return crypto.subtle.sign('HMAC', k, enc.encode(data));
}

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

async function sha256Hex(data: string) {
  return hex(await crypto.subtle.digest('SHA-256', enc.encode(data)));
}

/** RFC 3986 kódování podle pravidel AWS (mezera = %20, nekóduje se jen A–Z a–z 0–9 - _ . ~). */
export function awsEncode(s: string) {
  return encodeURIComponent(s).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
}

const encodePath = (key: string) => key.split('/').map(awsEncode).join('/');

function amzDates(now: Date) {
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  return { amzDate, dateStamp: amzDate.slice(0, 8) };
}

async function signingKey(secret: string, dateStamp: string, region: string, service: string) {
  const kDate = await hmac(enc.encode('AWS4' + secret), dateStamp);
  const kRegion = await hmac(kDate, region);
  const kService = await hmac(kRegion, service);
  return hmac(kService, 'aws4_request');
}

type SignInput = {
  method: string;
  host: string;
  path: string; // už zakódovaná cesta začínající '/'
  query: Record<string, string>;
  headers: Record<string, string>; // podepisované hlavičky (malá písmena), host se přidá sám
  payloadHash: string;
  accessKeyId: string;
  secretAccessKey: string;
  region: string;
  service: string;
  now: Date;
  presignExpires?: number; // sekundy – podpis v URL místo hlavičky Authorization
};

async function sign(i: SignInput) {
  const { amzDate, dateStamp } = amzDates(i.now);
  const scope = `${dateStamp}/${i.region}/${i.service}/aws4_request`;
  const headers: Record<string, string> = { host: i.host };
  for (const [k, v] of Object.entries(i.headers)) headers[k.toLowerCase()] = String(v).trim();
  if (!i.presignExpires) headers['x-amz-date'] = amzDate;
  const names = Object.keys(headers).sort();
  const signedHeaders = names.join(';');
  const query: Record<string, string> = { ...i.query };
  if (i.presignExpires) {
    query['X-Amz-Algorithm'] = 'AWS4-HMAC-SHA256';
    query['X-Amz-Credential'] = `${i.accessKeyId}/${scope}`;
    query['X-Amz-Date'] = amzDate;
    query['X-Amz-Expires'] = String(i.presignExpires);
    query['X-Amz-SignedHeaders'] = signedHeaders;
  }
  const canonicalQuery = Object.keys(query)
    .sort()
    .map((k) => `${awsEncode(k)}=${awsEncode(query[k])}`)
    .join('&');
  const canonicalRequest = [
    i.method,
    i.path,
    canonicalQuery,
    names.map((n) => `${n}:${headers[n]}\n`).join(''),
    signedHeaders,
    i.payloadHash,
  ].join('\n');
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, await sha256Hex(canonicalRequest)].join('\n');
  const signature = hex(await hmac(await signingKey(i.secretAccessKey, dateStamp, i.region, i.service), stringToSign));
  return { amzDate, scope, signedHeaders, canonicalQuery, signature, headers };
}

/** Pro test podpisu proti vzorovým datům AWS. */
export const _signForTest = sign;

const hostOf = (c: R2Config) => `${c.accountId}.${c.jurisdiction ? `${c.jurisdiction}.` : ''}r2.cloudflarestorage.com`;

/** Dočasná podepsaná adresa: GET (přehrání) nebo PUT (nahrání; velikost a typ jsou součástí podpisu). */
export async function presign(
  c: R2Config,
  method: 'GET' | 'PUT',
  key: string,
  expiresSec: number,
  signedHeaders: Record<string, string> = {},
  now = new Date(),
) {
  const host = hostOf(c);
  const path = `/${awsEncode(c.bucket)}/${encodePath(key)}`;
  const s = await sign({
    method,
    host,
    path,
    query: {},
    headers: signedHeaders,
    payloadHash: 'UNSIGNED-PAYLOAD',
    accessKeyId: c.accessKeyId,
    secretAccessKey: c.secretAccessKey,
    region: 'auto',
    service: 's3',
    now,
    presignExpires: expiresSec,
  });
  return `https://${host}${path}?${s.canonicalQuery}&X-Amz-Signature=${s.signature}`;
}

/**
 * Stejné přihlašovací údaje, jiný bucket: 'nazev' nebo 'nazev:eu' (bucket s jurisdikcí).
 * Používá se při přesunu videí mezi buckety (R2_COPY_FROM / R2_COPY_TO).
 */
export function otherBucket(c: R2Config, spec: string | undefined): R2Config | null {
  const [bucket, jurisdiction] = (spec ?? '').trim().split(':');
  if (!bucket) return null;
  return { ...c, bucket, jurisdiction: jurisdiction?.trim().toLowerCase() || undefined };
}

/** Požadavek se serveru (mazání, výpis, kopírování) podepsaný hlavičkou Authorization. */
async function r2Fetch(
  c: R2Config,
  method: string,
  key: string,
  query: Record<string, string> = {},
  upload?: { body: ArrayBuffer; contentType: string },
) {
  const host = hostOf(c);
  const path = `/${awsEncode(c.bucket)}${key ? '/' + encodePath(key) : ''}`;
  const payloadHash = upload ? 'UNSIGNED-PAYLOAD' : await sha256Hex('');
  const extra: Record<string, string> = { 'x-amz-content-sha256': payloadHash };
  if (upload) {
    extra['content-type'] = upload.contentType; // délku doplní fetch sám
  }
  const s = await sign({
    method,
    host,
    path,
    query,
    headers: extra,
    payloadHash,
    accessKeyId: c.accessKeyId,
    secretAccessKey: c.secretAccessKey,
    region: 'auto',
    service: 's3',
    now: new Date(),
  });
  const headers: Record<string, string> = { ...s.headers };
  delete headers.host;
  headers.authorization = `AWS4-HMAC-SHA256 Credential=${c.accessKeyId}/${s.scope}, SignedHeaders=${s.signedHeaders}, Signature=${s.signature}`;
  const url = `https://${host}${path}${s.canonicalQuery ? '?' + s.canonicalQuery : ''}`;
  return fetch(url, { method, headers, body: upload?.body });
}

/** Zkopíruje soubor do jiného bucketu (i mezi jurisdikcemi, kde serverové kopírování nejde). Videa mají max. 50 MB. */
export async function r2Copy(from: R2Config, to: R2Config, key: string) {
  const res = await r2Fetch(from, 'GET', key);
  if (!res.ok) {
    await res.body?.cancel();
    return false;
  }
  const contentType = res.headers.get('content-type') || 'application/octet-stream';
  const body = await res.arrayBuffer();
  const put = await r2Fetch(to, 'PUT', key, {}, { body, contentType });
  await put.body?.cancel();
  return put.ok;
}

export async function r2Delete(c: R2Config, key: string) {
  const res = await r2Fetch(c, 'DELETE', key);
  await res.body?.cancel();
  return res.ok || res.status === 404;
}

export type R2Object = { key: string; lastModified: Date; size: number };

/** Výpis objektů s danou předponou (všechny stránky). */
export async function r2List(c: R2Config, prefix: string, maxPages = 20): Promise<R2Object[]> {
  const out: R2Object[] = [];
  let token: string | undefined;
  for (let page = 0; page < maxPages; page++) {
    const q: Record<string, string> = { 'list-type': '2', prefix, 'max-keys': '1000' };
    if (token) q['continuation-token'] = token;
    const res = await r2Fetch(c, 'GET', '', q);
    const xml = await res.text();
    if (!res.ok) throw new Error(`R2 list ${res.status}: ${xml.slice(0, 200)}`);
    for (const m of xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)) {
      const part = m[1];
      const key = xmlUnescape(/<Key>([\s\S]*?)<\/Key>/.exec(part)?.[1] ?? '');
      const lm = /<LastModified>([\s\S]*?)<\/LastModified>/.exec(part)?.[1] ?? '';
      const size = Number(/<Size>(\d+)<\/Size>/.exec(part)?.[1] ?? 0);
      if (key) out.push({ key, lastModified: new Date(lm), size });
    }
    const truncated = /<IsTruncated>true<\/IsTruncated>/.test(xml);
    token = /<NextContinuationToken>([\s\S]*?)<\/NextContinuationToken>/.exec(xml)?.[1];
    if (!truncated || !token) break;
    token = xmlUnescape(token);
  }
  return out;
}

const xmlUnescape = (s: string) =>
  s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

// ---------------------------------------------------------------------
// Odkazy na videa v R2 ukládané v databázi:
//   challenge_videos.video_url / thumbnail_url = 'r2:challenge/<user_id>/<soubor>'
//   training_videos.storage_path = '<athlete_id>/<soubor>' a in_r2 = true → klíč 'training/<athlete_id>/<soubor>'
export const R2_PREFIX = 'r2:';
