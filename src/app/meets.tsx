import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, SectionList, StyleSheet, View } from 'react-native';
import { ClubBadge } from '../components/ClubBadge';
import { MeetChart } from '../components/MeetChart';
import { isMedal, Medal } from '../components/Medal';
import { Button, Header, IconButton, PressScale, Row, Screen, Segmented, T } from '../components/ui';
import { getClub } from '../lib/clubs';
import { formatDate } from '../lib/date';
import { plural } from '../lib/i18n';
import { bestLifts, bestMeet, LIFT_LABEL, MEET_LIFTS, meetsByYear, meetTotal, yearBests, type MeetLift } from '../lib/meets';
import { FONTS } from '../lib/theme';
import type { Meet } from '../lib/types';
import { formatWeight } from '../lib/units';
import { useAuth } from '../providers/AuthProvider';
import { useSettings } from '../providers/SettingsProvider';
import { useTraining } from '../providers/TrainingProvider';

const add = () => router.push('/meet-edit');
// otevřeno přímým odkazem (nebo po obnovení stránky) není kam se vrátit
const back = () => (router.canGoBack() ? router.back() : router.replace('/profile'));

/** Historie vlastních závodů: nejlepší výkony a výsledky vybraného roku. */
export default function MeetsScreen() {
  const { t, settings, colors } = useSettings();
  const { data } = useTraining();
  const gender = useAuth().profile?.gender ?? null;
  const meets = useMemo(() => data.meets ?? [], [data.meets]);
  const sections = useMemo(() => meetsByYear(meets), [meets]);
  const [picked, setPicked] = useState<string | null>(null);
  const [tab, setTab] = useState<'list' | 'chart'>('list');
  // vybraný rok mohl zmizet smazáním posledního závodu
  const shown = sections.find((s) => s.title === picked) ?? sections[0];
  const top = useMemo(() => yearBests(shown?.data ?? []), [shown]);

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
      {meets.length ? (
        <Segmented
          options={[
            { key: 'list', label: t('meet.tabList') },
            { key: 'chart', label: t('meet.chart') },
          ]}
          value={tab}
          onChange={setTab}
          style={{ marginHorizontal: 20, marginTop: 12 }}
        />
      ) : null}
      {meets.length && tab === 'chart' ? (
        <ScrollView contentContainerStyle={{ flexGrow: 1, padding: 20, paddingBottom: 12 }}>
          <MeetChart meets={meets} gender={gender} />
        </ScrollView>
      ) : (
        <SectionList
          // obrazovka ukazuje vždy jeden rok, přepíná se nahoře
          sections={shown ? [shown] : []}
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
            shown ? (
              <Best year={shown.title} meets={shown.data} years={sections.map((s) => s.title)} onYear={setPicked} />
            ) : undefined
          }
          renderSectionHeader={({ section }) => (
            <View style={[styles.head, { borderBottomColor: colors.outline }]}>
              <T v="h3" style={{ flex: 1 }}>
                {plural(settings.lang, 'meet', section.data.length)}
              </T>
              {MEET_LIFTS.map((l) => (
                <T key={l} v="caption" muted style={styles[l]}>
                  {t(LIFT_LABEL[l])}
                </T>
              ))}
            </View>
          )}
          ItemSeparatorComponent={() => <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border }} />}
          renderItem={({ item }) => (
            <MeetRow meet={item} best={{ snatch: top.snatch === item.id, cleanJerk: top.cleanJerk === item.id }} />
          )}
          ListFooterComponent={
            meets.length ? (
              <T v="caption" color={colors.accentText} style={{ marginTop: 16 }}>
                {t('meet.prLegend')}
              </T>
            ) : undefined
          }
        />
      )}
    </Screen>
  );
}

