import { router } from 'expo-router';
import React, { useMemo } from 'react';
import { SectionList, StyleSheet, View } from 'react-native';
import { isMedal, Medal } from '../components/Medal';
import { Button, Header, IconButton, PressScale, Row, Screen, T } from '../components/ui';
import { getClub } from '../lib/clubs';
import { formatDate } from '../lib/date';
import { bestLifts, MEET_LIFTS, meetRecords, meetsByYear, meetValue, type MeetLift } from '../lib/meets';
import { FONTS } from '../lib/theme';
import type { Meet } from '../lib/types';
import { formatWeight } from '../lib/units';
import { useSettings } from '../providers/SettingsProvider';
import { useTraining } from '../providers/TrainingProvider';

const add = () => router.push('/meet-edit');
// otevřeno přímým odkazem (nebo po obnovení stránky) není kam se vrátit
const back = () => (router.canGoBack() ? router.back() : router.replace('/profile'));
const LABEL = { snatch: 'pr.snatch', cleanJerk: 'pr.cj', total: 'pr.total' } as const;

/** Historie vlastních závodů: nejlepší výkony a výsledky po letech. */
export default function MeetsScreen() {
  const { t, settings, colors } = useSettings();
  const { data } = useTraining();
  const meets = useMemo(() => data.meets ?? [], [data.meets]);
  const sections = useMemo(() => meetsByYear(meets), [meets]);
  const records = useMemo(() => meetRecords(meets), [meets]);
  const best = useMemo(() => bestLifts(meets), [meets]);
  const hasRecord = [...records.values()].some((r) => r.length > 0);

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
        contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
        ListEmptyComponent={
          <View style={{ gap: 16, alignItems: 'flex-start' }}>
            <T muted>{t('meet.empty')}</T>
            <Button title={t('meet.add')} onPress={add} />
          </View>
        }
        ListHeaderComponent={
          meets.length ? (
            <View style={{ gap: 6 }}>
              <T v="small" muted>
                {t('meet.best')}
              </T>
              <Row gap={28}>
                {MEET_LIFTS.map((l) => (
                  <View key={l}>
                    <T v="h1">{formatWeight(best[l], settings.unit, { suffix: false })}</T>
                    <T v="small" muted>
                      {t(LABEL[l])}
                    </T>
                  </View>
                ))}
              </Row>
            </View>
          ) : undefined
        }
        renderSectionHeader={({ section }) => (
          <View style={[styles.head, { borderBottomColor: colors.text }]}>
            <T v="h3" style={{ flex: 1 }}>
              {section.title}
            </T>
            {MEET_LIFTS.map((l) => (
              <T key={l} v="caption" muted style={styles[l]}>
                {t(LABEL[l])}
              </T>
            ))}
          </View>
        )}
        ItemSeparatorComponent={() => <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border }} />}
        renderItem={({ item }) => <MeetRow meet={item} records={records.get(item.id) ?? []} />}
        ListFooterComponent={
          hasRecord ? (
            <T v="caption" color={colors.accentText} style={{ marginTop: 16 }}>
              {t('meet.prLegend')}
            </T>
          ) : undefined
        }
      />
    </Screen>
  );
}

function MeetRow({ meet, records }: { meet: Meet; records: MeetLift[] }) {
  const { t, settings, colors, locale } = useSettings();
  const club = getClub(meet.clubId)?.name ?? meet.clubName;
  const day = formatDate(meet.date, locale, { day: 'numeric', month: 'numeric' });
  return (
    <PressScale
      scaleTo={0.98}
      onPress={() => router.push({ pathname: '/meet-edit', params: { id: meet.id } })}
      style={styles.row}
    >
      <View style={{ flex: 1, paddingRight: 8, gap: 2 }}>
        <T style={{ fontFamily: FONTS.bold }}>{meet.name || meet.place}</T>
        <T v="small" muted>
          {[day, meet.name && meet.place].filter(Boolean).join(' ')}
        </T>
        {club ? (
          <T v="small" muted>
            {club}
          </T>
        ) : null}
        {isMedal(meet.rank) ? (
          <View accessible accessibilityLabel={t(`meet.medal.${meet.rank}`)} style={{ marginTop: 4 }}>
            <Medal rank={meet.rank} size={20} />
          </View>
        ) : meet.rank ? (
          <T v="small" muted>
            {t('meet.rankValue', { n: meet.rank })}
          </T>
        ) : null}
      </View>
      {MEET_LIFTS.map((l) => {
        const kg = meetValue(meet, l);
        return (
          <T
            key={l}
            tabular
            color={records.includes(l) ? colors.accentText : undefined}
            style={[styles[l], l === 'total' && { fontFamily: FONTS.bold }]}
          >
            {kg ? formatWeight(kg, settings.unit, { suffix: false }) : '–'}
          </T>
        );
      })}
    </PressScale>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'baseline', borderBottomWidth: 1, marginTop: 32, paddingBottom: 8 },
  row: { flexDirection: 'row', paddingVertical: 14 },
  // sloupce výsledků drží stejnou šířku v záhlaví i v řádcích
  snatch: { width: 36, textAlign: 'right' },
  cleanJerk: { width: 54, textAlign: 'right' },
  total: { width: 58, textAlign: 'right' },
});
