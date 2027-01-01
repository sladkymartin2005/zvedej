import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { api, type UserStats } from '../../lib/api';
import { ageGroupLabel, formatCategory, sinclairTotal } from '../../lib/categories';
import { getClub } from '../../lib/clubs';
import { formatMonth } from '../../lib/date';
import type { ChallengeVideo, Profile } from '../../lib/types';
import { formatBodyweight, formatNumber, formatSinclair, toDisplay } from '../../lib/units';
import { useSettings } from '../../providers/SettingsProvider';
import { useColumns, useIsDesktop, useWideWidth } from '../../lib/layout';
import { useBottomInset, useTopInset } from '../../lib/insets';
import { fitProfile, LIFT_LINE, ROOMY_PROFILE, LYING_PROFILE, type FitInput } from '../../lib/profileFit';
import { BLUE, FLAG, FONTS } from '../../lib/theme';
import { tabBarHeight } from '../TabBar';
import { ClubBadge } from '../ClubBadge';
import { Banner, Empty, HEADER_H, HEADER_PLAIN_H, Row, Skeleton, SkeletonGroup, T } from '../ui';
import { PhotoAvatar } from './PhotoAvatar';
import { outlined, ProfileName } from './ProfileName';
import { ProfileRow } from './ProfileRow';
import { SocialActions } from './SocialActions';
import { TrainingPrs } from './TrainingPrs';
import { HitArea } from '../HitArea';

type ProfileField = 'club' | 'category' | 'snatch' | 'cj';

