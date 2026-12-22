import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo } from 'react';
import { SectionList, StyleSheet, View } from 'react-native';
import { Button, Card, Empty, Header, IconButton, Row, Screen, Stat, T } from '../components/ui';
import { formatCategory } from '../lib/categories';
import { getClub } from '../lib/clubs';
import { parseISODate } from '../lib/date';
import { plural } from '../lib/i18n';
import { bestLifts, meetRecords, meetsByYear, meetTotal, type MeetLift } from '../lib/meets';
import { radius, rounded } from '../lib/theme';
import type { Meet } from '../lib/types';
import { formatWeight } from '../lib/units';
import { useSettings } from '../providers/SettingsProvider';
import { useTraining } from '../providers/TrainingProvider';

const add = () => router.push('/meet-edit');
// otevřeno přímým odkazem (nebo po obnovení stránky) není kam se vrátit
const back = () => (router.canGoBack() ? router.back() : router.replace('/profile'));

/** Historie vlastních závodů: nejlepší výkony a seznam po letech. */
export default function MeetsScreen() {
  const { t, settings } = useSettings();
  const { data } = useTraining();
  const meets = useMemo(() => data.meets ?? [], [data.meets]);
  const sections = useMemo(() => meetsByYear(meets), [meets]);
  const records = useMemo(() => meetRecords(meets), [meets]);
  const best = useMemo(() => bestLifts(meets), [meets]);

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
          <Empty
            icon="trophy-outline"
            text={t('meet.empty')}
            action={<Button icon="add" title={t('meet.add')} onPress={add} />}
          />
        }
        ListHeaderComponent={
          meets.length ? (
            <Card style={{ gap: 12 }}>
              <T v="label" muted>
                {t('meet.best')}
              </T>
              <Row style={{ justifyContent: 'space-around' }}>
                <Stat value={formatWeight(best.snatch, settings.unit)} label={t('pr.snatch')} />
                <Stat value={formatWeight(best.cleanJerk, settings.unit)} label={t('pr.cj')} />
                <Stat value={formatWeight(best.total, settings.unit)} label={t('pr.total')} />
              </Row>
            </Card>
          ) : undefined
        }
        renderSectionHeader={({ section }) => (
          <Row style={{ justifyContent: 'space-between', marginTop: 20, marginBottom: 10 }}>
            <T v="h2">{section.title}</T>
            <T v="small" muted>
              {plural(settings.lang, 'meet', section.data.length)}
            </T>
          </Row>
        )}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        renderItem={({ item }) => <MeetCard meet={item} records={records.get(item.id) ?? []} />}
      />
    </Screen>
  );
}

function MeetCard({ meet, records }: { meet: Meet; records: MeetLift[] }) {
  const { t, colors, locale } = useSettings();
  const d = parseISODate(meet.date);
  const month = new Intl.DateTimeFormat(locale, { month: 'short' }).format(d).replace('.', '');
  const club = getClub(meet.clubId)?.name ?? meet.clubName;
  const info = [
    meet.rank ? t('meet.rankValue', { n: meet.rank }) : null,
    meet.weightCategory ? formatCategory(meet.weightCategory) : null,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <Card onPress={() => router.push({ pathname: '/meet-edit', params: { id: meet.id } })} style={{ gap: 12 }}>
      <Row gap={14}>
        <View style={[styles.dateBox, { backgroundColor: colors.primary }]}>
          <T v="h2" color="#FFF" style={{ lineHeight: 26 }}>
            {d.getDate()}
          </T>
          <T v="caption" color="rgba(255,255,255,0.92)" style={{ fontWeight: '700', textTransform: 'uppercase' }}>
            {month}
          </T>
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <T v="h3" numberOfLines={2}>
            {meet.name || meet.place}
          </T>
          {meet.name && meet.place ? <Line icon="location-outline" text={meet.place} /> : null}
          {club ? <Line icon="people-outline" text={club} /> : null}
          {info ? <Line icon="podium-outline" text={info} /> : null}
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </Row>
      <View style={[styles.lifts, { borderTopColor: colors.border }]}>
        <Lift label={t('pr.snatch')} kg={meet.snatch} pr={records.includes('snatch')} />
        <Lift label={t('pr.cj')} kg={meet.cleanJerk} pr={records.includes('cleanJerk')} />
        <Lift label={t('pr.total')} kg={meetTotal(meet)} pr={records.includes('total')} />
      </View>
      {meet.note ? (
        <T v="small" muted numberOfLines={3}>
          {meet.note}
        </T>
      ) : null}
    </Card>
  );
}

function Line({ icon, text }: { icon: React.ComponentProps<typeof Ionicons>['name']; text: string }) {
  const { colors } = useSettings();
  return (
    <Row gap={4}>
      <Ionicons name={icon} size={14} color={colors.textMuted} />
      <T v="small" muted numberOfLines={1} style={{ flex: 1 }}>
        {text}
      </T>
    </Row>
  );
}

function Lift({ label, kg, pr }: { label: string; kg: number | null; pr: boolean }) {
  const { t, settings, colors } = useSettings();
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 2 }}>
      <T v="h3" tabular>
        {formatWeight(kg, settings.unit)}
      </T>
      <Row gap={4}>
        <T v="caption" muted>
          {label}
        </T>
        {pr ? (
          <T v="caption" color={colors.accentText} style={{ fontWeight: '700' }}>
            {t('meet.pr')}
          </T>
        ) : null}
      </Row>
    </View>
  );
}

const styles = StyleSheet.create({
  dateBox: { width: 56, height: 60, ...rounded(radius.md), alignItems: 'center', justifyContent: 'center' },
  lifts: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 12 },
});
