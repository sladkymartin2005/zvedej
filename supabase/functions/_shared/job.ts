type Job = 'web-push' | 'moderation-sync';

// PostgreSQL vydal tento identifikátor jedinému požadavku přes pg_net.
// Než sáhneme do fronty nebo úložiště, musí jít právě jednou spotřebovat.
export async function checkJob(
  req: Request,
  job: Job,
  consume: (params: { p_job: Job; p_ticket: string }) => PromiseLike<{ data: unknown; error: unknown }>,
): Promise<Response | null> {
  const headers = { 'cache-control': 'no-store' };
  if (req.method !== 'POST') return new Response(null, { status: 405, headers });
  const ticket = req.headers.get('x-zvedej-job') ?? '';
  if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/.test(ticket)) return new Response(null, { status: 401, headers });
  try {
    const { data, error } = await consume({ p_job: job, p_ticket: ticket });
    if (error) return new Response(null, { status: 503, headers });
    return data === true ? null : new Response(null, { status: 403, headers });
  } catch {
    return new Response(null, { status: 503, headers });
  }
}

/** Stejný okruh poskytovatelů jako v register_web_push. Ověřit i starší odběry ve frontě. */
export function trustedPushEndpoint(endpoint: unknown) {
  if (typeof endpoint !== 'string' || endpoint.length > 1000 || /[\s\\]/.test(endpoint)) return false;
  try {
    const u = new URL(endpoint);
    return u.protocol === 'https:' && !u.username && !u.password && !u.port && !u.hash &&
      /^(?:fcm\.googleapis\.com|android\.googleapis\.com|(?:[a-z0-9-]+\.)*(?:push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com))$/.test(u.hostname);
  } catch {
    return false;
  }
}
