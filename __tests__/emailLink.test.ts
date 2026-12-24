import { describe, expect, it } from '@jest/globals';
import { parseEmailLink } from '../src/lib/emailLink';

describe('odkaz z e-mailu', () => {
  it('přečte přihlášení a pozná obnovu hesla', () => {
    expect(parseEmailLink('#access_token=a.b.c&refresh_token=r1&expires_in=3600&token_type=bearer&type=recovery')).toEqual({
      accessToken: 'a.b.c',
      refreshToken: 'r1',
      recovery: true,
    });
    expect(parseEmailLink('#access_token=a.b.c&refresh_token=r1&type=signup')).toMatchObject({ recovery: false });
  });
  it('pozná prošlý odkaz', () => {
    expect(parseEmailLink('#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid')).toBe('expired');
  });
  it('běžné adresy nechá být', () => {
    for (const h of ['', '#', '#kotva', '#access_token=a', '#type=recovery']) expect(parseEmailLink(h)).toBeNull();
  });
});
