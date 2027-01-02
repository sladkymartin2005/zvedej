import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useLayoutEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { useToday } from '../../hooks/useToday';
import { exerciseName } from '../../data/exercises';
import { addDays, capital, dayTitle, formatDate, parseISODate, startOfWeek, toISODate } from '../../lib/date';
import { Glide } from '../../lib/glide';
import { plural, pluralWord, type TKey } from '../../lib/i18n';
import { useColumns } from '../../lib/layout';
import { concentric, FLAG, FONTS, radius, rounded } from '../../lib/theme';
import { logSetCount, logTonnage, setGroups } from '../../lib/training';
import { api } from '../../lib/api';
import type { TrainingData, WorkoutLog } from '../../lib/types';
import { useAuth } from '../../providers/AuthProvider';
import { useSettings } from '../../providers/SettingsProvider';
import { useTraining } from '../../providers/TrainingProvider';
import { FADE, GlideView } from '../GlideView';
import { Button, Empty, ListGroup, ListItem, PressScale, T } from '../ui';
import { formatNumber, formatWeight } from '../../lib/units';
import { formatTonnage } from './format';

interface Week {
  /** pondělí týdne */
  monday: string;
  tonnage: number;
  sets: number;
  /** od nejnovějšího */
  logs: WorkoutLog[];
}

/** Co je v týdnu vybrané. Bez výběru se ukáže dnešek nebo poslední odtrénovaný den. */
interface WeekPick {
  open?: boolean;
  day?: string;
  whole?: boolean;
}

/**
 * Deník tréninků po týdnech. Nejnovější týden je otevřený: pás 7 dní, pod ním jen vybraný den,
 * nebo stručný přehled celého týdne. Starší týdny jsou na jednom řádku a otevřou se klepnutím.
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
      own
    />
  );
}

/** Odkaz na grafy pokroku pod deníkem */
function ProgressLink() {
  const { t } = useSettings();
  return (
    <ListGroup>
      <ListItem icon="trending-up" title={t('prog.title')} onPress={() => router.push('/progress')} />
    </ListGroup>
  );
}

function WriteButton() {
  const { t } = useSettings();
  return <Button small kind="secondary" icon="add" title={t('log.write')} onPress={() => router.push('/quick-log')} />;
}

