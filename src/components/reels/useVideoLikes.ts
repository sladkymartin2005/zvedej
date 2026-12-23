import { useCallback, useState } from 'react';
import { useRequireAccount } from '../../hooks/useRequireAccount';
import { api } from '../../lib/api';
import { createLikeQueue } from '../../lib/challenge';
import { toast } from '../../lib/dialog';
import { errorText } from '../../lib/errors';
import type { ChallengeVideo } from '../../lib/types';
import { useSettings } from '../../providers/SettingsProvider';

type SetVideos = React.Dispatch<React.SetStateAction<ChallengeVideo[] | null>>;

const withLike = (v: ChallengeVideo, liked: boolean) =>
  v.likedByMe === liked ? v : { ...v, likedByMe: liked, likesCount: Math.max(0, v.likesCount + (liked ? 1 : -1)) };

/** Srdíčko se přepne hned, na server jde na pozadí; když se to nepovede, vrátí se a řekne proč. */
export function useVideoLikes(setVideos: SetVideos) {
  const { t } = useSettings();
  const needAccount = useRequireAccount();
  const [send] = useState(() => createLikeQueue((id, liked) => api.setLike(id, liked)));

  return useCallback(
    async (v: ChallengeVideo, liked: boolean) => {
      if (!(await needAccount())) return;
      const set = (on: boolean) => setVideos((l) => (l ?? []).map((x) => (x.id === v.id ? withLike(x, on) : x)));
      set(liked);
      const r = await send(v.id, liked);
      if (r.ok) return;
      set(r.state);
      toast(errorText(r.error, t));
    },
    [needAccount, send, setVideos, t],
  );
}
