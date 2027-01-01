import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, SectionList, StyleSheet, View } from 'react-native';
import { DayCell, monthOf, MonthView, YearView } from '../components/CalendarPicker';
import { ClubBadge } from '../components/ClubBadge';
import { MeetChart } from '../components/MeetChart';
import { isMedal, Medal } from '../components/Medal';
import { Button, Empty, Header, IconButton, ListItem, Loading, PressScale, Row, Screen, Segmented, T } from '../components/ui';
import { Sections, usePager } from '../components/Sections';
import { api } from '../lib/api';
import { getClub } from '../lib/clubs';
import { formatDate } from '../lib/date';
import { plural } from '../lib/i18n';
import {
  bestLifts,
  bestMeet,
  bestPoints,
  fillOrganizers,
  formatMetric,
  givesMedals,
  LIFT_LABEL,
  MEET_LIFTS,
  meetPoints,
  meetsByYear,
  meetTotal,
  sortMeets,
  yearBests,
  type MeetLift,
} from '../lib/meets';
import { FLAG, FONTS, GOLD, radius, rounded } from '../lib/theme';
import type { Gender, Meet } from '../lib/types';
import { formatNumber, formatWeight, toDisplay } from '../lib/units';
import { useAuth } from '../providers/AuthProvider';
import { useSettings } from '../providers/SettingsProvider';
import { useTraining } from '../providers/TrainingProvider';
import { useFeed } from '../hooks/useFeed';
import { useAttempt } from '../hooks/useRemote';
import { HitArea } from '../components/HitArea';

/** vedlejší text na barevné kartě se souhrnem roku */
const SOFT = 'rgba(255,255,255,0.85)';

const TABS = ['list', 'calendar', 'chart'] as const;
type Tab = (typeof TABS)[number];
const LIST_ONLY: readonly Tab[] = ['list'];

const add = () => router.push('/meet-edit');
const edit = (meet: Meet) => router.push({ pathname: '/meet-edit', params: { id: meet.id } });
// otevřeno přímým odkazem (nebo po obnovení stránky) není kam se vrátit
const back = () => (router.canGoBack() ? router.back() : router.replace('/profile'));

/** Historie závodů: vlastní, s parametrem `user` závody přítele (jen ke čtení). */
export default function MeetsScreen() {
  const { user } = useLocalSearchParams<{ user?: string }>();
  const { data, saveMeet } = useTraining();
  const { profile } = useAuth();
  const mine = useMemo(() => data.meets ?? [], [data.meets]);
  const { items } = useFeed('calendar');
  useEffect(() => {
    fillOrganizers(mine, items).forEach(saveMeet);
  }, [mine, items, saveMeet]);
  return user && user !== profile?.id ? (
    <FriendHistory key={user} userId={user} />
  ) : (
    <History meets={mine} gender={profile?.gender ?? null} own />
  );
}

function FriendHistory({ userId }: { userId: string }) {
  const { t } = useSettings();
  const [res, setRes] = useState<{ meets: Meet[] | null; gender: Gender | null; name: string } | null>(null);
  useEffect(() => {
    let alive = true;
    Promise.all([api.friendMeets(userId).catch(() => null), api.getProfile(userId).catch(() => null)]).then(([meets, p]) => {
      if (alive) setRes({ meets, gender: p?.gender ?? null, name: p ? `${p.firstName} ${p.lastName}`.trim() : '' });
    });
    return () => {
      alive = false;
    };
  }, [userId]);
  if (res?.meets) return <History meets={res.meets} gender={res.gender} name={res.name} own={false} />;
  return (
    <Screen edges={['top', 'bottom']}>
      <Header left={<IconButton name="chevron-back" onPress={back} label={t('common.back')} />} title={t('meet.title')} />
      {res ? <Empty icon="trophy-outline" text={t('meet.friendsOnly')} /> : <Loading like="line" />}
    </Screen>
  );
}

