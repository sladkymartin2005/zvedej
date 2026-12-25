import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { useBottomInset, useTopInset } from '../lib/insets';
import { useIsDesktop } from '../lib/layout';
import { ReelLoading } from '../components/reels/ReelsLoading';
import { ReelsPager } from '../components/reels/ReelsPager';
import { useVideoLikes } from '../components/reels/useVideoLikes';
import { VideoMenu } from '../components/reels/VideoMenu';
import { Button, IconButton, T } from '../components/ui';
import { api } from '../lib/api';
import { errorText } from '../lib/errors';
import type { ChallengeVideo } from '../lib/types';
import { useAuth } from '../providers/AuthProvider';
import { useSettings } from '../providers/SettingsProvider';
import { FLAG, NIGHT } from '../lib/theme';

/** Videa jednoho uživatele ve formátu reels (otevřené z profilu). */
export default function VideosScreen() {
  const { user, index } = useLocalSearchParams<{ user: string; index?: string }>();
  const { session } = useAuth();
  const bottomInset = useBottomInset();
  const topInset = useTopInset();
  const [videos, setVideos] = useState<ChallengeVideo[] | null>(null);
  const [focused, setFocused] = useState(true);
  const desktop = useIsDesktop();
  const { colors, t } = useSettings();
  const [more, setMore] = useState<ChallengeVideo | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const onLike = useVideoLikes(setVideos);
  const { height } = useWindowDimensions();

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );

  useEffect(() => {
    let current = true;
    api
      .listUserVideos(user, 'deferred')
      .then((list) => {
        if (!current) return;
        setFailed(null);
        setVideos(list);
      })
      .catch((e) => {
        if (current) setFailed(errorText(e, t, 'common.netError'));
      });
    return () => {
      current = false;
    };
  }, [user, attempt, t]);

  return (
    <View style={{ flex: 1, backgroundColor: desktop ? colors.bg : NIGHT.backdrop, alignItems: desktop ? 'center' : undefined }}>
      {/* na počítači videa ve sloupci na výšku uprostřed */}
      <View style={desktop ? { flex: 1, width: Math.max(360, Math.round((height * 9) / 16)) } : { flex: 1 }}>
        {videos === null && !failed ? (
          <ReelLoading bottomInset={bottomInset} />
        ) : !videos?.length ? (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 }}>
            <T color={desktop ? undefined : FLAG.white} style={{ textAlign: 'center' }}>
              {failed ?? t('ch.noUserVideos')}
            </T>
            {failed && <Button icon="refresh" title={t('common.retry')} onPress={() => setAttempt((n) => n + 1)} />}
          </View>
        ) : (
          <ReelsPager
            videos={videos}
            focused={focused}
            myUserId={session?.userId ?? null}
            initialIndex={Number(index ?? 0)}
            bottomInset={bottomInset}
            onLike={onLike}
            onMore={setMore}
          />
        )}
      </View>
      <VideoMenu
        video={more}
        onClose={() => setMore(null)}
        onChanged={(id) => {
          const left = (videos ?? []).filter((x) => x.id !== id);
          setVideos(left);
          if (!left.length) router.back();
        }}
        onCaption={(id, caption) => setVideos((l) => (l ?? []).map((x) => (x.id === id ? { ...x, caption } : x)))}
      />
      <IconButton
        name="chevron-back"
        label={t('common.back')}
        color={desktop ? colors.text : FLAG.white}
        size={30}
        onPress={() => router.back()}
        style={{ position: 'absolute', top: topInset + 8, left: 10 }}
      />
    </View>
  );
}
