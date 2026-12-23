/**
 * Nechá displej svítit do času `until`. Vrácená funkce svícení ukončí dřív.
 *
 * expo-keep-awake tu nestačí: prohlížeč svícení zruší při každém odchodu z aplikace
 * a knihovna si o něj po návratu znovu neřekne. Na iPhonu to v aplikaci na ploše funguje
 * od iOS 18.4, jinde displej zhasne podle nastavení telefonu jako dřív.
 */
export function keepAwake(until: number) {
  let lock: WakeLockSentinel | null = null;
  let done = false;
  const request = async () => {
    if (done || document.visibilityState !== 'visible' || (lock && !lock.released)) return;
    try {
      const next = await navigator.wakeLock.request('screen');
      if (done) await next.release();
      else lock = next;
    } catch {
      // starší prohlížeč nebo úsporný režim
    }
  };
  const stop = () => {
    if (done) return;
    done = true;
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', request);
    lock?.release().catch(() => {});
  };
  const timer = setTimeout(stop, Math.max(0, until - Date.now()));
  document.addEventListener('visibilitychange', request);
  request();
  return stop;
}
