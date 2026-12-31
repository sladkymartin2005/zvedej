import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useToday } from '../../hooks/useToday';
import { useUnsavedGuard } from '../../hooks/useUnsavedGuard';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { Gone } from '../../components/Gone';
import { CalendarPicker } from '../../components/CalendarPicker';
import { DayExercises } from '../../components/training/DayExercises';
import { DayRoutines } from '../../components/training/DayRoutines';
import { MoreMenu } from '../../components/training/MoreMenu';
import { PlanHero } from '../../components/training/PlanHero';
import {
  Banner,
  Button,
  Card,
  Chip,
  Field,
  Header,
  IconButton,
  ListGroup,
  ListItem,
  Row,
  Screen,
  Sheet,
  T,
} from '../../components/ui';
import { range, Wheel } from '../../components/WheelPicker';
import { formatDate, nextMonday, toISODate, todayISO } from '../../lib/date';
import { confirm, notify, toast, undoToast } from '../../lib/dialog';
import { plural, type TKey } from '../../lib/i18n';
import { uid } from '../../lib/id';
import { allDays, dayLabel, daysNow, isArchivedPlan, newPlan, planRunning, planWeek, withDay } from '../../lib/training';
import type { PlanDay, TrainingPlan } from '../../lib/types';
import { formatNumber, ROUND_KG } from '../../lib/units';
import { useSettings } from '../../providers/SettingsProvider';
import { useTraining } from '../../providers/TrainingProvider';
import { useAuth } from '../../providers/AuthProvider';
import { api } from '../../lib/api';
import { exerciseName } from '../../data/exercises';
import { SchemeText } from '../../components/training/SchemeText';
import { schemeParts } from '../../components/training/format';
import { FLAG, FONTS, radius, rounded } from '../../lib/theme';

const WEEKS: number[] = [0, ...range(1, 24)];
const INCREMENTS = [0, 0.5, 1, 1.5, 2, 2.5, 3, 4, 5];
const WD = [0, 1, 2, 3, 4, 5, 6];

/** Přehled plánu; `day` = úprava jednoho dne, `part` = název, začátek a délka */
export default function PlanScreen() {
  const { id, for: athlete, day, part } = useLocalSearchParams<{ id: string; for?: string; day?: string; part?: string }>();
  const { t } = useSettings();
  const { data } = useTraining();
  const found = data.plans.find((p) => p.id === id);
  // otevřený plán zůstane na obrazovce i při odjezdu po smazání
  const [last, setLast] = useState(found);
  if (found && found !== last) setLast(found);
  const plan = found ?? last;
  if (id === 'new') return <NewPlan athlete={athlete} />;
  if (!plan) return <Gone icon="calendar-outline" text={t('tr.planGone')} />;
  if (plan.fromCoach) return <CoachPlanView plan={plan} />;
  if (day) return <DayScreen key={day} plan={plan} dayId={day} />;
  if (part === 'basics') return <BasicsScreen plan={plan} />;
  return <PlanOverview plan={plan} />;
}

