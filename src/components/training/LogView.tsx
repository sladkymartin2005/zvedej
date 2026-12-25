import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { SectionList, View } from 'react-native';
import { useToday } from '../../hooks/useToday';
import { exerciseName } from '../../data/exercises';
import { addDays, formatDate, parseISODate, startOfWeek, toISODate } from '../../lib/date';
import { plural, type TKey } from '../../lib/i18n';
import { useColumns } from '../../lib/layout';
import { FLAG, FONTS, radius, rounded } from '../../lib/theme';
import { logSetCount, logTonnage } from '../../lib/training';
import { api } from '../../lib/api';
import type { TrainingData, WorkoutLog } from '../../lib/types';
import { useAuth } from '../../providers/AuthProvider';
import { useSettings } from '../../providers/SettingsProvider';
import { useTraining } from '../../providers/TrainingProvider';
import { Button, Empty, PressScale, T } from '../ui';
import { formatNumber } from '../../lib/units';
import { formatTonnage } from './format';

interface WeekSection {
  week: string;
  tonnage: number;
  sets: number;
  /** odtrénované dny týdne (0 = pondělí) */
  days: boolean[];
  data: WorkoutLog[];
}

/**
 * Deník tréninků po týdnech. Každý týden má souhrn se 7 dny (odtrénované dny jsou
 * vybarvené), pod ním karty tréninků s výrazným datem, cviky ve štítcích a ukazateli s popisky.
 */
const openLog = (l: WorkoutLog) => router.push(`/log/${l.id}`);

/** Vlastní deník (záložka Deník) – s počtem nepřečtených komentářů od trenéra. */
export function LogView() {
  const { data } = useTraining();
  const { session } = useAuth();
  const [unread, setUnread] = useState<Record<string, number>>({});
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      api
        .unreadComments()
        // stejný výsledek nesmí překreslit celý deník
        .then((u) => alive && setUnread((p) => (JSON.stringify(p) === JSON.stringify(u) ? p : u)))
        .catch(() => {});
      return () => {
        alive = false;
      };
    }, []),
  );
  const me = session?.userId ?? '';
  return (
    <LogList
      logs={data.logs}
      customExercises={data.customExercises}
      onOpen={openLog}
      unread={(l) => unread[`${me}:${l.id}`] ?? 0}
      header={<ProgressLink />}
    />
  );
}

/** Odkaz na grafy pokroku nad deníkem */
function ProgressLink() {
  const { t, colors } = useSettings();
  return (
    <View style={{ gap: 12 }}>
      <PressScale
        onPress={() => router.push('/progress')}
        scaleTo={0.98}
        style={{
          marginTop: 12,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          padding: 16,
          ...rounded(radius.lg),
          backgroundColor: colors.primarySoft,
        }}
      >
        <View
          style={{
            width: 40,
            height: 40,
            borderRadius: 20,
            backgroundColor: colors.supportFill,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name="trending-up" size={22} color={FLAG.white} />
        </View>
        <View style={{ flex: 1 }}>
          <T v="h3" color={colors.support}>
            {t('prog.title')}
          </T>
          <T v="caption" muted>
            {t('prog.linkSub')}
          </T>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.support} />
      </PressScale>
      <Button kind="secondary" icon="create-outline" title={t('ql.addPast')} onPress={() => router.push('/quick-log')} />
    </View>
  );
}

/** Seznam tréninků po týdnech – použitý ve vlastním deníku i v deníku svěřence u trenéra. */
export function LogList({
  logs,
  customExercises,
  onOpen,
  unread,
  header,
}: {
  logs: WorkoutLog[];
  customExercises: TrainingData['customExercises'];
  onOpen: (log: WorkoutLog) => void;
  unread?: (log: WorkoutLog) => number;
  header?: React.ReactElement;
}) {
  const { t, settings, colors } = useSettings();
  const columns = useColumns();

  const today = useToday();
  const sections = useMemo<WeekSection[]>(() => {
    const byWeek = new Map<string, WorkoutLog[]>();
    for (const l of [...logs].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))) {
      const w = toISODate(startOfWeek(parseISODate(l.date)));
      byWeek.set(w, [...(byWeek.get(w) ?? []), l]);
    }
    return [...byWeek.entries()].map(([week, logs]) => {
      const monday = parseISODate(week);
      const dates = new Set(logs.map((l) => l.date));
      return {
        week,
        tonnage: logs.reduce((a, l) => a + logTonnage(l), 0),
        sets: logs.reduce((a, l) => a + logSetCount(l), 0),
        days: Array.from({ length: 7 }, (_, i) => dates.has(toISODate(addDays(monday, i)))),
        data: logs,
      };
    });
  }, [logs]);

  if (!sections.length)
    return (
      <View style={{ flex: 1 }}>
        <View style={{ paddingHorizontal: 16, paddingTop: 4 }}>{header}</View>
        <Empty icon="book-outline" text={t('tr.noLogs')} />
      </View>
    );

  const monday = startOfWeek(parseISODate(today));
  const thisWeek = toISODate(monday);
  const lastWeek = toISODate(addDays(monday, -7));

  const list = (
    <SectionList
      sections={sections}
      keyExtractor={(l) => l.id}
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: header ? 4 : 16, paddingBottom: 48 }}
      stickySectionHeadersEnabled={false}
      renderSectionHeader={({ section }) => (
        <WeekHeader
          section={section}
          first={!header && section.week === sections[0]?.week}
          label={section.week === thisWeek ? t('log.thisWeek') : section.week === lastWeek ? t('log.lastWeek') : null}
        />
      )}
      ListHeaderComponent={columns ? undefined : header}
      renderItem={({ item }) => (
        <LogCard log={item} customExercises={customExercises} onOpen={onOpen} unread={unread?.(item) ?? 0} />
      )}
      ItemSeparatorComponent={Gap}
      SectionSeparatorComponent={Gap}
      ListFooterComponent={
        <T v="caption" muted style={{ textAlign: 'center', marginTop: 28 }}>
          {t('log.allTime')}: {plural(settings.lang, 'workout', logs.length)}
        </T>
      }
      style={{ backgroundColor: colors.bg }}
    />
  );
  // počítač: deník vlevo, odkaz na grafy a rychlý zápis zůstávají vidět vpravo
  return columns && header ? (
    <View style={{ flex: 1, flexDirection: 'row' }}>
      <View style={{ flex: 1 }}>{list}</View>
      <View style={{ width: 352, marginLeft: 8, marginRight: 16, paddingTop: 16 }}>{header}</View>
    </View>
  ) : (
    list
  );
}

