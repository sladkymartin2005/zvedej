import { Platform, type ViewStyle } from 'react-native';

export interface Palette {
  bg: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  textMuted: string;
  primary: string;
  primaryStrong: string;
  primarySoft: string;
  /** hlavní červená pro text a ikony (v tmavém režimu světlejší, aby byla čitelná) */
  primaryText: string;
  onPrimary: string;
  /** červený akcent z české vlajky */
  accent: string;
  accentSoft: string;
  /** červená pro text (v tmavém režimu světlejší) */
  accentText: string;
  /** tmavší červená pro příjmení a Sinclair na profilu (v tmavém režimu světlejší) */
  nameText: string;
  /** modrá pro doplňky: ikony, odznaky, druhotná tlačítka (v tmavém režimu světlejší) */
  support: string;
  /** nadpisy h1–h3 (modré, v tmavém režimu jen lehce do modra) */
  title: string;
  /** modrá plocha pod bílým textem */
  supportFill: string;
  /** modrý obrys karet, seznamů a tabulek (vnitřní linky mají světlejší border) */
  outline: string;
  danger: string;
  success: string;
  /** zelená pro drobný text (na světlém pozadí tmavší odstín kvůli čitelnosti) */
  successText: string;
  /** oranžová pro „pozor“ (nízká připravenost, střední úroveň); bílý text na ní má kontrast 4,6 : 1 */
  warning: string;
  /** Sinclair v historii závodů a jeho křivka v grafu (odstín vybral majitel) */
  sinclair: string;
  like: string;
  tabBar: string;
  /** přepínač sekcí (iOS styl): podklad, vybraná dlaždice a její text */
  segmentTrack: string;
  segmentThumb: string;
  segmentOn: string;
  overlay: string;
  /** barvy typů závodů */
  mcr: string;
  liga: string;
  other: string;
}

/** Barvy aplikace: modrá z loga ČSV (#003E71), tmavší červená (#A50F15), bílá */
export const FLAG = { blue: '#003E71', red: '#A50F15', white: '#FFFFFF' };

/** hlavní barva aplikace: tmavší červená (stejná jako načítací obrazovka) */
export const BRAND = '#A50F15';

/** Výzva: černá obrazovka přes celý displej a lišta na ní, v obou režimech stejná */
export const NIGHT = {
  bg: '#000000',
  surface: '#1C1C1E',
  line: '#2C2C2E',
  on: '#FFFFFF',
  off: 'rgba(255,255,255,0.62)',
  /** podklad, než se video načte */
  backdrop: '#233B59',
};

/** Zlatá: poháry, první místo a upozornění na tmavém podkladu */
export const GOLD = '#F1B100';

export const BLUE = {
  50: '#EEF3F9',
  100: '#DCE7F4',
  200: '#A9BFDC',
  300: '#6F93C3',
  400: '#3F6FAE',
  500: '#1A56A0',
  600: '#003E71',
  700: '#0B3260',
  800: '#082447',
  900: '#071B35',
  950: '#07142A',
};

/** Zlatá karta za splněný týdenní cíl: přechod zlaté (odlesk kreslí TiltCard) a barva písma na ní (stejná v obou režimech). */
export const GOLD_CARD = {
  colors: ['#C98F12', '#EDB330', '#FFDC78', '#F3BE3E', '#D49A18', '#E9B436'],
  locations: [0, 0.22, 0.44, 0.62, 0.84, 1],
  ink: '#00335C',
  /** tmavá linka spodní hrany */
  groove: '#784B00',
} as const;

export const lightPalette: Palette = {
  bg: '#FFFFFF',
  surface: '#F5F7FA',
  surfaceAlt: '#EEF3F9',
  border: '#B9CBE1',
  text: '#0B1B33',
  textMuted: '#52627A',
  primary: BRAND,
  primaryStrong: '#7F0A0F',
  primarySoft: '#E4ECF6',
  primaryText: BRAND,
  onPrimary: '#FFFFFF',
  accent: BRAND,
  accentSoft: '#F9DCDD',
  accentText: BRAND,
  nameText: BRAND,
  danger: '#A50F15',
  support: FLAG.blue,
  title: FLAG.blue,
  supportFill: FLAG.blue,
  outline: FLAG.blue,
  success: '#2E9E4F',
  successText: '#1F7A3A',
  warning: '#B35F00',
  sinclair: '#FFA000',
  like: FLAG.red,
  tabBar: '#FFFFFF',
  segmentTrack: '#EEF1F5',
  segmentThumb: '#FFFFFF',
  segmentOn: FLAG.blue,
  overlay: 'rgba(7,20,42,0.55)',
  mcr: BRAND,
  liga: FLAG.blue,
  other: '#5F6E84',
};