/** Seznam tréninků po týdnech – použitý ve vlastním deníku i v deníku svěřence u trenéra. */
export function LogList({
  logs,
  customExercises,
  onOpen,
  unread,
  own,
}: {
  logs: WorkoutLog[];
  customExercises: TrainingData['customExercises'];
  onOpen: (log: WorkoutLog) => void;
  unread?: (log: WorkoutLog) => number;
  /** vlastní deník: zápis a odkaz na pokrok; bez toho deník svěřence se součty u tréninku */
  own?: boolean;
}) {
  const { t, settings, colors } = useSettings();
  const columns = useColumns();

  const today = useToday();
  const [picks, setPicks] = useState<Record<string, WeekPick>>({});
  const weeks = useMemo<Week[]>(() => {
    const byWeek = new Map<string, WorkoutLog[]>();
    for (const l of [...logs].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))) {
      const w = toISODate(startOfWeek(parseISODate(l.date)));
      byWeek.set(w, [...(byWeek.get(w) ?? []), l]);
    }
    return [...byWeek.entries()].map(([monday, logs]) => ({
      monday,
      tonnage: logs.reduce((a, l) => a + logTonnage(l), 0),
      sets: logs.reduce((a, l) => a + logSetCount(l), 0),
      logs,
    }));
  }, [logs]);

  if (!weeks.length)
    return (
      <View style={{ flex: 1 }}>
        <Empty icon="book-outline" text={t('tr.noLogs')} action={own ? <WriteButton /> : undefined} />
      </View>
    );

  const monday = startOfWeek(parseISODate(today));
  const thisWeek = toISODate(monday);
  const lastWeek = toISODate(addDays(monday, -7));

  const list = (
    <FlatList
      data={weeks}
      keyExtractor={(w) => w.monday}
      contentContainerStyle={{ padding: 16, paddingBottom: 48 }}
      renderItem={({ item, index }) => {
        const pick = picks[item.monday] ?? {};
        const change = (p: WeekPick) => setPicks((all) => ({ ...all, [item.monday]: { ...all[item.monday], ...p } }));
        const label = item.monday === thisWeek ? t('log.thisWeek') : item.monday === lastWeek ? t('log.lastWeek') : null;
        const closed = (i: number) => i > 0 && i < weeks.length && !picks[weeks[i].monday]?.open;
        const week = !closed(index) ? (
          <OpenWeek
            week={item}
            label={label}
            pick={pick}
            onPick={change}
            onClose={index === 0 ? undefined : () => change({ open: false })}
            own={own}
            customExercises={customExercises}
            onOpen={onOpen}
            unread={unread}
          />
        ) : (
          <ClosedWeek
            week={item}
            label={label}
            unread={item.logs.reduce((a, l) => a + (unread?.(l) ?? 0), 0)}
            onPress={() => change({ open: true })}
            first={!closed(index - 1)}
            last={!closed(index + 1)}
          />
        );
        return index === 1 ? (
          <View>
            <T v="label" muted style={{ marginLeft: 4, marginTop: 12, marginBottom: 8 }}>
              {t('log.older')}
            </T>
            {week}
          </View>
        ) : (
          week
        );
      }}
      ListFooterComponent={
        own ? (
          columns ? undefined : (
            <View style={{ marginTop: 12 }}>
              <ProgressLink />
            </View>
          )
        ) : (
          <T v="caption" muted style={{ textAlign: 'center', marginTop: 28 }}>
            {t('log.allTime')}: {plural(settings.lang, 'workout', logs.length)}
          </T>
        )
      }
      style={{ backgroundColor: colors.bg }}
    />
  );
  // počítač: deník vlevo, odkaz na grafy zůstává vidět vpravo
  return columns && own ? (
    <View style={{ flex: 1, flexDirection: 'row' }}>
      <View style={{ flex: 1 }}>{list}</View>
      <View style={{ width: 352, marginLeft: 8, marginRight: 16, paddingTop: 16 }}>
        <ProgressLink />
      </View>
    </View>
  ) : (
    list
  );
}

function useWeekRange(monday: string) {
  const { locale } = useSettings();
  const short = { day: 'numeric', month: 'numeric' } as const;
  return `${formatDate(monday, locale, short)} – ${formatDate(toISODate(addDays(parseISODate(monday), 6)), locale, short)}`;
}

/** Starší týden na jednom řádku; zavřené týdny za sebou tvoří jednu kartu */
function ClosedWeek({
  week,
  label,
  unread,
  onPress,
  first,
  last,
}: {
  week: Week;
  label: string | null;
  unread: number;
  onPress: () => void;
  first: boolean;
  last: boolean;
}) {
  const { settings, colors } = useSettings();
  const range = useWeekRange(week.monday);
  return (
    <PressScale
      onPress={onPress}
      scaleTo={0.98}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        minHeight: 52,
        paddingVertical: 12,
        paddingHorizontal: 16,
        backgroundColor: colors.surface,
        borderColor: colors.outline,
        borderLeftWidth: 1.5,
        borderRightWidth: 1.5,
        borderTopWidth: first ? 1.5 : 0,
        borderBottomWidth: last ? 1.5 : 0,
        borderTopLeftRadius: first ? radius.lg : 0,
        borderTopRightRadius: first ? radius.lg : 0,
        borderBottomLeftRadius: last ? radius.lg : 0,
        borderBottomRightRadius: last ? radius.lg : 0,
      }}
    >
      {!first && <View style={{ position: 'absolute', top: 0, left: 16, right: 0, height: 1, backgroundColor: colors.border }} />}
      <T style={{ flex: 1, fontFamily: FONTS.semi }}>{label ?? range}</T>
      {unread > 0 ? <Unread count={unread} /> : null}
      <T v="small" muted>
        {plural(settings.lang, 'workout', week.logs.length)}
      </T>
      <Ionicons name="chevron-down" size={18} color={colors.textMuted} />
    </PressScale>
  );
}

