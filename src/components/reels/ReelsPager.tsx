import { Ionicons } from '@expo/vector-icons';
import { useEvent } from 'expo';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useVideoPlayer, VideoView, type VideoPlayer } from 'expo-video';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, AppState, FlatList, Platform, Pressable, StyleSheet, View, type ListViewToken } from 'react-native';
import { clubName } from '../../lib/clubs';
import { toast } from '../../lib/dialog';
import { currentMonthKey } from '../../lib/date';
import { easedGradient } from '../../lib/gradient';
import type { ChallengeVideo } from '../../lib/types';
import { useSettings } from '../../providers/SettingsProvider';
import { plural } from '../../lib/i18n';
import { Avatar, SwapIcon, T } from '../ui';
import { radius } from '../../lib/theme';
import { playWebReel } from './webPlayback';
import { coverSize, reelMode, reelUrl } from './reelWindow';
import { useReelSources } from './useReelSources';
import { pressed } from '../../lib/a11y';

type Size = { width: number; height: number };
const BACKDROP = ['#344F70', '#526780', '#233B59'] as const;
// Při rychlém přejetí přes více položek nezakládáme přehrávač pro každou z nich.
const VIEWABILITY = { itemVisiblePercentThreshold: 60, minimumViewTime: 80 };

export interface ReelsPagerProps {
  videos: ChallengeVideo[];
  myUserId: string | null;
  initialIndex?: number;
  showRank?: boolean;
  onLike: (v: ChallengeVideo, liked: boolean) => void;
  onMore?: (v: ChallengeVideo) => void;
  /** odsazení obsahu shora (překryvná hlavička) */
  topInset?: number;
  bottomInset?: number;
  focused?: boolean;
  /** uživatel začal táhnout prstem (např. pro schování hlavičky) */
  onSwipeStart?: () => void;
  /** změnilo se právě přehrávané video */
  onIndexChange?: (index: number) => void;
}

export function ReelsPager({
  videos,
  myUserId,
  initialIndex = 0,
  showRank,
  onLike,
  onMore,
  topInset = 0,
  bottomInset = 0,
  focused = true,
  onSwipeStart,
  onIndexChange,
}: ReelsPagerProps) {
  const [box, setBox] = useState({ width: 0, height: 0 });
  const h = box.height;
  const last = Math.max(0, videos.length - 1);
  const start = Number.isInteger(initialIndex) ? Math.min(last, Math.max(0, initialIndex)) : 0;
  const [index, setActive] = useState(start);
  const active = Math.min(index, last);
  const [foreground, setForeground] = useState(AppState.currentState !== 'background');
  const visible = focused && foreground;
  const { signed, retry } = useReelSources(videos, active, visible);
  const { settings } = useSettings();
  // zvuk zapnutý/vypnutý pro celé procházení (výchozí podle nastavení)
  const [soundOn, setSoundOn] = useState(!settings.muted);
  useEffect(() => {
    onIndexChange?.(active);
  }, [active, onIndexChange]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => setForeground(state === 'active'));
    return () => sub.remove();
  }, []);

  // FlatList vyžaduje stabilní referenci callbacku
  const onViewable = useCallback(({ viewableItems }: { viewableItems: ListViewToken[] }) => {
    const first = viewableItems.find((v) => v.isViewable);
    if (first?.index !== undefined && first.index !== null) setActive(first.index);
  }, []);

  // Při swipu není potřeba znovu řadit celý seznam pro každou viditelnou položku.
  const ranks = useMemo(() => {
    if (!showRank) return null;
    const sorted = [...videos].sort((a, b) => b.likesCount - a.likesCount || a.createdAt.localeCompare(b.createdAt));
    return new Map(sorted.map((v, i) => [v.id, i + 1]));
  }, [showRank, videos]);

  return (
    <View
      style={{ flex: 1, backgroundColor: BACKDROP[0] }}
      onLayout={({ nativeEvent: { layout: { width, height } } }) => {
        setBox((prev) => prev.width === width && prev.height === height ? prev : { width, height });
      }}
    >
      {h > 0 && box.width > 0 && (
        <FlatList
          data={videos}
          keyExtractor={(v) => v.id}
          pagingEnabled
          snapToInterval={h}
          decelerationRate="fast"
          showsVerticalScrollIndicator={false}
          initialScrollIndex={start}
          getItemLayout={(_, i) => ({ length: h, offset: h * i, index: i })}
          onViewableItemsChanged={onViewable}
          onScrollBeginDrag={onSwipeStart}
          // Na webu (PWA) onScrollBeginDrag nechodí: jakýkoli posun od aktuálního videa = swipe.
          onScroll={onSwipeStart ? (e) => Math.abs(e.nativeEvent.contentOffset.y - active * h) > 8 && onSwipeStart() : undefined}
          scrollEventThrottle={32}
          viewabilityConfig={VIEWABILITY}
          windowSize={3}
          initialNumToRender={2}
          maxToRenderPerBatch={2}
          removeClippedSubviews={Platform.OS === 'android'}
          extraData={soundOn}
          renderItem={({ item, index: i }) => {
            const mode = reelMode(i, active, visible);
            // FlatList může ponechat první položky připojené i na konci dlouhého seznamu.
            if (mode === 'empty') return <View style={{ height: h }} />;
            return (
              <ReelItem
                video={item}
                uri={reelUrl(item.videoUrl, signed)}
                thumbnail={reelUrl(item.thumbnailUrl, signed)}
                box={box}
                active={mode === 'play'}
                retry={retry}
                mine={item.userId === myUserId}
                rank={ranks?.get(item.id) ?? null}
                onLike={onLike}
                onMore={onMore}
                topInset={topInset}
                bottomInset={bottomInset}
                soundOn={soundOn}
                onSoundOn={setSoundOn}
              />
            );
          }}
        />
      )}
    </View>
  );
}