/** Nejlepší výkony a výsledky vybraného roku. */
function History({ meets, gender, name, own }: { meets: Meet[]; gender: Gender | null; name?: string; own: boolean }) {
  const { t, colors } = useSettings();
  const { profile, saveProfile } = useAuth();
  const attempt = useAttempt();
  const sections = useMemo(() => meetsByYear(meets), [meets]);
  const [picked, setPicked] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('list');
  const pager = usePager(0);
  // vybraný rok mohl zmizet smazáním posledního závodu
  const shown = sections.find((s) => s.title === picked) ?? sections[0];
  const top = useMemo(() => yearBests(shown?.data ?? []), [shown]);

  return (
    <Screen edges={['top', 'bottom']}>
      <Header
        left={<IconButton name="chevron-back" onPress={back} label={t('common.back')} />}
        title={t('meet.title')}
        right={
          own && meets.length ? (
            <IconButton name="add" size={28} onPress={add} label={t('meet.add')} style={{ marginLeft: 'auto' }} />
          ) : undefined
        }
      />
      {name ? <T style={{ fontFamily: FONTS.bold, marginHorizontal: 16, marginTop: 12 }}>{name}</T> : null}
      {meets.length ? (
        <Segmented
          pager={pager}
          options={[
            { key: 'list', label: t('meet.tabList') },
            { key: 'calendar', label: t('meet.tabCalendar') },
            { key: 'chart', label: t('meet.chart') },
          ]}
          value={tab}
          onChange={setTab}
          style={{ marginHorizontal: 16, marginTop: 12 }}
        />
      ) : null}
      <Sections pager={pager} keys={meets.length ? TABS : LIST_ONLY} value={meets.length ? tab : 'list'} onChange={setTab}>
        {(k) =>
          k === 'chart' ? (
            <ScrollView contentContainerStyle={{ flexGrow: 1, padding: 16, paddingBottom: 12 }}>
              <MeetChart meets={meets} gender={gender} own={own} />
            </ScrollView>
          ) : k === 'calendar' ? (
            <MeetCalendar meets={meets} gender={gender} own={own} />
          ) : (
            <SectionList
              // obrazovka ukazuje vždy jeden rok, přepíná se nahoře
              sections={shown ? [shown] : []}
              keyExtractor={(m) => m.id}
              stickySectionHeadersEnabled={false}
              contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
              ListEmptyComponent={
                <View style={{ alignItems: 'center' }}>
                  <Empty icon="trophy-outline" text={t(own ? 'meet.empty' : 'meet.emptyFriend')} />
                  {own ? <Button title={t('meet.add')} onPress={add} /> : null}
                </View>
              }
              ListHeaderComponent={
                shown ? (
                  <Best
                    year={shown.title}
                    meets={shown.data}
                    years={sections.map((s) => s.title)}
                    onYear={setPicked}
                    gender={gender}
                  />
                ) : undefined
              }
              renderSectionHeader={({ section }) => <ListHead count={section.data.length} />}
              ItemSeparatorComponent={() => <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border }} />}
              renderItem={({ item }) => (
                <MeetRow
                  meet={item}
                  gender={gender}
                  own={own}
                  best={{ snatch: top.snatch === item.id, cleanJerk: top.cleanJerk === item.id }}
                />
              )}
              ListFooterComponent={
                meets.length ? (
                  <View style={{ marginTop: 16, gap: 4 }}>
                    <T v="caption" color={colors.accentText}>
                      {t('meet.prLegend')}
                    </T>
                    {own || shown.data.some((m) => m.bodyweight) ? (
                      <T v="caption" color={colors.sinclair}>
                        {t('meet.sinclairLegend')}
                      </T>
                    ) : null}
                    {own && (!gender || shown.data.some((m) => !m.bodyweight)) ? (
                      <T v="caption" muted>
                        {t(gender ? 'meet.chartNoSinclair' : 'meet.genderHint')}
                      </T>
                    ) : null}
                    {own ? (
                      <View style={{ marginTop: 12, marginHorizontal: -16 }}>
                        <ListItem
                          icon="eye-outline"
                          title={t('pr.showBodyweight')}
                          subtitle={t('pr.showBodyweightHint')}
                          wrap
                          toggle={profile?.showBodyweight ?? false}
                          onToggle={(showBodyweight) => attempt(saveProfile({ showBodyweight }))}
                        />
                      </View>
                    ) : null}
                  </View>
                ) : undefined
              }
            />
          )
        }
      </Sections>
    </Screen>
  );
}

