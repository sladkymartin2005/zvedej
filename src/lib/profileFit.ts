/**
 * Velikosti na profilu podle výšky displeje: jméno, fotka, čísla, mezery i náhledy se plynule
 * přizpůsobí, aby na každém telefonu byla první řada videí vidět celá a bez posouvání.
 */
type Sizes = { top: number; name: number; photo: number; lift: number; near: number; far: number; end: number; ratio: number };

/** nejmenší telefony a Safari s lištami: krajní velikosti, menší už by se špatně četly */
const TINY: Sizes = { top: 0, name: 30, photo: 58, lift: 26, near: 5, far: 8, end: 4, ratio: 0.8 };
/** malé telefony, třeba iPhone SE */
const TIGHT: Sizes = { top: 0, name: 36, photo: 70, lift: 30, near: 10, far: 14, end: 8, ratio: 1.15 };
const ROOMY: Sizes = { top: 4, name: 44, photo: 80, lift: 34, near: 16, far: 22, end: 16, ratio: 1.5 };
/** místo navíc na vysokých displejích jde už jen do mezer, na každou nejvýš tolik */
const MAX_EXTRA = 10;
/** o kolik bodů musí výška chybět, aby se profil přestal zmenšovat */
const HOPELESS = 90;

/** výška řádku jména a čísel vůči velikosti písma; popisek pod číslem; nadpis nad videi */
export const NAME_LINE = 0.98;
export const LIFT_LINE = 1.1;
const LIFT_LABEL = 18;
const VIDEOS_TITLE = 38;

export type FitInput = {
  /** výška viditelné plochy pod záhlavím (nad spodní lištou) */
  room: number;
  /** údaje pod jménem (klub, kategorie, motto); 0 = žádné nejsou */
  info: number;
  /** řádky a tlačítka pod čísly */
  rows: number;
  /** třetina šířky řádku s videi; výška náhledu je její násobek (`ratio`) */
  tile: number;
  /** poslední řádek končí hned u linky nad videi */
  flush: boolean;
};

export function profileHeight(s: Sizes, { info, rows, tile, flush }: Omit<FitInput, 'room'>) {
  return (
    s.top +
    Math.max(s.photo, 2 * Math.round(s.name * NAME_LINE)) +
    (info ? s.near + info : 0) +
    s.far +
    Math.round(s.lift * LIFT_LINE) +
    LIFT_LABEL +
    s.far +
    rows +
    (flush ? 0 : s.near) +
    VIDEOS_TITLE +
    Math.round(tile * s.ratio) +
    s.end
  );
}

export function fitProfile(input: FitInput): Sizes {
  const tiny = profileHeight(TINY, input);
  const tight = profileHeight(TIGHT, input);
  const high = profileHeight(ROOMY, input);
  // telefon naležato: videa se stejně nevejdou, zmenšování by jen uškodilo
  if (tiny - input.room > HOPELESS) return ROOMY;
  const [from, to] = input.room < tight ? [TINY, TIGHT] : [TIGHT, ROOMY];
  const [low, top] = input.room < tight ? [tiny, tight] : [tight, high];
  const k = Math.min(1, Math.max(0, (input.room - low) / (top - low)));
  const extra = Math.min(MAX_EXTRA, Math.max(0, Math.floor((input.room - high) / 4)));
  const at = (key: keyof Sizes) => from[key] + (to[key] - from[key]) * k;
  return {
    top: Math.floor(at('top')),
    name: Math.floor(at('name')),
    photo: Math.floor(at('photo')),
    lift: Math.floor(at('lift')),
    near: Math.floor(at('near')) + Math.floor(extra / 2),
    far: Math.floor(at('far')) + extra,
    end: Math.floor(at('end')),
    ratio: at('ratio'),
  };
}

/** počítač: výška okna nerozhoduje */
export const ROOMY_PROFILE = ROOMY;
/** telefon naležato: videa jsou vedle, rekordy se mají vejít nad spodní lištu */
export const LYING_PROFILE: Sizes = { ...TIGHT, near: 6, far: 10 };

/** natočené telefonem na výšku; přesný poměr se zná až po načtení náhledu */
export const PORTRAIT = 9 / 16;
const TILE_GAP = { min: 6, max: 16 };

/**
 * Náhledy ukazují celý záběr, takže šířku určuje výška. V řadě jich je tolik, aby vyšla od kraje ke kraji:
 * zbylé místo jde do mezer, a když by byly moc velké, přidá se další náhled a všechny se trochu zmenší.
 */
export function videoRow(width: number, height: number): { width: number; height: number; gap: number } {
  const tile = Math.floor(height * PORTRAIT);
  const fits = Math.max(1, Math.floor((width + TILE_GAP.min) / (tile + TILE_GAP.min)));
  const gap = fits > 1 ? Math.floor((width - fits * tile) / (fits - 1)) : Infinity;
  if (gap <= TILE_GAP.max) return { width: tile, height, gap };
  const more = Math.floor((width - fits * 8) / (fits + 1));
  return { width: more, height: Math.round(more / PORTRAIT), gap: 8 };
}
