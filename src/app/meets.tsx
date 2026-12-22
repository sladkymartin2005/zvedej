import { router } from 'expo-router';
import React, { useMemo } from 'react';
import { SectionList, StyleSheet, View } from 'react-native';
import { BarbellEnd, LiftLine, TotalLine } from '../components/meets/Barbell';
import { Button, Header, IconButton, PressScale, Row, Screen, T } from '../components/ui';
import { formatCategory } from '../lib/categories';
import { getClub } from '../lib/clubs';
import { formatDate } from '../lib/date';
import { bestLifts, bestMeet, meetRecords, meetsByYear, meetTotal, type MeetLift } from '../lib/meets';
import { FONTS } from '../lib/theme';
import type { Gender, Meet } from '../lib/types';
import { formatWeight } from '../lib/units';
import { useAuth } from '../providers/AuthProvider';
import { useSettings } from '../providers/SettingsProvider';
import { useTraining } from '../providers/TrainingProvider';

const add = () => router.push('/meet-edit');
// otevřeno přímým odkazem (nebo po obnovení stránky) není kam se vrátit
const back = () => (router.canGoBack() ? router.back() : router.replace('/profile'));
const where = (m: Meet) => m.name || m.place;

/** Historie vlastních závodů: nejlepší závod jako součet na naložených osách a výsledková listina po letech. */
export default function MeetsScreen() {
  const { t, settings, colors } = useSettings();
  const { profile } = useAuth();
  const { data } = useTraining();
  const meets = useMemo(() => data.meets ?? [], [data.meets]);
  const sections = useMemo(() => meetsByYear(meets), [meets]);
  const records = useMemo(() => meetRecords(meets), [meets]);
  const yearBest = useMemo(() => new Map(sections.map((s) => [s.title, bestLifts(s.data).total])), [sections]);
  const gender = profile?.gender ?? null;

  /** o kolik se nejlepší dvojboj roku liší od předchozího roku se závody */
  const change = (year: string) => {
    const prev = sections[sections.findIndex((s) => s.title === year) + 1]?.title;
    const now = yearBest.get(year);
    const was = prev ? yearBest.get(prev) : null;
    if (!prev || !now || !was || now === was) return null;
    const diff = `${now > was ? '+' : '−'}${formatWeight(Math.abs(now - was), settings.unit)}`;
    return t('meet.vsYear', { diff, year: prev });
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <Header
        left={<IconButton name="chevron-back" onPress={back} label={t('common.back')} />}
        title={t('meet.title')}
        right={
          meets.length ? (
            <IconButton name="add" size={28} onPress={add} label={t('meet.add')} style={{ marginLeft: 'auto' }} />
          ) : undefined
        }
      />
      <SectionList
        sections={sections}
        keyExtractor={(m) => m.id}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        ListEmptyComponent={
          <View style={{ gap: 12, paddingTop: 16 }}>
            <BarbellEnd kg={null} gender={gender} />
            <T v="h1">{t('meet.emptyTitle')}</T>
            <T muted style={{ marginBottom: 8 }}>
              {t('meet.empty')}
            </T>
            <Button title={t('meet.add')} onPress={add} />
          </View>
        }
        ListHeaderComponent={meets.length ? <Best meets={meets} gender={gender} /> : undefined}
        renderSectionHeader={({ section }) => (
          <View style={[styles.year, { borderBottomColor: colors.text }]}>
            <T style={styles.yearText}>{section.title}</T>
            <T v="small" muted tabular>
              {change(section.title)}
            </T>
          </View>
        )}
        ItemSeparatorComponent={() => <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border }} />}
        renderItem={({ item }) => <MeetRow meet={item} records={records.get(item.id) ?? []} />}
        ListFooterComponent={
          [...records.values()].some((r) => r.length) ? (
            <T v="small" color={colors.accentText} style={{ marginTop: 20 }}>
              {t('meet.prLegend')}
            </T>
          ) : undefined
        }
      />
    </Screen>
  );
}

