import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useToday } from '../../hooks/useToday';
import { exerciseName } from '../../data/exercises';
import { parseISODate, toISODate, weekdayMon0 } from '../../lib/date';
import type { TKey } from '../../lib/i18n';
import { BRAND, FLAG, FONTS, radius, rounded } from '../../lib/theme';
import { activePlan, copyRoutine, dayForDate, dayLabel, doneForDate, firstTraining, upcomingPlan, workoutFromDay } from '../../lib/training';
import type { PlanDay, TrainingPlan } from '../../lib/types';
import { ROUND_KG } from '../../lib/units';
import { useSettings } from '../../providers/SettingsProvider';
import { useTraining } from '../../providers/TrainingProvider';
import { startsOn } from '../training/format';
import { PressScale, type IconName } from '../ui';

/** Nejbližší další tréninkový den v plánu (zítra a dál). */
function nextDay(plan: TrainingPlan, now: Date) {
  const wd = weekdayMon0(now);
  for (let i = 1; i <= 7; i++) {
    const w = (wd + i) % 7;
    const d = plan.days.find((x) => x.weekdays.includes(w));
    if (d) return { day: d, weekday: w };
  }
  return null;
}

/** nejvýš tolik cviků se na kartě vypíše jménem, zbytek je jako počet */
const NAMES = 2;

/**
 * Malá červená karta nahoře na úvodní stránce: co mě dnes čeká, klepnutím se jde trénovat.
 * Stavy: rozpracovaný trénink / dnes už hotovo / dnešní trénink / volno / bez plánu.
 */
export function TrainingHero() {
  const { t, settings, tap } = useSettings();
  const training = useTraining();
  const { data, active } = training;
  const today = useToday();
  const now = parseISODate(today);
  const plan = activePlan(data);
  const upcoming = upcomingPlan(data);
  const day = plan ? dayForDate(plan, now) : null;
  const done = doneForDate(data, plan, today);
  const wdName = (w: number) => t(`tr.weekdayFull.${w}` as TKey);

  const start = (p: TrainingPlan, d: PlanDay) => {
    training.startWorkout({
      date: today,
      planId: p.id,
      dayId: d.id,
      title: dayLabel(d, wdName, weekdayMon0(now)),
      exercises: workoutFromDay(d, p, data, ROUND_KG, now),
      warmup: d.warmup ? { name: d.warmup.name, items: copyRoutine(d.warmup).items, done: [] } : null,
    });
    router.push('/workout');
  };

  const nextText = (p: TrainingPlan) => {
    const next = nextDay(p, now);
    return next ? t('home.restNext', { day: dayLabel(next.day, wdName, next.weekday) }) : null;
  };
  const disciplines = (p: TrainingPlan, d: PlanDay) => {
    const names = [
      ...new Set(
        workoutFromDay(d, p, data, ROUND_KG, now).map((e) =>
          exerciseName(e.exerciseId, settings.lang, data.customExercises, e.customName),
        ),
      ),
    ];
    const rest = names.length - NAMES;
    return names.slice(0, NAMES).join(', ') + (rest > 0 ? ` +${rest}` : '');
  };

  let title: string;
  let sub: string | null;
  let action: string;
  let icon: IconName;
  let go: () => void;

  if (active) {
    title = t('home.activeTitle');
    sub = active.title;
    action = t(active.notStarted ? 'tr.start' : 'tr.continue');
    icon = 'play';
    go = () => router.push('/workout');
  } else if (plan && done) {
    title = t('home.doneTitle');
    sub = nextText(plan);
    action = t('home.openLog');
    icon = 'checkmark';
    go = () => router.push(`/log/${done.id}`);
  } else if (plan && day) {
    title = t('home.waiting');
    sub = disciplines(plan, day);
    action = t('tr.start');
    icon = 'play';
    go = () => start(plan, day);
  } else if (plan) {
    title = t('tr.restTitle');
    sub = nextText(plan);
    action = t('home.openPlan');
    icon = 'chevron-forward';
    go = () => router.push('/training');
  } else if (upcoming) {
    const first = firstTraining(upcoming);
    title = startsOn(t, first ? toISODate(first.date) : upcoming.startDate, today);
    sub = first ? disciplines(upcoming, first.day) : upcoming.name;
    action = t('home.openPlan');
    icon = 'chevron-forward';
    go = () => router.push('/training');
  } else {
    title = t('home.startTitle');
    sub = t('home.noPlanSub');
    action = t('tr.createPlan');
    icon = 'chevron-forward';
    // v Trénincích je na výběr vlastní plán i trénink na míru
    go = () => router.push('/training');
  }

  return (
    <PressScale
      onPress={() => {
        tap();
        go();
      }}
      accessibilityLabel={`${action}: ${sub ? `${title}, ${sub}` : title}`}
      scaleTo={0.98}
      style={styles.card}
    >
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {sub ? (
          <Text style={styles.sub} numberOfLines={2}>
            {sub}
          </Text>
        ) : null}
      </View>
      <View style={styles.go}>
        <Ionicons name={icon} size={18} color={BRAND} />
      </View>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: BRAND,
    ...rounded(radius.lg),
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  title: { color: FLAG.white, fontFamily: FONTS.bold, fontSize: 16, lineHeight: 21 },
  sub: { color: 'rgba(255,255,255,0.85)', fontSize: 13, lineHeight: 18 },
  go: { width: 36, height: 36, borderRadius: 18, backgroundColor: FLAG.white, alignItems: 'center', justifyContent: 'center' },
});