function ReelItem({
  video,
  uri,
  thumbnail,
  box,
  active,
  retry,
  mine,
  rank,
  onLike,
  onMore,
  topInset,
  bottomInset,
  soundOn,
  onSoundOn,
}: {
  video: ChallengeVideo;
  uri: string | undefined;
  thumbnail: string | undefined;
  box: Size;
  active: boolean;
  retry: () => void;
  mine: boolean;
  rank: number | null;
  onLike: (v: ChallengeVideo, liked: boolean) => void;
  onMore?: (v: ChallengeVideo) => void;
  topInset: number;
  bottomInset: number;
  soundOn: boolean;
  onSoundOn: (on: boolean) => void;
}) {
  const { t, colors, tap, settings } = useSettings();
  const [muted, setMuted] = useState(!soundOn);
  const toggleSound = useRef<(() => void) | null>(null);
  const [heart] = useState(() => new Animated.Value(0));
  const lastTap = useRef(0);
  const pauseTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    return () => {
      clearTimeout(pauseTimer.current);
      lastTap.current = 0;
    };
  }, [active]);
  // bez automatického přehrávání čeká video na klepnutí
  const startPaused = settings.autoplay === false;
  const [paused, setPaused] = useState(startPaused);
  const [wasActive, setWasActive] = useState(active);
  // chyba přehrávače: jednou se potichu zkusí nová adresa (stará mohla vypršet), pak se řekne
  const renewed = useRef(false);
  const [broken, setBroken] = useState(false);
  const onError = useCallback(() => {
    if (renewed.current) return setBroken(true);
    renewed.current = true;
    retry();
  }, [retry]);
  const tryAgain = () => {
    renewed.current = false;
    setBroken(false);
    retry();
  };
  const canLike = !mine && video.month === currentMonthKey();

  // po odscrollování se pauza zruší, aby se video příště přehrálo
  if (wasActive !== active) {
    setWasActive(active);
    if (!active) {
      setPaused(startPaused);
      setBroken(false);
    }
  }

  // Vlastní video (a videa minulých měsíců) lajknout nejde – řekneme proč, ať to nepůsobí rozbitě.
  const likeBlocked = () => toast(t(mine ? 'ch.ownLike' : 'ch.likeClosed'));
  const like = (value: boolean) => {
    if (!canLike) return likeBlocked();
    tap(value ? 'medium' : 'light');
    onLike(video, value);
  };

  const onPress = () => {
    const now = Date.now();
    if (now - lastTap.current < 280) {
      lastTap.current = 0;
      if (!canLike) likeBlocked();
      else {
        if (!video.likedByMe) like(true);
        heart.setValue(0);
        Animated.sequence([
          Animated.spring(heart, { toValue: 1, useNativeDriver: true, friction: 4 }),
          Animated.timing(heart, { toValue: 0, duration: 250, delay: 350, useNativeDriver: true }),
        ]).start();
      }
    } else {
      lastTap.current = now;
      pauseTimer.current = setTimeout(() => {
        if (lastTap.current === now) setPaused((p) => !p);
      }, 290);
    }
  };

  const name = `${video.author.firstName} ${video.author.lastName}`.trim();
  const club = clubName(video.author.clubId);

  return (
    <View style={{ height: box.height, overflow: 'hidden', backgroundColor: BACKDROP[0] }}>
      {/* náhled i video vyplní celou plochu (bez pruhů po stranách), než se video načte, je vidět náhled */}
      <LinearGradient colors={BACKDROP} style={StyleSheet.absoluteFill} pointerEvents="none" />
      {!!thumbnail && (
        <>
          <Image source={{ uri: thumbnail }} style={StyleSheet.absoluteFill} contentFit="cover" />
        </>
      )}
      {active && !!uri && !broken && (
        <ReelVideo
          key={uri}
          uri={uri}
          box={box}
          playing={!paused}
          soundOn={soundOn}
          onSoundOn={onSoundOn}
          onMuted={setMuted}
          toggleRef={toggleSound}
          onError={onError}
        />
      )}
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={t('ch.playPause')}
      />
      {active && uri === undefined && (
        <View pointerEvents="none" style={styles.center}>
          <ActivityIndicator color="#FFF" />
        </View>
      )}
      {active && (uri === '' || broken) && (
        <Pressable
          style={[styles.center, styles.failed]}
          onPress={tryAgain}
          accessibilityRole="button"
          accessibilityLabel={`${t('ch.playFailed')}. ${t('common.retry')}`}
        >
          <Ionicons name="refresh" size={40} color="#FFF" />
          <T color="#FFF">{t('ch.playFailed')}</T>
          <T color="#FFF" style={{ fontWeight: '800' }}>
            {t('common.retry')}
          </T>
        </Pressable>
      )}

      {paused && !broken && uri !== '' && (
        <View pointerEvents="none" style={styles.center}>
          <Ionicons name="play" size={72} color="rgba(255,255,255,0.85)" />
        </View>
      )}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.center,
          { opacity: heart, transform: [{ scale: heart.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1.1] }) }] },
        ]}
      >
        <Ionicons name="heart" size={120} color="#FFFFFF" />
      </Animated.View>

      <LinearGradient
        pointerEvents="none"
        {...SHADE}
        style={[styles.bottomShade, { height: 260 + bottomInset }]}
      />

      {rank !== null && rank <= 3 && (
        <View style={[styles.rank, { top: topInset + 8, backgroundColor: rank === 1 ? '#F2C230' : 'rgba(255,255,255,0.9)' }]}>
          <Ionicons name="trophy" size={14} color="#7F0A0F" />
          <T v="small" color="#0B1B33" style={{ fontWeight: '800' }}>
            #{rank}
          </T>
        </View>
      )}

      {/* pravý sloupec */}
      <View style={[styles.side, { bottom: bottomInset + 24 }]}>
        {active && !!uri && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t(muted ? 'ch.soundOn' : 'ch.soundOff')}
            onPress={() => toggleSound.current?.()}
            style={styles.sideButton}
          >
            <Ionicons name={muted ? 'volume-mute-outline' : 'volume-medium-outline'} size={24} color="rgba(255,255,255,0.9)" />
          </Pressable>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${t(video.likedByMe ? 'ch.unlike' : 'ch.like')}, ${plural(settings.lang, 'like', video.likesCount)}`}
          {...pressed(video.likedByMe)}
          onPress={() => like(!video.likedByMe)}
          style={[styles.sideButton, { opacity: canLike ? 1 : 0.7 }]}
        >
          <SwapIcon name={video.likedByMe ? 'heart' : 'heart-outline'} size={36} color={video.likedByMe ? colors.like : '#FFF'} />
          <T v="small" color="#FFF" style={{ fontWeight: '800' }}>
            {video.likesCount}
          </T>
        </Pressable>
        {onMore && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('ch.more')}
            onPress={() => onMore(video)}
            style={styles.sideButton}
          >
            <Ionicons name="ellipsis-horizontal" size={28} color="#FFF" />
          </Pressable>
        )}
      </View>

      {/* autor a popisek */}
      <View style={[styles.meta, { bottom: bottomInset + 20 }]}>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={name}
          onPress={() => router.push(`/user/${video.author.id}`)}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}
        >
          <Avatar uri={video.author.avatarUrl} name={name} size={38} />
          <View style={{ flexShrink: 1 }}>
            <T v="h3" color="#FFF" numberOfLines={1}>
              {name}
            </T>
            {club && (
              <T v="caption" color="rgba(255,255,255,0.85)" numberOfLines={1}>
                {club}
              </T>
            )}
          </View>
        </Pressable>
        {video.caption && (
          <T color="#FFF" numberOfLines={3}>
            {video.caption}
          </T>
        )}
      </View>
    </View>
  );
}

function ReelVideo({
  uri,
  box,
  playing,
  soundOn,
  onSoundOn,
  onMuted,
  toggleRef,
  onError,
}: {
  uri: string;
  box: Size;
  playing: boolean;
  soundOn: boolean;
  onSoundOn: (on: boolean) => void;
  onMuted: (muted: boolean) => void;
  toggleRef: React.MutableRefObject<(() => void) | null>;
  onError: () => void;
}) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
    p.muted = !soundOn;
  });
  const { status } = useEvent(player, 'statusChange', { status: player.status });
  useEffect(() => {
    if (status === 'error') onError();
  }, [status, onError]);
  const view = useRef<VideoView>(null);
  const [size, setSize] = useState<Size | null>(null);
  const measureVideo = useCallback(() => {
    const el = Platform.OS === 'web' ? webVideo(view.current) : null;
    const dimensions = Platform.OS === 'web'
      ? { width: el?.videoWidth, height: el?.videoHeight }
      : player.videoTrack?.size;
    if (!dimensions?.width || !dimensions.height) return;
    const { width, height } = dimensions;
    setSize((prev) => prev?.width === width && prev.height === height ? prev : { width, height });
  }, [player]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const el = webVideo(view.current);
    if (!el) return;
    el.preload = 'auto';
    el.addEventListener('loadedmetadata', measureVideo);
    el.addEventListener('resize', measureVideo);
    return () => {
      el.removeEventListener('loadedmetadata', measureVideo);
      el.removeEventListener('resize', measureVideo);
      // Expo na webu jen odpojí prvek od přehrávače. Zastavíme i stahování z R2.
      el.pause();
      if (!el.isConnected) {
        el.removeAttribute('src');
        el.load();
      }
    };
  }, [measureVideo]);

  // tlačítko reproduktoru: musí proběhnout přímo v obsluze klepnutí, jinak iPhone zvuk nepustí
  useEffect(() => {
    toggleRef.current = () => {
      const el = Platform.OS === 'web' ? webVideo(view.current) : null;
      const next = !(el ? el.muted : player.muted);
      applyMuted(player, el, next);
      onMuted(next);
      onSoundOn(!next);
      if (el && playing && el.paused) el.play().catch(() => {});
    };
    return () => {
      toggleRef.current = null;
    };
  });

  useEffect(() => {
    if (!playing) {
      player.pause();
      return;
    }
    const el = Platform.OS === 'web' ? webVideo(view.current) : null;
    applyMuted(player, el, !soundOn);
    onMuted(!soundOn);
    if (!el) {
      player.play();
      return;
    }
    return playWebReel(el, () => {
      applyMuted(player, el, true);
      onMuted(true);
    });
  }, [playing, player, soundOn, onMuted]);

  return (
    <View pointerEvents="none" style={styles.center}>
      <View style={coverSize(box, size)}>
        <VideoView
          ref={view}
          playsInline
          player={player}
          onFirstFrameRender={measureVideo}
          style={Platform.OS === 'web' ? styles.webVideo : StyleSheet.absoluteFill}
          contentFit="contain"
          nativeControls={false}
          allowsPictureInPicture={false}
        />
      </View>
      {status === 'loading' && (
        <View pointerEvents="none" style={styles.center}>
          <ActivityIndicator color="#FFF" />
        </View>
      )}
    </View>
  );
}

function applyMuted(player: VideoPlayer, el: HTMLVideoElement | null, muted: boolean) {
  player.muted = muted;
  if (el) el.muted = muted;
}

/** Prvek <video> pod VideoView na webu (expo-video ho dává jako nativeRef). */
function webVideo(v: VideoView | null): HTMLVideoElement | null {
  const el = (v as unknown as { nativeRef?: { current?: unknown } } | null)?.nativeRef?.current;
  return typeof HTMLVideoElement !== 'undefined' && el instanceof HTMLVideoElement ? el : null;
}

/** ztmavení pod popiskem videa – plynulý náběh, žádná viditelná hrana */
const SHADE = easedGradient('#000000', 0, 0.75);

const styles = StyleSheet.create({
  // Expo na webu styluje přímo <video>. Bez šířky a výšky se po načtení metadat
  // prvek zvětší na rozměry souboru a object-fit už ho do stránky nezmenší.
  webVideo: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'transparent' },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  bottomShade: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  side: { position: 'absolute', right: 6, alignItems: 'center', gap: 12 },
  // dotyková plocha aspoň 48 × 48 (na webu hitSlop neplatí)
  sideButton: { alignItems: 'center', justifyContent: 'center', minWidth: 48, minHeight: 48 },
  failed: { gap: 6 },
  meta: { position: 'absolute', left: 14, right: 80, gap: 8 },
  rank: {
    position: 'absolute',
    left: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
});