/** Otevřený týden: pás dní se souhrnem a pod ním vybraný den nebo přehled týdne */
function OpenWeek({
  week,
  label,
  pick,
  onPick,
  onClose,
  customExercises,
  onOpen,
  unread,
  own,
}: {
  week: Week;
  label: string | null;
  pick: WeekPick;
  onPick: (p: WeekPick) => void;
  /** nejnovější týden zavřít nejde */
  onClose?: () => void;
  customExercises: TrainingData['customExercises'];
  onOpen: (log: WorkoutLog) => void;
  unread?: (log: WorkoutLog) => number;
  own?: boolean;
}) {
  const { t, colors } = useSettings();
  const today = useToday();
  const range = useWeekRange(week.monday);
  // logy jsou od nejnovějšího: dnešek má přednost, jinak poslední odtrénovaný den
  const day = pick.day ?? (week.logs.some((l) => l.date === today) ? today : week.logs[0].date);
  const whole = !!pick.whole;
  const dayLogs = week.logs.filter((l) => l.date === day);
  const title = (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <T v="h2">{label ?? range}</T>
        {onClose ? <Ionicons name="chevron-up" size={18} color={colors.textMuted} /> : null}
      </View>
    </>
  );

  return (
    <View style={{ gap: 12, marginBottom: 12, marginTop: onClose ? 12 : 0 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        {onClose ? (
          <PressScale onPress={onClose} scaleTo={0.98} style={{ flex: 1 }}>
            {title}
          </PressScale>
        ) : (
          <View style={{ flex: 1 }}>{title}</View>
        )}
        {own && !onClose ? <WriteButton /> : null}
      </View>

      <WeekStrip
        week={week}
        selected={whole ? null : day}
        onSelect={(d) => onPick({ day: d, whole: false })}
        onWhole={() => onPick({ whole: !whole })}
        unread={unread}
      />

      <FadeOnChange id={whole ? 'whole' : day}>
        {whole ? (
          <WeekOverview week={week} customExercises={customExercises} onOpen={onOpen} unread={unread} />
        ) : dayLogs.length ? (
          <View style={{ gap: 12 }}>
            {dayLogs.map((l) => (
              <LogCard key={l.id} log={l} customExercises={customExercises} onOpen={onOpen} unread={unread?.(l) ?? 0} own={own} />
            ))}
          </View>
        ) : (
          <T muted style={{ textAlign: 'center', paddingVertical: 24 }}>
            {t('log.dayEmpty')}
          </T>
        )}
      </FadeOnChange>
    </View>
  );
}

/** Po výběru jiného dne se nový obsah prolne na místě; při otevření obrazovky je vidět rovnou. */
function FadeOnChange({ id, children }: { id: string; children: React.ReactNode }) {
  const [glide] = useState(() => new Glide(1, 0.01));
  const [was, setWas] = useState({ id, changed: false });
  if (was.id !== id) setWas({ id, changed: true });
  useLayoutEffect(() => {
    if (!was.changed) return;
    glide.set(0);
    glide.to(1, { response: 0.26, fade: true });
  }, [glide, was]);
  return (
    <GlideView glide={glide} track={FADE}>
      {children}
    </GlideView>
  );
}

/** Pás 7 dní (odtrénované mají fajfku), klepnutím se vybere den; pod ním součty týdne */
function WeekStrip({
  week,
  selected,
  onSelect,
  onWhole,
  unread,
}: {
  week: Week;
  /** null = ukazuje se celý týden */
  selected: string | null;
  onSelect: (day: string) => void;
  /** klepnutí na součty přepne mezi dnem a celým týdnem */
  onWhole: () => void;
  unread?: (log: WorkoutLog) => number;
}) {
  const { t, locale, settings, colors, tap } = useSettings();
  const today = useToday();
  const monday = parseISODate(week.monday);
  return (
    <View style={{ backgroundColor: colors.primarySoft, ...rounded(radius.lg), padding: 8, paddingBottom: 12, gap: 8 }}>
      <View style={{ flexDirection: 'row' }}>
        {Array.from({ length: 7 }, (_, i) => {
          const iso = toISODate(addDays(monday, i));
          const logs = week.logs.filter((l) => l.date === iso);
          const on = logs.length > 0;
          const isToday = iso === today;
          const picked = iso === selected;
          return (
            <Pressable
              key={iso}
              accessibilityRole="button"
              aria-pressed={picked}
              accessibilityLabel={[dayTitle(iso, locale), on ? plural(settings.lang, 'workout', logs.length) : null]
                .filter(Boolean)
                .join(', ')}
              onPress={() => {
                tap();
                onSelect(iso);
              }}
              style={{
                flex: 1,
                alignItems: 'center',
                gap: 4,
                paddingVertical: 8,
                ...rounded(concentric(radius.lg, 8)),
                backgroundColor: picked ? colors.segmentThumb : 'transparent',
              }}
            >
              <T
                v="caption"
                color={picked ? colors.segmentOn : on ? colors.text : colors.textMuted}
                style={{ fontFamily: picked ? FONTS.bold : FONTS.semi }}
              >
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
                  <T v="caption" muted={!picked}>
                    {addDays(monday, i).getDate()}
                  </T>
                )}
                {/* nepřečtený komentář je vidět, i když je vybraný jiný den */}
                {logs.some((l) => (unread?.(l) ?? 0) > 0) ? (
                  <View
                    style={{
                      position: 'absolute',
                      top: -3,
                      right: -3,
                      width: 13,
                      height: 13,
                      borderRadius: 7,
                      borderWidth: 2,
                      borderColor: picked ? colors.segmentThumb : colors.primarySoft,
                      backgroundColor: colors.picked,
                    }}
                  />
                ) : null}
              </View>
            </Pressable>
          );
        })}
      </View>

      <PressScale
        onPress={onWhole}
        scaleTo={0.98}
        accessibilityLabel={t('log.wholeWeek')}
        style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 4, paddingRight: 16 }}
      >
        <WeekNum value={String(week.logs.length)} label={pluralWord(settings.lang, 'workout', week.logs.length)} />
        <WeekNum value={String(week.sets)} label={pluralWord(settings.lang, 'set', week.sets)} />
        <WeekNum value={formatTonnage(week.tonnage, settings.unit)} label={t('log.weekTonnage')} />
        <Ionicons
          name={selected ? 'chevron-down' : 'chevron-up'}
          size={16}
          color={colors.textMuted}
          style={{ position: 'absolute', right: 2 }}
        />
      </PressScale>
    </View>
  );
}