/** Počet závodů a názvy sloupců nad seznamem. */
function ListHead({ count }: { count: number }) {
  const { t, settings, colors, isDark } = useSettings();
  return (
    <View style={[styles.head, { borderBottomColor: isDark ? colors.border : colors.outline }]}>
      <T v="h3" style={{ flex: 1 }}>
        {plural(settings.lang, 'meet', count)}
      </T>
      {MEET_LIFTS.map((l) => (
        <T key={l} v="caption" muted style={styles[l]}>
          {t(LIFT_LABEL[l])}
        </T>
      ))}
    </View>
  );
}

/** Kalendář s vyznačenými dny závodů, pod ním závody zobrazeného měsíce. */
function MeetCalendar({ meets, gender, own }: { meets: Meet[]; gender: Gender | null; own: boolean }) {
  const { t, settings, colors, locale } = useSettings();
  const [view, setView] = useState<'month' | 'year'>('month');
  const list = useMemo(() => sortMeets(meets), [meets]);
  // otevře se na posledním závodě, ne na dnešku, kde často žádný není
  const [month, setMonth] = useState(() => monthOf(list[0].date));
  const shown = list.filter((m) => monthOf(m.date).getTime() === month.getTime());
  const away = (m: Meet) => Math.abs(monthOf(m.date).getTime() - month.getTime());
  const near = list.reduce((a, b) => (away(b) < away(a) ? b : a), list[0]);
  const year = month.getFullYear();
  const marked = useMemo(() => new Set(list.map((m) => m.date)), [list]);
  const inYear = list.filter((m) => m.date.startsWith(`${year}-`)).length;
  const picker = (
    <Segmented
      options={[
        { key: 'month', label: t('meet.calMonth') },
        { key: 'year', label: t('meet.calYear') },
      ]}
      value={view}
      onChange={setView}
      style={{ alignSelf: 'center', width: 180 }}
    />
  );
  if (view === 'year')
    return (
      <ScrollView key="year" contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 8, gap: 4 }}>
        {picker}
        <YearView
          year={year}
          marked={marked}
          summary={plural(settings.lang, 'meet', inYear)}
          onYear={(y) => setMonth(new Date(y, month.getMonth(), 1))}
          onMonth={(m) => {
            setMonth(m);
            setView('month');
          }}
        />
      </ScrollView>
    );
  return (
    <ScrollView key="month" contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 40, gap: 4 }}>
      {picker}
      <MonthView
        month={month}
        onMonth={setMonth}
        day={(iso) => {
          const m = shown.find((x) => x.date === iso);
          return (
            <DayCell
              iso={iso}
              fill={m ? colors.primary : undefined}
              onPress={m && own ? () => edit(m) : undefined}
              label={m ? `${formatDate(iso, locale)} ${m.name || m.place}` : undefined}
            />
          );
        }}
      />
      {shown.length ? (
        <>
          <ListHead count={shown.length} />
          {shown.map((m, i) => (
            <View key={m.id} style={{ borderTopWidth: i ? StyleSheet.hairlineWidth : 0, borderTopColor: colors.border }}>
              <MeetRow meet={m} gender={gender} own={own} />
            </View>
          ))}
        </>
      ) : (
        <View style={{ alignItems: 'center', gap: 12, marginTop: 8 }}>
          <T muted>{t('meet.calEmpty')}</T>
          <Button
            small
            kind="secondary"
            title={t('meet.calNearest', { month: formatDate(near.date, locale, { month: 'long', year: 'numeric' }) })}
            onPress={() => setMonth(monthOf(near.date))}
          />
        </View>
      )}
    </ScrollView>
  );
}

