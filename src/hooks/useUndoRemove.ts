import { useEffect, useRef } from 'react';
import { undoToast } from '../lib/dialog';
import { useSettings } from '../providers/SettingsProvider';

/** Smazání položky seznamu hned, s možností vrátit ji na původní místo. */
export function useUndoRemove<T extends { id: string }>(items: T[], onChange: (items: T[]) => void) {
  const { t } = useSettings();
  // vrací se do aktuálního seznamu, ne do toho z chvíle smazání
  const latest = useRef({ items, onChange });
  useEffect(() => {
    latest.current = { items, onChange };
  });
  return (id: string, name: string) => {
    const at = items.findIndex((x) => x.id === id);
    if (at < 0) return;
    const removed = items[at];
    onChange(items.filter((x) => x.id !== id));
    undoToast(t('undo.item', { name }), t('common.undo'), () => {
      const now = latest.current;
      if (now.items.some((x) => x.id === id)) return;
      now.onChange([...now.items.slice(0, at), removed, ...now.items.slice(at)]);
    });
  };
}
