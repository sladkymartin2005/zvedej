import { useEffect, useRef } from 'react';
import { profilePrs } from '../lib/meets';
import { useAuth } from '../providers/AuthProvider';
import { useTraining } from '../providers/TrainingProvider';

/** Drží osobáky v profilu podle závodů – i u závodů zapsaných dřív, bez signálu nebo na jiném zařízení. */
export function MeetPrBridge() {
  const { session, profile, saveProfile } = useAuth();
  const { ready, data, setPrOrigin } = useTraining();
  const busy = useRef(false);

  useEffect(() => {
    if (!ready || !profile || profile.id !== session?.userId || busy.current) return;
    const { patch, origin } = profilePrs(profile, data.meets ?? [], data.prOrigin);
    if (!Object.keys(patch).length) return;
    busy.current = true;
    // původ napřed: když se uložení profilu nepovede, příště se dopočítá znovu
    if (JSON.stringify(origin) !== JSON.stringify(data.prOrigin)) setPrOrigin(origin);
    saveProfile(patch)
      .catch(() => {})
      .finally(() => {
        busy.current = false;
      });
  }, [ready, profile, session?.userId, data.meets, data.prOrigin, saveProfile, setPrOrigin]);
  return null;
}
