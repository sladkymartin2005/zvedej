import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useBottomInset } from '../lib/insets';
import { WeightSheet } from '../components/training/ToolsView';
import { WorkoutEditor } from '../components/training/WorkoutEditor';
import { Celebration } from '../components/training/Celebration';
import { formatSet } from '../components/training/format';
import { FeelingChips, NumberSheet, RPE_VALUES } from '../components/training/LogDetails';
import { MissingMaxes } from '../components/training/MissingMaxes';
import { RestOverScreen } from '../components/training/RestOverScreen';
import { WarmupCard } from '../components/training/WarmupCard';
import { FormBanner } from '../components/training/FormBanner';
import { allDays, fillMissingWeights, isLogged, missingMaxes, withResult, plannedPct, workoutFromDay } from '../lib/training';
import { Button, Empty, Field, Header, IconButton, Row, Screen, Sheet, T, TABULAR, type IconName } from '../components/ui';
import { exerciseName } from '../data/exercises';
import { confirm, notify, toast, undoToast } from '../lib/dialog';
import { parseISODate } from '../lib/date';
import { endRestActivity, markRestOver, onLiveActivityDone, startRestActivity } from '../lib/liveActivity';
import {
  cancelRestNotification,
  ensureNotificationPermission,
  hideRestOngoing,
  scheduleRestEnd,
  setupRestNotifications,
  showRestOngoing,
} from '../lib/restNotifications';
import { keepAwake } from '../lib/keepAwake';
import { FLAG, FONTS, radius, rounded } from '../lib/theme';
import type { LoggedExercise, WorkoutLog } from '../lib/types';
import { formatBodyweight, formatNumber, formatWeight, ROUND_KG, type Unit } from '../lib/units';
import { useAuth } from '../providers/AuthProvider';
import { useSettings } from '../providers/SettingsProvider';
import { useTraining } from '../providers/TrainingProvider';
import { OfflineBadge } from '../components/OfflineBadge';
import { onRestEvent } from '../lib/restEvents';
import { easedGradient } from '../lib/gradient';

/** Modrý pruh, který plynule ubíhá zprava doleva; jeho pravý okraj je měkký jako mlha. */
function RestFill({ until, total, color }: { until: number; total: number; color: string }) {
  const [w, setW] = useState(0);
  const [x] = useState(() => new Animated.Value(0));
  const bar = useRef<React.ComponentRef<typeof View>>(null);
  const FOG = 70;
  useEffect(() => {
    if (!w) return;
    const left = Math.max(0, until - Date.now());
    const end = -(w + FOG);
    const start = end * (1 - Math.min(1, left / total));
    if (Platform.OS === 'web') {
      // celou pauzu ho posouvá prohlížeč sám, nic se přitom nepočítá ani nepřekresluje
      const anim = (bar.current as unknown as HTMLElement).animate(
        [{ transform: `translateX(${start}px)` }, { transform: `translateX(${end}px)` }],
        { duration: left, fill: 'forwards' },
      );
      return () => anim.cancel();
    }
    x.setValue(start);
    const anim = Animated.timing(x, { toValue: end, duration: left, easing: Easing.linear, useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [until, total, w, x]);
  // mlha na okraji slábne po plynulé křivce (bez viditelné hrany)
  const eased = easedGradient(color, 1, 0, w / (w + FOG || 1), 1);
  const fog = {
    colors: [color, ...eased.colors] as [string, string, ...string[]],
    locations: [0, ...eased.locations] as [number, number, ...number[]],
  };
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {w > 0 && (
        <Animated.View
          ref={bar}
          style={[
            { position: 'absolute', top: 0, bottom: 0, left: 0, width: w + FOG },
            Platform.OS !== 'web' && { transform: [{ translateX: x }] },
          ]}
        >
          <LinearGradient {...fog} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
        </Animated.View>
      )}
    </View>
  );
}

function useNow(ms: number, enabled: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!enabled) return;
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms, enabled]);
  return now;
}

