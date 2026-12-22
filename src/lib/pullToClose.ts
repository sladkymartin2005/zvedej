type Drag = { start: () => void; move: (dy: number) => void; end: (velocity: number) => void; cancel: () => void };

/** Nejbližší prvek uvnitř panelu, který jde svisle posouvat. */
function scrollerOf(el: Element | null, root: HTMLElement): HTMLElement | null {
  for (let n = el; n && n !== root; n = n.parentElement) {
    if (n.scrollHeight > n.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(n).overflowY)) return n as HTMLElement;
  }
  return null;
}

/**
 * Web: panel jde stáhnout dolů i za obsah, když je seznam posunutý úplně nahoru (jako v iOS).
 * `handle` je záhlaví, to má vlastní obsluhu. Vrací odpojení.
 */
export function attachPullToClose(root: HTMLElement, handle: HTMLElement | null, drag: Drag) {
  let from: { x: number; y: number; scroller: HTMLElement | null } | null = null;
  let dragging = false;
  let last = { y: 0, t: 0, v: 0 };

  const stop = () => {
    if (dragging) drag.cancel();
    from = null;
    dragging = false;
  };
  const onStart = (e: TouchEvent) => {
    // druhý prst tažení ruší
    if (e.touches.length > 1) return stop();
    const el = e.target as Element;
    from = null;
    // kolečka s čísly si svislý tah řeší sama
    if (handle?.contains(el) || el.closest('[data-nodrag]')) return;
    const p = e.touches[0];
    from = { x: p.clientX, y: p.clientY, scroller: scrollerOf(el, root) };
  };
  const onMove = (e: TouchEvent) => {
    if (!from) return;
    const p = e.touches[0];
    const dy = p.clientY - from.y;
    if (!dragging) {
      const dx = Math.abs(p.clientX - from.x);
      if (dy === 0 && dx === 0) return;
      // o tahu rozhoduje první pohyb – jakmile začne posouvat prohlížeč, nejde mu to už vzít
      if (dy <= dx || (from.scroller?.scrollTop ?? 0) > 0 || !e.cancelable) {
        from = null;
        return;
      }
      dragging = true;
      from.y = p.clientY;
      last = { y: p.clientY, t: e.timeStamp, v: 0 };
      drag.start();
      e.preventDefault();
      return;
    }
    e.preventDefault();
    const dt = e.timeStamp - last.t;
    if (dt > 0) last = { y: p.clientY, t: e.timeStamp, v: ((p.clientY - last.y) / dt) * 1000 };
    drag.move(dy);
  };
  const onEnd = (e: TouchEvent) => {
    if (from && dragging) {
      // prst se před zvednutím zastavil = žádný švih
      const v = e.timeStamp - last.t > 120 ? 0 : last.v;
      dragging = false;
      drag.end(v);
    }
    from = null;
  };

  root.addEventListener('touchstart', onStart, { passive: true });
  root.addEventListener('touchmove', onMove, { passive: false });
  root.addEventListener('touchend', onEnd);
  root.addEventListener('touchcancel', stop);
  return () => {
    root.removeEventListener('touchstart', onStart);
    root.removeEventListener('touchmove', onMove);
    root.removeEventListener('touchend', onEnd);
    root.removeEventListener('touchcancel', stop);
  };
}
