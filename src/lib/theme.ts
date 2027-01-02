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
  /** červená pro text a ikony chyb, bolesti a nepovedených pokusů (v tmavém režimu světlejší, ale ne růžová) */
  dangerText: string;
  /** podklad chybové hlášky */
  dangerSoft: string;
  /** modrá pro to, co je vybrané nebo zapnuté: čipy, přepínače, sloupce */
  picked: string;
  /** karta s dnešním tréninkem: obrys (v tmavém režimu splývá s kartou), podklad a linky mezi cviky */
  todayOutline: string;
  todaySurface: string;
  todayLine: string;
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

/** Barvy aplikace: tmavě modrá (#0E2148, odstín vybral majitel: č. 11 z návrhů), tmavší červená (#A50F15), bílá */
export const FLAG = { blue: '#0E2148', red: '#A50F15', white: '#FFFFFF' };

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
  600: '#0E2148',
  700: '#0B1B3C',
  800: '#091632',
  900: '#071228',
  950: '#060E1F',
};

/** Zlatá karta za splněný týdenní cíl: přechod zlaté (odlesk kreslí TiltCard) a barva písma na ní (stejná v obou režimech). */
export const GOLD_CARD = {
  colors: ['#C98F12', '#EDB330', '#FFDC78', '#F3BE3E', '#D49A18', '#E9B436'],
  locations: [0, 0.22, 0.44, 0.62, 0.84, 1],
  ink: '#0E2148',
  /** tmavá linka spodní hrany */
  groove: '#784B00',
} as const;

export const lightPalette: Palette = {
  bg: '#FFFFFF',
  surface: '#F5F7FA',
  surfaceAlt: '#EEF3F9',
  border: '#B9CBE1',
  text: '#0E2148',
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
  dangerText: BRAND,
  dangerSoft: '#F9DCDD',
  picked: FLAG.blue,
  todayOutline: FLAG.blue,
  todaySurface: '#FFFFFF',
  todayLine: FLAG.blue,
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
  // Modrá je jen na tom, na co se klepe (a na odznacích), všechno ostatní je bílé a šedé. Červená hlavní barva tu není:
  // tmavá na černé zanikala a zesvětlená byla růžová. Zůstala jen u chyb, bolesti a nepovedených pokusů.
  bg: '#0B0F15',
  surface: '#171D26',
  surfaceAlt: '#222A36',
  border: '#2C3543',
  text: '#F4F7FB',
  textMuted: '#A9B4C3',
  // bílý text na modré má kontrast 4,6 : 1, světlejší modrá pro text na kartě 8,2 : 1
  primary: '#2B74D6',
  primaryStrong: '#BBD6F7',
  primarySoft: '#222A36',
  primaryText: '#7DB8FF',
  onPrimary: '#FFFFFF',
  accent: '#2B74D6',
  accentSoft: '#1C2F4A',
  accentText: '#7DB8FF',
  nameText: '#FFFFFF',
  danger: '#D9332A',
  dangerText: '#FF6352',
  dangerSoft: '#3A1A17',
  picked: '#2B74D6',
  todayOutline: '#171D26',
  todaySurface: '#171D26',
  todayLine: '#3A4555',
  support: '#FFFFFF',
  title: '#F4F7FB',
  supportFill: '#222A36',
  outline: '#171D26',
  success: '#3FB561',
  successText: '#4CC46E',
  warning: '#B35F00',
  sinclair: '#FFA000',
  like: '#FF4A3D',
  tabBar: '#171D26',
  segmentTrack: '#171D26',
  segmentThumb: '#3A4555',
  segmentOn: '#FFFFFF',
  overlay: 'rgba(0,0,0,0.65)',
  mcr: '#2B74D6',
  liga: '#3A4555',
  other: '#5F6E84',
};

/**
 * Celá aplikace má jedno písmo, Kanit: rovné v textu, skloněné 800 (písmo loga) ve velkých nadpisech a kilech.
 * Tučnost se volí rodinou odsud, ne přes `fontWeight`: každý řez je samostatný soubor a prohlížeč by ho jen uměle ztučnil.
 */
export const FONTS = {
  regular: 'Kanit_400Regular',
  semi: 'Kanit_500Medium',
  bold: 'Kanit_600SemiBold',
  /** jméno na profilu a čísla pod ním, číslo na medaili */
  name: 'PlusJakartaSans_800ExtraBold',
  /** velmi tenké, jen pro „By“ na načítací obrazovce */
  thin: 'PlusJakartaSans_200ExtraLight',
  /** písmo loga Zvedej (Kanit 800 skloněný), i názvy a kila na kartě dnešního tréninku */
  logo: 'Kanit_800ExtraBold_Italic',
  /** hranatější písmo zlaté karty týdne */
  gold: 'Saira_700Bold',
  /** běžící čas: Kanit nemá stejně široké číslice, takže by při odpočtu poskakoval */
  timer: 'Saira_700Bold',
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
  blue: '#0E2148',
  red: '#A50F15',
  orange: '#B4500B',
  green: '#1F6B3B',
  teal: '#0B6E75',
  purple: '#5B2A86',
  pink: '#A8326B',
  gray: '#4A5568',
} as const;
