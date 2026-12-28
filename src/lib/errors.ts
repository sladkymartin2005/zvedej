import type { TKey } from './i18n';

/**
 * Převod chyb (síť, přihlášení, pravidla v databázi) na srozumitelnou hlášku v jazyce aplikace.
 * Technický text se uživateli neukazuje nikdy: bývá anglicky a může prozradit vnitřnosti databáze.
 */
const RULES: [RegExp, TKey][] = [
  // pravidla databáze (raise exception 'KÓD')
  [/MESSAGE_REQUEST_LIMIT/, 'soc.limit'],
  [/MINOR_PROTECTED/, 'safety.minorProtected'],
  [/MINOR_CLUB/, 'coach.minorClub'],
  [/BLOCKED/, 'safety.blockedChat'],
  [/BANNED/, 'err.banned'],
  [/\brestricted\b|ACCOUNT_REQUIRED/, 'err.needAccount'],
  [/INVALID_AVATAR/, 'err.avatar'],
  [/TEXT_NOT_ALLOWED/, 'err.text'],
  [/ALREADY_REGISTERED/, 'err.alreadyRegistered'],
  [/INVALID_EMAIL|validate email|invalid format/i, 'err.email'],
  [/UNDER_AGE/, 'auth.underAge'],
  [/REAUTH_REQUIRED/, 'err.reauth'],
  // obsah nahraného souboru (funkce r2-video a databáze)
  [/not_a_video|UPLOAD_NOT_CHECKED/, 'err.notVideo'],
  // přihlášení (Supabase Auth, anglicky)
  [/invalid login credentials/i, 'err.login'],
  [/email not confirmed/i, 'err.emailNotConfirmed'],
  [/already (been )?registered/i, 'err.emailTaken'],
  [/should be different/i, 'err.samePassword'],
  [/PASSWORD_EXPOSED|pwned/i, 'err.passwordExposed'],
  [/PASSWORD_CHECK_UNAVAILABLE/, 'err.passwordCheckFailed'],
  [/password should|weak.?password/i, 'err.weakPassword'],
  [/aal2/i, 'err.mfaFirst'],
  [/invalid totp|mfa.*(verif|invalid|code)|totp code/i, 'err.mfaCode'],
  [/captcha/i, 'err.captcha'],
  [/^quota$|RATE_LIMIT|rate limit|only request this after|too many requests/i, 'err.tooMany'],
  [/jwt|not signed in|not authenticated|refresh token|session.*(missing|not found)/i, 'err.session'],
  // síť (Chrome, Safari, React Native, supabase-js)
  [/failed to fetch|load failed|network|retryablefetch|timed? ?out|offline/i, 'common.netError'],
];

const messageOf = (e: unknown) => {
  if (typeof e === 'string') return e;
  const o = e as { message?: unknown; name?: unknown } | null | undefined;
  return [o?.name, o?.message].filter((x) => typeof x === 'string').join(' ');
};

/** Klíč hlášky, nebo null, když jde o chybu, pro kterou zvláštní text nemáme. */
export function errorKey(e: unknown): TKey | null {
  const m = messageOf(e);
  return RULES.find(([re]) => re.test(m))?.[1] ?? null;
}

/** Hláška pro uživatele; `fallback` pro neznámou chybu (výchozí „Něco se pokazilo“). */
export function errorText(e: unknown, t: (key: TKey) => string, fallback: TKey = 'common.error') {
  return t(errorKey(e) ?? fallback);
}