/** Celý týden v jedné tabulce: řádek = trénink, od pondělí */
function WeekOverview({
  week,
  customExercises,
  onOpen,
  unread,
}: {
  week: Week;
  customExercises: TrainingData['customExercises'];
  onOpen: (log: WorkoutLog) => void;
  unread?: (log: WorkoutLog) => number;
}) {
  const { locale, settings, colors } = useSettings();
  return (
    <View
      style={{
        backgroundColor: colors.surface,
        ...rounded(radius.lg),
        borderWidth: 1.5,
        borderColor: colors.outline,
        paddingHorizontal: 16,
      }}
    >
      {[...week.logs].reverse().map((l, i) => {
        const names = l.exercises.map((e) => exerciseName(e.exerciseId, settings.lang, customExercises, e.customName)).join(', ');
        // trénink pojmenovaný jen podle dne („Pátek“) by opakoval datum vedle
        const named = l.title.toLowerCase() !== formatDate(l.date, locale, { weekday: 'long' }).toLowerCase();
        const count = unread?.(l) ?? 0;
        return (
          <PressScale
            key={l.id}
            onPress={() => onOpen(l)}
            scaleTo={0.98}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              paddingVertical: 12,
              borderTopWidth: i ? 1 : 0,
              borderTopColor: colors.border,
            }}
          >
            <View style={{ width: 32, alignItems: 'center' }}>
              <T v="caption" muted style={{ fontFamily: FONTS.semi }}>
                {capital(formatDate(l.date, locale, { weekday: 'short' }).replace('.', ''))}
              </T>
              <T color={colors.support} style={{ fontFamily: FONTS.logo, fontSize: 20, lineHeight: 24 }}>
                {parseISODate(l.date).getDate()}
              </T>
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              {named || !names ? (
                <T style={{ fontFamily: FONTS.bold }} numberOfLines={1}>
                  {l.title}
                </T>
              ) : null}
              {names ? (
                <T v="small" muted={named} numberOfLines={3}>
                  {names}
                </T>
              ) : null}
            </View>
            {count > 0 ? <Unread count={count} /> : null}
            <Totals top={plural(settings.lang, 'set', logSetCount(l))} bottom={formatTonnage(logTonnage(l), settings.unit)} />
          </PressScale>
        );
      })}
    </View>
  );
}

