import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { exerciseName } from '../../data/exercises';
import { PLAN_NOTES, readNote, toggleNote, type NoteId } from '../../data/planNotes';
import { getProblem, problemText } from '../../data/problems';
import { routineScheme } from '../../data/warmupDrills';
import { ageGroupLabel, categoryForBodyweight, competitionAge, formatCategory, suggestAgeGroup } from '../../lib/categories';
import { nextGoing } from '../../lib/countdown';
import { formatDate, todayISO, weeksBetween } from '../../lib/date';
import { confirm } from '../../lib/dialog';
import { plural, pluralWord, type TKey } from '../../lib/i18n';
import { useBottomInset, useTopInset } from '../../lib/insets';
import {
  AGE_RANGE,
  buildTailored,
  asksMaxes,
  asksWeak,
  dayLimit,
  MEET_WEEKS,
  notesFor,
  suggestWeak,
  validBody,
  type Pause,
  type SessionMinutes,
  type Stage,
  type TailorAnswers,
  type TailoredPlan,
  type TailorGoal,
  type TailorLevel,
  type TailorLoad,
} from '../../lib/tailor';
import { BRAND, FLAG, FONTS, radius, rounded } from '../../lib/theme';
import { activePlan, newPlan } from '../../lib/training';
import type { Gender } from '../../lib/types';
import { formatNumber, formatWeight, parseNum, ROUND_KG, toDisplay, toStoredKg } from '../../lib/units';
import { useAuth } from '../../providers/AuthProvider';
import { useSettings } from '../../providers/SettingsProvider';
import { useTraining } from '../../providers/TrainingProvider';
import { HitArea } from '../HitArea';
import { Banner, Button, Chip, Field, type IconName, ProgressBar, Row, StepButton, T, TABULAR } from '../ui';
import { schemeLabel } from './format';
import { ProblemPicker } from './ProblemPicker';

type Step = 'goal' | 'meet' | 'stage' | 'pause' | 'level' | 'body' | 'days' | 'load' | 'maxes' | 'weak' | 'notes' | 'plan';
const MAXES = ['snatch', 'clean_jerk', 'front_squat', 'back_squat'] as const;
const GOALS: { title: TKey; items: TailorGoal[] }[] = [
  { title: 'tm.group.self', items: ['basics', 'casual', 'comeback', 'power'] },
  { title: 'tm.group.better', items: ['total', 'snatch', 'cj', 'technique', 'strength', 'competition'] },
];
const STAGES: Stage[] = [1, 2, 3];
const PAUSES: Pause[] = ['weeks', 'month', 'half', 'year', 'long'];
const LEVELS: TailorLevel[] = ['new', 'mid', 'pro'];
const LOADS: TailorLoad[] = ['kg', 'rpe', 'none'];
const MINUTES: SessionMinutes[] = [45, 60, 90, 120];
const DEFAULT_DAYS: Record<TailorLevel, number[]> = { new: [0, 2, 4], mid: [0, 2, 4], pro: [0, 1, 3, 5] };
const GOAL_DAYS: Partial<Record<TailorGoal, number[]>> = { basics: [0, 2, 4], casual: [2, 5], comeback: [0, 2, 4], power: [1, 4] };

/**
 * Trénink na míru: pár otázek, z nich hotový plán i s důvody.
 * `onDone` dostane id plánu; `started` = rovnou se podle něj trénuje, jinak ho chce člověk nejdřív upravit,
 * `saved` = rozdělaný trénink podle něčeho jiného se uložil do deníku.
 */
