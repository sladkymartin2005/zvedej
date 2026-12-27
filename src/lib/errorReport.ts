// Odstranění citlivých údajů musí proběhnout ještě před zkrácením textu a odesláním na server.
function redact(value: string) {
  return value
    .replace(/(?:https?|wss?|file|blob|content):\/\/[^\s"'<>]+/gi, '[adresa]')
    .replace(/\bBearer\s+[^\s"',;]+/gi, '[ověření]')
    .replace(/\b(?:access_token|refresh_token|token_hash|authorization|apikey|password|captchaToken|x-amz-signature|code_verifier)["']?\s*[:=]\s*(?:"[^"]*"|'[^']*'|[^\s&,;]+)/gi, '[tajný údaj]')
    .replace(/\b(?:eyJ[\w-]+\.[\w-]+\.[\w-]+|sb_(?:secret|publishable)_[\w-]+)\b/g, '[klíč]')
    .replace(/[^\s@/<>"]{1,254}@[^\s@/<>"]+/g, '[e-mail]')
    .replace(/\b[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\b/gi, '[id]');
}

export interface ErrorReport {
  message: string;
  stack: string;
  screen: string;
  app: string;
}

/**
 * Technický popis chyby pro správce. Délky odpovídají omezením v databázi (migrace provoz).
 * Identifikátory a parametry odkazu odstraňujeme už v zařízení.
 */
export function errorReport(error: unknown, path: string, platform: string, version: string): ErrorReport {
  const e = error instanceof Error ? error : null;
  const message = e ? `${e.name}: ${e.message}` : String(error ?? '') || 'Neznámá chyba';
  return {
    message: redact(message).slice(0, 300),
    stack: redact(e?.stack ?? '').slice(0, 2000),
    screen: redact(path.split(/[?#]/)[0].replace(/^\/zvedej(?=\/)/, '').replace(/(\/(?:join|user|chat|log|plan|club|group|assign)\/)[^/]+/g, '$1…')).slice(0, 100),
    app: `${platform} ${version}`,
  };
}