/** Dvě čísla pod sebou u pravého okraje řádku */
function Totals({ top, bottom }: { top: string; bottom: string }) {
  const { colors } = useSettings();
  return (
    <View style={{ alignItems: 'flex-end' }}>
      <T v="caption" muted tabular>
        {top}
      </T>
      <T v="small" color={colors.support} tabular style={{ fontFamily: FONTS.bold }}>
        {bottom}
      </T>
    </View>
  );
}

/** Počet nepřečtených komentářů od trenéra */
function Unread({ count }: { count: number }) {
  const { colors } = useSettings();
  return (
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
        {count}
      </T>
    </View>
  );
}

function WeekNum({ value, label }: { value: string; label: string }) {
  const { colors } = useSettings();
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <T style={{ fontFamily: FONTS.logo, fontSize: 20, lineHeight: 26 }} tabular color={colors.support}>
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
  own,
}: {
  log: WorkoutLog;
  customExercises: TrainingData['customExercises'];
  onOpen: (log: WorkoutLog) => void;
  unread: number;
  own?: boolean;
}) {
  const { t, settings, colors } = useSettings();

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
        <View style={{ flex: 1, gap: 4 }}>
          <T v="h3" numberOfLines={2}>
            {log.title}
          </T>
          {!own && log.feeling ? (
            <T v="caption" muted>
              {t(`tr.feeling.${log.feeling}` as TKey)}
            </T>
          ) : null}
        </View>
        {log.durationMin ? (
          <T v="small" muted tabular>
            {`${log.durationMin} min`}
          </T>
        ) : null}
        {unread > 0 ? <Unread count={unread} /> : <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />}
      </View>

      {/* cviky a co se v nich udělalo; neúspěšné pokusy přeškrtnuté */}
      <View>
        {log.exercises.map((e, i) => (
          <View
            key={i}
            style={{
              flexDirection: 'row',
              gap: 12,
              paddingVertical: 8,
              borderTopWidth: i ? 1 : 0,
              borderTopColor: colors.border,
            }}
          >
            <T style={{ flex: 1, fontFamily: FONTS.semi }}>
              {exerciseName(e.exerciseId, settings.lang, customExercises, e.customName)}
            </T>
            <View style={{ alignItems: 'flex-end', maxWidth: '55%' }}>
              {setGroups(e.sets).map((g, k) => {
                const strike = g.failed && ({ textDecorationLine: 'line-through' } as const);
                const base = `${g.count} × ${g.reps}`;
                const kg = g.kg ? formatWeight(g.kg, settings.unit) : '';
                const label = `${base} ${kg}`.trim();
                return (
                  <View key={k} accessibilityLabel={g.failed ? `${label}, ${t('tr.failed')}` : undefined}>
                    <T tabular muted style={strike}>
                      {base}
                      {kg ? (
                        <T
                          tabular
                          color={g.failed ? colors.textMuted : colors.support}
                          style={[{ fontFamily: FONTS.bold }, strike]}
                        >
                          {`  ${kg}`}
                        </T>
                      ) : null}
                    </T>
                  </View>
                );
              })}
            </View>
          </View>
        ))}
      </View>

      {/* trenér vidí i součty, ve vlastním deníku jsou v detailu */}
      {!own && (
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
      )}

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

function Divider() {
  const { colors } = useSettings();
  return <View style={{ width: 1, backgroundColor: colors.border, marginVertical: 2 }} />;
}

/** Jeden ukazatel: hodnota a pod ní popisek */
function LogStat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', paddingHorizontal: 4 }}>
      <T style={{ fontFamily: FONTS.bold, fontSize: 17 }}>{value}</T>
      <T v="caption" muted numberOfLines={2} style={{ textAlign: 'center' }}>
        {label}
      </T>
    </View>
  );
}