/** Přepínač roků a nejlepší výkony vybraného roku. */
function Best({ year, meets, years, onYear }: { year: string; meets: Meet[]; years: string[]; onYear: (y: string) => void }) {
  const { t, colors, tap, locale } = useSettings();
  const one = bestMeet(meets);
  return (
    <View style={{ gap: 12 }}>
      {years.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 24 }}>
          {years.map((y) => {
            const on = y === year;
            return (
              <Pressable
                key={y}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                hitSlop={{ left: 12, right: 12 }}
                onPress={() => {
                  tap();
                  onYear(y);
                }}
                style={[styles.year, { borderBottomColor: on ? colors.outline : 'transparent' }]}
              >
                <T tabular muted={!on} style={{ fontFamily: FONTS.bold }}>
                  {y}
                </T>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}
      <Lifts title={t('meet.best', { year })} hint={t('meet.bestHint')} values={bestLifts(meets)} />
      {one ? (
        <Lifts
          title={t('meet.bestOne')}
          hint={t('meet.bestOneHint', { meet: `${one.name || one.place} ${formatDate(one.date, locale)}` })}
          values={{ snatch: one.snatch, cleanJerk: one.cleanJerk, total: meetTotal(one) }}
        />
      ) : null}
    </View>
  );
}

function Lifts({ title, hint, values }: { title: string; hint: string; values: Record<MeetLift, number | null> }) {
  const { t, settings } = useSettings();
  return (
    <View style={{ marginBottom: 16 }}>
      <T v="h3">{title}</T>
      <T v="small" muted>
        {hint}
      </T>
      <Row gap={8} style={{ marginTop: 8 }}>
        {MEET_LIFTS.map((l) => (
          <View key={l} style={{ flex: 1 }}>
            <T v="h1">{formatWeight(values[l], settings.unit, { suffix: false })}</T>
            <T v="small" muted>
              {t(LIFT_LABEL[l])}
            </T>
          </View>
        ))}
      </Row>
    </View>
  );
}

function MeetRow({ meet, best }: { meet: Meet; best: Partial<Record<MeetLift, boolean>> }) {
  const { t, settings, colors, locale } = useSettings();
  const kg = { snatch: meet.snatch, cleanJerk: meet.cleanJerk, total: meetTotal(meet) };
  const badge = getClub(meet.clubId);
  const club = badge?.name ?? meet.clubName;
  const day = formatDate(meet.date, locale, { day: 'numeric', month: 'numeric' });
  return (
    <PressScale
      scaleTo={0.98}
      onPress={() => router.push({ pathname: '/meet-edit', params: { id: meet.id } })}
      style={styles.row}
    >
      <T style={{ fontFamily: FONTS.bold }}>{meet.name || meet.place}</T>
      <View style={{ flexDirection: 'row' }}>
        <T v="small" muted style={{ flex: 1 }}>
          {day}
        </T>
        {MEET_LIFTS.map((l) => (
          <T
            key={l}
            tabular
            color={best[l] ? colors.accentText : undefined}
            style={[styles[l], l === 'total' && { fontFamily: FONTS.bold }]}
          >
            {kg[l] ? formatWeight(kg[l], settings.unit, { suffix: false }) : '–'}
          </T>
        ))}
      </View>
      {meet.name && meet.place ? (
        <T v="small" muted>
          {meet.place}
        </T>
      ) : null}
      {club ? (
        <Row gap={6}>
          {badge ? <ClubBadge club={badge} size={18} /> : null}
          <T v="small" muted style={{ flex: 1 }}>
            {club}
          </T>
        </Row>
      ) : null}
      {isMedal(meet.rank) ? (
        <View accessible accessibilityLabel={t(`meet.medal.${meet.rank}`)} style={{ marginTop: 4 }}>
          <Medal rank={meet.rank} size={26} />
        </View>
      ) : meet.rank ? (
        <T v="small" muted>
          {t('meet.rankValue', { n: meet.rank })}
        </T>
      ) : null}
    </PressScale>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'baseline', borderBottomWidth: 2, marginTop: 32, paddingBottom: 8 },
  year: { minHeight: 44, justifyContent: 'center', borderBottomWidth: 2 },
  row: { paddingVertical: 14, gap: 2 },
  // sloupce výsledků drží stejnou šířku v záhlaví i v řádcích
  snatch: { width: 36, textAlign: 'right' },
  cleanJerk: { width: 52, textAlign: 'right' },
  total: { width: 56, textAlign: 'right' },
});
