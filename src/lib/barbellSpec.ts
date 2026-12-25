/**
 * Skutečné rozměry vzpěračské činky v milimetrech, aby kresba seděla poměrem.
 * Osa: Eleiko IWF Weightlifting Competition Bar 20 kg (muži), kotouč: Eleiko IWF
 * Weightlifting Competition Plate 25 kg, uzávěr: Eleiko Competition Collar.
 * Průměr příruby a těla uzávěru Eleiko neuvádí, ty jsou odhadnuté.
 */
export const BAR = {
  length: 2200,
  /** průměr osy v místě úchopu */
  shaft: 28,
  /** nakládací část pro kotouče na každé straně */
  sleeveLength: 415,
  sleeve: 50,
  /** příruba, o kterou se opírá první kotouč */
  flangeWidth: 30,
  /** odhad */
  flange: 80,
} as const;

export const PLATE_25 = { diameter: 450, width: 58 } as const;

/** diameter = odhad (bez páčky) */
export const COLLAR = { width: 60, diameter: 100 } as const;

/** délka osy ku průměru kotouče = poměr stran celé kresby */
export const BARBELL_RATIO = BAR.length / PLATE_25.diameter;

/** spára mezi kotouči: kotouče na sebe doléhají, u okraje je mezi nimi vidět jen úzká mezera */
const PLATE_GAP = 5;

export type BarbellPart = 'shaft' | 'sleeve' | 'flange' | 'plate' | 'collar';
export type BarbellRect = { part: BarbellPart; x: number; y: number; w: number; h: number; rx: number };

/** Obdélníky celé činky v milimetrech (0–2200 × 0–450) s daným počtem 25kg kotoučů na každé straně. */
export function barbellRects(platesPerSide: number): BarbellRect[] {
  const rect = (part: BarbellPart, x: number, w: number, h: number, rx = 0): BarbellRect => ({
    part,
    x,
    y: (PLATE_25.diameter - h) / 2,
    w,
    h,
    rx,
  });
  const inner = BAR.sleeveLength;
  const left = [
    rect('sleeve', 0, inner, BAR.sleeve, 5),
    rect('flange', inner, BAR.flangeWidth, BAR.flange, 6),
    ...Array.from({ length: platesPerSide }, (_, i) =>
      rect('plate', inner - (i + 1) * PLATE_25.width + PLATE_GAP / 2, PLATE_25.width - PLATE_GAP, PLATE_25.diameter, 12),
    ),
    rect('collar', inner - platesPerSide * PLATE_25.width - COLLAR.width, COLLAR.width, COLLAR.diameter, 10),
  ];
  const right = left.map((r) => ({ ...r, x: BAR.length - r.x - r.w }));
  return [rect('shaft', inner, BAR.length - inner * 2, BAR.shaft), ...left, ...right];
}