export function TailorWizard({ onClose, onDone, closeLabel }: { onClose: () => void; onDone: (id: string, started: boolean, saved?: boolean) => void; closeLabel?: string }) {
  const { t, settings, colors, locale } = useSettings();
  const { profile } = useAuth();
  const training = useTraining();
  const insets = useSafeAreaInsets();
  const top = Math.max(useTopInset(), insets.top);
  const bottom = Math.max(useBottomInset(), 0);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const today = todayISO();
  const unit = settings.unit;
  const shown = (kg: number | null | undefined) => (kg ? String(Math.round(toDisplay(kg, unit) * 10) / 10).replace('.', ',') : '');
  const stored = (s: string) => {
    const n = parseNum(s);
    return n && n > 0 ? toStoredKg(n, unit) : 0;
  };

  const going = nextGoing(training.data.goingMeets, today);
  const goingWeeks = going ? weeksBetween(today, going.date) - 1 : 0;
  const meet = going && goingWeeks >= MEET_WEEKS[0] && goingWeeks <= MEET_WEEKS[1] ? going : null;

  const [step, setStep] = useState<Step>('goal');
  const [goal, setGoal] = useState<TailorGoal | null>(null);
  const [weeksToMeet, setWeeksToMeet] = useState(meet ? goingWeeks : 6);
  const [stage, setStage] = useState<Stage | null>(null);
  const [pause, setPause] = useState<Pause | null>(null);
  const [levelPick, setLevel] = useState<TailorLevel | null>(null);
  // úplné základy jsou vždycky pro začátečníka, na zkušenosti se neptáme
  const level = goal === 'basics' ? 'new' : levelPick;
  const [gender, setGender] = useState<Gender | null>(profile?.gender ?? null);
  const [age, setAge] = useState(profile?.birthYear ? String(competitionAge(profile.birthYear)) : '');
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState(shown(profile?.bodyweight));
  const [weekdays, setWeekdays] = useState<number[]>([]);
  const [minutes, setMinutes] = useState<SessionMinutes>(60);
  const [maxes, setMaxes] = useState<Record<string, string>>(() =>
    Object.fromEntries(MAXES.map((id) => [id, shown(training.data.maxes[id])])),
  );
  const [load, setLoad] = useState<TailorLoad>('kg');
  const [weakPick, setWeak] = useState<string[] | null>(null);

  const [notesPick, setNotes] = useState<NoteId[]>([]);
  const [noteText, setNoteText] = useState('');

  const steps: Step[] = [
    'goal',
    ...(goal === 'competition' ? (['meet'] as const) : []),
    ...(goal === 'basics' ? (['stage'] as const) : []),
    ...(goal === 'comeback' ? (['pause'] as const) : []),
    ...(goal === 'basics' ? [] : (['level'] as const)),
    'body',
    'days',
    ...(goal && level && !asksMaxes(goal, level, pause ?? undefined) ? [] : load === 'kg' ? (['load', 'maxes'] as const) : (['load'] as const)),
    ...(goal && !asksWeak(goal) ? [] : (['weak'] as const)),
    'notes',
    'plan',
  ];
  const idx = steps.indexOf(step);
  const questions = steps.length - 1;
  const go = (s: Step) => {
    setStep(s);
    scroll.current?.scrollTo({ y: 0, animated: false });
  };

  const kgMaxes = Object.fromEntries(MAXES.map((id) => [id, stored(maxes[id])]).filter(([, v]) => v)) as Record<string, number>;
  const hint = suggestWeak(kgMaxes, gender ?? undefined);
  const weak = weakPick ?? (hint ? [hint] : []);
  const body = { age: parseNum(age) ?? 0, heightCm: parseNum(height) ?? 0, weightKg: stored(weight) };
  const bodyOk = !!gender && validBody(body);
  const [minDays, maxDays] = dayLimit(goal ?? 'total', level ?? 'mid');

  // napsaný text zaškrtne poznámky, které v něm poznáme; ručně zaškrtnuté zůstávají
  const allowed = notesFor(goal ?? 'total', level ?? 'mid', pause ?? undefined);
  const typed = readNote(noteText, allowed);
  const notes = typed.found.reduce((x, id) => (x.includes(id) ? x : toggleNote(x, id)), notesPick.filter((id) => allowed.includes(id)));

  const answers: TailorAnswers | null =
    goal && level && gender && bodyOk
      ? { goal, level, gender, ...body, weekdays, minutes, weeksToMeet, load, stage: stage ?? 1, pause: pause ?? 'month', maxes: { ...training.data.maxes, ...kgMaxes }, weak, notes, noteText }
      : null;

  const ready: Record<Step, boolean> = {
    goal: !!goal,
    meet: true,
    stage: !!stage,
    pause: !!pause,
    level: !!level,
    body: bodyOk,
    days: weekdays.length >= minDays,
    load: true,
    maxes: true,
    weak: true,
    notes: true,
    plan: true,
  };

  const pickGoal = (g: TailorGoal) => {
    if (g !== goal) setWeekdays(GOAL_DAYS[g] ?? DEFAULT_DAYS[levelPick ?? 'mid']);
    setGoal(g);
  };
  const pickLevel = (l: TailorLevel) => {
    if (l !== levelPick && goal && !GOAL_DAYS[goal]) setWeekdays(DEFAULT_DAYS[l]);
    setLevel(l);
  };
  const toggleDay = (w: number) =>
    setWeekdays((x) => (x.includes(w) ? x.filter((y) => y !== w) : x.length < maxDays ? [...x, w] : x));

  const use = async (built: TailoredPlan, start: boolean) => {
    const current = activePlan(training.data);
    if (start && current && !(await confirm(t('tm.replaceQ', { name: current.name }), { ok: t('common.yes'), cancel: t('common.cancel') })))
      return;
    for (const id of MAXES) if (kgMaxes[id] && steps.includes('maxes') && maxes[id] !== shown(training.data.maxes[id])) training.setMax(id, kgMaxes[id]);
    const plan = newPlan({ ...built.plan, startDate: built.startDate, status: 'draft' });
    training.savePlan(plan);
    const saved = start && training.activatePlan(plan.id, built.startDate);
    onDone(plan.id, start, saved);
  };

  const group = suggestAgeGroup(body.age ? new Date().getFullYear() - body.age : null);

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ flex: 1, paddingTop: top + 12, paddingBottom: bottom + 20, width: '100%', maxWidth: 560, alignSelf: 'center' }}>
        <Row style={{ paddingHorizontal: 16, height: 40 }} gap={12}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={idx > 0 ? t('common.back') : (closeLabel ?? t('common.close'))}
            onPress={() => (idx > 0 ? go(steps[idx - 1]) : onClose())}
            hitSlop={10}
          >
            <HitArea slop={10} />
            <Ionicons name={idx > 0 || closeLabel ? 'chevron-back' : 'close'} size={26} color={colors.title} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <ProgressBar value={step === 'plan' ? 1 : (idx + 1) / (questions + 1)} color={BRAND} track={colors.segmentTrack} />
          </View>
          <T v="small" muted style={[{ minWidth: 34, textAlign: 'right' }, TABULAR]}>
            {step === 'plan' ? '' : `${idx + 1}/${questions}`}
          </T>
        </Row>

        <ScrollView ref={scroll} contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
          {step === 'goal' && (
            <>
              <Question title={t('tm.goalQ')} sub={t('tm.goalSub')} />
              {GOALS.map((group) => (
                <View key={group.title} style={{ gap: 12, marginBottom: 12 }}>
                  <T v="h3">{t(group.title)}</T>
                  {pairs(group.items).map((row) => (
                    <Row key={row[0]} gap={12} style={{ alignItems: 'stretch' }}>
                      {row.map((g) => (
                        <FocusTile key={g} on={goal === g} title={t(`tm.goal.${g}` as TKey)} sub={t(`tm.goal.${g}.sub` as TKey)} onPress={() => pickGoal(g)} />
                      ))}
                    </Row>
                  ))}
                </View>
              ))}
            </>
          )}

          {step === 'meet' && (
            <>
              <Question title={t('tm.meetQ')} sub={t('tm.meetSub')} />
                <View style={{ backgroundColor: colors.surface, ...rounded(radius.lg), padding: 16, gap: 4 }}>
                  <Row style={{ justifyContent: 'space-between' }} gap={12}>
                    <T v="h3" style={{ flex: 1 }}>
                      {t('tm.meetIn')}
                    </T>
                    <StepButton icon="remove" label={t('tm.sooner')} onPress={() => setWeeksToMeet((n) => Math.max(MEET_WEEKS[0], n - 1))} />
                    <T style={[{ fontFamily: FONTS.black, fontSize: 17, minWidth: 76, textAlign: 'center' }, TABULAR]} color={colors.title}>
                      {plural(settings.lang, 'week', weeksToMeet)}
                    </T>
                    <StepButton icon="add" label={t('tm.later')} onPress={() => setWeeksToMeet((n) => Math.min(MEET_WEEKS[1], n + 1))} />
                  </Row>
                  <T v="small" muted>
                    {meet && weeksToMeet === goingWeeks
                      ? `${meet.title}, ${formatDate(meet.date, locale)}`
                      : weeksToMeet === MEET_WEEKS[1]
                        ? t('tm.meetFar')
                        : t('tm.meetHint')}
                  </T>
                </View>
            </>
          )}

          {step === 'stage' && (
            <>
              <Question title={t('tm.stageQ')} sub={t('tm.stageSub')} />
              {STAGES.map((n) => (
                <Option key={n} on={stage === n} title={t(`tm.stage.${n}` as TKey)} sub={t(`tm.stage.${n}.sub` as TKey)} onPress={() => setStage(n)} />
              ))}
            </>
          )}

          {step === 'pause' && (
            <>
              <Question title={t('tm.pauseQ')} sub={t('tm.pauseSub')} />
              {PAUSES.map((x) => (
                <Option key={x} on={pause === x} title={t(`tm.pause.${x}` as TKey)} onPress={() => setPause(x)} />
              ))}
            </>
          )}

          {step === 'level' && (
            <>
              <Question title={t(goal === 'comeback' ? 'tm.levelBackQ' : 'tm.levelQ')} sub={t('tm.levelSub')} />
              {LEVELS.map((l) => (
                <Option key={l} on={level === l} title={t(`tm.level.${l}` as TKey)} sub={t(`tm.level.${l}.sub` as TKey)} onPress={() => pickLevel(l)} />
              ))}
            </>
          )}

          {step === 'body' && (
            <>
              <Question title={t('tm.bodyQ')} sub={t('tm.bodySub')} />
              <Row gap={12}>
                {(['F', 'M'] as Gender[]).map((g) => (
                  <Tile key={g} on={gender === g} icon={g === 'F' ? 'female' : 'male'} title={t(`tm.gender.${g}` as TKey)} onPress={() => setGender(g)} />
                ))}
              </Row>
              <Row gap={12} style={{ alignItems: 'flex-start', marginTop: 4 }}>
                <BigField label={t('tm.age')} unit={t('tm.years')} value={age} onChange={setAge} max={2} />
                <BigField label={t('tm.height')} unit="cm" value={height} onChange={setHeight} max={3} />
                <BigField label={t('tm.weight')} unit={unit} value={weight} onChange={setWeight} max={5} decimal />
              </Row>
              {body.age > 0 && age.length === 2 && body.age < AGE_RANGE[0] ? (
                <Banner icon="information-circle-outline" text={t('tm.tooYoung')} />
              ) : bodyOk && gender ? (
                <View style={{ backgroundColor: colors.supportFill, ...rounded(radius.lg), padding: 16, gap: 2, marginTop: 4 }}>
                  <T v="small" color="rgba(255,255,255,0.8)">
                    {t('tm.category')}
                  </T>
                  <T color={FLAG.white} style={{ fontFamily: FONTS.black, fontSize: 24, lineHeight: 30 }}>
                    {formatCategory(categoryForBodyweight(gender, group, body.weightKg))}
                  </T>
                  <T v="small" color="rgba(255,255,255,0.8)">
                    {ageGroupLabel(group, gender, settings.lang)}
                  </T>
                </View>
              ) : height && !bodyOk && gender && validBody({ ...body, heightCm: 0 }) ? (
                <Banner icon="information-circle-outline" text={t('tm.checkHeight')} />
              ) : null}
            </>
          )}

          {step === 'days' && (
            <>
              <Question title={t('tm.daysQ')} sub={t('tm.daysSub')} />
              <Row gap={6}>
                {[0, 1, 2, 3, 4, 5, 6].map((w) => (
                  <Chip key={w} fill label={t(`tr.weekday.${w}` as TKey)} on={weekdays.includes(w)} onPress={() => toggleDay(w)} />
                ))}
              </Row>
              <T v="small" muted>
                {weekdays.length < minDays
                  ? t(minDays === 1 ? 'tm.dayMin' : 'tm.daysMin')
                  : weekdays.length >= maxDays
                    ? t(maxDays === 3 ? 'tm.daysMax.few' : goal === 'comeback' ? 'tm.daysMax.comeback' : (`tm.daysMax.${level ?? 'mid'}` as TKey))
                    : t('tm.perWeek', { n: weekdays.length })}
              </T>
              <T v="h2" style={{ marginTop: 16 }}>
                {t('tm.timeQ')}
              </T>
              <Row gap={8}>
                {MINUTES.map((m) => (
                  <NumberTile key={m} on={minutes === m} value={m} label={pluralWord(settings.lang, 'minute', m)} onPress={() => setMinutes(m)} />
                ))}
              </Row>
              <T v="small" muted>
                {t(`tm.time.${minutes}` as TKey)}
              </T>
            </>
          )}

          {step === 'load' && (
            <>
              <Question title={t('tm.loadQ')} sub={t('tm.loadSub')} />
              {LOADS.map((x) => (
                <Option key={x} on={load === x} title={t(`tm.load.${x}` as TKey)} sub={t(`tm.load.${x}.sub` as TKey)} onPress={() => setLoad(x)} />
              ))}
            </>
          )}

          {step === 'maxes' && (
            <>
              <Question title={t('tm.maxQ')} sub={t(goal === 'comeback' ? 'tm.maxBackSub' : 'tm.maxSub')} />
              {MAXES.map((id) => (
                <Row key={id} gap={12} style={{ backgroundColor: colors.surface, ...rounded(radius.lg), paddingVertical: 10, paddingHorizontal: 16 }}>
                  <T color={colors.title} style={{ flex: 1, fontFamily: FONTS.bold, fontSize: 17 }}>
                    {t(`tm.max.${id}` as TKey)}
                  </T>
                  <Field
                    style={{ width: 96 }}
                    inputStyle={{ textAlign: 'center', fontSize: 17, fontFamily: FONTS.bold, backgroundColor: colors.bg }}
                    keyboardType="decimal-pad"
                    accessibilityLabel={`${t(`tm.max.${id}` as TKey)} (${unit})`}
                    placeholder={unit}
                    maxLength={5}
                    value={maxes[id]}
                    onChangeText={(v) => setMaxes((x) => ({ ...x, [id]: v.replace(/[^0-9.,]/g, '') }))}
                  />
                </Row>
              ))}
              <T v="small" muted>
                {t('tm.maxNone')}
              </T>
            </>
          )}

          {step === 'weak' && (
            <>
              <Question title={t('tm.weakQ')} sub={t('tm.weakSub')} />
              {hint && (
                <Banner icon="analytics-outline" text={t('tm.weakHint', { what: problemText(getProblem(hint)!.name, settings.lang) })} />
              )}
              <ProblemPicker picked={weak} onChange={setWeak} />
            </>
          )}

          {step === 'notes' && (
            <>
              <Question title={t('tm.notesQ')} sub={t('tm.notesSub')} />
              {PLAN_NOTES.map((g) => (
                <View key={g.title} style={{ gap: 10, marginBottom: 8 }}>
                  <T v="h3">{t(g.title)}</T>
                  <Row gap={8} style={{ flexWrap: 'wrap' }}>
                    {g.items
                      .filter((n) => allowed.includes(n.id))
                      .map((n) => (
                        <Chip
                          key={n.id}
                          label={problemText(n.name, settings.lang)}
                          on={notes.includes(n.id)}
                          // co je napsané v textu, se ruší přepsáním textu
                          onPress={() => !typed.found.includes(n.id) && setNotes(toggleNote(notesPick, n.id))}
                        />
                      ))}
                  </Row>
                </View>
              ))}
              <Field
                label={t('tm.notesOwn')}
                placeholder={t('tm.notesPh')}
                value={noteText}
                onChangeText={setNoteText}
                maxLength={200}
                multiline
              />
              {typed.found.length > 0 && (
                <Banner
                  icon="checkmark-circle-outline"
                  text={t('tm.notesGot', {
                    what: PLAN_NOTES.flatMap((g) => g.items)
                      .filter((n) => typed.found.includes(n.id))
                      .map((n) => problemText(n.name, settings.lang))
                      .join(', '),
                  })}
                />
              )}
              {typed.rest.length > 0 && noteText.trim().length > 3 && (
                <T v="small" muted>
                  {t('tm.notesUnknown', { what: typed.rest.join(', ') })}
                </T>
              )}
            </>
          )}

          {step === 'plan' && answers && <Result answers={answers} onUse={use} />}
        </ScrollView>

        {step !== 'plan' && (
          <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>
            <Button
              title={steps[idx + 1] === 'plan' ? t('tm.build') : t('tm.next')}
              onPress={() => go(steps[idx + 1])}
              disabled={!ready[step]}
              style={{ minHeight: 56, ...rounded(radius.md) }}
            />
          </View>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

/* -------------------------------- výsledek -------------------------------- */

function Result({ answers, onUse }: { answers: TailorAnswers; onUse: (b: TailoredPlan, start: boolean) => Promise<void> }) {
  const { t, settings, colors, locale } = useSettings();
  const { data } = useTraining();
  // sestaví se jednou, ať se id cviků nemění při každém překreslení
  const [built] = useState(() => buildTailored(answers, settings.lang));
  const { plan } = built;
  const longest = Math.max(...built.minutes);
  const shortest = Math.min(...built.minutes);
  const withMaxes = useMemo(() => ({ ...data, maxes: answers.maxes }), [data, answers.maxes]);
  const today = built.startDate === todayISO();

  return (
    <>
      <View style={{ backgroundColor: colors.supportFill, ...rounded(radius.xl), padding: 20, gap: 16 }}>
        <View style={{ gap: 4 }}>
          <T color="rgba(255,255,255,0.8)" v="small">
            {t('tm.resultEyebrow')}
          </T>
          <T color={FLAG.white} style={{ fontFamily: FONTS.black, fontSize: 28, lineHeight: 34 }}>
            {plan.name}
          </T>
          <T color="rgba(255,255,255,0.8)" v="small">
            {[
              t(`tm.gender.${answers.gender}` as TKey),
              `${answers.age} ${t('tm.years')}`,
              ...(answers.heightCm ? [`${answers.heightCm} cm`] : []),
              formatWeight(answers.weightKg, settings.unit),
            ].join(', ')}
          </T>
        </View>
        <Row gap={12} style={{ alignItems: 'flex-start' }}>
          <Figure value={`${plan.days.length}×`} label={t('tm.fPerWeek')} />
          <Figure value={shortest === longest ? `${longest}` : `${shortest}–${longest}`} label={pluralWord(settings.lang, 'minute', longest)} />
          {plan.weeks ? <Figure value={String(plan.weeks)} label={pluralWord(settings.lang, 'week', plan.weeks)} /> : null}
        </Row>
      </View>

      {/* spuštění hned nahoře i s datem: kdo nechce číst, může začít */}
      <Button
        icon="play"
        title={today ? t('tm.startToday') : t('tm.startOn', { date: formatDate(built.startDate, locale, { weekday: 'long', day: 'numeric', month: 'numeric' }) })}
        onPress={() => onUse(built, true)}
        style={{ minHeight: 56, ...rounded(radius.md) }}
      />

      <T v="h2" style={{ marginTop: 12 }}>
        {t('tm.why')}
      </T>
      <View style={{ gap: 16 }}>
        {built.reasons.map((r) => (
          <Row key={r.title} gap={12} style={{ alignItems: 'flex-start' }}>
            <View style={{ width: 40, height: 40, ...rounded(radius.md), backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name={r.icon} size={20} color={colors.support} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <T v="h3">{r.title}</T>
              <T v="small" muted>
                {r.text}
              </T>
            </View>
          </Row>
        ))}
      </View>

      {built.weekPcts.length > 1 && <WeekBars pcts={built.weekPcts} rising={answers.goal === 'comeback'} />}

      {plan.days[0]?.warmup && (
        <View style={{ gap: 10, marginTop: 12 }}>
          <T v="h2">{plan.days[0].warmup.name}</T>
          <T v="small" muted>
            {t('tm.warmupSub')}
          </T>
          <View style={{ backgroundColor: colors.surface, ...rounded(radius.lg), padding: 16, gap: 10 }}>
            {plan.days[0].warmup.items.map((it) => (
              <Row key={it.id} style={{ justifyContent: 'space-between', alignItems: 'flex-start' }} gap={12}>
                <T v="small" style={{ flex: 1, fontFamily: FONTS.semi }}>
                  {it.text}
                </T>
                <T v="small" style={TABULAR}>
                  {routineScheme(it.sets, it.reps, settings.lang)}
                </T>
              </Row>
            ))}
          </View>
        </View>
      )}

      <T v="h2" style={{ marginTop: 12 }}>
        {t('tm.firstWeek')}
      </T>
      {plan.days.map((d, i) => (
        <View key={d.id} style={{ backgroundColor: colors.surface, ...rounded(radius.lg), padding: 16, gap: 10 }}>
          <Row style={{ justifyContent: 'space-between' }} gap={12}>
            <View style={{ flex: 1 }}>
              <T v="small" muted>
                {t(`tr.weekdayFull.${d.weekdays[0]}` as TKey)}
              </T>
              <T v="h3">{d.name}</T>
            </View>
            <T v="small" muted>
              {t('tm.about', { time: plural(settings.lang, 'minute', built.minutes[i]) })}
            </T>
          </Row>
          {d.exercises.map((e) => (
            <Row key={e.id} style={{ justifyContent: 'space-between', alignItems: 'flex-start', paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.border }} gap={12}>
              <T v="small" style={{ flex: 1, fontFamily: FONTS.semi }}>
                {exerciseName(e.exerciseId, settings.lang)}
              </T>
              <View style={{ alignItems: 'flex-end' }}>
                {e.schemes.map((s) => (
                  <T key={s.id} v="small" style={TABULAR}>
                    {schemeLabel(s, withMaxes, null, 1, settings.unit, ROUND_KG)}
                  </T>
                ))}
                {e.note ? (
                  <T v="small" muted>
                    {e.note}
                  </T>
                ) : null}
              </View>
            </Row>
          ))}
        </View>
      ))}
      {plan.note ? <Banner icon="information-circle-outline" text={plan.note} /> : null}
      <Button kind="secondary" icon="create-outline" title={t('tm.customize')} onPress={() => onUse(built, false)} />
      <T v="small" muted style={{ textAlign: 'center' }}>
        {t('tm.disclaimer')}
      </T>
    </>
  );
}

function Figure({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ flex: 1 }}>
      <T color={FLAG.white} style={[{ fontFamily: FONTS.black, fontSize: 24, lineHeight: 30 }, TABULAR]}>
        {value}
      </T>
      <T v="small" color="rgba(255,255,255,0.8)">
        {label}
      </T>
    </View>
  );
}

/** Jak se po týdnech mění váhy hlavních cviků (v % maxima). */
function WeekBars({ pcts, rising }: { pcts: number[]; rising: boolean }) {
  const { t, colors } = useSettings();
  const H = 96;
  // osa začíná na 50 %, ať je rozdíl mezi týdny vidět
  const h = (p: number) => Math.max(10, ((p - 50) / 50) * H);
  return (
    <View style={{ gap: 12, marginTop: 12 }}>
      <T v="h2">{t('tm.weeks')}</T>
      <Row gap={8} style={{ alignItems: 'flex-end' }}>
        {pcts.map((p, i) => {
          const easy = !rising && i === pcts.length - 1;
          return (
            <View key={i} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
              <T v="small" style={[{ fontFamily: FONTS.bold }, TABULAR]}>
                {formatNumber(p)} %
              </T>
              <View style={{ width: '100%', height: h(p), ...rounded(radius.xs), backgroundColor: easy ? colors.border : colors.supportFill }} />
              <T v="caption" muted>
                {pcts.length > 5 ? `${i + 1}.` : t('tm.weekN', { n: i + 1 })}
              </T>
            </View>
          );
        })}
      </Row>
      <T v="small" muted>
        {t(rising ? 'tm.weeksBackSub' : 'tm.weeksSub')}
      </T>
    </View>
  );
}

/* --------------------------------- otázky --------------------------------- */

function Question({ title, sub }: { title: string; sub: string }) {
  const { colors } = useSettings();
  return (
    <View style={{ gap: 6, marginBottom: 8 }}>
      <T color={colors.title} style={{ fontSize: 28, lineHeight: 34, fontFamily: FONTS.black }}>
        {title}
      </T>
      <T muted>{sub}</T>
    </View>
  );
}

function useOption(on: boolean) {
  const { colors } = useSettings();
  return { backgroundColor: on ? colors.primarySoft : colors.surface, borderWidth: 2, borderColor: on ? colors.outline : colors.surface };
}

function Option({ on, title, sub, icon, small, onPress }: { on: boolean; title: string; sub?: string; icon?: IconName; small?: boolean; onPress: () => void }) {
  const { colors, tap } = useSettings();
  const look = useOption(on);
  return (
    <Pressable
      accessibilityRole="radio"
      aria-checked={on}
      onPress={() => {
        tap();
        onPress();
      }}
      style={[{ flexDirection: 'row', alignItems: 'center', gap: 14, ...rounded(radius.lg), paddingHorizontal: 16, paddingVertical: small ? 12 : 16 }, look]}
    >
      {icon && <Ionicons name={icon} size={24} color={colors.support} />}
      <View style={{ flex: 1, gap: 2 }}>
        <T color={colors.title} style={{ fontFamily: FONTS.bold, fontSize: small ? 15 : 17 }}>
          {title}
        </T>
        {sub ? (
          <T v="small" muted>
            {sub}
          </T>
        ) : null}
      </View>
      <Ionicons name={on ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={on ? BRAND : colors.border} />
    </Pressable>
  );
}

const pairs = <X,>(list: X[]) => list.flatMap((_, i) => (i % 2 ? [] : [list.slice(i, i + 2)]));

/** dlaždice zaměření: dvě vedle sebe, ať se všechny vejdou skoro na jednu obrazovku */
function FocusTile({ on, title, sub, onPress }: { on: boolean; title: string; sub: string; onPress: () => void }) {
  const { colors, tap } = useSettings();
  const look = useOption(on);
  return (
    <Pressable
      accessibilityRole="radio"
      aria-checked={on}
      onPress={() => {
        tap();
        onPress();
      }}
      style={[{ flex: 1, gap: 2, ...rounded(radius.lg), paddingHorizontal: 14, paddingVertical: 12 }, look]}
    >
      <T color={colors.title} style={{ fontFamily: FONTS.bold, fontSize: 16 }}>
        {title}
      </T>
      <T v="small" muted>
        {sub}
      </T>
    </Pressable>
  );
}

function Tile({ on, icon, title, onPress }: { on: boolean; icon: IconName; title: string; onPress: () => void }) {
  const { colors, tap } = useSettings();
  const look = useOption(on);
  return (
    <Pressable
      accessibilityRole="radio"
      aria-checked={on}
      onPress={() => {
        tap();
        onPress();
      }}
      style={[{ flex: 1, alignItems: 'center', gap: 8, ...rounded(radius.lg), paddingVertical: 20 }, look]}
    >
      <Ionicons name={icon} size={30} color={on ? colors.support : colors.textMuted} />
      <T color={colors.title} style={{ fontFamily: FONTS.bold, fontSize: 17 }}>
        {title}
      </T>
    </Pressable>
  );
}

function NumberTile({ on, value, label, onPress }: { on: boolean; value: number; label: string; onPress: () => void }) {
  const { colors, tap } = useSettings();
  const look = useOption(on);
  return (
    <Pressable
      accessibilityRole="radio"
      aria-checked={on}
      onPress={() => {
        tap();
        onPress();
      }}
      style={[{ flex: 1, alignItems: 'center', ...rounded(radius.md), paddingVertical: 12 }, look]}
    >
      <T color={colors.title} style={[{ fontFamily: FONTS.black, fontSize: 22, lineHeight: 28 }, TABULAR]}>
        {value}
      </T>
      <T v="caption" muted>
        {label}
      </T>
    </Pressable>
  );
}

function BigField({
  label,
  unit,
  value,
  onChange,
  max,
  decimal,
}: {
  label: string;
  unit: string;
  value: string;
  onChange: (v: string) => void;
  max: number;
  decimal?: boolean;
}) {
  const { colors } = useSettings();
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 6 }}>
      <Field
        label={label}
        accessibilityLabel={`${label} (${unit})`}
        style={{ alignSelf: 'stretch' }}
        inputStyle={{ textAlign: 'center', fontSize: 26, height: 68, paddingHorizontal: 4, fontFamily: FONTS.black, color: colors.title }}
        keyboardType={decimal ? 'decimal-pad' : 'number-pad'}
        maxLength={max}
        value={value}
        onChangeText={(v) => onChange(v.replace(decimal ? /[^0-9.,]/g : /\D/g, ''))}
      />
      <T v="small" muted>
        {unit}
      </T>
    </View>
  );
}
