import { describe, expect, test } from '@jest/globals';
import { errorKey, errorText } from '../src/lib/errors';
import { DICTS, translate, type TKey } from '../src/lib/i18n';

const cs = (k: TKey) => translate('cs', k);
/** Chyba z databáze přes supabase-js není instance Error, jen objekt s message. */
const db = (message: string) => ({ message, code: 'P0001', details: null, hint: null });

describe('Hlášky pro uživatele', () => {
  test.each([
    ['TypeError: Failed to fetch', 'common.netError'],
    ['Load failed', 'common.netError'],
    ['Network request failed', 'common.netError'],
    ['AuthRetryableFetchError', 'common.netError'],
    ['Invalid login credentials', 'err.login'],
    ['Email not confirmed', 'err.emailNotConfirmed'],
    ['User already registered', 'err.emailTaken'],
    ['A user with this email address has already been registered', 'err.emailTaken'],
    ['New password should be different from the old password.', 'err.samePassword'],
    ['Password should be at least 8 characters.', 'err.weakPassword'],
    ['For security purposes, you can only request this after 42 seconds.', 'err.tooMany'],
    ['email rate limit exceeded', 'err.tooMany'],
    ['captcha protection: request disallowed (timeout-or-duplicate)', 'err.captcha'],
    ['Invalid TOTP code entered', 'err.mfaCode'],
    ['AAL2 session is required to update email or password when MFA is enabled.', 'err.mfaFirst'],
    ['Unable to validate email address: invalid format', 'err.email'],
    ['JWT expired', 'err.session'],
    ['not signed in', 'err.session'],
  ] as [string, TKey][])('%s', (message, key) => {
    expect(errorKey(new Error(message))).toBe(key);
  });

  test.each([
    ['RATE_LIMIT', 'err.tooMany'],
    ['BANNED', 'err.banned'],
    ['restricted', 'err.needAccount'],
    ['ACCOUNT_REQUIRED', 'err.needAccount'],
    ['INVALID_AVATAR', 'err.avatar'],
    ['TEXT_NOT_ALLOWED', 'err.text'],
    ['ALREADY_REGISTERED', 'err.alreadyRegistered'],
    ['INVALID_EMAIL', 'err.email'],
    ['MINOR_CLUB', 'coach.minorClub'],
    ['BLOCKED', 'safety.blockedChat'],
    ['MESSAGE_REQUEST_LIMIT', 'soc.limit'],
    ['MINOR_PROTECTED', 'safety.minorProtected'],
    ['UNDER_AGE', 'auth.underAge'],
    ['REAUTH_REQUIRED', 'err.reauth'],
    ['UPLOAD_NOT_CHECKED', 'err.notVideo'],
    ['not_a_video', 'err.notVideo'],
  ] as [string, TKey][])('chyba z databáze %s', (message, key) => {
    expect(errorKey(db(message))).toBe(key);
  });

  test('neznámá chyba neukáže technický text', () => {
    const t = errorText(db('duplicate key value violates unique constraint "x_pkey"'), cs);
    expect(t).toBe(DICTS.cs['common.error']);
    expect(errorText(undefined, cs)).toBe(DICTS.cs['common.error']);
  });
  test('vlastní náhradní hláška', () => {
    expect(errorText(new Error('??'), cs, 'common.netError')).toBe(DICTS.cs['common.netError']);
  });
});
