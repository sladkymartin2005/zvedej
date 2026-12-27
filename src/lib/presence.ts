import type { TKey } from './i18n';

/** do kolika minut od posledního signálu je člověk „aktivní teď“ (aplikace se hlásí každou minutu) */
const ONLINE_MIN = 2.5;

export function isOnline(lastSeen: string | null | undefined, now = Date.now()) {
  return !!lastSeen && now - new Date(lastSeen).getTime() < ONLINE_MIN * 60000;
}

/** „Aktivní teď“ / „Aktivní před 12 min“ / „Aktivní před 3 h“ / „Aktivní před 2 dny“ */
export function activityLabel(
  lastSeen: string | null | undefined,
  t: (k: TKey, vars?: Record<string, string | number>) => string,
  now = Date.now(),
): string | null {
  if (!lastSeen) return null;
  const min = (now - new Date(lastSeen).getTime()) / 60000;
  if (min < ONLINE_MIN) return t('soc.activeNow');
  // jednotka se volí podle zaokrouhleného čísla, ať nevyjde „60 min“ nebo „24 h“
  if (Math.round(min) < 60) return t('soc.activeMin', { n: Math.max(3, Math.round(min)) });
  const hours = Math.round(min / 60);
  if (hours < 24) return t('soc.activeHours', { n: hours });
  const days = Math.round(min / 60 / 24);
  return days === 1 ? t('soc.activeDay') : t('soc.activeDays', { n: days });
}
