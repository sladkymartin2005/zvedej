export interface DragHandlers {
  /** Smí tady tah začít? Rozhoduje se při položení prstu. */
  accept?: (target: Element, touch: Touch) => boolean;
  /** Směr už je jasný (`delta` = první pohyb po ose): převzít tah? */
  claim?: (delta: number) => boolean;
  start: (at: number) => void;
  /** `delta` od převzetí tahu, `at` = poloha prstu v okně */
  move: (delta: number, at: number) => void;
  /** rychlost prstu v px/s */
  end: (velocity: number) => void;
  cancel: () => void;
}

/** o kolik se prst pohne do strany, než se rozhodne, jestli jde o tah, nebo o posun obsahu */
const SLOP = 4;
/** z jak dlouhé doby před puštěním se počítá rychlost */
const FLICK_MS = 100;

/**
 * Web: tah prstem v jedné ose. Posouvání obsahu v druhé ose zůstává prohlížeči.
 * Vrací odpojení.
 */
export function attachDrag(root: HTMLElement, axis: 'x' | 'y', drag: DragHandlers) {
  let from: { x: number; y: number } | null = null;
  let dragging = false;
  let start = 0;
  let path: { p: number; t: number }[] = [];

  const stop = () => {
    if (dragging) drag.cancel();
    from = null;
    dragging = false;
  };
  const onStart = (e: TouchEvent) => {
    // druhý prst tažení ruší
    if (e.touches.length > 1) return stop();
    const p = e.touches[0];
    from = !drag.accept || drag.accept(e.target as Element, p) ? { x: p.clientX, y: p.clientY } : null;
  };
  const onMove = (e: TouchEvent) => {
    if (!from) return;
    const p = e.touches[0];
    const at = axis === 'x' ? p.clientX : p.clientY;
    if (!dragging) {
      const dx = p.clientX - from.x;
      const dy = p.clientY - from.y;
      const along = axis === 'x' ? dx : dy;
      const across = Math.abs(axis === 'x' ? dy : dx);
      // svisle rozhoduje hned první pohyb – jakmile začne posouvat prohlížeč, nejde mu to už vzít
      if (Math.max(Math.abs(along), across) < (axis === 'x' ? SLOP : 1)) return;
      if (Math.abs(along) <= across || !e.cancelable || (drag.claim && !drag.claim(along))) {
        from = null;
        return;
      }
      dragging = true;
      start = at;
      path = [{ p: at, t: e.timeStamp }];
      // rozpracovaný stisk tlačítka pod prstem se zruší stejně, jako když se obsah začne posouvat
      root.dispatchEvent(new Event('scroll'));
      drag.start(at);
      e.preventDefault();
      return;
    }
    e.preventDefault();
    path = [...path.filter((s) => e.timeStamp - s.t < FLICK_MS), { p: at, t: e.timeStamp }];
    drag.move(at - start, at);
  };
  const onEnd = (e: TouchEvent) => {
    if (from && dragging) {
      // prst se před zvednutím zastavil = žádný švih
      const recent = path.filter((s) => e.timeStamp - s.t < FLICK_MS);
      const first = recent[0];
      const last = recent[recent.length - 1];
      const dt = recent.length > 1 ? last.t - first.t : 0;
      dragging = false;
      drag.end(dt > 0 ? ((last.p - first.p) / dt) * 1000 : 0);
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

/** Nejbližší prvek mezi `el` a `root`, který jde v dané ose posouvat. */
export function scrollerOf(el: Element | null, root: HTMLElement, axis: 'x' | 'y'): HTMLElement | null {
  for (let n = el; n && n !== root; n = n.parentElement) {
    const over = axis === 'x' ? n.scrollWidth > n.clientWidth + 1 : n.scrollHeight > n.clientHeight + 1;
    if (!over) continue;
    const s = getComputedStyle(n);
    if (/auto|scroll/.test(axis === 'x' ? s.overflowX : s.overflowY)) return n as HTMLElement;
  }
  return null;
}
