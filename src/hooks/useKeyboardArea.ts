import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

/**
 * Web: viditelná plocha nad otevřenou klávesnicí, jinak null.
 * iPhone při psaní stránku nezmenší, jen ji celou vysune nahoru a hlavička zmizí – obrazovka se podle toho srovná sama.
 */
export function useKeyboardArea() {
  const [area, setArea] = useState<{ height: number; top: number } | null>(null);
  useEffect(() => {
    const vv = Platform.OS === 'web' ? window.visualViewport : null;
    if (!vv) return;
    const update = () => {
      const a = document.activeElement;
      const typing = a?.tagName === 'INPUT' || a?.tagName === 'TEXTAREA';
      const full = document.getElementById('root')?.clientHeight ?? window.innerHeight;
      // menší rozdíl než klávesnice (lišta prohlížeče) se neřeší, přiblížená stránka také ne
      if (!typing || vv.scale > 1.05 || full - vv.height < 120) return setArea(null);
      const height = Math.round(vv.height);
      const top = Math.max(0, Math.round(vv.offsetTop));
      setArea((p) => (p?.height === height && p.top === top ? p : { height, top }));
    };
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    const later = () => setTimeout(update, 60);
    document.addEventListener('focusin', later);
    document.addEventListener('focusout', later);
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
      document.removeEventListener('focusin', later);
      document.removeEventListener('focusout', later);
    };
  }, []);
  return area;
}
