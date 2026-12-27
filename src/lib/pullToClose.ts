import { attachDrag, scrollerOf, type DragHandlers } from './drag';

/**
 * Web: panel jde stáhnout dolů i za obsah, když je seznam posunutý úplně nahoru (jako v iOS).
 * `handle` je záhlaví, to má vlastní obsluhu. Vrací odpojení.
 */
export function attachPullToClose(root: HTMLElement, handle: HTMLElement | null, drag: Omit<DragHandlers, 'accept' | 'claim'>) {
  let scroller: HTMLElement | null = null;
  return attachDrag(root, 'y', {
    ...drag,
    accept: (el) => {
      // kolečka s čísly si svislý tah řeší sama
      if (handle?.contains(el) || el.closest('[data-nodrag]')) return false;
      scroller = scrollerOf(el, root, 'y');
      return true;
    },
    claim: (dy) => dy > 0 && (scroller?.scrollTop ?? 0) <= 0,
  });
}
