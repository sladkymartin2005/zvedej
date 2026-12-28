// Pwned Passwords vrací pro prvních 5 znaků SHA-1 seznam koncovek a počtů úniků.
// SHA-1 je tu jen pro dotaz podle protokolu služby. Hesla dál ukládá Supabase.
const RANGE_URL = 'https://api.pwnedpasswords.com/range/';
const TIMEOUT_MS = 8000;

async function isExposed(password: string): Promise<boolean> {
  // Načíst až při kontrole nového hesla, mimo spuštění aplikace a obnovu přihlášení.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { CryptoDigestAlgorithm, digestStringAsync } = require('expo-crypto') as typeof import('expo-crypto');
  const hash = (await digestStringAsync(CryptoDigestAlgorithm.SHA1, password)).toUpperCase();
  if (!/^[0-9A-F]{40}$/.test(hash)) throw new Error();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(RANGE_URL + hash.slice(0, 5), {
      headers: { 'Add-Padding': 'true' },
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      signal: controller.signal,
    });
    if (response.status !== 200 || response.redirected) throw new Error();
    const text = await response.text();
    if (controller.signal.aborted || text.length > 512 * 1024) throw new Error();

    const suffix = hash.slice(5);
    const rows = text.trimEnd().split(/\r?\n/);
    // S Add-Padding je v odpovědi alespoň 800 řádků. Prázdná, zkrácená ani
    // jinak neplatná odpověď nesmí být považována za úspěšnou kontrolu.
    if (rows.length < 800) throw new Error();
    let hasData = false;
    for (const row of rows) {
      if (!/^[\da-f]{35}:\d+$/i.test(row)) throw new Error();
      if (Number(row.slice(36)) === 0) continue; // výplň skrývající velikost odpovědi
      hasData = true;
      if (row.slice(0, 35).toUpperCase() === suffix) return true;
    }
    if (!hasData) throw new Error();
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/** Volat až při odeslání nového hesla. Nikdy při psaní nebo přihlášení. */
export async function checkNewPassword(password: string): Promise<void> {
  let leaked: boolean;
  try {
    leaked = await isExposed(password);
  } catch {
    // Nepředávat dál detaily chyby s adresou dotazu nebo otiskem.
    throw new Error('PASSWORD_CHECK_UNAVAILABLE');
  }
  if (leaked) throw new Error('PASSWORD_EXPOSED');
}
