import { useEffect, useRef } from 'react';
import { Platform, type View } from 'react-native';

/**
 * Řádek, který se rozbalí na místě: obsah nesmí zůstat schovaný pod spodní lištou, seznam se proto posune.
 * Posouvá se jen svisle (scrollIntoView hne i stránkou do strany). Vrácený ref patří na obal řádku s obsahem.
 */
export function useRevealOpen(open: boolean) {
  const box = useRef<React.ComponentRef<typeof View>>(null);
  useEffect(() => {
    if (!open || Platform.OS !== 'web') return;
    const node = box.current as unknown as HTMLElement | null;
    let list = node?.parentElement;
    while (list && !/auto|scroll/.test(getComputedStyle(list).overflowY)) list = list.parentElement;
    if (!node || !list) return;
    const rect = node.getBoundingClientRect();
    const view = list.getBoundingClientRect();
    const hidden = rect.bottom - (Math.min(view.bottom, window.innerHeight) - 110);
    const by = Math.min(hidden, rect.top - view.top);
    if (by > 0) list.scrollBy({ top: by, behavior: 'smooth' });
  }, [open]);
  return box;
}
