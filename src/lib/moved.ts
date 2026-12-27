import { MOVED_TO } from './config';

type Address = { pathname: string; search: string; hash: string };

/** Stejná stránka na nové adrese: /zvedej/join/x → https://zvedej.com/join/x */
export function movedUrl(from: Address, base: string, movedTo: string) {
  const path = from.pathname.startsWith(base) ? from.pathname.slice(base.length) : from.pathname;
  return movedTo.replace(/\/+$/, '') + '/' + path.replace(/^\/+/, '') + from.search + from.hash;
}

/** Adresa, se kterou se web otevřel. Čte se hned při načtení (entry.js), router ji potom přepíše. */
export const openedAt: Address | null =
  MOVED_TO && typeof location !== 'undefined' ? { pathname: location.pathname, search: location.search, hash: location.hash } : null;