export const darkPalette: Palette = {
  // grafit s jemným modrým nádechem: plochy se od sebe liší světlostí, modrá zůstává jen pro akce a zvýraznění
  bg: '#0D1117',
  surface: '#171C25',
  surfaceAlt: '#1F2531',
  border: '#2C3E5A',
  text: '#F3F5F8',
  textMuted: '#A0AABB',
  // plochy s bílým textem (kontrast 5,1 : 1); text a ikony mají světlejší primaryText (8,3 : 1)
  primary: BRAND,
  primaryStrong: '#FFB3B3',
  primarySoft: '#1C2B43',
  primaryText: '#FF7A7E',
  onPrimary: '#FFFFFF',
  accent: BRAND,
  accentSoft: '#3A1517',
  accentText: '#FF7A7E',
  nameText: '#FF7A7E',
  danger: '#E5484D',
  support: '#8CB8EE',
  title: '#CFE0F6',
  supportFill: '#2F6EC0',
  outline: '#3F6699',
  success: '#3FB561',
  successText: '#4CC46E',
  warning: '#B35F00',
  sinclair: '#FFA000',
  like: '#FF7A7E',
  tabBar: '#121720',
  segmentTrack: '#1F2531',
  segmentThumb: '#38425A',
  segmentOn: '#FFFFFF',
  overlay: 'rgba(0,0,0,0.65)',
  mcr: BRAND,
  liga: '#2F6EC0',
  other: '#8B93A0',
};

/** Písmo Plus Jakarta Sans (zaoblené, dobře čitelné) pro nadpisy, čísla a tlačítka; běžné věty a odstavce mají systémové písmo */
export const FONTS = {
  black: 'PlusJakartaSans_800ExtraBold',
  bold: 'PlusJakartaSans_700Bold',
  semi: 'PlusJakartaSans_600SemiBold',
  medium: 'PlusJakartaSans_500Medium',
  /** velmi tenké, jen pro „By“ na načítací obrazovce */
  thin: 'PlusJakartaSans_200ExtraLight',
  /** písmo loga Zvedej (Kanit 800 skloněný) */
  logo: 'Kanit_800ExtraBold_Italic',
  /** hranatější písmo zlaté karty týdne */
  gold: 'Saira_700Bold',
};

/**
 * Systém zaoblení (Apple-like, „continuous corners“). Jediné místo, kde se mění poloměry v celé aplikaci.
 * xs – drobné štítky a odznaky · sm – čipy, malé ikony · md – tlačítka, pole, řádky
 * lg – karty a panely · xl – velké hero karty · sheet – modální okna, dialogy, spodní listy
 */
export const radius = { xs: 8, sm: 10, md: 14, lg: 20, xl: 24, sheet: 28, pill: 999 };

/** Hladký „squircle“ přechod rohu: iOS přes borderCurve, web přes CSS corner-shape (kde ho prohlížeč umí). */
const CORNER: ViewStyle =
  Platform.OS === 'web' ? ({ cornerShape: 'superellipse(1.5)' } as unknown as ViewStyle) : { borderCurve: 'continuous' };

/** Zaoblení s plynulým rohem: `...rounded(radius.lg)` */
export function rounded(r: number): ViewStyle {
  return { borderRadius: r, ...CORNER };
}

/** Vnořený prvek uvnitř zaobleného rodiče s odsazením `inset` – roh je soustředný s rodičem. */
export function concentric(outer: number, inset: number): number {
  return Math.max(outer - inset, radius.xs);
}

/** Obrázky a náhledy: poloměr úměrný velikosti (jako ikony iOS), v mezích xs–xl. */
export function radiusFor(size: number): number {
  return Math.round(Math.min(Math.max(size * 0.22, radius.xs), radius.xl));
}
export const space = (n: number) => n * 4;

/** Barvy kolečka s iniciálami místo fotky; bílé písmo je na všech dobře čitelné (kontrast aspoň 4,5). */
export const AVATAR_COLORS = {
  blue: '#003E71',
  red: '#A50F15',
  orange: '#B4500B',
  green: '#1F6B3B',
  teal: '#0B6E75',
  purple: '#5B2A86',
  pink: '#A8326B',
  gray: '#4A5568',
} as const;