const Gap = () => <View style={{ height: 16 }} />;

/** Souhrn týdne: název, pás 7 dní a tři čísla s popisky */
const WeekHeader = React.memo(function WeekHeader({
  section,
  label,
  first,
}: {
  section: WeekSection;
  label: string | null;
  /** nad prvním týdnem nic není, mezera od předchozího odpadá */
  first: boolean;
}) {
  const { t, locale, settings, colors } = useSettings();
  const monday = parseISODate(section.week);
  const range = `${formatDate(section.week, locale, { day: 'numeric', month: 'numeric' })} – ${formatDate(
    toISODate(addDays(monday, 6)),
    locale,
    { day: 'numeric', month: 'numeric' },
  )}`;
  const today = useToday();

  return (
    <View style={{ marginTop: first ? 0 : 24, gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 12 }}>
        <T v="h2">{label ?? range}</T>
        {label ? (
          <T v="small" muted>
            {range}
          </T>
        ) : null}
      </View>

      <View
        style={{
          backgroundColor: colors.primarySoft,
          ...rounded(radius.lg),
          paddingVertical: 12,
          paddingHorizontal: 16,
          gap: 12,
        }}
      >
        {/* pás dní: odtrénované dny červeně s fajfkou */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {section.days.map((on, i) => {
            const iso = toISODate(addDays(monday, i));
            const isToday = iso === today;
            return (
              <View key={i} style={{ alignItems: 'center', gap: 4, flex: 1 }}>
                <T v="caption" color={on ? colors.text : colors.textMuted} style={{ fontFamily: FONTS.semi }}>
                  {t(`tr.weekday.${i}` as TKey)}
                </T>
                <View
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 15,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: on ? colors.primary : 'transparent',
                    borderWidth: on ? 0 : isToday ? 2 : 1.5,
                    borderColor: isToday ? colors.primary : colors.border,
                  }}
                >
                  {on ? (
                    <Ionicons name="checkmark" size={17} color={FLAG.white} />
                  ) : (
                    <T v="caption" muted>
                      {addDays(monday, i).getDate()}
                    </T>
                  )}
                </View>
              </View>
            );
          })}
        </View>

        <View style={{ flexDirection: 'row' }}>
          <WeekNum
            value={String(section.data.length)}
            label={plural(settings.lang, 'workout', section.data.length).replace(/^\d+ /, '')}
          />
          <WeekNum value={String(section.sets)} label={plural(settings.lang, 'set', section.sets).replace(/^\d+ /, '')} />
          <WeekNum value={formatTonnage(section.tonnage, settings.unit)} label={t('log.weekTonnage')} />
        </View>
      </View>
    </View>
  );
});

function WeekNum({ value, label }: { value: string; label: string }) {
  const { colors } = useSettings();
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <T style={{ fontFamily: FONTS.black, fontSize: 17 }} tabular color={colors.support}>
        {value}
      </T>
      <T v="caption" muted>
        {label}
      </T>
    </View>
  );
}

