export interface SpringSpec {
  /** jak rychle dojede do cíle, v sekundách */
  response?: number;
  /** 1 = bez překmitu */
  damping?: number;
}

/** Poloha a rychlost pružiny v čase `t` (sekundy). Stejná pružina jako `springConfig` v motion.ts, jen spočítaná rovnou. */
export function springAt(
  from: number,
  to: number,
  velocity: number,
  t: number,
  { response = 0.35, damping = 1 }: SpringSpec = {},
) {
  const w = (2 * Math.PI) / response;
  const a = from - to;
  if (damping >= 1) {
    const b = velocity + w * a;
    const e = Math.exp(-w * t);
    return { x: to + (a + b * t) * e, v: (b - w * (a + b * t)) * e };
  }
  const wd = w * Math.sqrt(1 - damping * damping);
  const s = damping * w;
  const b = (velocity + s * a) / wd;
  const e = Math.exp(-s * t);
  const cos = Math.cos(wd * t);
  const sin = Math.sin(wd * t);
  return { x: to + e * (a * cos + b * sin), v: e * (cos * (b * wd - s * a) - sin * (a * wd + s * b)) };
}

const STEP = 1 / 60;
const MAX_FRAMES = 90;

/** Průběh pružiny po snímcích (60 za sekundu) až do chvíle, kdy už se od cíle okem neliší. Poslední snímek je přesně cíl. */
export function springFrames(from: number, to: number, velocity: number, spec: SpringSpec, precision: number): number[] {
  const out: number[] = [];
  let last = 0;
  for (let i = 0; i <= MAX_FRAMES; i++) {
    const { x } = springAt(from, to, velocity, i * STEP, spec);
    out.push(x);
    if (Math.abs(x - to) > precision) last = i;
  }
  const frames = out.slice(0, Math.min(last + 1, MAX_FRAMES) + 1);
  frames[frames.length - 1] = to;
  return frames;
}

/** Hodnota lomené čáry dané body `input` → `output`; za kraji zůstává stát, s `extend` pokračuje dál. */
export function mapRange(x: number, input: readonly number[], output: readonly number[], extend = false): number {
  const n = input.length;
  if (n === 1) return output[0];
  if (!extend && x <= input[0]) return output[0];
  if (!extend && x >= input[n - 1]) return output[n - 1];
  let i = 0;
  while (i < n - 2 && x > input[i + 1]) i++;
  const span = input[i + 1] - input[i];
  return span === 0 ? output[i + 1] : output[i] + ((x - input[i]) / span) * (output[i + 1] - output[i]);
}
