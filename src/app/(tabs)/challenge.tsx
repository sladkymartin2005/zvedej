import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, View, useWindowDimensions } from 'react-native';
import { FADE, GlideView, type Track } from '../../components/GlideView';
import { Glide } from '../../lib/glide';
import { useTopInset } from '../../lib/insets';
import { RankingLoading, ReelLoading, WINNER_RATIO, WinnersLoading } from '../../components/reels/ReelsLoading';
import { ReelsPager } from '../../components/reels/ReelsPager';
import { Avatar, Button, Chip, Row, Sheet, T, type IconName } from '../../components/ui';
import { api, type VideoSort } from '../../lib/api';
import { clubName } from '../../lib/clubs';
import { plural } from '../../lib/i18n';
import { currentMonthKey, formatMonth, timeLeftInMonth } from '../../lib/date';
import { notify, toast } from '../../lib/dialog';
import { easedGradient } from '../../lib/gradient';
import { useReducedMotion } from '../../lib/motion';
import { BLUE, BRAND, FLAG, FONTS, GOLD, NIGHT, radius, rounded } from '../../lib/theme';
import { useTabEnter } from '../../lib/tabReset';
import { SIDEBAR_WIDTH, useIsDesktop } from '../../lib/layout';
import type { ChallengeTheme, ChallengeVideo, MonthlyWinner } from '../../lib/types';
import { useAuth } from '../../providers/AuthProvider';
import { useSettings } from '../../providers/SettingsProvider';
import { useVideoLikes } from '../../components/reels/useVideoLikes';
import { VideoMenu } from '../../components/reels/VideoMenu';
import { keepOrder, VIDEO_LIST_LIMIT } from '../../lib/challenge';
import { errorText } from '../../lib/errors';
import { HitArea } from '../../components/HitArea';

type View_ = 'reels' | 'ranking' | 'winners';

