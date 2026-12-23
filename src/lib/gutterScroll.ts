import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

const scrolls = (el: Element) => {
  if (el.scrollHeight <= el.clientHeight + 1) return false;
  const o = getComputedStyle(el).overflowY;
  return o === 'auto' || o === 'scroll';
};

/**
 * Počítač: obsah je ve sloupci uprostřed, takže by kolečko myši nad prázdným místem vedle něj nic nedělalo.
 * Vrátí ref pro obal obrazovky, který takové posunutí předá hlavnímu seznamu na obrazovce.
 */
export function useGutterScroll(enabled: boolean) {
  const [node, setNode] = useState<HTMLElement | null>(null);
  useEffect(() => {
    if (Platform.OS !== 'web' || !enabled || !node) return;
    const onWheel = (e: WheelEvent) => {
      if (e.defaultPrevented || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      // nad posuvným obsahem se o posun postará prohlížeč
      for (let el = e.target as Element | null; el && el !== node; el = el.parentElement) if (scrolls(el)) return;
      let main: Element | null = null;
      let size = 0;
      node.querySelectorAll('div').forEach((el) => {
        const area = el.clientWidth * el.clientHeight;
        if (area > size && scrolls(el)) {
          main = el;
          size = area;
        }
      });
      if (!main) return;
      e.preventDefault();
      const el = main as HTMLElement;
      // otočený seznam (chat) má posun obráceně
      const flipped = new DOMMatrix(getComputedStyle(el).transform).d < 0;
      const step = e.deltaMode === 1 ? 16 : 1;
      el.scrollTop += (flipped ? -1 : 1) * e.deltaY * step;
    };
    node.addEventListener('wheel', onWheel, { passive: false });
    return () => node.removeEventListener('wheel', onWheel);
  }, [node, enabled]);
  return setNode as unknown as (n: unknown) => void;
}
