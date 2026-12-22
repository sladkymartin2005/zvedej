import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { api, type UserStats } from '../../lib/api';
import { ageGroupLabel, formatCategory, sinclairTotal } from '../../lib/categories';
import { getClub } from '../../lib/clubs';
import { formatMonth } from '../../lib/date';
import type { ChallengeVideo, Profile } from '../../lib/types';
import { formatNumber, toDisplay } from '../../lib/units';
import { useSettings } from '../../providers/SettingsProvider';
import { BLUE, FONTS } from '../../lib/theme';
import { ClubBadge } from '../ClubBadge';
import { Avatar, Banner, Empty, Row, T } from '../ui';
import { ProfileName } from './ProfileName';
import { ProfileRow } from './ProfileRow';
import { SocialActions } from './SocialActions';
import { TrainingPrs } from './TrainingPrs';

export function ProfileView({ profile, own, onRefresh }: { profile: Profile; own: boolean; onRefresh?: () => Promise<void> }) {
  const { t, colors, settings, locale } = useSettings();
  const { width } = useWindowDimensions();
  const [stats, setStats] = useState<UserStats>({ videos: 0, likes: 0, wins: 0 });
  const [videos, setVideos] = useState<ChallengeVideo[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const club = getClub(profile.clubId);
  const name = `${profile.firstName} ${profile.lastName}`.trim();
  const total = profile.prSnatch && profile.prCleanJerk ? profile.prSnatch + profile.prCleanJerk : null;
  const sinclair =
    total && profile.gender && profile.bodyweight ? sinclairTotal(profile.gender, profile.bodyweight, Math.round(total)) : null;
  const tile = Math.floor((width - 4) / 3);
  const category = [
    profile.ageGroup ? ageGroupLabel(profile.ageGroup, profile.gender, settings.lang) : null,
    profile.weightCategory
      ? profile.weightCategory.startsWith('+')
        ? formatCategory(profile.weightCategory)
        : t('pr.upTo', { w: formatCategory(profile.weightCategory) })
      : null,
  ]
    .filter(Boolean)
    .join(' ')
    // kategorie se nerozdělí, při dlouhém názvu klubu přejde na další řádek celá
    .replace(/ /g, '\u00A0');
  const openClub = () => router.push(`/club/${profile.clubId}`);
  const incomplete = own && (!profile.clubId || !profile.weightCategory || !profile.prSnatch);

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
      {/* poslední řádek končí hned u linky nad videi, ať je stejně vysoký jako ten nad ním */}
      <View style={[styles.body, own && !incomplete && { paddingBottom: 0 }]}>
        <View style={{ gap: 18 }}>
          <Row gap={16}>
            <ProfileName firstName={profile.firstName} lastName={profile.lastName} />
            <Avatar uri={profile.avatarUrl} name={name} size={96} />
          </Row>
          {club || category ? (
            <Row gap={10}>
              {club ? (
                <Pressable onPress={openClub} hitSlop={8} accessibilityRole="link" accessibilityLabel={club.name}>
                  <ClubBadge club={club} size={30} />
                </Pressable>
              ) : null}
              <T style={styles.meta}>
                {club ? <T style={styles.meta} onPress={openClub}>{club.name}</T> : null}
                {club && category ? <T style={styles.meta} muted>{' \u00A0/\u00A0 '}</T> : null}
                {category}
              </T>
            </Row>
          ) : null}
          {profile.motto ? (
            <T muted style={{ fontStyle: 'italic' }}>
              „{profile.motto}“
            </T>
          ) : null}
        </View>

        {/* závodní rekordy mezi dvěma silnými linkami */}
        <View style={{ gap: 12 }}>
          <T style={styles.heading}>{t('pr.prs')}</T>
          <View style={[styles.lines, { borderColor: colors.text }]}>
            <Lift label={t('pr.snatch')} value={profile.prSnatch} />
            <View style={[styles.vsep, { backgroundColor: colors.border }]} />
            <Lift label={t('pr.cj')} value={profile.prCleanJerk} />
            <View style={[styles.vsep, { backgroundColor: colors.border }]} />
            <Lift label={t('pr.total')} value={total} />
          </View>
          {sinclair !== null ? (
            <Row style={styles.sinclairRow}>
              <T style={styles.heading}>{t('pr.sinclair')}</T>
              <T style={styles.sinclairValue} color={colors.nameText}>
                {formatNumber(sinclair, 1)}
              </T>
            </Row>
          ) : null}
        </View>

        {own ? (
          <View>
            <TrainingPrs />
            {/* seznam závodů ostatní nevidí */}
            <ProfileRow title={t('meet.title')} onPress={() => router.push('/meets')} />
          </View>
        ) : (
          <SocialActions userId={profile.id} />
        )}
        {incomplete && <Banner text={t('pr.completeProfile')} />}
      </View>

      <Row style={[styles.gridHeader, { borderColor: colors.border }]}>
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
        <View style={styles.grid}>
          {videos.map((v, i) => (
            <Pressable
              key={v.id}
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
                <Row gap={3}>
                  <Ionicons name="heart" size={12} color="#FFF" />
                  <T v="caption" color="#FFF" style={{ fontWeight: '700' }}>
                    {v.likesCount}
                  </T>
                </Row>
                <T v="caption" color="#FFF" numberOfLines={1}>
                  {formatMonth(v.month, locale)}
                </T>
              </View>
            </Pressable>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

/** číslo rekordu – kurzíva jako jméno (zkosením, ať funguje i s vlastním písmem na iOS) */
function Lift({ label, value }: { label: string; value: number | null | undefined }) {
  const { settings, colors } = useSettings();
  return (
    <View style={{ flex: 1, alignItems: 'center', paddingVertical: 16, gap: 4 }}>
      <T style={styles.liftValue} color={colors.text}>
        {value ? formatNumber(toDisplay(value, settings.unit), 0) : '—'}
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

const ITALIC = [{ skewX: '-9deg' }] as const;

const styles = StyleSheet.create({
  body: { paddingHorizontal: 20, paddingTop: 24, paddingBottom: 32, gap: 30 },
  meta: { flexShrink: 1, fontFamily: FONTS.medium, fontSize: 15, lineHeight: 22 },
  heading: { fontFamily: FONTS.semi, fontSize: 16 },
  lines: { flexDirection: 'row', borderTopWidth: 3, borderBottomWidth: 3 },
  vsep: { width: StyleSheet.hairlineWidth, marginVertical: 14 },
  liftValue: {
    fontFamily: FONTS.black,
    fontSize: 38,
    lineHeight: 44,
    letterSpacing: -1.5,
    fontVariant: ['tabular-nums'],
    transform: ITALIC,
  },
  sinclairRow: { justifyContent: 'space-between', alignItems: 'center', paddingTop: 8 },
  sinclairValue: {
    fontFamily: FONTS.black,
    fontSize: 40,
    lineHeight: 46,
    letterSpacing: -1.5,
    fontVariant: ['tabular-nums'],
    transform: ITALIC,
    paddingRight: 4,
  },
  gridHeader: {
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 2 },
  tileMeta: { position: 'absolute', left: 6, right: 6, bottom: 6, gap: 1 },
});
