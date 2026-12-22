import { router } from 'expo-router';
import React, { useMemo } from 'react';
import { SectionList, StyleSheet, View } from 'react-native';
import { Button, Header, IconButton, PressScale, Screen, T } from '../components/ui';
import { formatCategory } from '../lib/categories';
import { getClub } from '../lib/clubs';
import { parseISODate } from '../lib/date';
import { bestLifts, meetRecords, meetsByYear, meetValue, MEET_LIFTS, type MeetLift } from '../lib/meets';
import { FONTS, radius, rounded } from '../lib/theme';
import type { Meet } from '../lib/types';
import { formatWeight } from '../lib/units';
import { useSettings } from '../providers/SettingsProvider';
import { useTraining } from '../providers/TrainingProvider';

const add = () => router.push('/meet-edit');
// otevřeno přímým odkazem (nebo po obnovení stránky) není kam se vrátit
const back = () => (router.canGoBack() ? router.back() : router.replace('/profile'));
const where = (m: Meet) => m.name || m.place;

/** Historie vlastních závodů: nejlepší výkony a závody po letech. */
export default function MeetsScreen() {
  const { t, settings, colors } = useSettings();
  const { data } = useTraining();
  const meets = useMemo(() => data.meets ?? [], [data.meets]);
  const sections = useMemo(() => meetsByYear(meets), [meets]);
  const records = useMemo(() => meetRecords(meets), [meets]);
  const yearBest = useMemo(() => new Map(sections.map((s) => [s.title, bestLifts(s.data).total])), [sections]);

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
            <T v="h1">{t('meet.emptyTitle')}</T>
            <T muted style={{ marginBottom: 8 }}>
              {t('meet.empty')}
            </T>
            <Button title={t('meet.add')} onPress={add} />
          </View>
        }
        ListHeaderComponent={meets.length ? <Best meets={meets} /> : undefined}
        renderSectionHeader={({ section }) => (
          <View style={styles.year}>
            <T v="h1">{section.title}</T>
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

const LABEL = { snatch: 'pr.snatch', cleanJerk: 'pr.cj', total: 'pr.total' } as const;

/** Nejlepší výkony ve stejném pruhu mezi silnými linkami jako rekordy na profilu. */
function Best({ meets }: { meets: Meet[] }) {
  const { t, settings, colors } = useSettings();
  const best = bestLifts(meets);
  return (
    <View style={{ gap: 8 }}>
      <T v="h3">{t('meet.best')}</T>
      <View style={[styles.best, { borderColor: colors.text }]}>
        {MEET_LIFTS.map((l) => (
          <View key={l} style={{ flex: 1 }}>
            <T style={styles.bestValue}>{best[l] ? formatWeight(best[l], settings.unit, { suffix: false }) : '–'}</T>
            <T v="small" muted>
              {t(LABEL[l])}
            </T>
          </View>
        ))}
      </View>
    </View>
  );
}

function MeetRow({ meet, records }: { meet: Meet; records: MeetLift[] }) {
  const { t, settings, colors, locale } = useSettings();
  const d = parseISODate(meet.date);
  const month = new Intl.DateTimeFormat(locale, { month: 'short' }).format(d).replace('.', '');
  const club = getClub(meet.clubId)?.name ?? meet.clubName;
  const list = (...x: (string | null | undefined | false | 0)[]) => x.filter(Boolean).join(', ');
  const info = list(meet.name && meet.place, club);
  const result = list(
    meet.rank && t('meet.rankValue', { n: meet.rank }),
    meet.weightCategory && formatCategory(meet.weightCategory),
  );
  return (
    <PressScale
      scaleTo={0.98}
      onPress={() => router.push({ pathname: '/meet-edit', params: { id: meet.id } })}
      style={styles.row}
    >
      <View style={[styles.dateBox, { backgroundColor: colors.primary }]}>
        <T v="h2" color="#FFF" style={{ lineHeight: 26 }}>
          {d.getDate()}
        </T>
        <T v="caption" color="rgba(255,255,255,0.92)" style={{ fontWeight: '700', textTransform: 'uppercase' }}>
          {month}
        </T>
      </View>
      <View style={{ flex: 1 }}>
        <T v="h3" numberOfLines={2}>
          {where(meet)}
        </T>
        {info ? (
          <T v="small" muted numberOfLines={2}>
            {info}
          </T>
        ) : null}
        {result ? <T v="small">{result}</T> : null}
        <View style={styles.lifts}>
          {MEET_LIFTS.map((l) => {
            const kg = meetValue(meet, l);
            return (
              <View key={l} style={{ flex: 1 }}>
                <T style={styles.value} color={records.includes(l) ? colors.accentText : undefined}>
                  {kg ? formatWeight(kg, settings.unit, { suffix: false }) : '–'}
                </T>
                <T v="caption" muted>
                  {t(LABEL[l])}
                </T>
              </View>
            );
          })}
        </View>
        {meet.note ? (
          <T v="small" muted numberOfLines={3} style={{ marginTop: 8 }}>
            {meet.note}
          </T>
        ) : null}
      </View>
    </PressScale>
  );
}

/** stejná kurzíva jako u rekordů na profilu */
const FIGURE = {
  fontFamily: FONTS.black,
  fontVariant: ['tabular-nums' as const],
  transform: [{ skewX: '-9deg' }],
};

const styles = StyleSheet.create({
  best: { flexDirection: 'row', gap: 12, borderTopWidth: 3, borderBottomWidth: 3, paddingVertical: 10 },
  bestValue: { ...FIGURE, fontSize: 36, lineHeight: 42, letterSpacing: -1.2 },
  year: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 28 },
  row: { flexDirection: 'row', gap: 14, paddingVertical: 16 },
  dateBox: { width: 56, height: 60, ...rounded(radius.md), alignItems: 'center', justifyContent: 'center' },
  lifts: { flexDirection: 'row', gap: 12, marginTop: 10 },
  value: { ...FIGURE, fontSize: 24, lineHeight: 28, letterSpacing: -0.6 },
});
