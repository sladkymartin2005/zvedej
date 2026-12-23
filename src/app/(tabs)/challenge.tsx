import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, FlatList, Pressable, RefreshControl, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useTopInset } from '../../lib/insets';
import { ReelsPager } from '../../components/reels/ReelsPager';
import { Avatar, Button, Chip, Field, ListItem, Row, Sheet, T } from '../../components/ui';
import { api, type VideoSort } from '../../lib/api';
import { clubName } from '../../lib/clubs';
import { currentMonthKey, formatMonth, timeLeftInMonth } from '../../lib/date';
import { confirm, notify, toast } from '../../lib/dialog';
import { easedGradient } from '../../lib/gradient';
import { useReducedMotion } from '../../lib/motion';
import { BRAND, BLUE, radius, rounded } from '../../lib/theme';
import { useTabEnter } from '../../lib/tabReset';
import { SIDEBAR_WIDTH, useIsDesktop } from '../../lib/layout';
import type { ChallengeTheme, ChallengeVideo, MonthlyWinner } from '../../lib/types';
import { useAuth } from '../../providers/AuthProvider';
import { useSettings } from '../../providers/SettingsProvider';
import { useRequireAccount } from '../../hooks/useRequireAccount';
import { errorText } from '../../lib/errors';

type View_ = 'reels' | 'ranking' | 'winners';