function Best({ meets, gender }: { meets: Meet[]; gender: Gender | null }) {
  const { t, settings, locale } = useSettings();
  const top = bestMeet(meets);
  if (!top) return null;
  const best = bestLifts(meets);
  // nejtěžší trh nebo nadhoz mohl padnout jinde než nejlepší dvojboj
  const elsewhere = (['snatch', 'cleanJerk'] as const).flatMap((l) => {
    const kg = best[l];
    const m = kg && kg > (top[l] ?? 0) ? meets.find((x) => x[l] === kg) : null;
    if (!m) return [];
    const lift = t(l === 'snatch' ? 'pr.snatch' : 'pr.cj').toLowerCase();
    return [t('meet.bestOther', { lift, kg: formatWeight(kg, settings.unit), where: where(m) })];
  });
  return (
    <View style={{ marginBottom: 8 }}>
      <T v="h3" style={{ marginBottom: 4 }}>
        {t('meet.bestMeet')}
      </T>
      <LiftLine label={t('pr.snatch')} kg={top.snatch} gender={gender} />
      <LiftLine label={t('pr.cj')} kg={top.cleanJerk} gender={gender} plus />
      <TotalLine label={t('pr.total')} kg={meetTotal(top)} note={`${where(top)}, ${formatDate(top.date, locale)}`} />
      {elsewhere.map((text) => (
        <T key={text} v="small" muted style={{ marginTop: 4 }}>
          {text}
        </T>
      ))}
    </View>
  );
}

/** Řádek výsledkové listiny. */
function MeetRow({ meet, records }: { meet: Meet; records: MeetLift[] }) {
  const { t, settings, colors, locale } = useSettings();
  const club = getClub(meet.clubId)?.name ?? meet.clubName;
  const total = meetTotal(meet);
  const day = formatDate(meet.date, locale, { day: 'numeric', month: 'long' });
  const ink = (l: MeetLift) => (records.includes(l) ? colors.accentText : undefined);
  const kg = (v: number | null) => (v ? formatWeight(v, settings.unit, { suffix: false }) : '–');
  const result = [
    meet.rank ? t('meet.rankValue', { n: meet.rank }) : null,
    meet.weightCategory ? formatCategory(meet.weightCategory) : null,
  ]
    .filter(Boolean)
    .join(', ');
  return (
    <PressScale
      scaleTo={0.98}
      onPress={() => router.push({ pathname: '/meet-edit', params: { id: meet.id } })}
      style={styles.row}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <T v="h3" numberOfLines={2}>
          {where(meet)}
        </T>
        <T v="small" muted numberOfLines={1}>
          {meet.name && meet.place ? `${day}, ${meet.place}` : day}
        </T>
        {club ? (
          <T v="small" muted numberOfLines={1}>
            {club}
          </T>
        ) : null}
        {result ? <T v="small">{result}</T> : null}
        {meet.note ? (
          <T v="small" muted numberOfLines={2}>
            {meet.note}
          </T>
        ) : null}
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        {total ? (
          <T style={styles.rowTotal} color={ink('total')}>
            {kg(total)}
          </T>
        ) : (
          <T v="small" muted style={{ lineHeight: 36 }}>
            {t('meet.noTotal')}
          </T>
        )}
        <Row gap={4}>
          <T tabular color={ink('snatch')} style={styles.part}>
            {kg(meet.snatch)}
          </T>
          <T muted>+</T>
          <T tabular color={ink('cleanJerk')} style={styles.part}>
            {kg(meet.cleanJerk)}
          </T>
        </Row>
      </View>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  year: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    borderBottomWidth: 3,
    marginTop: 24,
    paddingBottom: 4,
  },
  yearText: { fontFamily: FONTS.black, fontSize: 28, lineHeight: 34, letterSpacing: -0.8, transform: [{ skewX: '-9deg' }] },
  row: { flexDirection: 'row', gap: 16, paddingVertical: 14 },
  rowTotal: {
    fontFamily: FONTS.black,
    fontSize: 32,
    lineHeight: 36,
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
    transform: [{ skewX: '-9deg' }],
  },
  part: { fontFamily: FONTS.bold },
});