const mmss = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.max(0, Math.floor(sec % 60))).padStart(2, '0')}`;

interface NextSet {
  loggedExId: string;
  exerciseId: string;
  name: string;
  setIndex: number;
  kg: number;
  reps: number;
}

interface Rest {
  until: number;
  total: number;
  next: NextSet | null;
  notifId: string | null;
  over: boolean;
  /** červená obrazovka po konci pauzy už byla zavřená */
  seen?: boolean;
}

const loadOf = (n: NextSet, unit: Unit) => formatSet(n.reps, n.kg, unit);

function findNext(exs: LoggedExercise[], fromEx: string, fromSet: number, nameOf: (e: LoggedExercise) => string): NextSet | null {
  const exIdx = exs.findIndex((e) => e.id === fromEx);
  const pick = (e: LoggedExercise, i: number): NextSet => ({
    loggedExId: e.id,
    exerciseId: e.exerciseId,
    name: nameOf(e),
    setIndex: i,
    kg: e.sets[i].kg,
    reps: e.sets[i].reps,
  });
  // nejdřív další série stejného cviku, potom první nedokončená série dalších cviků
  const cur = exs[exIdx];
  if (cur) for (let i = fromSet + 1; i < cur.sets.length; i++) if (!isLogged(cur.sets[i])) return pick(cur, i);
  for (let k = exIdx + 1; k < exs.length; k++)
    for (let i = 0; i < exs[k].sets.length; i++) if (!isLogged(exs[k].sets[i])) return pick(exs[k], i);
  for (let k = 0; k <= exIdx; k++)
    for (let i = 0; i < exs[k].sets.length; i++) if (!isLogged(exs[k].sets[i])) return pick(exs[k], i);
  return null;
}

export default function WorkoutScreen() {
  const { t, colors, settings, tap } = useSettings();
  const { profile } = useAuth();
  const training = useTraining();
  const { active } = training;
  const bottom = useBottomInset();
  const [rest, setRest] = useState<Rest | null>(null);
  const restRef = useRef<Rest | null>(null);
  useEffect(() => {
    restRef.current = rest;
  }, [rest]);
  const now = useNow(250, !!rest && !rest.over);
  const clock = useNow(1000, true);
  const [finishing, setFinishing] = useState(false);
  const [celebrate, setCelebrate] = useState<WorkoutLog | null>(null);
  const [notes, setNotes] = useState('');
  const [feeling, setFeeling] = useState<WorkoutLog['feeling']>(null);
  const [rpe, setRpe] = useState<number | null>(null);
  const [bw, setBw] = useState<number | null>(profile?.bodyweight ?? null);
  const [bwSheet, setBwSheet] = useState(false);
  const [rpeSheet, setRpeSheet] = useState(false);

  const nameOf = useCallback(
    (e: LoggedExercise) => exerciseName(e.exerciseId, settings.lang, training.data.customExercises, e.customName),
    [settings.lang, training.data.customExercises],
  );

  const stopRest = useCallback(() => {
    const r = restRef.current;
    if (r) cancelRestNotification(r.notifId);
    hideRestOngoing();
    endRestActivity();
    setRest(null);
  }, []);

  const startRest = useCallback(
    async (ms: number, next: NextSet | null) => {
      const prev = restRef.current;
      if (prev) cancelRestNotification(prev.notifId);
      const until = Date.now() + ms;
      let notifId: string | null = null;
      if (settings.restNotify && next) {
        await setupRestNotifications(t('tr.markDone'), t('tr.extend30'), { end: t('tr.restOver'), ongoing: t('tr.rest') });
        if (await ensureNotificationPermission()) {
          notifId = await scheduleRestEnd({
            seconds: ms / 1000,
            title: next.kg ? `${next.name}, ${formatWeight(next.kg, settings.unit)}` : next.name,
            body: `${t('tr.restOver')} – ${loadOf(next, settings.unit)}`,
            data: { exerciseId: next.exerciseId, loggedExId: next.loggedExId, setIndex: next.setIndex },
          });
        }
      }
      if (next) {
        const load = loadOf(next, settings.unit);
        // zamčená obrazovka: iOS Live Activity s odpočtem, Android trvalé oznámení
        startRestActivity({
          start: Date.now(),
          end: until,
          exercise: next.name,
          load,
          loggedExId: next.loggedExId,
          setIndex: next.setIndex,
          labels: { done: t('tr.markDone'), rest: t('tr.rest'), next: t('tr.upNext') },
        });
        const endsAt = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(
          new Date(until),
        );
        showRestOngoing({
          title: `${t('tr.rest')} → ${endsAt}`,
          body: `${t('tr.upNext')}: ${next.name}, ${load}`,
          data: { exerciseId: next.exerciseId, loggedExId: next.loggedExId, setIndex: next.setIndex },
        });
      }
      setRest({ until, total: ms, next, notifId, over: false });
    },
    [settings.restNotify, settings.unit, t],
  );

  // konec pauzy: červená obrazovka „Do toho!“, pod ní se banner přepne na „další nástup“
  const restUntil = rest?.until;
  const restOver = rest?.over;
  useEffect(() => {
    if (!restUntil || restOver) return;
    const id = setTimeout(
      () => {
        tap('success');
        markRestOver();
        hideRestOngoing();
        setRest((r) => (r ? { ...r, over: true, notifId: null } : r));
      },
      Math.max(0, restUntil - Date.now()),
    );
    return () => clearTimeout(id);
  }, [restUntil, restOver, tap]);

  // konec pauzy je jen vidět, displej proto během ní nezhasne; minutu po konci už smí
  useEffect(() => (restUntil ? keepAwake(restUntil + 60_000) : undefined), [restUntil]);

  // oznámení se nesmí zatoulat po opuštění obrazovky
  useEffect(
    () => () => {
      const r = restRef.current;
      if (r && r.over) cancelRestNotification(r.notifId);
    },
    [],
  );

  /** Úprava nebo odebrání nástupu, na který pauza čeká: lišta i oznámení musí ukazovat ten správný. */
  const followNext = (exs: LoggedExercise[]) => {
    const r = restRef.current;
    if (!r?.next || !active) return;
    // všechno je zapsané (třeba přes dvě fajfky), pauza už nemá na co čekat
    if (exs.every((e) => e.sets.every(isLogged))) return stopRest();
    const n = r.next;
    const sets = exs.find((e) => e.id === n.loggedExId)?.sets;
    const count = active.exercises.find((e) => e.id === n.loggedExId)?.sets.length;
    let next: NextSet | null = n;
    if (sets?.length !== count) next = findNext(exs, n.loggedExId, -1, nameOf);
    else if (sets?.[n.setIndex]) next = { ...n, kg: sets[n.setIndex].kg, reps: sets[n.setIndex].reps };
    if (!next) return stopRest();
    if (next.loggedExId === n.loggedExId && next.setIndex === n.setIndex && next.kg === n.kg && next.reps === n.reps) return;
    if (r.over) return setRest({ ...r, next });
    startRest(Math.max(1000, r.until - Date.now()), next).then(() => setRest((x) => (x ? { ...x, total: r.total } : x)));
  };

  const onSetDone = (loggedExId: string, setIndex: number) => {
    // odškrtnutá série u připraveného volného tréninku ho rovnou spustí
    if (active?.notStarted) training.beginWorkout();
    if (settings.restSec <= 0 || !active) return;
    // právě označený nástup je v „active“ pořád bez výsledku; bez téhle úpravy by se po posledním našel znovu on sám
    const exs = active.exercises.map((e) =>
      e.id === loggedExId ? { ...e, sets: e.sets.map((s, i) => (i === setIndex ? withResult(s, 'done') : s)) } : e,
    );
    const next = findNext(exs, loggedExId, setIndex, nameOf);
    if (!next) return stopRest();
    startRest(settings.restSec * 1000, next);
  };

  const checkNext = () => {
    const r = rest;
    if (!r?.next || !active) return setRest(null);
    const n = r.next;
    const exs = active.exercises.map((e) =>
      e.id === n.loggedExId ? { ...e, sets: e.sets.map((s, i) => (i === n.setIndex ? withResult(s, 'done') : s)) } : e,
    );
    training.updateActive((w) => ({ ...w, exercises: exs }));
    tap('success');
    const after = findNext(exs, n.loggedExId, n.setIndex, nameOf);
    if (after && settings.restSec > 0) startRest(settings.restSec * 1000, after);
    else setRest(null);
  };

  const checkNextRef = useRef(checkNext);
  useEffect(() => {
    checkNextRef.current = checkNext;
  });
  useEffect(() => onLiveActivityDone(() => checkNextRef.current()), []);

  const shift = (ms: number) => {
    const r = rest;
    if (!r || r.over) return;
    const left = Math.max(1000, r.until - Date.now() + ms);
    startRest(left, r.next).then(() => setRest((x) => (x ? { ...x, total: Math.max(x.total + ms, left) } : x)));
  };

  // „+30 s“ z oznámení / hodinek: prodlouží běžící pauzu, po jejím konci dá ještě 30 s
  const shiftRef = useRef(shift);
  const startRestRef = useRef(startRest);
  useEffect(() => {
    shiftRef.current = shift;
    startRestRef.current = startRest;
  });
  useEffect(
    () =>
      onRestEvent((e) => {
        if (e.type !== 'extend') return;
        const r = restRef.current;
        if (!r?.next) return;
        if (r.over) startRestRef.current(e.seconds * 1000, r.next);
        else shiftRef.current(e.seconds * 1000);
      }),
    [],
  );

  /** Bez jediné odškrtnuté série by se uložil prázdný trénink (samotná rozcvička stačí). */
  const finish = async () => {
    if (!active) return;
    const sets = active.exercises.flatMap((e) => e.sets);
    if (!sets.some(isLogged) && !active.warmup?.done.length) {
      if (!sets.length) return notify(t('tr.finishNoExercise'));
      if (!(await confirm(t('tr.finishNoneQ'), { ok: t('tr.tickAll'), cancel: t('tr.backToWorkout') }))) return;
      training.updateActive((w) => ({
        ...w,
        exercises: w.exercises.map((e) => ({ ...e, sets: e.sets.map((s) => ({ ...s, done: true })) })),
      }));
    }
    setFinishing(true);
  };

  // po dokončení tréninku: oslava (aktivní trénink už neexistuje)
  if (celebrate) {
    return (
      <Screen>
        <Celebration
          log={celebrate}
          onClose={() => {
            setCelebrate(null);
            router.back();
          }}
        />
      </Screen>
    );
  }

  if (!active) {
    return (
      <Screen>
        <Header
          left={<IconButton name="chevron-back" onPress={() => router.back()} label={t('common.back')} />}
          title={t('tab.training')}
        />
        <Empty
          icon="barbell-outline"
          text={t('tr.noActive')}
          action={<Button title={t('tr.toTraining')} onPress={() => router.dismissTo('/training')} />}
        />
      </Screen>
    );
  }

  const elapsed = active.notStarted ? 0 : Math.max(0, Math.floor((clock - new Date(active.startedAt).getTime()) / 1000));
  // trénink z plánu, kterému chybí maxima: váhy jdou doplnit bez odchodu z tréninku
  const plan = training.data.plans.find((p) => p.id === active.planId);
  const planDay = plan && allDays(plan).find((d) => d.id === active.dayId);
  const noWeight = active.exercises.some((e) => e.sets.some((s) => !s.kg && !isLogged(s)));
  const lifts = planDay && noWeight ? missingMaxes(planDay, training.data.maxes) : [];
  // hodiny mimo pauzu stojí: první překreslení po odškrtnutí by jinak ukázalo víc, než kolik pauza má
  const left = rest && !rest.over ? Math.min(rest.total, Math.max(0, rest.until - now)) : 0;
  // vedle červené lišty pauzy je tlačítko světlé, aby s ní nesplývalo
  const doneButton = <Button kind={rest ? 'secondary' : 'primary'} icon="checkmark" title={t('common.done')} onPress={finish} />;

  return (
    <Screen>
      <Header
        left={<IconButton name="chevron-down" onPress={() => router.back()} label={t('common.back')} />}
        center={
          <View style={{ alignItems: 'center' }}>
            <T v="h3" numberOfLines={1} style={{ fontFamily: FONTS.logo, fontSize: 19, lineHeight: 25, paddingHorizontal: 3 }}>
              {active.title}
            </T>
            <T v="caption" muted tabular style={{ fontFamily: FONTS.timer }}>
              {mmss(elapsed)}
            </T>
          </View>
        }
      />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 170, gap: 12 }}>
        <OfflineBadge compact />
        <FormBanner />
        <MissingMaxes
          lifts={lifts}
          onSet={(id, kg) => {
            if (!plan || !planDay) return;
            const maxes = { ...training.data.maxes, [id]: kg };
            const planned = workoutFromDay(planDay, plan, { ...training.data, maxes }, ROUND_KG, parseISODate(active.date));
            training.updateActive((w) => ({ ...w, exercises: fillMissingWeights(w.exercises, planned) }));
          }}
        />
        <WarmupCard />
        <WorkoutEditor
          suggestDate={active.date}
          exercises={active.exercises}
          onChange={(exercises) => {
            training.updateActive((w) => ({ ...w, exercises }));
            followNext(exercises);
          }}
          onSetDone={onSetDone}
          percentOf={
            plan && planDay
              ? (e, s) => plannedPct(e, s, planDay, plan, training.data, ROUND_KG, parseISODate(active.date))
              : undefined
          }
          focus
        />
        {/* během pauzy je dole její lišta, „Hotovo“ je proto až za posledním cvikem */}
        {!active.notStarted && rest && doneButton}
        <Button
          kind="ghost"
          icon="trash-outline"
          title={t('tr.discard')}
          onPress={() => {
            const prev = active;
            stopRest();
            training.discardWorkout();
            router.back();
            undoToast(t('undo.workout'), t('common.undo'), () => {
              training.restoreWorkout(prev);
              router.push('/workout');
            });
          }}
        />
      </ScrollView>

      {active.notStarted && (
        <View style={[styles.restWrap, { bottom: bottom + 12 }]}>
          <Button
            icon="play"
            title={t('tr.start')}
            onPress={() => {
              tap('success');
              training.beginWorkout();
            }}
          />
        </View>
      )}

      {!active.notStarted && !rest && <View style={[styles.restWrap, { bottom: bottom + 12 }]}>{doneButton}</View>}

      {rest && (
        <View style={[styles.restWrap, { bottom: bottom + 12 }]}>
          <View style={[styles.rest, { backgroundColor: rest.over ? colors.primary : colors.supportFill }]}>
            {/* modrý podklad, červená plynule ubíhá zprava doleva a její okraj se rozplývá */}
            {!rest.over && <RestFill until={rest.until} total={rest.total} color={colors.primary} />}
            {rest.over ? (
              <Row style={{ padding: 16 }} gap={12}>
                <View style={{ flex: 1 }}>
                  <T v="caption" color="rgba(255,255,255,0.85)">
                    {t('tr.upNext')}
                  </T>
                  <T color={FLAG.white} style={{ fontSize: 28, fontFamily: FONTS.logo, lineHeight: 34 }} numberOfLines={2}>
                    {rest.next ? rest.next.name : t('tr.restOver')}
                  </T>
                  {rest.next && (
                    <T color={FLAG.white} style={{ fontSize: 17, fontFamily: FONTS.bold }}>
                      {loadOf(rest.next, settings.unit)}
                    </T>
                  )}
                </View>
                {rest.next && (
                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityLabel={t('tr.markDone')}
                    onPress={checkNext}
                    style={styles.bigCheck}
                  >
                    <Ionicons name="checkmark" size={34} color={FLAG.white} />
                  </Pressable>
                )}
                <IconButton name="close" color={FLAG.white} onPress={stopRest} label={t('common.close')} />
              </Row>
            ) : (
              <Row style={{ padding: 16, justifyContent: 'space-between' }} gap={12}>
                <View style={{ flex: 1 }}>
                  <T v="caption" color="rgba(255,255,255,0.9)">
                    {t('tr.rest')}
                  </T>
                  <T color={FLAG.white} style={{ fontSize: 28, lineHeight: 34, fontFamily: FONTS.timer, ...TABULAR }}>
                    {mmss(Math.ceil(left / 1000))}
                  </T>
                  {rest.next && (
                    <T v="small" color={FLAG.white} numberOfLines={1} style={{ fontFamily: FONTS.bold }}>
                      {rest.next.name}, {loadOf(rest.next, settings.unit)}
                    </T>
                  )}
                </View>
                <View style={{ gap: 8, alignItems: 'flex-end' }}>
                  <Row gap={8}>
                    <Button small kind="secondary" title="−30 s" onPress={() => shift(-30000)} />
                    <Button small kind="secondary" title="+30 s" onPress={() => shift(30000)} />
                  </Row>
                  <IconButton name="close" color={FLAG.white} onPress={stopRest} label={t('common.close')} />
                </View>
              </Row>
            )}
          </View>
        </View>
      )}

      {rest?.over && !rest.seen && !finishing && (
        <RestOverScreen
          name={rest.next?.name}
          load={rest.next ? loadOf(rest.next, settings.unit) : undefined}
          onClose={() => setRest((r) => (r ? { ...r, seen: true } : r))}
        />
      )}

      <Sheet visible={finishing} onClose={() => setFinishing(false)} title={t('tr.finish')}>
        <ScrollView
          style={{ flexShrink: 1 }}
          contentContainerStyle={{ paddingHorizontal: 16, gap: 12, paddingBottom: 8 }}
          keyboardShouldPersistTaps="handled"
        >
          <T v="label" muted>
            {t('tr.feelingTitle')}
          </T>
          <FeelingChips value={feeling} onChange={setFeeling} />
          {/* náročnost a tělesná hmotnost vedle sebe, aby se vše vešlo bez posouvání */}
          <Row style={{ alignItems: 'flex-start' }} gap={12}>
            <ValueBox
              icon="speedometer-outline"
              label={t('tr.rpe')}
              value={rpe === null ? '—' : formatNumber(rpe)}
              onPress={() => setRpeSheet(true)}
            />
            <ValueBox
              icon="scale-outline"
              label={t('tr.bodyweight')}
              value={bw ? formatBodyweight(bw, settings.unit) : '—'}
              onPress={() => setBwSheet(true)}
            />
          </Row>
          <Field
            label={t('tr.workoutNotes')}
            value={notes}
            onChangeText={setNotes}
            multiline
            placeholder={t('tr.notesPh')}
            inputStyle={{ minHeight: 44, paddingTop: 8, paddingBottom: 8, fontSize: 15 }}
          />
        </ScrollView>
        {/* tlačítko je mimo posuvnou část, takže je vždy vidět */}
        <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>
          <Button
            style={{ minHeight: 54, ...rounded(radius.md) }}
            icon="checkmark-circle-outline"
            title={t('tr.finish')}
            onPress={() => {
              stopRest();
              const log = training.finishWorkout({ notes: notes.trim() || undefined, rpe, bodyweight: bw, feeling });
              setFinishing(false);
              if (!log) {
                toast(t('tr.finished'));
                router.back();
                return;
              }
              tap();
              setCelebrate(log);
            }}
          />
        </View>
        <NumberSheet
          visible={rpeSheet}
          title={t('log.rpe')}
          values={RPE_VALUES}
          value={rpe ?? 7}
          onClose={() => setRpeSheet(false)}
          onSave={setRpe}
          onClear={rpe === null ? undefined : () => setRpe(null)}
        />
        <WeightSheet
          visible={bwSheet}
          title={t('tr.bodyweight')}
          kg={bw ?? 80}
          min={30}
          decimals
          onClose={() => setBwSheet(false)}
          onSave={setBw}
          onClear={bw ? () => setBw(null) : undefined}
        />
      </Sheet>
    </Screen>
  );
}

/** Nepovinný údaj v dokončení tréninku: popisek a políčko, které otevře výběr. */
function ValueBox({ icon, label, value, onPress }: { icon: IconName; label: string; value: string; onPress: () => void }) {
  const { colors } = useSettings();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ flex: 1, gap: 8 }}>
      <T v="label" muted numberOfLines={1}>
        {label}
      </T>
      <Row gap={8} style={[styles.valueBox, { borderColor: colors.border, backgroundColor: colors.surface }]}>
        <Ionicons name={icon} size={18} color={colors.primaryText} />
        <T tabular style={{ fontSize: 17, fontFamily: FONTS.bold }}>
          {value}
        </T>
      </Row>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  valueBox: { height: 48, ...rounded(radius.md), borderWidth: 1, justifyContent: 'center', paddingHorizontal: 12 },
  restWrap: { position: 'absolute', left: 12, right: 12 },
  rest: { ...rounded(radius.lg), overflow: 'hidden' },
  bigCheck: {
    width: 62,
    height: 62,
    borderRadius: radius.pill,
    borderWidth: 3,
    borderColor: FLAG.white,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
