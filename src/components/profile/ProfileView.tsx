import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { api, type UserStats } from '../../lib/api';
import { ageGroupLabel, formatCategory, sinclairTotal } from '../../lib/categories';
import { getClub } from '../../lib/clubs';
import { formatMonth } from '../../lib/date';
import type { ChallengeVideo, Profile } from '../../lib/types';
import { formatBodyweight, formatNumber, formatSinclair, toDisplay } from '../../lib/units';
import { useSettings } from '../../providers/SettingsProvider';
import { useColumns, useIsDesktop, useWideWidth } from '../../lib/layout';
import { BLUE, FLAG, FONTS } from '../../lib/theme';
import { ClubBadge } from '../ClubBadge';
import { Banner, Empty, Row, Skeleton, SkeletonGroup, T } from '../ui';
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
  const columns = useColumns();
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
  const tile = Math.floor((width - (columns ? SIDE_W + 16 : desktop ? 32 : SIDE_PAD * 2) - 4) / 3);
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
  /** tři čísla vedle sebe i na nejužším telefonu */
  const liftSize = Math.min(48, Math.floor((width - 40) / 7.2));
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
        <View style={[desktop && { paddingHorizontal: 16 }, columns && { width: SIDE_W, paddingRight: 32 }]}>
          <Hero desktop={desktop}>
            <Lift label={t('pr.snatch')} value={profile.prSnatch} size={liftSize} />
            <Lift label={t('pr.cj')} value={profile.prCleanJerk} size={liftSize} />
            {sinclair !== null ? <LiftCell label={t('pr.sinclair')} text={formatSinclair(sinclair)} size={liftSize} /> : null}
          </Hero>
          {/* poslední řádek končí hned u linky nad videi, ať je stejně vysoký jako ten nad ním */}
          <View style={[styles.body, { backgroundColor: colors.bg }, own && !incomplete && { paddingBottom: 0 }]}>
            <View style={[styles.photo, { borderColor: colors.bg, backgroundColor: colors.bg }]}>
              <PhotoAvatar uri={profile.avatarUrl} color={profile.avatarColor} name={name} size={PHOTO} />
            </View>
            <View style={{ gap: 12 }}>
              <View style={styles.name}>
                <ProfileName firstName={profile.firstName} lastName={profile.lastName} />
              </View>
              {club || category ? (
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
                    {category ? (
                      <T style={styles.meta} muted>
                        {category}
                      </T>
                    ) : null}
                  </View>
                </Row>
              ) : null}
              {profile.motto ? (
                <T muted style={{ fontStyle: 'italic' }}>
                  „{profile.motto}“
                </T>
              ) : null}
              {/* u vlastního profilu jen tehdy, když ji vidí i ostatní */}
              {profile.bodyweight && profile.showBodyweight ? (
                <T v="small" muted>
                  {`${t('meet.weight')} ${formatBodyweight(profile.bodyweight, settings.unit)}`}
                </T>
              ) : null}
            </View>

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

        <View style={[columns && { flex: 1, minWidth: 0, paddingRight: 16 }, desktop && !columns && { paddingHorizontal: 16 }]}>
          <Row
            style={[
              styles.gridHeader,
              { borderColor: colors.border },
              desktop && { paddingHorizontal: 0 },
              columns && { borderTopWidth: 0, paddingTop: 16 },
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
            <View style={[styles.grid, !desktop && { paddingHorizontal: SIDE_PAD }]}>
              {videos.map((v, i) => (
                <Pressable
                  key={v.id}
                  accessibilityRole="button"
                  style={{ width: tile, height: tile * 1.5, backgroundColor: BLUE[900] }}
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

/** Modrá hlavička s rekordy. Bílá plocha pod ní ji zespodu překrývá zaoblenými rohy. */
function Hero({ desktop, children }: { desktop: boolean; children: React.ReactNode }) {
  const { t } = useSettings();
  return (
    <View style={[styles.hero, desktop && styles.heroDesktop]} role="group" accessibilityLabel={t('pr.prs')}>
      {/* při přetažení nahoru zůstane modrá i nad hlavičkou */}
      {!desktop && <View style={styles.above} pointerEvents="none" />}
      <View style={[styles.lifts, React.Children.toArray(children).length < 3 && styles.twoLifts]}>{children}</View>
    </View>
  );
}

/** trh a nadhoz jen obrysem jako křestní jméno, Sinclair plně, protože to nejsou kila */
function Lift({ label, value, size }: { label: string; value: number | null | undefined; size: number }) {
  const { settings } = useSettings();
  return (
    <LiftCell label={label} text={value ? formatNumber(toDisplay(value, settings.unit), 0) : '—'} size={size} outline={!!value} />
  );
}

function LiftCell({ label, text, size, outline }: { label: string; text: string; size: number; outline?: boolean }) {
  return (
    <View>
      <T
        style={[
          styles.liftValue,
          { fontSize: size, lineHeight: Math.round(size * 1.1), letterSpacing: size * (outline ? 0.035 : -0.045) },
          outline && outlined(FLAG.white, PROFILE_FILL, size),
        ]}
        color={FLAG.white}
        numberOfLines={1}
      >
        {text}
      </T>
      <T v="small" color={FLAG.white}>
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
export function ProfileLoading() {
  const { colors } = useSettings();
  const desktop = useIsDesktop();
  const columns = useColumns();
  return (
    <SkeletonGroup>
      <View style={[desktop && { paddingHorizontal: 16 }, columns && { width: SIDE_W, paddingRight: 32 }]}>
        <View style={[styles.hero, desktop && styles.heroDesktop]}>
          <View style={{ height: 73 }} />
        </View>
        <View style={[styles.body, { backgroundColor: colors.bg }]}>
          <View style={[styles.photo, { borderColor: colors.bg, backgroundColor: colors.bg }]}>
            <Skeleton width={PHOTO} height={PHOTO} r={PHOTO / 2} />
          </View>
          <View style={[styles.name, { gap: 8 }]}>
            <Skeleton width="80%" height={48} />
            <Skeleton width="90%" height={48} />
          </View>
          <Row gap={8}>
            <Skeleton width={26} height={26} r={13} />
            <Skeleton width="55%" />
          </Row>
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
/** barva hlavičky s rekordy, stejná ve světlém i tmavém režimu */
export const PROFILE_FILL = FLAG.blue;
/** průměr fotky, okraj kolem ní a zaoblení bílé plochy */
const PHOTO = 112;
const RING = 6;
const CORNER = 30;

const ITALIC = [{ skewX: '-9deg' }] as const;

const styles = StyleSheet.create({
  hero: { backgroundColor: PROFILE_FILL, paddingHorizontal: 20, paddingTop: 4, paddingBottom: 38 + CORNER },
  heroDesktop: { paddingTop: 24, borderTopLeftRadius: CORNER, borderTopRightRadius: CORNER },
  above: { position: 'absolute', left: 0, right: 0, bottom: '100%', height: 1000, backgroundColor: PROFILE_FILL },
  lifts: { flexDirection: 'row', justifyContent: 'space-between', maxWidth: 400 },
  twoLifts: { justifyContent: 'flex-start', gap: 36 },
  body: {
    marginTop: -CORNER,
    borderTopLeftRadius: CORNER,
    borderTopRightRadius: CORNER,
    paddingHorizontal: SIDE_PAD,
    paddingTop: 26,
    paddingBottom: 16,
    gap: 16,
  },
  photo: { position: 'absolute', top: -26, right: 16, borderWidth: RING, borderRadius: PHOTO / 2 + RING, zIndex: 1 },
  // jméno vedle fotky; řádek s klubem začíná až pod ní
  name: { marginRight: PHOTO + RING * 2 + 8, minHeight: PHOTO + RING * 2 - 48 },
  meta: { flexShrink: 1, fontFamily: FONTS.medium, fontSize: 13, lineHeight: 20 },
  liftValue: { fontFamily: FONTS.black, fontVariant: ['tabular-nums'], transform: ITALIC },
  gridHeader: {
    justifyContent: 'space-between',
    paddingHorizontal: SIDE_PAD,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 2 },
  tileMeta: { position: 'absolute', left: 8, right: 8, bottom: 8 },
});