/** Karta jednoho tréninku */
const LogCard = React.memo(function LogCard({
  log,
  customExercises,
  onOpen,
  unread,
}: {
  log: WorkoutLog;
  customExercises: TrainingData['customExercises'];
  onOpen: (log: WorkoutLog) => void;
  unread: number;
}) {
  const { t, locale, settings, colors } = useSettings();
  const d = parseISODate(log.date);
  const isToday = log.date === useToday();

  return (
    <PressScale
      onPress={() => onOpen(log)}
      scaleTo={0.98}
      style={{
        backgroundColor: colors.surface,
        ...rounded(radius.lg),
        borderWidth: 1.5,
        borderColor: colors.outline,
        padding: 16,
        gap: 12,
      }}
    >
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        {/* výrazné datum */}
        <View
          style={{
            width: 54,
            paddingVertical: 8,
            ...rounded(radius.md),
            backgroundColor: colors.supportFill,
            alignItems: 'center',
          }}
        >
          <T
            v="caption"
            color="rgba(255,255,255,0.85)"
            style={{ fontFamily: FONTS.bold, textTransform: 'uppercase', fontSize: 12 }}
          >
            {formatDate(log.date, locale, { weekday: 'short' }).replace('.', '')}
          </T>
          <T color={FLAG.white} style={{ fontFamily: FONTS.black, fontSize: 22, lineHeight: 26 }}>
            {d.getDate()}
          </T>
          <T v="caption" color="rgba(255,255,255,0.85)" style={{ fontSize: 12, fontWeight: '600' }}>
            {`${d.getMonth() + 1}.`}
          </T>
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <T v="h3" numberOfLines={2}>
            {log.title}
          </T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 2 }}>
            {isToday ? (
              <T v="caption" color={colors.primaryText} style={{ fontFamily: FONTS.bold }}>
                {t('log.today')}
              </T>
            ) : null}
            {log.durationMin ? <Meta icon="time-outline" text={`${log.durationMin} min`} /> : null}
            {log.feeling ? <Meta text={t(`tr.feeling.${log.feeling}` as TKey)} /> : null}
          </View>
        </View>
        {unread > 0 ? (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 4,
              backgroundColor: colors.accent,
              borderRadius: radius.pill,
              paddingHorizontal: 8,
              paddingVertical: 4,
            }}
          >
            <Ionicons name="chatbubble" size={12} color={FLAG.white} />
            <T v="caption" color={FLAG.white} style={{ fontFamily: FONTS.bold }}>
              {unread}
            </T>
          </View>
        ) : (
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        )}
      </View>

      {/* všechny cviky celé, zalomené do štítků */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {log.exercises.map((e, i) => (
          <View
            key={i}
            style={{
              backgroundColor: colors.bg,
              borderWidth: 1,
              borderColor: colors.border,
              borderRadius: radius.pill,
              paddingHorizontal: 12,
              paddingVertical: 4,
            }}
          >
            <T v="caption" style={{ fontFamily: FONTS.semi }}>
              {exerciseName(e.exerciseId, settings.lang, customExercises, e.customName)}
            </T>
          </View>
        ))}
      </View>

      {/* ukazatele s popisky */}
      <View style={{ flexDirection: 'row', backgroundColor: colors.bg, ...rounded(radius.md), paddingVertical: 12 }}>
        <LogStat label={t('tr.log.sets')} value={String(logSetCount(log))} />
        <Divider />
        <LogStat label={t('tr.log.tonnage')} value={formatTonnage(logTonnage(log), settings.unit)} />
        {log.rpe ? (
          <>
            <Divider />
            <LogStat label={t('tr.log.rpe')} value={`${formatNumber(log.rpe)}/10`} />
          </>
        ) : null}
      </View>

      {log.notes ? (
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
          <Ionicons name="chatbox-ellipses-outline" size={16} color={colors.textMuted} style={{ marginTop: 2 }} />
          <T v="small" muted style={{ flex: 1, fontStyle: 'italic' }} numberOfLines={3}>
            {log.notes}
          </T>
        </View>
      ) : null}
    </PressScale>
  );
});

function Meta({ icon, text }: { icon?: React.ComponentProps<typeof Ionicons>['name']; text: string }) {
  const { colors } = useSettings();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      {icon ? <Ionicons name={icon} size={13} color={colors.textMuted} /> : null}
      <T v="caption" muted>
        {text}
      </T>
    </View>
  );
}

function Divider() {
  const { colors } = useSettings();
  return <View style={{ width: 1, backgroundColor: colors.border, marginVertical: 2 }} />;
}

/** Jeden ukazatel: hodnota a pod ní popisek */
function LogStat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', paddingHorizontal: 4 }}>
      <T style={{ fontFamily: FONTS.black, fontSize: 17 }}>{value}</T>
      <T v="caption" muted numberOfLines={2} style={{ textAlign: 'center' }}>
        {label}
      </T>
    </View>
  );
}