export function ProfileView({ profile, own, onRefresh }: { profile: Profile; own: boolean; onRefresh?: () => Promise<void> }) {
  const { t, colors, settings, locale } = useSettings();
  const desktop = useIsDesktop();
  const { columns, side } = useSideBySide();
  const width = useWideWidth();
  const [stats, setStats] = useState<UserStats>({ videos: 0, likes: 0, wins: 0 });
  const [videos, setVideos] = useState<ChallengeVideo[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const club = getClub(profile.clubId);
  const name = `${profile.firstName} ${profile.lastName}`.trim();
  const total = profile.prSnatch && profile.prCleanJerk ? profile.prSnatch + profile.prCleanJerk : null;
  const sinclair =
    total && profile.gender && profile.bodyweight ? sinclairTotal(profile.gender, profile.bodyweight, Math.round(total)) : null;
  // na počítači jsou videa v pravém sloupci vedle rekordů, jinak pod nimi, zarovnaná s linkami řádků nad nimi
  const tile = Math.floor((width - (columns ? side + 16 : desktop ? 32 : SIDE_PAD * 2) - 4) / 3);
  // vlastní profil ukazuje totéž co ostatním; dřív uložený profil volbu ještě nemá
  const category = (
    profile.showCategory === false
      ? []
      : [
          profile.ageGroup ? ageGroupLabel(profile.ageGroup, profile.gender, settings.lang) : null,
          profile.weightCategory
            ? profile.weightCategory.startsWith('+')
              ? formatCategory(profile.weightCategory)
              : t('pr.upTo', { w: formatCategory(profile.weightCategory) })
            : null,
        ]
  )
    .filter(Boolean)
    .join(' ')
    // kategorie se nerozdělí, při dlouhém názvu klubu přejde na další řádek celá
    .replace(/ /g, '\u00A0')
    .replace(/–/g, '\u2060–\u2060');
  // u vlastního profilu jen tehdy, když ji vidí i ostatní
  const weight =
    profile.bodyweight && profile.showBodyweight
      ? `${t('meet.weight')} ${formatBodyweight(profile.bodyweight, settings.unit)}`.replace(/ /g, '\u00A0')
      : null;
  const openClub = () => router.push(`/club/${profile.clubId}`);
  /** co v profilu chybí a které políčko to doplní */
  const missing: { what: string; field: ProfileField }[] = own
    ? [
        ...(profile.clubId ? [] : [{ what: t('pr.missing.club'), field: 'club' as const }]),
        ...(profile.weightCategory ? [] : [{ what: t('pr.missing.category'), field: 'category' as const }]),
        ...(profile.prSnatch && profile.prCleanJerk
          ? []
          : [{ what: t('pr.missing.prs'), field: profile.prSnatch ? ('cj' as const) : ('snatch' as const) }]),
      ]
    : [];
  const incomplete = missing.length > 0;
  /** naměřené výšky částí, které se nezmenšují */
  const [room, setRoom] = useState<number>();
  const [info, setInfo] = useState<number>();
  const [rows, setRows] = useState<number>();
  const facts = !!(club || category || weight);
  const fit = useProfileFit({
    own,
    tile,
    room,
    info: facts || profile.motto ? (info ?? (facts ? (club ? 43 : 20) : 0) + (profile.motto ? 30 : 0)) : 0,
    rows,
    flush: own && !incomplete,
  });
  /** tři čísla vedle sebe i na nejužším telefonu */
  const liftSize = Math.min(fit.lift, Math.floor((width - 40) / 7.2));
  const missingText = [
    missing
      .slice(0, -1)
      .map((m) => m.what)
      .join(', '),
    missing.at(-1)?.what,
  ]
    .filter(Boolean)
    .join(` ${t('common.and')} `);

  const load = useCallback(async () => {
    const [s, v] = await Promise.all([
      api.userStats(profile.id).catch(() => null),
      api.listUserVideos(profile.id).catch(() => []),
    ]);
    if (s) setStats(s);
    setVideos(v);
  }, [profile.id]);

  useEffect(() => {
    let alive = true;
    Promise.all([api.userStats(profile.id).catch(() => null), api.listUserVideos(profile.id).catch(() => [])]).then(([s, v]) => {
      if (!alive) return;
      if (s) setStats(s);
      setVideos(v);
    });
    return () => {
      alive = false;
    };
  }, [profile.id]);

  return (
    <ScrollView
      style={{ backgroundColor: colors.bg }}
      onLayout={(e) => setRoom(e.nativeEvent.layout.height)}
      contentContainerStyle={{ paddingBottom: 40 }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          tintColor={colors.primary}
          onRefresh={async () => {
            setRefreshing(true);
            await Promise.all([load(), onRefresh?.()]);
            setRefreshing(false);
          }}
        />
      }
    >
      <View style={columns ? { flexDirection: 'row', alignItems: 'flex-start' } : undefined}>
        <View
          style={[desktop && { paddingHorizontal: 16 }, columns && { width: side }, columns && desktop && { paddingRight: 32 }]}
        >
          {/* poslední řádek končí hned u linky nad videi, ať je stejně vysoký jako ten nad ním */}
          <View
            style={[
              styles.body,
              { paddingTop: fit.top + (own ? 0 : FRIEND_TOP), paddingBottom: own && !incomplete ? 0 : fit.near, gap: fit.far },
              desktop && { paddingHorizontal: 0 },
            ]}
          >
            {/* jméno, fotka a čísla jsou tak velké, aby se na telefon vešla i celá první řada videí */}
            <View style={{ gap: fit.near }}>
              <Row gap={12}>
                <ProfileName firstName={profile.firstName} lastName={profile.lastName} max={fit.name} />
                <PhotoAvatar uri={profile.avatarUrl} color={profile.avatarColor} name={name} size={fit.photo} />
              </Row>
              {facts || profile.motto ? (
                <View style={{ gap: 8 }} onLayout={(e) => setInfo(e.nativeEvent.layout.height)}>
                  {facts ? (
                    <Row gap={8} style={{ alignItems: 'flex-start' }}>
                      {club ? (
                        <Pressable onPress={openClub} hitSlop={8} accessibilityRole="link" accessibilityLabel={club.name}>
                          <HitArea slop={8} />
                          <ClubBadge club={club} size={26} />
                        </Pressable>
                      ) : null}
                      <View style={{ flex: 1, paddingTop: club ? 3 : 0 }}>
                        {club ? (
                          <T style={styles.meta} onPress={openClub}>
                            {club.name}
                          </T>
                        ) : null}
                        {category || weight ? (
                          <View style={styles.facts}>
                            {category ? (
                              <T style={styles.meta} muted>
                                {category}
                              </T>
                            ) : null}
                            {weight ? (
                              <T style={styles.meta} muted>
                                {weight}
                              </T>
                            ) : null}
                          </View>
                        ) : null}
                      </View>
                    </Row>
                  ) : null}
                  {profile.motto ? (
                    <T muted style={{ fontStyle: 'italic' }}>
                      „{profile.motto}“
                    </T>
                  ) : null}
                </View>
              ) : null}
            </View>

            {/* rekordy ze závodů volně na bílé, linky pod nimi už patří řádkům */}
            <View style={[styles.lifts, sinclair === null && styles.twoLifts]} role="group" accessibilityLabel={t('pr.prs')}>
              <Lift label={t('pr.snatch')} value={profile.prSnatch} size={liftSize} />
              <Lift label={t('pr.cj')} value={profile.prCleanJerk} size={liftSize} />
              {sinclair !== null ? <LiftCell label={t('pr.sinclair')} text={formatSinclair(sinclair)} size={liftSize} /> : null}
            </View>

            <View style={{ gap: 12 }} onLayout={(e) => setRows(e.nativeEvent.layout.height)}>
              {own ? (
                <View>
                  <TrainingPrs />
                  {/* na cizím profilu je historie jen u přátel (SocialActions) */}
                  <ProfileRow title={t('meet.title')} onPress={() => router.push('/meets')} />
                </View>
              ) : (
                <SocialActions userId={profile.id} />
              )}
              {incomplete && (
                <Banner
                  text={t('pr.completeProfile', { what: missingText })}
                  // chybí jediná věc: otevře se rovnou její políčko
                  onPress={() => router.push(missing.length === 1 ? `/profile-edit?open=${missing[0].field}` : '/profile-edit')}
                />
              )}
            </View>
          </View>
        </View>

        <View style={[columns && { flex: 1, minWidth: 0, paddingRight: 16 }, desktop && !columns && { paddingHorizontal: 16 }]}>
          <Row
            style={[
              styles.gridHeader,
              { borderColor: colors.border },
              (desktop || columns) && { paddingHorizontal: 0 },
              columns && { borderTopWidth: 0 },
              columns && desktop && { paddingTop: 16 },
            ]}
          >
            <T v="label">{own ? t('pr.myVideos') : t('pr.videos')}</T>
            <Row gap={12}>
              <Count icon="videocam-outline" n={stats.videos} label={t('pr.videos')} />
              <Count icon="heart-outline" n={stats.likes} label={t('pr.likes')} />
              {stats.wins > 0 && <Count icon="trophy-outline" n={stats.wins} label={t('pr.wins')} />}
            </Row>
          </Row>
          {videos.length === 0 ? (
            <Empty icon="videocam-outline" text={t('pr.noVideos')} />
          ) : (
            <View
              style={[styles.grid, !desktop && { paddingLeft: columns ? 0 : SIDE_PAD, paddingRight: columns ? 0 : SIDE_PAD }]}
            >
              {videos.map((v, i) => (
                <Pressable
                  key={v.id}
                  accessibilityRole="button"
                  style={{ width: tile, height: Math.round(tile * fit.ratio), backgroundColor: BLUE[900] }}
                  onPress={() => router.push({ pathname: '/videos', params: { user: profile.id, index: String(i) } })}
                >
                  {v.thumbnailUrl ? (
                    <Image source={{ uri: v.thumbnailUrl }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
                  ) : (
                    <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
                      <Ionicons name="play" size={28} color="rgba(255,255,255,0.6)" />
                    </View>
                  )}
                  <View style={styles.tileMeta}>
                    <Row gap={4}>
                      <Ionicons name="heart" size={12} color={FLAG.white} />
                      <T v="caption" color={FLAG.white} style={{ fontWeight: '700' }}>
                        {v.likesCount}
                      </T>
                    </Row>
                    <T v="caption" color={FLAG.white} numberOfLines={1}>
                      {formatMonth(v.month, locale)}
                    </T>
                  </View>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      </View>
    </ScrollView>
  );
}

/** Videa vedle rekordů: na širokém počítači a na telefonu naležato, kde by pod nimi nebyla vidět. */
function useSideBySide() {
  const { width, height } = useWindowDimensions();
  const wide = useColumns();
  const lying = !useIsDesktop() && width > height && height < 500;
  return { columns: wide || lying, side: wide ? SIDE_W : Math.floor(width / 2) };
}

/** Velikosti podle místa na displeji; než se části změří, počítá se s obvyklými výškami. */
function useProfileFit({
  own,
  room,
  rows = own ? 88 : 96,
  ...input
}: { own: boolean; room?: number; rows?: number } & Omit<FitInput, 'room' | 'rows'>) {
  const { height } = useWindowDimensions();
  const top = useTopInset();
  const bottom = useBottomInset();
  const desktop = useIsDesktop();
  const { columns } = useSideBySide();
  if (desktop) return ROOMY_PROFILE;
  if (columns) return LYING_PROFILE;
  const estimate = own ? height - top - HEADER_PLAIN_H - tabBarHeight(bottom) : height - top - HEADER_H;
  // na cizím profilu není spodní lišta, jen domovská čára
  return fitProfile({ ...input, rows, room: (room ?? estimate) - (own ? 0 : bottom + FRIEND_TOP) });
}

/** trh a nadhoz jen obrysem jako křestní jméno, Sinclair plně, protože to nejsou kila */
function Lift({ label, value, size }: { label: string; value: number | null | undefined; size: number }) {
  const { settings } = useSettings();
  return (
    <LiftCell label={label} text={value ? formatNumber(toDisplay(value, settings.unit), 0) : '—'} size={size} outline={!!value} />
  );
}

function LiftCell({ label, text, size, outline }: { label: string; text: string; size: number; outline?: boolean }) {
  const { colors } = useSettings();
  const color = outline ? colors.support : colors.nameText;
  return (
    <View>
      <T
        style={[
          styles.liftValue,
          { fontSize: size, lineHeight: Math.round(size * LIFT_LINE), letterSpacing: size * (outline ? 0.035 : -0.045) },
          outline && outlined(color, colors.bg, size),
        ]}
        color={color}
        numberOfLines={1}
      >
        {text}
      </T>
      <T v="small" muted>
        {label}
      </T>
    </View>
  );
}

function Count({ icon, n, label }: { icon: 'videocam-outline' | 'heart-outline' | 'trophy-outline'; n: number; label: string }) {
  const { colors } = useSettings();
  return (
    <View accessible accessibilityLabel={`${label}: ${n}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <Ionicons name={icon} size={15} color={colors.textMuted} />
      <T v="small" muted style={{ fontWeight: '700', fontVariant: ['tabular-nums'] }}>
        {n}
      </T>
    </View>
  );
}

/** Kostra profilu: jméno, kolečko s fotkou a rekordy na stejných místech jako v hotovém profilu. */
export function ProfileLoading({ own = false }: { own?: boolean }) {
  const width = useWideWidth();
  const fit = useProfileFit({ own, tile: Math.floor((width - SIDE_PAD * 2 - 4) / 3), info: 73, flush: own });
  const desktop = useIsDesktop();
  const { columns, side } = useSideBySide();
  return (
    <SkeletonGroup>
      <View
        style={[desktop && { paddingHorizontal: 16 }, columns && { width: side }, columns && desktop && { paddingRight: 32 }]}
      >
        <View
          style={[
            styles.body,
            { paddingTop: fit.top + (own ? 0 : FRIEND_TOP), gap: fit.far },
            desktop && { paddingHorizontal: 0 },
          ]}
        >
          <Row gap={12}>
            <View style={{ flex: 1, gap: 8 }}>
              <Skeleton width="60%" height={34} />
              <Skeleton width="75%" height={34} />
            </View>
            <Skeleton width={fit.photo} height={fit.photo} r={fit.photo / 2} />
          </Row>
          <Row gap={8}>
            <Skeleton width={26} height={26} r={13} />
            <Skeleton width="55%" />
          </Row>
          <View style={styles.lifts}>
            <Skeleton width={60} height={34} />
            <Skeleton width={60} height={34} />
            <Skeleton width={84} height={34} />
          </View>
          <View style={{ gap: 32, paddingTop: 16 }}>
            <Skeleton width="50%" />
            <Skeleton width="40%" />
          </View>
        </View>
      </View>
    </SkeletonGroup>
  );
}

/** šířka levého sloupce se jménem a rekordy na počítači */
const SIDE_W = 460;
/** okraj obsahu na telefonu */
const SIDE_PAD = 16;
/** cizí profil má nad jménem linku záhlaví */
const FRIEND_TOP = 8;

const ITALIC = [{ skewX: '-9deg' }] as const;

const styles = StyleSheet.create({
  body: { paddingHorizontal: SIDE_PAD },
  lifts: { flexDirection: 'row', justifyContent: 'space-between', maxWidth: 400, paddingRight: 8 },
  twoLifts: { justifyContent: 'flex-start', gap: 36 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16 },
  meta: { flexShrink: 1, fontFamily: FONTS.medium, fontSize: 13, lineHeight: 20 },
  liftValue: { fontFamily: FONTS.black, fontVariant: ['tabular-nums'], transform: ITALIC },
  gridHeader: {
    justifyContent: 'space-between',
    paddingHorizontal: SIDE_PAD,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 2 },
  tileMeta: { position: 'absolute', left: 6, right: 6, bottom: 8 },
});
