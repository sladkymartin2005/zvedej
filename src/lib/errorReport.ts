export interface ErrorReport {
  message: string;
  stack: string;
  screen: string;
  app: string;
}

/**
 * Technický popis chyby pro správce. Délky odpovídají omezením v databázi (migrace provoz).
 * Čísla uživatelů a tréninků z adresy obrazovky odstraní až databáze.
 */
export function errorReport(error: unknown, path: string, platform: string, version: string): ErrorReport {
  const e = error instanceof Error ? error : null;
  const message = e ? `${e.name}: ${e.message}` : String(error ?? '') || 'Neznámá chyba';
  return {
    message: message.slice(0, 300),
    stack: (e?.stack ?? '').slice(0, 2000),
    screen: path.replace(/^\/zvedej(?=\/)/, '').split('?')[0],
    app: `${platform} ${version}`,
  };
}
