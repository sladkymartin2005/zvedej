/** Převede nastavení uložené starší verzí aplikace na dnešní podobu. */
export function restoreSettings(saved: Record<string, unknown>, system: 'light' | 'dark') {
  // volba zvuku na konci pauzy byla zrušena
  const { restSound: _, ...rest } = saved;
  // volba vzhledu „Systém“ už neexistuje, převezmeme aktuální vzhled telefonu
  return rest.theme === 'light' || rest.theme === 'dark' ? rest : { ...rest, theme: system };
}
