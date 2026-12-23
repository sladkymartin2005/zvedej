import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { useBottomInset, useTopInset } from '../lib/insets';
import { useIsDesktop } from '../lib/layout';
import { ReelsPager } from '../components/reels/ReelsPager';
import { IconButton, Loading } from '../components/ui';
import { api } from '../lib/api';
import type { ChallengeVideo } from '../lib/types';
import { useAuth } from '../providers/AuthProvider';
import { useRequireAccount } from '../hooks/useRequireAccount';
import { useSettings } from '../providers/SettingsProvider';

/** Videa jednoho uživatele ve formátu reels (otevřené z profilu). */
export default function VideosScreen() {
  const needAccount = useRequireAccount();
  const { user, index } = useLocalSearchParams<{ user: string; index?: string }>();
  const { session } = useAuth();
  const bottomInset = useBottomInset();
  const topInset = useTopInset();
  const [videos, setVideos] = useState<ChallengeVideo[] | null>(null);
  const [focused, setFocused] = useState(true);
  const desktop = useIsDesktop();
  const { colors } = useSettings();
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
        if (current) setVideos(list);
      })
      .catch(() => {
        if (current) setVideos([]);
      });
    return () => {
      current = false;
    };
  }, [user]);

  return (
    <View style={{ flex: 1, backgroundColor: desktop ? colors.bg : '#233B59', alignItems: desktop ? 'center' : undefined }}>
      {/* na počítači videa ve sloupci na výšku uprostřed */}
      <View style={desktop ? { flex: 1, width: Math.max(360, Math.round((height * 9) / 16)) } : { flex: 1 }}>
        {videos === null ? (
          <Loading />
        ) : (
          <ReelsPager
            videos={videos}
            focused={focused}
            myUserId={session?.userId ?? null}
            initialIndex={Number(index ?? 0)}
            bottomInset={bottomInset}
            onLike={async (v, liked) => {
              if (!(await needAccount())) return;
              setVideos((l) =>
                (l ?? []).map((x) =>
                  x.id === v.id ? { ...x, likedByMe: liked, likesCount: x.likesCount + (liked ? 1 : -1) } : x,
                ),
              );
              await api.setLike(v.id, liked).catch(() => setVideos((l) => (l ?? []).map((x) => (x.id === v.id ? v : x))));
            }}
          />
        )}
      </View>
      <IconButton
        name="chevron-back"
        color="#FFF"
        size={30}
        onPress={() => router.back()}
        style={{ position: 'absolute', top: topInset + 8, left: 10 }}
      />
    </View>
  );
}
