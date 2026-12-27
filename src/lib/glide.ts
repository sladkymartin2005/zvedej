import { Animated, Platform } from 'react-native';
import { isReducedMotion, springConfig } from './motion';
import { springAt, springFrames, type SpringSpec } from './spring';

const WEB = Platform.OS === 'web';

export type GlideFrame = { transform?: string; opacity?: number };
type Bound = { el: HTMLElement; paint: (x: number) => GlideFrame; anim: Animation | null };

export interface GlideTo extends SpringSpec {
  /** rychlost v jednotkách hodnoty za sekundu; bez ní pohyb naváže na tu současnou */
  velocity?: number;
  /** jen prolnutí (průhlednost): běží i při omezení pohybu */
  fade?: boolean;
  onEnd?: () => void;
}

/**
 * Jedno číslo, které se hýbe pružinou a kreslí jím jeden nebo víc prvků (`GlideView`).
 *
 * Na webu (i v aplikaci na ploše iPhonu) se celý průběh spočítá dopředu a předá prohlížeči přes Web Animations API.
 * Pohyb tak jede plynule, i když se zrovna vykresluje obrazovka. V nativní aplikaci ho řídí `Animated` v nativním vlákně.
 * Kdykoli jde zastavit a otočit: `stop()` vrátí místo, kde prvek právě je, a další `to()` převezme i jeho rychlost.
 */
export class Glide {
  /** hodnota pro nativní `GlideView` */
  readonly native: Animated.Value | null;
  private x: number;
  private goal: number;
  private run: { from: number; to: number; v: number; spec: SpringSpec; frames: number[]; ms: number; t0: number } | null = null;
  private bound = new Set<Bound>();
  private timer: ReturnType<typeof setTimeout> | undefined;

  /** `precision`: rozdíl, který už není vidět (px, u poměrů a průhlednosti menší) */
  constructor(
    x: number,
    private precision = 0.3,
  ) {
    this.x = this.goal = x;
    this.native = WEB ? null : new Animated.Value(x);
  }

  /** kam hodnota míří (v klidu totéž co `value`) */
  get target() {
    return this.goal;
  }

  get moving() {
    return this.run !== null;
  }

  private now() {
    const r = this.run;
    if (!r) return { x: this.x, v: 0 };
    // skutečný čas animace, která kreslí: po zdržení prohlížeče běží déle, než ukazují hodiny
    let t: number | null = null;
    for (const b of this.bound) {
      if (typeof b.anim?.currentTime === 'number') {
        t = b.anim.currentTime;
        break;
      }
    }
    t ??= Date.now() - r.t0;
    return t >= r.ms ? { x: r.to, v: 0 } : springAt(r.from, r.to, r.v, t / 1000, r.spec);
  }

  get value() {
    return this.now().x;
  }

  get velocity() {
    return this.now().v;
  }

  /** Hned na místo (prvek sleduje prst). */
  set(x: number) {
    this.halt();
    this.x = this.goal = x;
    this.native?.setValue(x);
    for (const b of this.bound) style(b.el, b.paint(x));
  }

  /** Zastaví pohyb tam, kde prvek právě je. */
  stop() {
    const { x } = this.now();
    this.set(x);
    return x;
  }

  to(target: number, { velocity, fade, onEnd, ...spec }: GlideTo = {}) {
    const { x, v: current } = this.now();
    const v = velocity ?? current;
    this.halt();
    this.goal = target;
    const reduced = isReducedMotion();
    if ((reduced && !fade) || (Math.abs(x - target) <= this.precision && Math.abs(v) < this.precision * 10)) {
      this.set(target);
      onEnd?.();
      return;
    }
    if (reduced) spec = { response: 0.2 };
    const frames = springFrames(x, target, v, spec, this.precision);
    const ms = ((frames.length - 1) / 60) * 1000;
    this.x = target;
    this.run = { from: x, to: target, v, spec, frames, ms, t0: Date.now() };
    const end = () => {
      this.run = null;
      onEnd?.();
    };
    if (this.native) {
      this.native.setValue(x);
      Animated.spring(this.native, {
        toValue: target,
        velocity: v,
        ...springConfig(spec.response, spec.damping),
        restDisplacementThreshold: this.precision,
        restSpeedThreshold: this.precision,
      }).start(({ finished }) => finished && end());
      return;
    }
    for (const b of this.bound) this.play(b);
    this.timer = setTimeout(end, ms);
  }

  private halt() {
    clearTimeout(this.timer);
    if (this.run) this.native?.stopAnimation();
    this.run = null;
    for (const b of this.bound) {
      b.anim?.cancel();
      b.anim = null;
    }
  }

  private play(b: Bound, at = 0) {
    const r = this.run!;
    b.anim = b.el.animate(r.frames.map(b.paint) as Keyframe[], { duration: r.ms, easing: 'linear' });
    if (at) b.anim.currentTime = at;
    // po dojetí zůstane prvek v cíli, animace ho do té doby překrývá
    style(b.el, b.paint(r.to));
  }

  /** Web: prvek se bude kreslit podle hodnoty. Vrací odpojení. */
  bind(el: HTMLElement, paint: (x: number) => GlideFrame) {
    const b: Bound = { el, paint, anim: null };
    const at = this.run ? Date.now() - this.run.t0 : 0;
    this.bound.add(b);
    if (this.run) this.play(b, at);
    else style(el, paint(this.x));
    return () => {
      b.anim?.cancel();
      this.bound.delete(b);
    };
  }
}

function style(el: HTMLElement, f: GlideFrame) {
  if (f.transform !== undefined) el.style.transform = f.transform;
  if (f.opacity !== undefined) el.style.opacity = String(f.opacity);
}
