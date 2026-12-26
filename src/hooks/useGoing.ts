import { useEffect } from 'react';
import { isGoing, markGoing, refreshGoing } from '../lib/countdown';
import { toast } from '../lib/dialog';
import type { FeedItem } from '../lib/types';
import { useAuth } from '../providers/AuthProvider';
import { useSettings } from '../providers/SettingsProvider';
import { useTraining } from '../providers/TrainingProvider';
import { useEnablePush } from './useEnablePush';

/** Závody se zapnutým odpočtem. */
export function useGoing() {
  const { t } = useSettings();
  const { session } = useAuth();
  const { data, saveGoing } = useTraining();
  const enablePush = useEnablePush();
  return {
    isGoing: (id: string) => isGoing(data.goingMeets, id),
    toggle: async (event: FeedItem) => {
      const going = !isGoing(data.goingMeets, event.id);
      saveGoing((list) => markGoing(list, event, going));
      if (!going) return;
      // host nemá účet, na který by server upozornění poslal
      const guest = !session || session.isAnonymous;
      const allowed = !guest && (await enablePush());
      toast(t(guest ? 'going.addedGuest' : allowed ? 'going.added' : 'going.addedNoPush'));
    },
  };
}

/** Když svaz označený závod přesune, posune se s ním i odpočet a upozornění. */
export function useGoingRefresh(feed: { items: FeedItem[]; stale: boolean }) {
  const { data, saveGoing } = useTraining();
  const { items, stale } = feed;
  const list = data.goingMeets;
  useEffect(() => {
    if (!stale && items.length && refreshGoing(list, items) !== list) saveGoing((l) => refreshGoing(l, items) ?? []);
  }, [items, stale, list, saveGoing]);
}
