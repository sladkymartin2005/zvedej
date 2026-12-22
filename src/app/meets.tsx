import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, SectionList, StyleSheet, View } from 'react-native';
import { ClubBadge } from '../components/ClubBadge';
import { isMedal, Medal } from '../components/Medal';
import { Button, Header, IconButton, PressScale, Row, Screen, T } from '../components/ui';
import { getClub } from '../lib/clubs';
import { formatDate } from '../lib/date';
import { plural } from '../lib/i18n';
import { bestLifts, MEET_LIFTS, meetsByYear, meetValue, yearBests, type MeetLift } from '../lib/meets';
import { FONTS } from '../lib/theme';
import type { Meet } from '../lib/types';
import { formatWeight } from '../lib/units';
import { useSettings } from '../providers/SettingsProvider';
import { useTraining } from '../providers/TrainingProvider';

const add = () => router.push('/meet-edit');
// otevřeno přímým odkazem (nebo po obnovení stránky) není kam se vrátit
const back = () => (router.canGoBack() ? router.back() : router.replace('/profile'));
const LABEL = { snatch: 'pr.snatch', cleanJerk: 'pr.cj', total: 'pr.total' } as const;

/** Historie vlastních závodů: nejlepší výkony a výsledky vybraného roku. */
export default function MeetsScreen() {
  const { t, settings, colors } = useSettings();
  const { data } = useTraining();
  const meets = useMemo(() => data.meets ?? [], [data.meets]);
  const sections = useMemo(() => meetsByYear(meets), [meets]);
  const [picked, setPicked] = useState<string | null>(null);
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
                {t(LABEL[l])}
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
    </Screen>
  );
}

/** Přepínač roků a nejlepší výkony vybraného roku. */
function Best({ year, meets, years, onYear }: { year: string; meets: Meet[]; years: string[]; onYear: (y: string) => void }) {
  const { t, settings, colors, tap } = useSettings();
  const best = bestLifts(meets);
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
      <T v="h3">{t('meet.best', { year })}</T>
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
  );
}

function MeetRow({ meet, best }: { meet: Meet; best: Partial<Record<MeetLift, boolean>> }) {
  const { t, settings, colors, locale } = useSettings();
  const badge = getClub(meet.clubId);
  const club = badge?.name ?? meet.clubName;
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
      </View>
      {MEET_LIFTS.map((l) => {
        const kg = meetValue(meet, l);
        return (
          <T
            key={l}
            tabular
            color={best[l] ? colors.accentText : undefined}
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
  head: { flexDirection: 'row', alignItems: 'baseline', borderBottomWidth: 2, marginTop: 32, paddingBottom: 8 },
  year: { minHeight: 44, justifyContent: 'center', borderBottomWidth: 2 },
  row: { flexDirection: 'row', paddingVertical: 14 },
  // sloupce výsledků drží stejnou šířku v záhlaví i v řádcích
  snatch: { width: 36, textAlign: 'right' },
  cleanJerk: { width: 54, textAlign: 'right' },
  total: { width: 58, textAlign: 'right' },
});
