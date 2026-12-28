import { createHash } from 'node:crypto';
import type { BrowserContext } from '@playwright/test';

/**
 * Vymyšlený server místo Supabase a Cloudflare. Zkoušky se nikdy nepřipojí k ostrému provozu:
 * web se pro ně sestavuje s adresou test-projekt.supabase.co, která neexistuje.
 */
const API = 'https://test-projekt.supabase.co';
export const USER_ID = '11111111-1111-4111-8111-111111111111';
export const EMAIL = 'jana.testovaci@example.com';
export const PASSWORD = 'vymyslene-heslo-1';

const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
const user = {
  id: USER_ID,
  aud: 'authenticated',
  email: EMAIL,
  is_anonymous: false,
  user_metadata: {},
  app_metadata: {},
  created_at: '2026-01-01T00:00:00Z',
};
export const session = (guest = false) => {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const token = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: USER_ID, exp, aal: 'aal1', role: 'authenticated', amr: [] })}.c2ln`;
  return { access_token: token, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: exp, user: { ...user, is_anonymous: guest } };
};
const profile = {
  id: USER_ID,
  first_name: 'Jana',
  last_name: 'Testovací',
  gender: 'F',
  birth_year: 1999,
  age_group: 'SENIOR',
  weight_category: '69',
  pr_snatch: 80,
  pr_clean_jerk: 100,
  show_activity: true,
  is_public: true,
  is_coach: false,
  created_at: '2026-01-01T00:00:00Z',
};

/** druhý vymyšlený účet: kamarádka, se kterou jde psát */
export const FRIEND_ID = '22222222-2222-4222-8222-222222222222';
const friend = { ...profile, id: FRIEND_ID, first_name: 'Eva', last_name: 'Zkušební' };

type Row = Record<string, unknown>;

export type Backend = {
  /** tréninky uložené „na serveru“ */
  training: { data: unknown; updated_at: string } | null;
  /** požadavky na server, např. „POST /auth/v1/signup“ */
  requests: string[];
  /** server posílá nesmyslná data, aplikace má spadnout do chybové obrazovky */
  broken?: boolean;
  /** přihlášený je správce */
  admin?: boolean;
  /** účet ještě nemá potvrzený e-mail */
  unconfirmed?: boolean;
  /** přihlášený je host bez účtu */
  guest?: boolean;
  /** heslo uložené přes odkaz z e-mailu nebo v Nastavení */
  newPassword?: string;
  /** Pouze zkoušky na smyšlených údajích, všechny dotazy zachytí Playwright. */
  passwordChecks: string[];
  exposedPassword?: string;
  badRange?: boolean;
  /** e-mail, na který se účet mění */
  newEmail?: string;
  /** zprávy s kamarádkou (FRIEND_ID), jak leží v databázi */
  messages: Row[];
  /** videa ve výzvě a rozhodnutí správce */
  videos: Row[];
  notices: Row[];
  /** odeslaná žádost o přezkum */
  appeal?: unknown;
  /** přihlášená je trenérka, svěřenkyně je FRIEND_ID; tady jsou její skupiny */
  coach?: boolean;
  groups: { id: string; name: string; members: string[] }[];
  /** plány, které přihlášené poslala trenérka (FRIEND_ID) */
  assigned: Row[];
  /** přihlášená přijala pozvánku od téhle trenérky */
  joined?: string;
  /** na tenhle požadavek (např. „POST /rest/v1/coach_group_members“) server odpoví chybou */
  failing?: string;
  /** odeslané hlášení chyby */
  errorReport?: unknown;
};

const overview = {
  accounts: 12,
  guests: 3,
  newAccounts7: 2,
  active7: 8,
  active30: 11,
  videos30: 4,
  openReports: 1,
  dbMb: 15,
  failedJobs: ['zaloha'],
  errors: [
    { message: 'TypeError: zkouška', count: 3, last: '2026-12-24T18:00:00Z', screen: '/log/…', app: 'web 1.0.0', stack: 'at Log' },
  ],
};

export async function fakeBackend(context: BrowserContext, termsVersion: string): Promise<Backend> {
  const state: Backend = { training: null, requests: [], passwordChecks: [], messages: [], videos: [], notices: [], groups: [], assigned: [] };
  await context.route('https://api.pwnedpasswords.com/**', (route) => {
    const req = route.request();
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'Add-Padding', 'access-control-allow-methods': 'GET' };
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    const path = new URL(req.url()).pathname;
    state.passwordChecks.push(path);
    const hash = state.exposedPassword && createHash('sha1').update(state.exposedPassword).digest('hex').toUpperCase();
    const suffix = hash && path === '/range/' + hash.slice(0, 5) ? hash.slice(5) : 'A'.repeat(35);
    const body = state.badRange ? 'neplatná odpověď' : ('0'.repeat(35) + ':0\r\n').repeat(799) + suffix + ':1\r\n';
    return route.fulfill({ headers, contentType: 'text/plain', body });
  });
  await context.route('https://challenges.cloudflare.com/**', (r) =>
    r.fulfill({
      contentType: 'text/javascript',
      body: "window.turnstile={render:function(e,o){setTimeout(function(){o.callback('tok')},20);return 'x'},reset:function(){},remove:function(){}}",
    }),
  );
  // živý kanál (píše…, nové zprávy) se připojí a mlčí
  await context.routeWebSocket(`${API.replace('https', 'wss')}/**`, () => {});
  await context.route(`${API}/**`, async (route) => {
    const req = route.request();
    const { pathname, searchParams } = new URL(req.url());
    const method = req.method();
    const headers = {
      'access-control-allow-origin': '*',
      'access-control-allow-headers': '*',
      'access-control-allow-methods': '*',
      'access-control-expose-headers': '*',
    };
    const json = (status: number, body: unknown) =>
      route.fulfill({ status, headers, contentType: 'application/json', body: JSON.stringify(body) });
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers });
    state.requests.push(`${method} ${pathname}`);
    if (state.failing === `${method} ${pathname}`) return json(500, { message: 'vymyšlený výpadek' });

    if (pathname === '/auth/v1/token') {
      if (state.unconfirmed) return json(400, { code: 'email_not_confirmed', message: 'Email not confirmed' });
      const ok = req.postDataJSON()?.password === PASSWORD || req.url().includes('refresh_token');
      return ok ? json(200, session(state.guest)) : json(400, { code: 'invalid_credentials', message: 'Invalid login credentials' });
    }
    if (pathname === '/auth/v1/user') {
      if (method === 'PUT') {
        const { password, email } = req.postDataJSON();
        state.newPassword = password ?? state.newPassword;
        state.newEmail = email ?? state.newEmail;
      }
      return json(200, user);
    }
    if (pathname === '/auth/v1/signup') return json(200, { ...user, email_confirmed_at: null });
    if (pathname.startsWith('/auth/v1/')) return json(200, {});

    const single = (req.headers()['accept'] ?? '').includes('vnd.pgrst.object');
    const rows = (list: unknown[]) => json(200, single ? (list[0] ?? null) : list);
    if (pathname === '/rest/v1/profiles')
      return rows([
        searchParams.get('id') === `eq.${FRIEND_ID}`
          ? { ...friend, is_coach: !state.coach }
          : { ...profile, is_coach: !!state.coach },
      ]);
    if (pathname === '/rest/v1/assigned_plans' && method === 'GET')
      return rows(state.assigned.map((a) => ({ ...a, coach: { first_name: friend.first_name, last_name: friend.last_name } })));
    if (pathname === '/rest/v1/assigned_plans' && method === 'DELETE') {
      state.assigned = state.assigned.filter((a) => searchParams.get('id') !== `eq.${a.id}`);
      return route.fulfill({ status: 204, headers });
    }
    if (pathname === '/rest/v1/rpc/accept_coach') {
      state.joined = req.postDataJSON().p_coach;
      return route.fulfill({ status: 204, headers });
    }
    if (pathname === '/rest/v1/rpc/coach_team')
      return rows(state.coach ? [{ profile: friend, status: 'accepted', share_bodyweight: false, created_at: friend.created_at }] : []);
    if (pathname === '/rest/v1/coach_groups')
      return rows(state.groups.map((g) => ({ ...g, members: g.members.map((athlete_id) => ({ athlete_id })) })));
    if (pathname === '/rest/v1/coach_group_members') {
      const group = state.groups[0];
      if (method === 'POST') group.members.push(...req.postDataJSON().map((m: Row) => m.athlete_id));
      if (method === 'DELETE') {
        const gone = searchParams.get('athlete_id');
        group.members = group.members.filter((id) => gone && !gone.includes(id));
      }
      return rows(group.members.map((athlete_id) => ({ athlete_id })));
    }
    if (pathname === '/rest/v1/messages') {
      const id = searchParams.get('id')?.slice(3);
      if (method === 'DELETE') {
        state.messages = state.messages.filter((m) => m.id !== id);
        return rows([]);
      }
      if (method !== 'GET') return rows([]);
      const before = searchParams.get('created_at')?.replace('lte.', '');
      return rows(
        [...state.messages]
          .filter((m) => !before || String(m.created_at) <= before)
          .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
          .slice(0, Number(searchParams.get('limit') ?? 1000)),
      );
    }
    if (pathname === '/rest/v1/challenge_videos') {
      if (method === 'PATCH') state.videos = state.videos.map((v) => ({ ...v, ...req.postDataJSON() }));
      return rows(state.videos.map((v) => ({ ...v, author: profile })));
    }
    if (pathname === '/rest/v1/moderation_notices')
      return rows(searchParams.has('seen_at') ? state.notices.filter((n) => !n.seen_at) : state.notices);
    if (pathname === '/rest/v1/rpc/file_appeal') {
      state.appeal = req.postDataJSON();
      return route.fulfill({ status: 204, headers });
    }
    if (pathname === '/rest/v1/profile_private')
      return rows([{ user_id: USER_ID, bodyweight: 68.5, birth_date: '1999-05-05', country: 'CZ', terms_version: termsVersion }]);
    if (pathname === '/rest/v1/rpc/report_error') {
      state.errorReport = req.postDataJSON();
      return route.fulfill({ status: 204, headers });
    }
    if (pathname === '/rest/v1/rpc/is_admin') return json(200, !!state.admin);
    if (pathname === '/rest/v1/rpc/admin_overview') return json(200, overview);
    if (pathname === '/rest/v1/rpc/coach_athlete_training') return json(200, state.broken ? [] : null);
    if (pathname === '/rest/v1/user_training') {
      if (method === 'POST' || method === 'PATCH') {
        const body = req.postDataJSON();
        const sent = Array.isArray(body) ? body[0] : body;
        state.training = { data: sent.data, updated_at: sent.updated_at };
      }
      return rows(state.training ? [state.training] : []);
    }
    if (method === 'GET' || pathname.startsWith('/rest/v1/rpc/')) return rows([]);
    return json(201, []);
  });
  return state;
}