export default function ChallengeScreen() {
  const { t, settings, locale, colors } = useSettings();
  const { session, profile } = useAuth();
  const topInset = useTopInset();
  const { width, height } = useWindowDimensions();
  const desktop = useIsDesktop();
  // šířka sloupce: na PC poměr 9:16 podle výšky okna, na mobilu celá šířka
  // sloupec přesně na výšku videa 9:16, aby vedle videa nezůstaly okraje
  const colW = desktop ? Math.min(width - SIDEBAR_WIDTH, Math.max(360, Math.round((height * 9) / 16))) : width;
  const month = currentMonthKey();
  const [view, setView] = useState<View_>('reels');
  const [sort, setSort] = useState<VideoSort>('random');
  const [theme, setTheme] = useState<ChallengeTheme | null>(null);
  const [videos, setVideos] = useState<ChallengeVideo[] | null>(null);
  const [winners, setWinners] = useState<MonthlyWinner[]>([]);
  const [focused, setFocused] = useState(true);
  const [more, setMore] = useState<ChallengeVideo | null>(null);
  // správce: odstranění videa s odůvodněním
  const [removing, setRemoving] = useState<ChallengeVideo | null>(null);
  const [removeReason, setRemoveReason] = useState('');
  const [removeBusy, setRemoveBusy] = useState(false);
  const [startIndex, setStartIndex] = useState(0);
  const [pagerKey, setPagerKey] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [rules, setRules] = useState(false);
  const loadId = useRef(0);
  // Hlavička nad videi: po prvním swipnutí zmizí, aby nic nepřekáželo.
  const [chrome, setChrome] = useState(true);
  const [fade] = useState(() => new Animated.Value(1));
  const reduce = useReducedMotion();
  const [measuredH, setMeasuredH] = useState(0);
  const openView = (k: View_) => {
    setView(k);
    setChrome(true);
  };
  useTabEnter('challenge', () => openView('reels'));
  const headerShown = view !== 'reels' || chrome;
  useEffect(() => {
    Animated.timing(fade, { toValue: headerShown ? 1 : 0, duration: reduce ? 0 : 220, useNativeDriver: true }).start();
  }, [fade, headerShown, reduce]);
  const onSwipeStart = useCallback(() => setChrome(false), []);
  const onIndexChange = useCallback((i: number) => {
    if (i === 0) setChrome(true);
  }, []);

  const load = useCallback(async () => {
    const id = ++loadId.current;
    try {
      const vs = await api.listVideos(month, sort, 'deferred');
      if (id === loadId.current) setVideos(vs);
    } catch {
      if (id === loadId.current) setVideos((v) => v ?? []);
    } finally {
      if (id === loadId.current) setRefreshing(false);
    }
  }, [month, sort]);

  // První video nečeká na doplňující informace ani na náhledy minulých ročníků.
  useFocusEffect(
    useCallback(() => {
      let current = true;
      api.getTheme(month).then((value) => {
        if (current) setTheme(value);
      }).catch(() => {});
      return () => {
        current = false;
      };
    }, [month]),
  );

  useFocusEffect(
    useCallback(() => {
      if (view !== 'winners') return;
      let current = true;
      api.listWinners().then((value) => {
        if (current) setWinners(value);
      }).catch(() => {});
      return () => {
        current = false;
      };
    }, [view]),
  );

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      load();
      return () => {
        loadId.current++;
        setFocused(false);
      };
    }, [load]),
  );

  const myVideo = videos?.find((v) => v.userId === session?.userId) ?? null;
  const ranking = useMemo(
    () => [...(videos ?? [])].sort((a, b) => b.likesCount - a.likesCount || a.createdAt.localeCompare(b.createdAt)),
    [videos],
  );
  const left = timeLeftInMonth();
  const needAccount = useRequireAccount();

  const onLike = async (v: ChallengeVideo, liked: boolean) => {
    if (!(await needAccount())) return;
    setVideos((list) =>
      (list ?? []).map((x) => (x.id === v.id ? { ...x, likedByMe: liked, likesCount: x.likesCount + (liked ? 1 : -1) } : x)),
    );
    try {
      await api.setLike(v.id, liked);
    } catch {
      setVideos((list) => (list ?? []).map((x) => (x.id === v.id ? v : x)));
    }
  };

  const headerH = measuredH || topInset + 150;

  return (
    <View style={{ flex: 1, backgroundColor: view === 'reels' ? (desktop ? colors.bg : '#233B59') : '#000', alignItems: desktop ? 'center' : undefined }}>
      {/* na počítači jsou videa ve sloupci na výšku uprostřed (jako Instagram na webu) */}
      <View style={desktop ? { flex: 1, width: colW } : { flex: 1 }}>
        {view === 'reels' &&
          (videos && videos.length > 0 ? (
            <ReelsPager
              key={`${pagerKey}-${sort}`}
              videos={videos}
              myUserId={session?.userId ?? null}
              initialIndex={startIndex}
              showRank
              onLike={onLike}
              onMore={setMore}
              topInset={chrome ? headerH : topInset}
              focused={focused}
              onSwipeStart={onSwipeStart}
              onIndexChange={onIndexChange}
            />
          ) : (
            <View style={[styles.empty, { paddingTop: headerH }]}>
              <Ionicons name="videocam-outline" size={56} color={BLUE[300]} />
              <T color="#FFF" style={{ textAlign: 'center' }}>
                {videos ? t('ch.noVideos') : t('common.loading')}
              </T>
              {videos && !myVideo && <Button icon="add" title={t('ch.upload')} onPress={() => router.push('/upload')} />}
            </View>
          ))}

        {view === 'ranking' && (
          <FlatList
            data={ranking}
            keyExtractor={(v) => v.id}
            contentContainerStyle={{ paddingTop: headerH + 8, paddingHorizontal: 12, paddingBottom: 24, gap: 8 }}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={() => (setRefreshing(true), load())} tintColor="#FFF" />
            }
            ListEmptyComponent={
              <T color="#FFF" style={{ textAlign: 'center', padding: 24 }}>
                {t('ch.noVideos')}
              </T>
            }
            renderItem={({ item, index }) => (
              <Pressable
                onPress={() => {
                  setVideos(ranking);
                  setSort('top');
                  setStartIndex(index);
                  setPagerKey((k) => k + 1);
                  openView('reels');
                }}
                style={[styles.rankRow, index === 0 && { borderColor: '#F2C230' }]}
              >
                <T v="h3" color={index === 0 ? '#F2C230' : '#FFF'} style={{ width: 34, textAlign: 'center' }}>
                  {index + 1}
                </T>
                <Avatar uri={item.author.avatarUrl} name={`${item.author.firstName} ${item.author.lastName}`} size={42} />
                <View style={{ flex: 1 }}>
                  <T color="#FFF" style={{ fontWeight: '700' }} numberOfLines={1}>
                    {item.author.firstName} {item.author.lastName}
                  </T>
                  <T v="caption" color="rgba(255,255,255,0.7)" numberOfLines={1}>
                    {clubName(item.author.clubId) ?? item.caption ?? ''}
                  </T>
                </View>
                <Row gap={4}>
                  <Ionicons name="heart" size={16} color="#A50F15" />
                  <T color="#FFF" style={{ fontWeight: '800' }}>
                    {item.likesCount}
                  </T>
                </Row>
              </Pressable>
            )}
          />
        )}

        {view === 'winners' && (
          <FlatList
            data={winners}
            keyExtractor={(w) => w.month}
            numColumns={2}
            columnWrapperStyle={{ gap: 10 }}
            contentContainerStyle={{ paddingTop: headerH + 8, paddingHorizontal: 12, paddingBottom: 24, gap: 10 }}
            ListEmptyComponent={
              <T color="#FFF" style={{ textAlign: 'center', padding: 24 }}>
                {t('ch.noWinners')}
              </T>
            }
            renderItem={({ item }) => (
              <Pressable
                style={[styles.winner, { width: (colW - 34) / 2 }]}
                onPress={() => router.push(`/user/${item.author.id}`)}
              >
                {item.thumbnailUrl ? (
                  <Image source={{ uri: item.thumbnailUrl }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
                ) : (
                  <View style={[StyleSheet.absoluteFill, { backgroundColor: BLUE[800] }]} />
                )}
                <View style={styles.winnerShade} />
                <Ionicons name="trophy" size={30} color="#F2C230" />
                <Avatar uri={item.author.avatarUrl} name={`${item.author.firstName} ${item.author.lastName}`} size={56} ring />
                <T color="#FFF" style={{ fontWeight: '800', textAlign: 'center' }} numberOfLines={2}>
                  {item.author.firstName} {item.author.lastName}
                </T>
                <T v="caption" color="rgba(255,255,255,0.85)">
                  {formatMonth(item.month, locale)}
                </T>
                <Row gap={4}>
                  <Ionicons name="heart" size={13} color="#A50F15" />
                  <T v="caption" color="#FFF">
                    {item.likes}
                  </T>
                </Row>
              </Pressable>
            )}
          />
        )}

        {/* překryvná hlavička: měkký stín místo pruhu, po swipnutí zmizí */}
        <Animated.View
          pointerEvents={headerShown ? 'box-none' : 'none'}
          onLayout={(e) => {
            const h = Math.round(e.nativeEvent.layout.height);
            if (h !== measuredH) setMeasuredH(h);
          }}
          style={[
            styles.header,
            { paddingTop: topInset + 6 },
            view !== 'reels' && { backgroundColor: '#000' },
            { opacity: fade, transform: [{ translateY: fade.interpolate({ inputRange: [0, 1], outputRange: [-16, 0] }) }] },
          ]}
        >
          {view === 'reels' && (
            <LinearGradient pointerEvents="none" {...HEADER_SHADE} style={[styles.headerShade, { height: headerH + 60 }]} />
          )}
          <Row style={{ alignItems: 'center', gap: 8 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('ch.rules')}
              onPress={() => setRules(true)}
              style={[styles.circle, styles.glass]}
              hitSlop={6}
            >
              <T color="#FFF" style={{ fontWeight: '800', fontSize: 17 }}>
                i
              </T>
            </Pressable>
            <Row style={{ flex: 1, justifyContent: 'center', gap: 18 }}>
              {(['reels', 'ranking', 'winners'] as View_[]).map((k) => {
                const on = view === k;
                return (
                  <Pressable
                    key={k}
                    onPress={() => openView(k)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: on }}
                    hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
                  >
                    <T
                      v="body"
                      color={on ? '#FFF' : 'rgba(255,255,255,0.6)'}
                      numberOfLines={1}
                      style={[styles.tabText, on && styles.tabTextOn]}
                    >
                      {t(k === 'reels' ? 'ch.reels' : k === 'ranking' ? 'ch.ranking' : 'ch.winners')}
                    </T>
                  </Pressable>
                );
              })}
            </Row>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('ch.upload')}
              onPress={() => (myVideo ? notify(`${t('ch.uploaded')}. ${t('ch.onePerMonth')}`) : router.push('/upload'))}
              style={[styles.circle, myVideo ? styles.glass : styles.uploadBtn]}
              hitSlop={6}
            >
              <Ionicons name={myVideo ? 'checkmark' : 'add'} size={myVideo ? 20 : 24} color="#FFF" />
            </Pressable>
          </Row>
          {(theme || view === 'reels') && (
            <Row style={{ justifyContent: 'center', gap: 6 }}>
              {theme && (
                <Pressable onPress={() => setRules(true)} style={[styles.themePill, styles.glass]} accessibilityRole="button">
                  <T v="small" color="#FFF" numberOfLines={1} style={{ flexShrink: 1 }}>
                    {t('ch.themeShort')}:{' '}
                    <T v="small" color="#FFF" style={{ fontWeight: '800' }}>
                      {theme.title[settings.lang]}
                    </T>
                  </T>
                </Pressable>
              )}
              {view === 'reels' && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t(`ch.sort.${sort}`)}
                  style={[styles.sortBtn, styles.glass]}
                  hitSlop={6}
                  onPress={() => {
                    const order: VideoSort[] = ['random', 'top', 'new'];
                    const next = order[(order.indexOf(sort) + 1) % order.length];
                    setVideos(null);
                    setSort(next);
                    setStartIndex(0);
                    setChrome(true);
                    toast(t(`ch.sort.${next}`));
                  }}
                >
                  <Ionicons
                    name={sort === 'random' ? 'shuffle' : sort === 'top' ? 'trophy-outline' : 'time-outline'}
                    size={14}
                    color="#FFF"
                  />
                </Pressable>
              )}
            </Row>
          )}
        </Animated.View>

        {/* po schování hlavičky jen nenápadné kolečko, které ji vrátí */}
        {view === 'reels' && (
          <Animated.View
            pointerEvents={headerShown ? 'none' : 'box-none'}
            style={[styles.restore, { top: topInset + 8, opacity: fade.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('ch.title')}
              onPress={() => setChrome(true)}
              style={styles.restoreBtn}
              hitSlop={10}
            >
              <Ionicons name="trophy" size={16} color="#FFF" />
            </Pressable>
          </Animated.View>
        )}

        <Sheet visible={!!more} onClose={() => setMore(null)}>
          <View style={{ paddingHorizontal: 8 }}>
            {more?.userId === session?.userId ? (
              <ListItem
                icon="trash-outline"
                danger
                title={t('ch.deleteVideo')}
                onPress={async () => {
                  const v = more!;
                  setMore(null);
                  if (
                    !(await confirm(t('common.confirmDelete'), {
                      ok: t('common.delete'),
                      cancel: t('common.cancel'),
                      destructive: true,
                    }))
                  )
                    return;
                  try {
                    await api.deleteVideo(v);
                    load();
                  } catch (e) {
                    notify(errorText(e, t));
                  }
                }}
              />
            ) : (
              <ListItem
                icon="flag-outline"
                title={t('ch.report')}
                onPress={async () => {
                  const v = more!;
                  setMore(null);
                  await api.reportVideo(v.id, 'inappropriate').catch(() => {});
                  notify(t('ch.reported'));
                }}
              />
            )}
            {more && profile?.isAdmin && more.userId !== session?.userId && (
              <ListItem
                icon="trash-outline"
                danger
                title={t('ch.adminRemove')}
                onPress={() => {
                  setRemoveReason('');
                  setRemoving(more);
                  setMore(null);
                }}
              />
            )}
            {more && (
              <ListItem
                icon="person-outline"
                title={`${more.author.firstName} ${more.author.lastName}`}
                onPress={() => {
                  const id = more.author.id;
                  setMore(null);
                  router.push(`/user/${id}`);
                }}
              />
            )}
          </View>
        </Sheet>

        <Sheet visible={!!removing} onClose={() => !removeBusy && setRemoving(null)} title={t('ch.adminRemoveTitle')}>
          <View style={{ paddingHorizontal: 16, gap: 12 }}>
            <T v="small" muted>
              {t('ch.adminRemoveHint')}
            </T>
            <Row style={{ flexWrap: 'wrap' }} gap={6}>
              {(['offtopic', 'offensive', 'dangerous', 'spam'] as const).map((k) => {
                const text = t(`ch.adminReason.${k}`);
                return <Chip key={k} label={text} on={removeReason === text} onPress={() => setRemoveReason(text)} />;
              })}
            </Row>
            <Field
              placeholder={t('ch.adminReasonPh')}
              value={removeReason}
              onChangeText={setRemoveReason}
              maxLength={500}
              multiline
            />
            <Button
              kind="danger"
              title={t('common.delete')}
              loading={removeBusy}
              disabled={!removeReason.trim()}
              onPress={async () => {
                const v = removing!;
                setRemoveBusy(true);
                try {
                  await api.adminRemoveVideo(v.id, removeReason.trim());
                  setRemoving(null);
                  load();
                  notify(t('ch.adminRemoved'));
                } catch (e) {
                  notify(errorText(e, t));
                } finally {
                  setRemoveBusy(false);
                }
              }}
            />
          </View>
        </Sheet>

        <Sheet visible={rules} onClose={() => setRules(false)} title={t('ch.rules')}>
          <View style={{ paddingHorizontal: 16, gap: 12 }}>
            {theme && (
              <View style={{ gap: 4 }}>
                <T v="label" muted>
                  {t('ch.theme')} – {formatMonth(month, locale)}
                </T>
                <T v="h2">{theme.title[settings.lang]}</T>
                {theme.description && <T muted>{theme.description[settings.lang]}</T>}
              </View>
            )}
            <T>{t('ch.rulesText')}</T>
            <Row style={{ flexWrap: 'wrap' }}>
              <Chip
                icon="time-outline"
                label={left.days > 0 ? t('ch.endsIn', { d: left.days, h: left.hours }) : t('ch.endsToday')}
              />
            </Row>
            {!myVideo && (
              <Button
                icon="add"
                title={t('ch.upload')}
                onPress={() => {
                  setRules(false);
                  router.push('/upload');
                }}
              />
            )}
          </View>
        </Sheet>
      </View>
    </View>
  );
}

const HEADER_SHADE = easedGradient('#000000', 0.5, 0);

const styles = StyleSheet.create({
  header: { position: 'absolute', top: 0, left: 0, right: 0, gap: 10, paddingHorizontal: 12, paddingBottom: 10 },
  headerShade: { position: 'absolute', top: 0, left: 0, right: 0 },
  glass: { backgroundColor: 'rgba(0,0,0,0.28)' },
  circle: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  uploadBtn: { backgroundColor: BRAND },
  tabText: { fontWeight: '800', paddingBottom: 3, borderBottomWidth: 2.5, borderBottomColor: 'transparent' },
  tabTextOn: { borderBottomColor: '#FFF' },
  themePill: { paddingHorizontal: 11, paddingVertical: 5, borderRadius: radius.pill, flexShrink: 1 },
  sortBtn: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  restore: { position: 'absolute', right: 14 },
  restoreBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 },
  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    ...rounded(radius.md),
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  winner: {
    aspectRatio: 0.72,
    ...rounded(radius.lg),
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: 10,
  },
  winnerShade: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(5,15,46,0.55)' },
});
