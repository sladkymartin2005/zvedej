export interface PinchHandlers {
  /** `x` = střed mezi prsty (nebo kurzor) od levého okraje prvku */
  start: (x: number) => void;
  /** `scale` od začátku gesta, `x` jako u `start` */
  move: (scale: number, x: number) => void;
}

/** kolečko myši skáče po velkých krocích, jeden krok nesmí přiblížit moc */
const WHEEL_MAX = 25;

/**
 * Web: přiblížení dvěma prsty na displeji i na touchpadu, u myši kolečko s Ctrl nebo Cmd.
 * Vrací odpojení.
 */
export function attachPinch(root: HTMLElement, pinch: PinchHandlers) {
  let from = 0;
  const x = (clientX: number) => clientX - root.getBoundingClientRect().left;
  const dist = (e: TouchEvent) =>
    Math.max(1, Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY));
  const mid = (e: TouchEvent) => x((e.touches[0].clientX + e.touches[1].clientX) / 2);

  const onStart = (e: TouchEvent) => {
    from = e.touches.length === 2 ? dist(e) : 0;
    if (!from) return;
    // rozpracovaný stisk pod prvním prstem se zruší stejně, jako když se obsah začne posouvat
    root.dispatchEvent(new Event('scroll'));
    pinch.start(mid(e));
  };
  const onMove = (e: TouchEvent) => {
    if (!from || e.touches.length !== 2) return;
    if (e.cancelable) e.preventDefault();
    pinch.move(dist(e) / from, mid(e));
  };
  const onEnd = () => {
    from = 0;
  };
  // Chrome, Edge a Firefox hlásí gesto na touchpadu jako kolečko s Ctrl
  const onWheel = (e: WheelEvent) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const d = Math.max(-WHEEL_MAX, Math.min(WHEEL_MAX, e.deltaY * (e.deltaMode === 1 ? 16 : 1)));
    pinch.start(x(e.clientX));
    pinch.move(Math.exp(-d / 100), x(e.clientX));
  };
  // Safari na Macu má vlastní události; na iPhonu chodí zároveň s dotyky a ty mají přednost
  type Gesture = Event & { scale: number; clientX: number };
  let touchpad = false;
  const onGestureStart = (e: Event) => {
    touchpad = !from;
    if (!touchpad) return;
    e.preventDefault();
    pinch.start(x((e as Gesture).clientX));
  };
  const onGesture = (e: Event) => {
    if (!touchpad || from) return;
    e.preventDefault();
    pinch.move((e as Gesture).scale, x((e as Gesture).clientX));
  };

  const active = { passive: false };
  root.addEventListener('touchstart', onStart, { passive: true });
  root.addEventListener('touchmove', onMove, active);
  root.addEventListener('touchend', onEnd);
  root.addEventListener('touchcancel', onEnd);
  root.addEventListener('wheel', onWheel, active);
  root.addEventListener('gesturestart', onGestureStart, active);
  root.addEventListener('gesturechange', onGesture, active);
  return () => {
    root.removeEventListener('touchstart', onStart);
    root.removeEventListener('touchmove', onMove);
    root.removeEventListener('touchend', onEnd);
    root.removeEventListener('touchcancel', onEnd);
    root.removeEventListener('wheel', onWheel);
    root.removeEventListener('gesturestart', onGestureStart);
    root.removeEventListener('gesturechange', onGesture);
  };
}
