import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';

let count = 0;

/** Nechá displej svítit do času `until`. Vrácená funkce svícení ukončí dřív. */
export function keepAwake(until: number) {
  const tag = `keep-awake-${++count}`;
  const active = activateKeepAwakeAsync(tag).catch(() => {});
  let done = false;
  const stop = () => {
    if (done) return;
    done = true;
    clearTimeout(timer);
    active.then(() => deactivateKeepAwake(tag)).catch(() => {});
  };
  const timer = setTimeout(stop, Math.max(0, until - Date.now()));
  return stop;
}
