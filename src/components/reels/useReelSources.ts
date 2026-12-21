import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../../lib/api';
import type { ChallengeVideo } from '../../lib/types';
import { GROUP_SIZE, reelRefs } from './reelWindow';

export function useReelSources(videos: ChallengeVideo[], active: number, focused: boolean) {
  const group = Math.floor(active / GROUP_SIZE);
  const refs = useMemo(() => reelRefs(videos, group), [videos, group]);
  const [signed, setSigned] = useState<Record<string, string>>({});
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const resolve = api.resolveVideoRefs;
    if (!focused || !refs.length || !resolve) return;
    let current = true;
    // Rychlé přejetí několika skupin nemusí spustit požadavek na každou z nich.
    const timer = setTimeout(() => {
      resolve(refs).then((urls) => {
        if (current) setSigned(urls);
      });
    }, group === 0 ? 0 : 50);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [refs, focused, group, attempt]);

  const retry = useCallback(() => {
    setSigned({});
    setAttempt((n) => n + 1);
  }, []);

  return { signed, retry };
}
