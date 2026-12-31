/** Obrazovky, které smí otevřít klepnutí na upozornění (cokoli jiného se ignoruje). */
const ALLOWED = /^\/(?:(?:svaz|training|plans|team|friends|messages)|(?:chat|log|user|team)\/[\w-]+|team\/log\?athlete=[\w-]+&log=[\w-]+)?$/;

/** Je to obyčejná webová adresa (https:)? Brání otevření javascript:, data: a podobných schémat z cizích dat. */
export function isSafeWebUrl(url: unknown): url is string {
  if (typeof url !== 'string' || url.length > 2000) return false;
  try {
    if (!/^https:\/\//i.test(url) || /[\s\\]/.test(url)) return false;
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

/** Odkaz mailto: jen pro obyčejnou e-mailovou adresu – cizí text nesmí přidat ?bcc=, &body= apod. (audit I-03). */
export function safeMailto(email: unknown, subject: string): string | null {
  if (typeof email !== 'string' || email.length > 254) return null;
  if (!/^[A-Za-z0-9._+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/.test(email)) return null;
  return `mailto:${email}?subject=${encodeURIComponent(subject)}`;
}

/** Je to vnitřní cesta aplikace? Žádné cizí adresy, schémata (javascript:, https:) ani „//host“. */
export function isSafeAppPath(url: unknown): url is string {
  if (typeof url !== 'string' || url.length > 300) return false;
  return ALLOWED.test(url);
}