/** Přepínač roků a nejlepší výkony vybraného roku. */
function Best({
  year,
  meets,
  years,
  onYear,
  gender,
}: {
  year: string;
  meets: Meet[];
  years: string[];
  onYear: (y: string) => void;
  gender: Gender | null;
}) {
  const { t, colors, isDark, tap, locale } = useSettings();
  const one = bestMeet(meets);
  return (
    <View style={{ gap: 12 }}>
      {years.length > 1 ? (
        <ScrollView role="tablist" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 24 }}>
          {years.map((y) => {
            const on = y === year;
            return (
              <Pressable
                key={y}
                accessibilityRole="tab"
                aria-selected={on}
                hitSlop={{ left: 12, right: 12 }}
                onPress={() => {
                  tap();
                  onYear(y);
                }}
                style={[styles.year, { borderBottomColor: on ? colors.picked : 'transparent' }]}
              >
                <HitArea slop={{ left: 12, right: 12 }} />
                <T tabular muted={!on} style={{ fontFamily: FONTS.bold }}>
                  {y}
                </T>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}
      {/* souhrn roku je jedna barevná karta, seznam závodů pod ní zůstává na pozadí; v tmavém režimu by na světlejší modré nebyl vidět Sinclair */}
      <View style={[styles.best, { backgroundColor: isDark ? colors.primarySoft : colors.supportFill }]}>
        <Lifts
          title={t('meet.best', { year })}
          hint={t('meet.bestHint')}
          values={bestLifts(meets)}
          points={bestPoints(meets, gender)}
        />
        {one ? (
          <>
            <View style={{ height: 1, backgroundColor: 'rgba(255,255,255,0.25)' }} />
            <Lifts
              title={t('meet.bestOne')}
              hint={t('meet.bestOneHint', { meet: `${one.name || one.place} ${formatDate(one.date, locale)}` })}
              values={{ snatch: one.snatch, cleanJerk: one.cleanJerk, total: meetTotal(one) }}
              points={meetPoints(one, gender)}
              weight={one.bodyweight}
            />
          </>
        ) : null}
      </View>
    </View>
  );
}

function Lifts({
  title,
  hint,
  values,
  points,
  weight,
}: {
  title: string;
  hint: string;
  values: Record<MeetLift, number | null>;
  points: Record<MeetLift, number | null>;
  weight?: number | null;
}) {
  const { t, settings } = useSettings();
  return (
    <View>
      <T v="h3" color={FLAG.white}>
        {title}
      </T>
      <T v="small" color={SOFT}>
        {hint}
      </T>
      {weight ? <WeighIn kg={weight} color={SOFT} /> : null}
      <Row gap={8} style={{ marginTop: 8 }}>
        {MEET_LIFTS.map((l) => (
          <View key={l} style={{ flex: 1 }}>
            <T v="h1" color={FLAG.white}>
              {formatWeight(values[l], settings.unit, { suffix: false })}
            </T>
            <T v="small" color={SOFT}>
              {t(LIFT_LABEL[l])}
            </T>
            {points.snatch || points.cleanJerk ? (
              <T v="small" tabular color={GOLD} style={{ fontFamily: FONTS.bold }}>
                {formatMetric(points[l], 'sinclair', settings.unit)}
              </T>
            ) : null}
          </View>
        ))}
      </Row>
    </View>
  );
}

/** „Hmotnost 80,55 kg“ – kolik závodník navážil. */
function WeighIn({ kg, color }: { kg: number; color?: string }) {
  const { t, settings } = useSettings();
  return (
    <T v="small" muted tabular color={color}>
      {`${t('meet.weight')} ${formatNumber(toDisplay(kg, settings.unit), 2)} ${settings.unit}`}
    </T>
  );
}

function MeetRow({
  meet,
  gender,
  best,
  own,
}: {
  meet: Meet;
  gender: Gender | null;
  best?: Partial<Record<MeetLift, boolean>>;
  own: boolean;
}) {
  const { t, settings, colors, locale } = useSettings();
  const kg = { snatch: meet.snatch, cleanJerk: meet.cleanJerk, total: meetTotal(meet) };
  const points = meetPoints(meet, gender);
  const medal = isMedal(meet.rank);
  const badge = getClub(meet.clubId);
  const club = badge?.name ?? meet.clubName;
  const day = formatDate(meet.date, locale, { day: 'numeric', month: 'numeric' });
  const body = (
    <>
      <T style={{ fontFamily: FONTS.bold }}>{meet.name || meet.place}</T>
      <View style={{ flexDirection: 'row' }}>
        <T v="small" muted style={{ flex: 1 }}>
          {day}
        </T>
        {MEET_LIFTS.map((l) => (
          <T
            key={l}
            tabular
            color={best?.[l] ? colors.accentText : undefined}
            style={[styles[l], l === 'total' && { fontFamily: FONTS.bold }]}
          >
            {kg[l] ? formatWeight(kg[l], settings.unit, { suffix: false }) : '–'}
          </T>
        ))}
      </View>
      {points.snatch || points.cleanJerk ? (
        <View style={{ flexDirection: 'row' }}>
          <T v="small" color={colors.sinclair} style={{ flex: 1 }}>
            {t('pr.sinclair')}
          </T>
          {MEET_LIFTS.map((l) => (
            <T key={l} v="small" tabular color={colors.sinclair} style={[styles[l], { fontFamily: FONTS.semi }]}>
              {formatMetric(points[l], 'sinclair', settings.unit)}
            </T>
          ))}
        </View>
      ) : null}
      {meet.bodyweight ? <WeighIn kg={meet.bodyweight} /> : null}
      {meet.organizer ? (
        <T v="small" muted>
          {`${t('meet.organizer')}: ${meet.organizer}`}
        </T>
      ) : null}
      {meet.name && meet.place ? (
        <T v="small" muted>
          {`${t('meet.place')}: ${meet.place}`}
        </T>
      ) : null}
      {club ? (
        <Row gap={8}>
          {badge ? <ClubBadge club={badge} size={20} /> : null}
          <T v="small" muted style={{ flex: 1 }}>
            {club}
          </T>
        </Row>
      ) : null}
      {isMedal(meet.rank) && givesMedals(meet.name) ? (
        <View accessible accessibilityLabel={t(`meet.medal.${meet.rank}`)} style={{ marginTop: 4 }}>
          <Medal rank={meet.rank} size={26} />
        </View>
      ) : meet.rank && !medal ? (
        <T v="small" muted>
          {t('meet.rankValue', { n: meet.rank })}
        </T>
      ) : null}
    </>
  );
  // závod přítele se jen prohlíží
  return own ? (
    <PressScale scaleTo={0.98} onPress={() => edit(meet)} style={styles.row}>
      {body}
    </PressScale>
  ) : (
    <View style={styles.row}>{body}</View>
  );
}

const styles = StyleSheet.create({
  best: { ...rounded(radius.xl), padding: 20, gap: 16 },
  head: { flexDirection: 'row', alignItems: 'baseline', borderBottomWidth: 2, marginTop: 32, paddingBottom: 8 },
  year: { minHeight: 44, justifyContent: 'center', borderBottomWidth: 2 },
  row: { paddingVertical: 16, gap: 2 },
  // sloupce výsledků drží stejnou šířku v záhlaví i v řádcích
  snatch: { width: 48, textAlign: 'right' },
  cleanJerk: { width: 52, textAlign: 'right' },
  total: { width: 56, textAlign: 'right' },
});
