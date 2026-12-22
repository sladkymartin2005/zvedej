/**
 * Pád činky na úvodní obrazovce: volný pád a několik odrazů, každý nižší.
 * Fáze jsou společné pro mobilní aplikaci (Animated) i web (Web Animations API).
 */

/** klid před pádem (ms) */
export const HOLD_MS = 320;
/** doba pádu z výchozí výšky (ms); ostatní časy podle fyziky t ~ √h */
const FALL_MS = 760;
/** výšky odrazů jako podíl výchozí výšky (menší odraz by měl jen 1–2 px a působil by jako cuknutí) */
const BOUNCES = [0.36, 0.1, 0.03];

/** Jedna fáze pohybu: kam (podíl výchozí výšky, 0 = zem) a za jak dlouho. */
export interface FallPhase {
  to: number;
  ms: number;
}

const time = (k: number) => FALL_MS * Math.sqrt(k);

export const FALL_PHASES: FallPhase[] = [
  { to: 0, ms: FALL_MS },
  ...BOUNCES.flatMap((k) => [
    { to: k, ms: time(k) },
    { to: 0, ms: time(k) },
  ]),
];

export const FALL_TOTAL_MS = HOLD_MS + FALL_PHASES.reduce((sum, p) => sum + p.ms, 0);

/** přesná parabola t² (dolů) a její zrcadlo (nahoru) zapsané jako cubic-bezier */
const DOWN = 'cubic-bezier(0.3333, 0, 0.6667, 0.3333)';
const UP = 'cubic-bezier(0.3333, 0.6667, 0.6667, 1)';

/** Klíčové snímky pro web; `style` převede výšku (1 = nahoře, 0 = zem) na styl. */
export function fallKeyframes(style: (height: number) => Record<string, string | number>) {
  const frames: Record<string, string | number>[] = [{ ...style(1), offset: 0, easing: 'linear' }];
  let at = HOLD_MS;
  let height = 1;
  for (const phase of FALL_PHASES) {
    frames.push({ ...style(height), offset: at / FALL_TOTAL_MS, easing: phase.to < height ? DOWN : UP });
    at += phase.ms;
    height = phase.to;
  }
  frames.push({ ...style(height), offset: 1 });
  return frames;
}