/** `athlete` = plán se tvoří pro konkrétního svěřence, při posílání už bude vybraný. Tři kroky, uloží se až na konci. */
function NewPlan({ athlete }: { athlete?: string }) {
  const { t, colors } = useSettings();
  const training = useTraining();
  const { profile } = useAuth();
  const isCoach = !!profile?.isCoach;
  const [plan, setPlan] = useState<TrainingPlan>(() => newPlan({ name: '' }));
  const [step, setStep] = useState(1);
  const [empty] = useState(() => JSON.stringify(plan));
  const allowLeave = useUnsavedGuard(JSON.stringify(plan) !== empty);

  const patch = (p: Partial<TrainingPlan>) => setPlan((x) => ({ ...x, ...p }));
  const patchDay = (dayId: string, fn: (d: PlanDay) => PlanDay) =>
    setPlan((x) => ({ ...x, days: x.days.map((d) => (d.id === dayId ? fn(d) : d)) }));

  const wdName = (w: number) => t(`tr.weekdayFull.${w}` as TKey);

  const save = () => {
    const final = { ...plan, name: plan.name.trim() || t('tr.newPlan'), updatedAt: new Date().toISOString() };
    training.savePlan(final);
    allowLeave();
    return final;
  };

  const stepTitles = [t('tr.step1'), t('tr.step2'), t('tr.step3')];
  const toggleWeekday = async (w: number) => {
    const has = plan.days.find((d) => d.weekdays.includes(w));
    if (has) {
      setPlan((x) => ({ ...x, days: x.days.filter((d) => d !== has) }));
      if (has.exercises.length)
        undoToast(t('undo.day'), t('common.undo'), () =>
          setPlan((x) =>
            x.days.some((d) => d.id === has.id)
              ? x
              : { ...x, days: [...x.days, has].sort((a, b) => (a.weekdays[0] ?? 0) - (b.weekdays[0] ?? 0)) },
          ),
        );
    } else {
      setPlan((x) => ({
        ...x,
        days: [...x.days, { id: uid('pd'), name: wdName(w), nameAuto: true, weekdays: [w], exercises: [] }].sort(
          (a, b) => (a.weekdays[0] ?? 0) - (b.weekdays[0] ?? 0),
        ),
      }));
    }
  };
  const finish = (activate: boolean) => {
    const p = save();
    if (activate && training.activatePlan(p.id, p.startDate)) toast(t('tr.oldSaved'));
    router.back();
  };
  return (
    <Screen>
      <Header
        left={
          <IconButton
            name={step === 1 ? 'close' : 'chevron-back'}
            onPress={() => (step === 1 ? router.back() : setStep(step - 1))}
            label={t('common.back')}
          />
        }
        title={t('tr.newPlan')}
      />
      <View style={{ paddingHorizontal: 16, paddingTop: 12, gap: 8 }}>
        <Row gap={8}>
          {[1, 2, 3].map((n) => (
            <View
              key={n}
              style={{
                flex: 1,
                height: 6,
                borderRadius: radius.pill,
                backgroundColor: n <= step ? colors.primary : colors.border,
              }}
            />
          ))}
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <T v="label" color={colors.primaryText}>
            {t('tr.step', { n: step, total: 3 })}
          </T>
          <T v="label" muted>
            {stepTitles[step - 1]}
          </T>
        </Row>
      </View>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
          {step === 1 && <BasicsSection plan={plan} patch={patch} />}
          {step === 2 && (
            <>
              <T v="h2">{t('tr.whichDays')}</T>
              <T muted>{t('tr.whichDaysHint')}</T>
              <View style={{ gap: 12 }}>
                {WD.map((w) => {
                  const on = plan.days.some((d) => d.weekdays.includes(w));
                  return (
                    <Chip
                      key={w}
                      label={wdName(w)}
                      on={on}
                      icon={on ? 'checkmark-circle' : 'ellipse-outline'}
                      onPress={() => toggleWeekday(w)}
                    />
                  );
                })}
              </View>
            </>
          )}
          {step === 3 && (
            <>
              <T muted>{t('tr.addExercisesHint')}</T>
              {plan.days.map((d) => (
                <Card key={d.id}>
                  <T v="h2">{dayLabel(d, wdName)}</T>
                  <DayExercises plan={plan} day={d} onChange={(fn) => patchDay(d.id, fn)} />
                  <DayRoutines day={d} onChange={(fn) => patchDay(d.id, fn)} />
                </Card>
              ))}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
      <View style={{ padding: 16, gap: 12, borderTopWidth: 1, borderTopColor: colors.border }}>
        {step < 3 ? (
          <Button
            title={t('tr.next')}
            icon="arrow-forward"
            disabled={step === 2 && plan.days.length === 0}
            onPress={() => setStep(step + 1)}
          />
        ) : (
          <>
            <Button icon="play" title={t('tr.saveActivate')} onPress={() => finish(true)} />
            {isCoach && (
              <Button
                kind="secondary"
                icon="paper-plane-outline"
                title={t('coach.saveAndSend')}
                onPress={() => {
                  const p = save();
                  router.replace(`/team/assign/${p.id}${athlete ? `?for=${athlete}` : ''}`);
                }}
              />
            )}
            <Button kind="ghost" title={t('tr.saveDraft')} onPress={() => finish(false)} />
          </>
        )}
      </View>
    </Screen>
  );
}

/** Úprava uloženého plánu: každá změna se hned uloží a už poslaný plán se svěřencům aktualizuje. */
function usePlanEdit(plan: TrainingPlan) {
  const { t } = useSettings();
  const training = useTraining();
  const { profile } = useAuth();
  const isCoach = !!profile?.isCoach;
  return (fn: (p: TrainingPlan) => TrainingPlan) => {
    const next = training.editPlan(plan.id, fn);
    if (next && isCoach) sendLater(next, () => notify(t('coach.planNotUpdated')));
  };
}

const waiting = new Map<string, ReturnType<typeof setTimeout>>();
/** Svěřencům se pošle až poslední podoba, ne každé napsané písmeno; doběhne i po odchodu z obrazovky. */
function sendLater(plan: TrainingPlan, onFail: () => void) {
  clearTimeout(waiting.get(plan.id));
  waiting.set(
    plan.id,
    setTimeout(() => {
      waiting.delete(plan.id);
      api.updateAssignedPlan(plan).catch(onFail);
    }, 1000),
  );
}

const Back = () => {
  const { t } = useSettings();
  return <IconButton name="chevron-back" onPress={() => router.back()} label={t('common.back')} />;
};

/** Přehled plánu: dny pod sebou, úprava až po klepnutí na den */
function PlanOverview({ plan }: { plan: TrainingPlan }) {
  const { t, settings, colors } = useSettings();
  const training = useTraining();
  const edit = usePlanEdit(plan);
  const { profile } = useAuth();
  const isCoach = !!profile?.isCoach;
  const [adding, setAdding] = useState(false);
  const running = planRunning(plan, useToday());
  const wdName = (w: number) => t(`tr.weekdayFull.${w}` as TKey);
  const openDay = (day: string) => router.push({ pathname: '/plan/[id]', params: { id: plan.id, day } });
  const addDay = (w: number) => {
    const day = { id: uid('pd'), name: wdName(w), nameAuto: true, weekdays: [w], exercises: [] };
    edit((p) => ({ ...p, days: [...p.days, day] }));
    setAdding(false);
    openDay(day.id);
  };
  const fromNextWeek = async () => {
    if (!(await confirm(t('tr.changeHint'), { ok: t('common.yes'), cancel: t('common.cancel') }))) return;
    router.replace(`/plan/${training.changeFromNextWeek(plan)}`);
  };

  const dayCard = (d: PlanDay) => (
      <Card key={d.id} onPress={() => openDay(d.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <View
          style={{
            minWidth: 44,
            height: 44,
            paddingHorizontal: 8,
            ...rounded(radius.md),
            backgroundColor: colors.supportFill,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {d.weekdays.length ? (
            <T v={d.weekdays.length > 1 ? 'caption' : 'h3'} color={FLAG.white} style={{ fontFamily: FONTS.bold }}>
              {d.weekdays.map((w) => t(`tr.weekday.${w}` as TKey)).join(', ')}
            </T>
          ) : (
            <Ionicons name="barbell" size={20} color={FLAG.white} />
          )}
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <T v="h3">{dayLabel(d, wdName)}</T>
          <T v="small" muted numberOfLines={2}>
            {d.exercises
              .map((e) => exerciseName(e.exerciseId, settings.lang, training.data.customExercises, e.customName))
              .join(', ') || t('tr.noExercises')}
          </T>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </Card>
  );

  return (
    <Screen>
      <Header
        left={<Back />}
        title={t('tr.plan')}
        right={
          <MoreMenu
            title={plan.name || t('tr.newPlan')}
            items={[
              {
                icon: 'create-outline',
                title: t('tr.planBasics'),
                onPress: () => router.push({ pathname: '/plan/[id]', params: { id: plan.id, part: 'basics' } }),
              },
              running && { icon: 'git-branch-outline', title: t('tr.changeFromNextWeek'), onPress: fromNextWeek },
              isCoach && {
                icon: 'paper-plane-outline',
                title: t('coach.sendToAthletes'),
                onPress: () => router.push(`/team/assign/${plan.id}`),
              },
              {
                icon: 'copy-outline',
                title: t('tr.duplicate'),
                onPress: () => router.replace(`/plan/${training.duplicatePlan(plan)}`),
              },
              plan.status !== 'archived' && {
                icon: 'archive-outline',
                title: t('tr.archive'),
                onPress: () => {
                  training.archivePlan(plan.id);
                  router.back();
                },
              },
              {
                icon: 'trash-outline',
                title: t('common.delete'),
                danger: true,
                onPress: () => {
                  const undo = training.removeWithUndo('plan', plan.id);
                  router.back();
                  undoToast(t('undo.plan'), t('common.undo'), undo);
                },
              },
            ]}
          />
        }
      />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 48 }}>
        <PlanHero plan={plan} />
        {!running && (
          <Button
            icon="play"
            title={t('tr.activate')}
            onPress={() => {
              if (training.activatePlan(plan.id)) toast(t('tr.oldSaved'));
              router.back();
            }}
          />
        )}
        {plan.days.map(dayCard)}
        <Button kind="secondary" icon="add" title={t('tr.addDay')} onPress={() => setAdding(true)} />
        {plan.lastDays?.length ? (
          <>
            <T v="h2" style={{ marginTop: 12 }}>
              {t('tm.meetWeek')}
            </T>
            {plan.lastDays.map(dayCard)}
          </>
        ) : null}
      </ScrollView>
      <Sheet visible={adding} onClose={() => setAdding(false)} title={t('tr.pickWeekday')}>
        <View style={{ paddingHorizontal: 16 }}>
          <ListGroup>
            {WD.map((w) => (
              <ListItem key={w} title={wdName(w)} onPress={() => addDay(w)} />
            ))}
          </ListGroup>
        </View>
      </Sheet>
    </Screen>
  );
}

/** Název, začátek a délka uloženého plánu */
function BasicsScreen({ plan }: { plan: TrainingPlan }) {
  const { t } = useSettings();
  const edit = usePlanEdit(plan);
  return (
    <Screen>
      <Header left={<Back />} title={t('tr.editPlan')} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
          <BasicsSection plan={plan} patch={(p) => edit((x) => ({ ...x, ...p }))} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

/** Jeden den plánu: kdy je a co se v něm cvičí */
function DayScreen({ plan, dayId }: { plan: TrainingPlan; dayId: string }) {
  const { t } = useSettings();
  const edit = usePlanEdit(plan);
  const found = allDays(plan).find((d) => d.id === dayId);
  const [last, setLast] = useState(found);
  if (found && found !== last) setLast(found);
  const day = found ?? last;
  const [renaming, setRenaming] = useState(false);
  if (!day) return <Gone icon="calendar-outline" text={t('tr.planGone')} />;
  const change = (fn: (d: PlanDay) => PlanDay) => edit((p) => withDay(p, dayId, fn));
  const label = dayLabel(day, (w) => t(`tr.weekdayFull.${w}` as TKey));
  const remove = () => {
    const { days, lastDays } = plan;
    edit((p) => withDay(p, dayId, () => null));
    router.back();
    undoToast(t('undo.day'), t('common.undo'), () =>
      edit((p) => (allDays(p).some((d) => d.id === dayId) ? p : { ...p, days, ...(lastDays ? { lastDays } : {}) })),
    );
  };
  return (
    <Screen>
      <Header
        left={<Back />}
        title={label}
        right={
          <MoreMenu
            title={label}
            items={[
              { icon: 'create-outline', title: t('tr.dayName'), onPress: () => setRenaming(true) },
              { icon: 'trash-outline', title: t('common.delete'), danger: true, onPress: remove },
            ]}
          />
        }
      />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
          <Row gap={4} style={{ justifyContent: 'space-between' }}>
            {WD.map((w) => {
              const on = day.weekdays.includes(w);
              return (
                <Chip
                  key={w}
                  fill
                  label={t(`tr.weekday.${w}` as TKey)}
                  on={on}
                  onPress={() =>
                    change((d) => ({ ...d, weekdays: on ? d.weekdays.filter((y) => y !== w) : [...d.weekdays, w].sort() }))
                  }
                />
              );
            })}
          </Row>
          <Card>
            <DayExercises plan={plan} day={day} onChange={change} showNotes compact />
          </Card>
          <DayRoutines day={day} onChange={change} />
        </ScrollView>
      </KeyboardAvoidingView>
      <Sheet visible={renaming} onClose={() => setRenaming(false)} title={t('tr.dayName')}>
        <View style={{ paddingHorizontal: 16, gap: 16 }}>
          <Field
            value={day.nameAuto ? '' : day.name}
            placeholder={label}
            accessibilityLabel={t('tr.dayName')}
            onChangeText={(name) => change((d) => ({ ...d, name: name.trim() ? name : label, nameAuto: !name.trim() }))}
          />
          <Button title={t('common.done')} onPress={() => setRenaming(false)} />
        </View>
      </Sheet>
    </Screen>
  );
}

function BasicsSection({ plan, patch }: { plan: TrainingPlan; patch: (p: Partial<TrainingPlan>) => void }) {
  const { t, settings, locale } = useSettings();
  const today = todayISO();
  const [sheet, setSheet] = useState<'weeks' | 'inc' | null>(null);
  const [calendar, setCalendar] = useState(false);
  const nextMon = toISODate(nextMonday());
  const chip = (iso: string) => formatDate(iso, locale, { weekday: 'short', day: 'numeric', month: 'numeric' });
  // trénink na míru má váhy i nástupy spočítané pro každý týden zvlášť
  const byWeek = plan.days.some((d) => d.exercises.some((e) => e.schemes.some((s) => s.byWeek)));

  return (
    <View style={{ gap: 16 }}>
      <Field
        label={t('tr.planName')}
        placeholder={t('tr.planNamePh')}
        value={plan.name}
        onChangeText={(name) => patch({ name })}
      />
      <Card>
        <T v="label" muted>
          {t('tr.startDate')}
        </T>
        <T v="h3">{formatDate(plan.startDate, locale, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}</T>
        <Row style={{ flexWrap: 'wrap' }} gap={8}>
          <Chip label={t('common.today')} on={plan.startDate === today} onPress={() => patch({ startDate: today })} />
          <Chip label={chip(nextMon)} on={plan.startDate === nextMon} onPress={() => patch({ startDate: nextMon })} />
          <Chip
            icon="calendar-outline"
            label={calendar ? t('tr.hideCalendar') : t('tr.pickDate')}
            on={calendar}
            onPress={() => setCalendar((c) => !c)}
          />
        </Row>
        {calendar && <CalendarPicker value={plan.startDate} onChange={(iso) => patch({ startDate: iso })} />}
        {/* řádky mají vlastní okraj, zarovnají se s obsahem karty */}
        <View style={{ marginHorizontal: -16, marginBottom: -8 }}>
          <ListItem
            icon="time-outline"
            title={t('tr.blockLength')}
            value={plan.weeks ? plural(settings.lang, 'week', plan.weeks) : t('tr.unlimited')}
            onPress={() => setSheet('weeks')}
          />
          <ListItem
            icon="trending-up-outline"
            title={t('tr.progression')}
            subtitle={t(byWeek && !plan.weeklyIncrementPct ? 'tr.byWeek' : 'tr.progressionHint')}
            value={plan.weeklyIncrementPct ? `+${formatNumber(plan.weeklyIncrementPct)} %` : byWeek ? undefined : '0 %'}
            onPress={() => setSheet('inc')}
          />
        </View>
      </Card>

      <Sheet
        visible={sheet !== null}
        onClose={() => setSheet(null)}
        title={sheet === 'weeks' ? t('tr.blockLength') : t('tr.progression')}
      >
        <View style={{ alignItems: 'center', gap: 12, paddingHorizontal: 16 }}>
          {sheet === 'weeks' ? (
            <Wheel
              values={WEEKS}
              value={plan.weeks ?? 0}
              onChange={(v) => patch({ weeks: v || null })}
              format={(v) => (v ? plural(settings.lang, 'week', v) : t('tr.unlimited'))}
              width={200}
            />
          ) : (
            <Wheel
              values={INCREMENTS}
              value={plan.weeklyIncrementPct ?? 0}
              onChange={(v) => patch({ weeklyIncrementPct: v })}
              format={(v) => `+${formatNumber(v)} %`}
              width={160}
            />
          )}
          <Button title={t('common.done')} onPress={() => setSheet(null)} style={{ alignSelf: 'stretch' }} />
        </View>
      </Sheet>
    </View>
  );
}

/** Plán od trenéra – svěřenec ho jen prohlíží (upravit ho může trenér). */
function CoachPlanView({ plan }: { plan: TrainingPlan }) {
  const { t, settings, colors, locale } = useSettings();
  const training = useTraining();
  const today = todayISO();
  const running = planRunning(plan, today);
  const week = planWeek(plan);
  const wdName = (w: number) => t(`tr.weekdayFull.${w}` as TKey);
  return (
    <Screen>
      <Header
        left={<IconButton name="chevron-back" onPress={() => router.back()} label={t('common.back')} />}
        title={plan.name}
      />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 48 }}>
        <Banner icon="person-circle-outline" text={t('coach.readOnlyPlan', { name: plan.fromCoach?.coachName ?? '' })} />
        <Row style={{ justifyContent: 'space-between' }}>
          <T v="small" muted>
            {t('tr.since', { date: formatDate(plan.startDate, locale) })}
          </T>
          {plan.weeks ? (
            <T v="small" muted>
              {t('tr.weekOfTotal', { n: week, total: plan.weeks })}
            </T>
          ) : null}
        </Row>
        {daysNow(plan).map((d) => (
          <Card key={d.id} style={{ gap: 8 }}>
            <T v="h2">{dayLabel(d, wdName)}</T>
            {d.exercises.length === 0 && <T muted>{t('tr.noExercises')}</T>}
            {d.exercises.map((e, i) => (
              <View
                key={e.id}
                style={{ paddingTop: i ? 8 : 0, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border, gap: 2 }}
              >
                <T v="h3">{exerciseName(e.exerciseId, settings.lang, training.data.customExercises, e.customName)}</T>
                {e.schemes.map((s) => (
                  <SchemeText key={s.id} v="body" parts={schemeParts(s, training.data, plan, week, settings.unit, ROUND_KG)} />
                ))}
                {e.note ? (
                  <T v="small" muted style={{ fontStyle: 'italic' }}>
                    {e.note}
                  </T>
                ) : null}
              </View>
            ))}
          </Card>
        ))}
        {running ? (
          <Button
            kind="ghost"
            icon="archive-outline"
            title={t('tr.archive')}
            onPress={() => {
              training.archivePlan(plan.id);
              router.back();
            }}
          />
        ) : (
          <Button
            icon="play-outline"
            title={t('tr.activate')}
            onPress={() => {
              if (training.activatePlan(plan.id)) toast(t('tr.oldSaved'));
              router.back();
            }}
          />
        )}
        {isArchivedPlan(plan, today) && (
          <Button
            kind="ghost"
            icon="trash-outline"
            title={t('common.delete')}
            onPress={() => {
              const undo = training.removeWithUndo('plan', plan.id);
              router.back();
              undoToast(t('undo.plan'), t('common.undo'), undo);
            }}
          />
        )}
      </ScrollView>
    </Screen>
  );
}
