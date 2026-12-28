// Supabase Edge Function: veřejný formulář nahlášení nezákonného obsahu (DSA čl. 16) s ověřením CAPTCHA.
// POST /functions/v1/submit-report
//   { "location", "category", "explanation", "name", "email", "goodFaith", "captchaToken" }
//
// Proměnné (Project Settings → Edge Functions → Secrets):
//   TURNSTILE_SECRET – tajný klíč Cloudflare Turnstile (stejný widget jako EXPO_PUBLIC_TURNSTILE_SITE_KEY)
// SUPABASE_URL a SUPABASE_SERVICE_ROLE_KEY dodává Supabase automaticky.
//
// Token se ověří u Cloudflare, teprve pak se zavolá databázová funkce submit_public_report
// (ta znovu zkontroluje všechna povinná pole a limit počtu oznámení).

import { privateHeaders, readObject } from '../_shared/http.ts';
const cors = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
  'access-control-allow-methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, ...privateHeaders } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  let b: Record<string, unknown>;
  try {
    b = await readObject(req, 32 * 1024);
  } catch (e) {
    return json({ error: 'bad request' }, e instanceof RangeError ? 413 : 400);
  }

  if (typeof b.captchaToken !== 'string' || !b.captchaToken || b.captchaToken.length > 2048) {
    return json({ error: 'CAPTCHA_FAILED' }, 400);
  }
  if (['location', 'category', 'explanation', 'name', 'email'].some((key) => typeof b[key] !== 'string') || b.goodFaith !== true) {
    return json({ error: 'bad request' }, 400);
  }
  const secret = Deno.env.get('TURNSTILE_SECRET');
  if (!secret) return json({ error: 'captcha_not_configured' }, 500);
  const form = new FormData();
  form.append('secret', secret);
  form.append('response', String(b.captchaToken ?? ''));
  const ip = req.headers.get('cf-connecting-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  if (ip) form.append('remoteip', ip);
  const check = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form, redirect: 'error', signal: AbortSignal.timeout(8000) })
    .then((r) => r.ok ? r.json() : null)
    .catch(() => ({ success: false }));
  if (check?.success !== true || !['zvedej.com', 'www.zvedej.com', 'sladkymartin2005.github.io'].includes(check.hostname)) {
    return json({ error: 'CAPTCHA_FAILED' }, 400);
  }

  const res = await fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/rpc/submit_public_report`, {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
    headers: {
      apikey: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      authorization: `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      p_location: String(b.location ?? ''),
      p_category: String(b.category ?? ''),
      p_explanation: String(b.explanation ?? ''),
      p_name: String(b.name ?? ''),
      p_email: String(b.email ?? ''),
      p_good_faith: b.goodFaith === true,
    }),
  }).catch(() => null);
  if (!res) return json({ error: 'failed' }, 503);
  await res.body?.cancel();
  if (!res.ok) return json({ error: 'failed' }, res.status >= 500 ? 503 : 400);
  return json({ ok: true });
});