export default function ChallengeScreen() {
  const { t, settings, locale, colors } = useSettings();
  const { session } = useAuth();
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
  const [winners, setWinners] = useState<MonthlyWinner[] | null>(null);
  /** co se nepovedlo načíst (hláška pro uživatele); null = v pořádku */
  const [failed, setFailed] = useState<string | null>(null);
  const [focused, setFocused] = useState(true);
  const [more, setMore] = useState<ChallengeVideo | null>(null);
  const [startIndex, setStartIndex] = useState(0);
  const [pagerKey, setPagerKey] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [rules, setRules] = useState(false);
  const loadId = useRef(0);
  // Hlavička nad videi: po prvním swipnutí zmizí, aby nic nepřekáželo.
  const [chrome, setChrome] = useState(true);
  const [bar] = useState(() => new Glide(1, 0.005));
  const reduce = useReducedMotion();
  const [measuredH, setMeasuredH] = useState(0);
  const openView = (k: View_) => {
    setView(k);
    setChrome(true);
    // z náhodného výběru se žebříček sestavit nedá, načtou se videa s nejvíc lajky
    if (k === 'ranking' && videos && videos.length >= VIDEO_LIST_LIMIT) setSort('top');
  };
  useTabEnter('challenge', () => openView('reels'));
  const headerShown = view !== 'reels' || chrome;
  useEffect(() => {
    bar.to(headerShown ? 1 : 0, { response: 0.28, fade: true });
  }, [bar, headerShown]);
  const onSwipeStart = useCallback(() => setChrome(false), []);
  const onIndexChange = useCallback((i: number) => {
    if (i === 0) setChrome(true);
  }, []);

  const load = useCallback(async () => {
    const id = ++loadId.current;
    try {
      const vs = await api.listVideos(month, sort, 'deferred');
      if (id !== loadId.current) return;
      setFailed(null);
      setVideos((prev) => (sort === 'random' ? keepOrder(prev, vs) : vs));
    } catch (e) {
      // už načtená videa zůstanou; prázdný seznam nesmí vypadat, že nikdo nic nenahrál
      if (id === loadId.current) setFailed(errorText(e, t, 'common.netError'));
    } finally {
      if (id === loadId.current) setRefreshing(false);
    }
  }, [month, sort, t]);

  // První video nečeká na doplňující informace ani na náhledy minulých ročníků.
  useFocusEffect(
    useCallback(() => {
      let current = true;
      api
        .getTheme(month)
        .then((value) => {
          if (current) setTheme(value);
        })
        .catch(() => {});
      return () => {
        current = false;
      };
    }, [month]),
  );

  const [winnersTry, setWinnersTry] = useState(0);
  const [winnersFailed, setWinnersFailed] = useState<string | null>(null);
  useFocusEffect(
    useCallback(() => {
      if (view !== 'winners') return;
      let current = true;
      api
        .listWinners()
        .then((value) => {
          if (!current) return;
          setWinners(value);
          setWinnersFailed(null);
        })
        .catch((e) => {
          if (current) setWinnersFailed(errorText(e, t, 'common.netError'));
        });
      return () => {
        current = false;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [view, winnersTry, t]),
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
  const onLike = useVideoLikes(setVideos);

  const headerH = measuredH || topInset + 150;
  // dvě dlaždice vedle sebe: okraje 16 a mezera 12
  const winnerW = (colW - 44) / 2;

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: view === 'reels' ? (desktop ? colors.bg : NIGHT.backdrop) : NIGHT.bg,
        alignItems: desktop ? 'center' : undefined,
      }}
    >
      {/* na počítači jsou videa ve sloupci na výšku uprostřed (jako Instagram na webu) */}
      <View style={desktop ? { flex: 1, width: colW } : { flex: 1 }}>
        {view === 'reels' &&
          (videos && videos.length > 0 ? (
            <ReelsPager
              key={`${pagerKey}-${sort}`}
              videos={videos}
              myUserId={session?.userId ?? null}
              initialIndex={startIndex}
              // při výběru z velkého množství videí neznáme skutečné pořadí
              showRank={sort === 'top' || videos.length < VIDEO_LIST_LIMIT}
              onLike={onLike}
              onMore={setMore}
              topInset={chrome ? headerH : topInset}
              focused={focused}
              onSwipeStart={onSwipeStart}
              onIndexChange={onIndexChange}
            />
          ) : !videos && !failed ? (
            <ReelLoading />
          ) : (
            <View style={[styles.empty, { paddingTop: headerH }]}>
              <Ionicons name={failed && !videos ? 'cloud-offline-outline' : 'videocam-outline'} size={56} color={BLUE[300]} />
              <T color={FLAG.white} style={{ textAlign: 'center' }}>
                {videos ? t('ch.noVideos') : failed}
              </T>
              {!videos && failed && <Button icon="refresh" title={t('common.retry')} onPress={load} />}
              {videos && !myVideo && <Button icon="add" title={t('ch.upload')} onPress={() => router.push('/upload')} />}
            </View>
          ))}

        {view === 'ranking' && (
          <FlatList
            data={ranking}
            keyExtractor={(v) => v.id}
            contentContainerStyle={{ paddingTop: headerH + 8, paddingHorizontal: 16, paddingBottom: 24, gap: 8 }}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={() => (setRefreshing(true), load())} tintColor={FLAG.white} />
            }
            ListEmptyComponent={
              !videos && !failed ? (
                <RankingLoading />
              ) : (
                <ListNote
                  icon="trophy-outline"
                  text={videos ? t('ch.noVideos') : (failed ?? '')}
                  retry={videos ? undefined : load}
                />
              )
            }
            renderItem={({ item, index }) => (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setVideos(ranking);
                  setSort('top');
                  setStartIndex(index);
                  setPagerKey((k) => k + 1);
                  openView('reels');
                }}
                style={[styles.rankRow, index === 0 && { borderColor: GOLD }]}
              >
                <T v="h3" color={index === 0 ? GOLD : FLAG.white} style={{ width: 34, textAlign: 'center' }}>
                  {index + 1}
                </T>
                <Avatar uri={item.author.avatarUrl} name={`${item.author.firstName} ${item.author.lastName}`} size={42} />
                <View style={{ flex: 1 }}>
                  <T color={FLAG.white} style={{ fontWeight: '700' }} numberOfLines={1}>
                    {item.author.firstName} {item.author.lastName}
                  </T>
                  <T v="caption" color="rgba(255,255,255,0.7)" numberOfLines={1}>
                    {clubName(item.author.clubId) ?? item.caption ?? ''}
                  </T>
                </View>
                <Row gap={4}>
                  <Ionicons name="heart" size={16} color={BRAND} />
                  <T color={FLAG.white} style={{ fontFamily: FONTS.bold }}>
                    {item.likesCount}
                  </T>
                </Row>
              </Pressable>
            )}
          />
        )}

        {view === 'winners' && (
          <FlatList
            data={winners ?? []}
            keyExtractor={(w) => w.month}
            numColumns={2}
            columnWrapperStyle={{ gap: 12 }}
            contentContainerStyle={{ paddingTop: headerH + 8, paddingHorizontal: 16, paddingBottom: 24, gap: 12 }}
            ListEmptyComponent={
              !winners && !winnersFailed ? (
                <WinnersLoading width={winnerW} />
              ) : (
                <ListNote
                  icon="trophy-outline"
                  text={winners ? t('ch.noWinners') : (winnersFailed ?? '')}
                  retry={winners ? undefined : () => setWinnersTry((n) => n + 1)}
                />
              )
            }
            renderItem={({ item }) => (
              <Pressable
                style={[styles.winner, { width: winnerW }]}
                // smazaný účet: vítěz zůstává v síni bez jména a profilu
                disabled={!item.author.id}
                accessibilityRole="button"
                onPress={() => router.push(`/user/${item.author.id}`)}
              >
                {item.thumbnailUrl ? (
                  <Image
                    source={{ uri: item.thumbnailUrl }}
                    style={StyleSheet.absoluteFill}
                    contentFit="cover"
                    transition={200}
                  />
                ) : (
                  <View style={[StyleSheet.absoluteFill, { backgroundColor: BLUE[800] }]} />
                )}
                <View style={styles.winnerShade} />
                <Ionicons name="trophy" size={30} color={GOLD} />
                <Avatar uri={item.author.avatarUrl} name={`${item.author.firstName} ${item.author.lastName}`} size={56} ring />
                <T color={FLAG.white} style={{ fontFamily: FONTS.bold, textAlign: 'center' }} numberOfLines={2}>
                  {item.author.id ? `${item.author.firstName} ${item.author.lastName}`.trim() : t('ch.deletedUser')}
                </T>
                <T v="caption" color="rgba(255,255,255,0.85)">
                  {formatMonth(item.month, locale)}
                </T>
                <Row gap={4}>
                  <Ionicons name="heart" size={13} color={BRAND} />
                  <T v="caption" color={FLAG.white}>
                    {item.likes}
                  </T>
                </Row>
              </Pressable>
            )}
          />
        )}

        {/* překryvná hlavička: měkký stín místo pruhu, po swipnutí zmizí */}
        <GlideView
          glide={bar}
          track={reduce ? FADE : BAR}
          pointerEvents={headerShown ? 'box-none' : 'none'}
          onLayout={(e) => {
            const h = Math.round(e.nativeEvent.layout.height);
            if (h !== measuredH) setMeasuredH(h);
          }}
          style={[styles.header, { paddingTop: topInset + 6 }, view !== 'reels' && { backgroundColor: NIGHT.bg }]}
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
              <HitArea slop={6} />
              <T color={FLAG.white} style={{ fontFamily: FONTS.bold, fontSize: 17 }}>
                i
              </T>
            </Pressable>
            <Row role="tablist" style={{ flex: 1, justifyContent: 'center', gap: 16 }}>
              {(['reels', 'ranking', 'winners'] as View_[]).map((k) => {
                const on = view === k;
                return (
                  <Pressable
                    key={k}
                    onPress={() => openView(k)}
                    accessibilityRole="tab"
                    aria-selected={on}
                    hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
                  >
                    <HitArea slop={{ top: 10, bottom: 10, left: 6, right: 6 }} />
                    <T
                      v="body"
                      color={on ? FLAG.white : 'rgba(255,255,255,0.6)'}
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
              <HitArea slop={6} />
              <Ionicons name={myVideo ? 'checkmark' : 'add'} size={myVideo ? 20 : 24} color={FLAG.white} />
            </Pressable>
          </Row>
          {(theme || view === 'reels') && (
            <Row style={{ justifyContent: 'center', gap: 8 }}>
              {theme && (
                <Pressable onPress={() => setRules(true)} style={[styles.themePill, styles.glass]} accessibilityRole="button">
                  <T v="small" color={FLAG.white} numberOfLines={1} style={{ flexShrink: 1 }}>
                    {t('ch.themeShort')}:{' '}
                    <T v="small" color={FLAG.white} style={{ fontFamily: FONTS.bold }}>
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
                  hitSlop={8}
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
                  <HitArea slop={8} />
                  <Ionicons
                    name={sort === 'random' ? 'shuffle' : sort === 'top' ? 'trophy-outline' : 'time-outline'}
                    size={14}
                    color={FLAG.white}
                  />
                </Pressable>
              )}
            </Row>
          )}
        </GlideView>

        {/* po schování hlavičky jen nenápadné kolečko, které ji vrátí */}
        {view === 'reels' && (
          <GlideView
            glide={bar}
            track={BACK}
            pointerEvents={headerShown ? 'none' : 'box-none'}
            style={[styles.restore, { top: topInset + 8 }]}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('ch.title')}
              onPress={() => setChrome(true)}
              style={styles.restoreBtn}
              hitSlop={10}
            >
              <HitArea slop={10} />
              <Ionicons name="trophy" size={16} color={FLAG.white} />
            </Pressable>
          </GlideView>
        )}

        <VideoMenu
          video={more}
          onClose={() => setMore(null)}
          onChanged={(id) => {
            setVideos((l) => (l ?? []).filter((x) => x.id !== id));
            load();
          }}
          onCaption={(id, caption) => setVideos((l) => (l ?? []).map((x) => (x.id === id ? { ...x, caption } : x)))}
        />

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
                label={
                  left.days > 0
                    ? t('ch.endsIn', { d: plural(settings.lang, 'day', left.days), h: left.hours })
                    : t('ch.endsToday')
                }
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

/** Prázdný seznam: načítání, nic tu není, nebo chyba s tlačítkem Zkusit znovu. */
function ListNote({ icon, text, retry }: { icon: IconName; text: string; retry?: () => void }) {
  const { t } = useSettings();
  return (
    <View style={{ alignItems: 'center', gap: 16, padding: 24 }}>
      <Ionicons name={retry ? 'cloud-offline-outline' : icon} size={56} color={BLUE[300]} />
      <T color={FLAG.white} style={{ textAlign: 'center' }}>
        {text}
      </T>
      {retry && <Button small icon="refresh" title={t('common.retry')} onPress={retry} />}
    </View>
  );
}

/** hlavička se při schování kousek zvedne, kolečko s pohárem se objeví místo ní */
const BAR: Track = { input: [0, 1], opacity: [0, 1], translateY: [-16, 0] };
const BACK: Track = { input: [0, 1], opacity: [1, 0] };

const HEADER_SHADE = easedGradient(NIGHT.bg, 0.5, 0);

const styles = StyleSheet.create({
  header: { position: 'absolute', top: 0, left: 0, right: 0, gap: 12, paddingHorizontal: 16, paddingBottom: 12 },
  headerShade: { position: 'absolute', top: 0, left: 0, right: 0 },
  glass: { backgroundColor: 'rgba(0,0,0,0.28)' },
  circle: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  uploadBtn: { backgroundColor: BRAND },
  tabText: { fontFamily: FONTS.bold, paddingBottom: 4, borderBottomWidth: 2.5, borderBottomColor: 'transparent' },
  tabTextOn: { borderBottomColor: FLAG.white },
  themePill: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: radius.pill, flexShrink: 1 },
  sortBtn: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  restore: { position: 'absolute', right: 17 },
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
    gap: 12,
    padding: 12,
    ...rounded(radius.md),
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  winner: {
    aspectRatio: WINNER_RATIO,
    ...rounded(radius.lg),
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 12,
  },
  winnerShade: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(5,15,46,0.55)' },
});
