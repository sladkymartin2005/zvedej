import { Platform, useWindowDimensions } from 'react-native';

/** šířka okna, od které se web zobrazuje v rozložení pro počítač */
export const DESKTOP_MIN_WIDTH = 900;
/** šířka okna, od které se obsah dělí do dvou sloupců */
export const COLUMNS_MIN_WIDTH = 1160;
/** šířka postranního panelu s navigací na počítači */
export const SIDEBAR_WIDTH = 232;
/** maximální šířka obsahu běžné obrazovky na počítači */
export const CONTENT_MAX = 720;
/** maximální šířka obrazovky ve dvou sloupcích */
export const CONTENT_WIDE_MAX = 1080;

/**
 * Rozložení pro počítač: jen webová verze v širokém okně.
 * Na telefonu (nativní aplikace i web v mobilu) vždy false, takže se tam nic nemění.
 */
export function useIsDesktop() {
  const { width } = useWindowDimensions();
  return Platform.OS === 'web' && width >= DESKTOP_MIN_WIDTH;
}

/** Je okno dost široké na dva sloupce vedle sebe? (na telefonu vždy false) */
export function useColumns() {
  const { width } = useWindowDimensions();
  return Platform.OS === 'web' && width >= COLUMNS_MIN_WIDTH;
}

/** Šířka obsahu obrazovky `wide` (bez postranního panelu); na telefonu celé okno. */
export function useWideWidth() {
  const { width } = useWindowDimensions();
  const desktop = useIsDesktop();
  const columns = useColumns();
  return desktop ? Math.min(width - SIDEBAR_WIDTH, columns ? CONTENT_WIDE_MAX : CONTENT_MAX) : width;
}
