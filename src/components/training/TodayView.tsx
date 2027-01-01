import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useToday } from '../../hooks/useToday';
import { exerciseName } from '../../data/exercises';
import { dayTitle, formatDate, parseISODate, toISODate, weekdayMon0 } from '../../lib/date';
import { toast } from '../../lib/dialog';
import { api } from '../../lib/api';
import { plural, type TKey } from '../../lib/i18n';
import {
  activePlan,
  copyRoutine,
  dayForDate,
  daysNow,
  dayLabel,
  doneForDate,
  firstTraining,
  missingMaxes,
  planFinished,
  planWeek,
  upcomingPlan,
  withDay,
  workoutFromDay,
} from '../../lib/training';
import type { AssignedPlan, MyCoach, PlanDay, TrainingPlan } from '../../lib/types';
import { ROUND_KG } from '../../lib/units';
import { useSettings } from '../../providers/SettingsProvider';
import { useTraining } from '../../providers/TrainingProvider';
import { useAuth } from '../../providers/AuthProvider';
import { WeekHero } from './WeekHero';
import { WellnessCard } from '../wellness/WellnessCard';
import { Button, Card, Chip, Columns, ListGroup, ListItem, ProgressBar, Row, Sheet, T } from '../ui';
import { DayExercises } from './DayExercises';
import { schemeParts, startsOn } from './format';
import { MoreMenu, type MoreItem } from './MoreMenu';
import { PlanCareCard } from './PlanCareCard';
import { MissingMaxes } from './MissingMaxes';
import { NoPlanCard } from './NoPlanCard';
import { useIsDesktop } from '../../lib/layout';
import { FLAG, FONTS, radius, rounded } from '../../lib/theme';

const V: string = (globalThis as any).__V ?? '0';

export function TodayView() {
  const { t, colors, settings, locale } = useSettings();
  const desktop = useIsDesktop();
  const training = useTraining();
  const { data, active } = training;
  const plan = activePlan(data);
  const upcoming = upcomingPlan(data);
  const today = useToday();
  const now = parseISODate(today);
  const todayWd = weekdayMon0(now);
  const week = plan ? planWeek(plan, now) : 1;
  const todayDay = plan ? dayForDate(plan, now) : null;
  const done = doneForDate(data, plan, today);
  // výběr jiného dne platí jen do dalšího zapsaného tréninku, pak karta zase ukáže „hotovo“
  const [pick, setPick] = useState<{ id: string; after?: string } | null>(null);
  const picked = pick && pick.after === done?.id ? pick.id : null;
  const [editing, setEditing] = useState(false);
  const doneCard = !active && !picked ? done : null;
  const planDays = plan ? daysNow(plan, now) : [];
  const day = planDays.find((d) => d.id === picked) ?? (doneCard ? null : todayDay);
  const { session } = useAuth();
  const [invites, setInvites] = useState<MyCoach[]>([]);
  const [newPlans, setNewPlans] = useState<AssignedPlan[]>([]);
  const sync = training.syncCoachPlans;
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      sync();
      api
        .myCoaches()
        .then((l) => alive && setInvites(l.filter((c) => c.status === 'pending')))
        .catch(() => {});
      api
        .myAssignedPlans()
        .then((l) => alive && setNewPlans(l.filter((a) => !a.seenAt)))
        .catch(() => {});
      return () => {
        alive = false;
      };
    }, [sync]),
  );
  const seeNewPlans = () => {
    setNewPlans([]);
    api.markAssignedPlansSeen().catch(() => {});
  };
  const wdName = (w: number) => t(`tr.weekdayFull.${w}` as TKey);
  const label = (d: PlanDay) => dayLabel(d, wdName, todayWd);
  const [picking, setPicking] = useState(false);
  const dayDays = (d: PlanDay) => d.weekdays.map((w) => t(`tr.weekdayFull.${w}` as TKey)).join(', ');
  const pickDay = (id: string) => {
    setPick({ id, after: done?.id });
    setEditing(false);
  };

  const start = (p: TrainingPlan | null, d: PlanDay | null) => {
    if (active) return router.push('/workout');
    training.startWorkout({
      date: today,
      planId: p?.id ?? null,
      dayId: d?.id ?? null,
      title: d ? label(d) : t('tr.freeWorkout'),
      exercises: p && d ? workoutFromDay(d, p, data, ROUND_KG, now) : [],
      warmup: d?.warmup ? { name: d.warmup.name, items: copyRoutine(d.warmup).items, done: [] } : null,
      // volný trénink: nejdřív se přidají cviky, čas se spustí až tlačítkem „Začít trénink“
      notStarted: !d,
    });
    router.push('/workout');
  };

  // plán, který teprve začne: karta ukáže jeho první trénink
  const first = !plan && upcoming ? firstTraining(upcoming) : null;
  const firstDate = first ? toISODate(first.date) : (upcoming?.startDate ?? today);
  const withoutPlan: MoreItem[] = [
    { icon: 'checkmark-done-outline', title: t('tr.logDone'), onPress: () => router.push('/quick-log') },
    { icon: 'flash-outline', title: t('tr.freeWorkout'), subtitle: t('tr.freeWhy'), onPress: () => start(null, null) },
  ];

  const openPlan = () => plan && router.push(`/plan/${plan.id}`);
  const weekText = plan?.weeks ? t('tr.weekOfTotal', { n: week, total: plan.weeks }) : t('tr.weekOf', { n: week });
  const dateText = dayTitle(today, locale);
  const isToday = !!todayDay && day?.id === todayDay.id;

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 40 }}>
      {/* na počítači vlevo dnešní trénink, vpravo přehled plánu a týdne */}
      <Columns
        main={
          <>
            {/* 1) rozpracovaný trénink bez plánu – s plánem je „Pokračovat“ přímo v kartě dnešního tréninku */}
            {active && !plan && (
              <Card
                onPress={() => router.push('/workout')}
                style={{ backgroundColor: colors.accent, borderColor: colors.accent }}
              >
                <Row style={{ justifyContent: 'space-between' }}>
                  <View style={{ flex: 1 }}>
                    <T v="label" color="rgba(255,255,255,0.85)">
                      {t(active.notStarted ? 'tr.start' : 'tr.continue')}
                    </T>
                    <T v="h3" color={FLAG.white}>
                      {active.title}
                    </T>
                  </View>
                  <Ionicons name="play-circle" size={44} color={FLAG.white} />
                </Row>
              </Card>
            )}

            {!active && <PlanCareCard today={today} name={label} onDay={pickDay} />}

            {/* 2) hlavní akce: bez plánu → vytvořit plán, s plánem → dnešní trénink */}
            {!plan && upcoming ? (
              <Card style={{ ...rounded(radius.lg), padding: 16, gap: 12, borderWidth: 1.5, borderColor: colors.todayOutline }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <View style={{ flex: 1 }}>
                    <T v="h2">{startsOn(t, firstDate, today)}</T>
                    <T v="small" muted>
                      {formatDate(firstDate, locale, { day: 'numeric', month: 'long' })}
                    </T>
                  </View>
                  <MoreMenu title={t('tr.todayTitle')} items={withoutPlan} />
                </Row>
                {first && (
                  <View>
                    {!first.day.nameAuto && <T v="h3">{first.day.name}</T>}
                    <DayTable day={first.day} plan={upcoming} week={planWeek(upcoming, first.date)} />
                  </View>
                )}
                <Button kind="secondary" title={t('home.openPlan')} onPress={() => router.push(`/plan/${upcoming.id}`)} />
              </Card>
            ) : !plan ? (
              <NoPlanCard>
                <Button kind="ghost" small title={t('tr.withoutPlan')} onPress={() => start(null, null)} />
              </NoPlanCard>
            ) : (
              <Card
                style={{
                  ...rounded(radius.lg),
                  padding: 16,
                  gap: 12,
                  borderWidth: 1.5,
                  borderColor: V === 'B' ? colors.supportFill : colors.todayOutline,
                  overflow: 'hidden',
                }}
              >
                {V === 'B' && (
                  <Pressable onPress={openPlan} style={{ margin: -16, marginBottom: 4, paddingHorizontal: 16, paddingVertical: 12, gap: 8, backgroundColor: colors.supportFill }}>
                    <Row gap={8}>
                      <T color={FLAG.white} numberOfLines={1} style={{ flex: 1, fontFamily: FONTS.bold }}>{plan.name}</T>
                      <T v="small" color="rgba(255,255,255,0.9)">{weekText}</T>
                      <Ionicons name="chevron-forward" size={18} color={FLAG.white} />
                    </Row>
                    {plan.weeks ? (
                      <View style={{ height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.25)' }}>
                        <View style={{ height: 4, borderRadius: 2, backgroundColor: FLAG.white, width: `${(week / plan.weeks) * 100}%` }} />
                      </View>
                    ) : null}
                  </Pressable>
                )}
                <Row style={{ justifyContent: 'space-between' }}>
                  <View style={{ flex: 1 }}>
                    <T v="label" color={day ? colors.accentText : colors.primaryText}>
                      {isToday || !day ? t('tr.todayTitle') : t('tr.otherDay')}
                    </T>
                    <T v="small" muted>
                      {dateText}
                    </T>
                    {V === 'C' && (
                      <Pressable onPress={openPlan}>
                        <Row gap={4} style={{ marginTop: 2 }}>
                          <T v="small" color={colors.support} numberOfLines={1} style={{ fontFamily: FONTS.bold, flexShrink: 1 }}>{plan.name},</T>
                          <T v="small" color={colors.support}>{weekText.toLowerCase()}</T>
                          <Ionicons name="chevron-forward" size={14} color={colors.support} />
                        </Row>
                      </Pressable>
                    )}
                  </View>
                  {editing && day ? (
                    <Chip
                      icon="checkmark"
                      label={t('tr.editDone')}
                      on
                      onPress={() => {
                        toast(t('tr.savedToPlan'));
                        setEditing(false);
                      }}
                    />
                  ) : (
                    <MoreMenu
                      title={t('tr.todayTitle')}
                      items={[
                        !!day &&
                          !plan.fromCoach && {
                            icon: 'create-outline',
                            title: t('tr.editExercises'),
                            onPress: () => setEditing(true),
                          },
                        // ve dni volna je tahle volba tlačítkem přímo v kartě
                        ((!!doneCard && planDays.length > 0) || (!!day && planDays.length > 1)) && {
                          icon: 'calendar-outline',
                          title: t('tr.otherDayDo'),
                          subtitle: t('tr.otherDayWhy'),
                          onPress: () => setPicking(true),
                        },
                        ...withoutPlan,
                      ]}
                    />
                  )}
                </Row>

                {day ? (
                  <>
                    <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
                      <T v="h1" style={{ flex: 1 }}>
                        {label(day)}
                      </T>
                      <T v="small" muted style={{ marginBottom: 4 }}>
                        {plural(settings.lang, 'exercise', day.exercises.length)}
                      </T>
                    </Row>
                    {editing ? (
                      <DayExercises plan={plan} day={day} onChange={(fn) => training.savePlan(withDay(plan, day.id, fn))} />
                    ) : (
                      <View>
                        {day.exercises.length === 0 && <T muted>{t('tr.noExercises')}</T>}
                        <DayTable day={day} plan={plan} week={week} />
                      </View>
                    )}
                    <Button
                      icon="play"
                      title={active && !active.notStarted ? t('tr.continue') : t('tr.start')}
                      onPress={() => start(plan, day)}
                      style={[
                        { minHeight: 56, ...rounded(radius.md), backgroundColor: colors.accent },
                        desktop && { alignSelf: 'flex-start', minWidth: 260 },
                      ]}
                    />
                  </>
                ) : doneCard ? (
                  <View style={{ gap: 12, paddingVertical: 4 }}>
                    <Row gap={12}>
                      <Ionicons name="checkmark-circle" size={36} color={colors.support} />
                      <View style={{ flex: 1 }}>
                        <T v="h2">{t('home.doneTitle')}</T>
                        <T muted>{doneCard.title}</T>
                      </View>
                    </Row>
                    <Button kind="secondary" title={t('home.openLog')} onPress={() => router.push(`/log/${doneCard.id}`)} />
                  </View>
                ) : (
                  <View style={{ gap: 8, paddingVertical: 4 }}>
                    <T v="h2">{t('tr.restTitle')}</T>
                    <T muted>{t('tr.restHint')}</T>
                    {planDays.length > 0 && (
                      <Button
                        kind="secondary"
                        icon="calendar-outline"
                        title={t('tr.otherDayDo')}
                        onPress={() => setPicking(true)}
                      />
                    )}
                  </View>
                )}

                {V === 'A' && (
                  <Pressable onPress={openPlan} style={{ borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 12, marginTop: 4, gap: 8 }}>
                    <Row gap={8}>
                      <T color={colors.support} numberOfLines={1} style={{ flex: 1, fontFamily: FONTS.bold }}>{plan.name}</T>
                      <T v="small" muted>{weekText}</T>
                      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
                    </Row>
                    {plan.weeks ? <ProgressBar value={week / plan.weeks} color={colors.support} /> : null}
                  </Pressable>
                )}

                <Sheet visible={picking} onClose={() => setPicking(false)} title={t('tr.otherDayDo')}>
                  <View style={{ paddingHorizontal: 16 }}>
                    <ListGroup>
                      {planDays.map((d) => (
                        <ListItem
                          key={d.id}
                          title={label(d)}
                          subtitle={d.nameAuto ? undefined : dayDays(d)}
                          right={day?.id === d.id ? <Ionicons name="checkmark" size={20} color={colors.support} /> : undefined}
                          onPress={() => {
                            setPicking(false);
                            pickDay(d.id);
                          }}
                        />
                      ))}
                    </ListGroup>
                  </View>
                </Sheet>
              </Card>
            )}

            {/* plán s procenty bez maxim: jinak by v tréninku byly samé nuly */}
            {(day ?? first?.day) && !active && <MissingMaxes lifts={missingMaxes((day ?? first?.day)!, data.maxes)} />}
            {plan?.fromCoach && planFinished(plan, now) && (
              <Notice
                icon="flag"
                color={colors.primaryText}
                title={t('tr.planDone')}
                sub={t('tr.planDoneSub')}
                onPress={() => router.push('/tailored')}
              />
            )}

            {/* 3) upozornění (trenér, účet) – jen když nějaké jsou */}
            {session?.needsPassword && (
              <Notice
                icon="lock-closed"
                color={colors.primaryText}
                title={t('guest.finishAccount')}
                sub={t('guest.setPasswordHint')}
                onPress={() => router.push('/set-password')}
              />
            )}
            {invites.map((c) => (
              <Notice
                key={c.profile.id}
                icon="people"
                color={colors.accentText}
                title={t('coach.inviteBanner', { name: `${c.profile.firstName} ${c.profile.lastName}`.trim() })}
                sub={t('coach.inviteBannerSub')}
                onPress={() => router.push('/coaches')}
              />
            ))}
            {newPlans.length > 0 && (
              <Card style={{ gap: 12, backgroundColor: colors.supportFill, borderColor: colors.supportFill }}>
                <Row gap={12}>
                  <Ionicons name="paper-plane" size={22} color={FLAG.white} />
                  <View style={{ flex: 1 }}>
                    <T style={{ fontFamily: FONTS.bold }} color={FLAG.white}>
                      {t('coach.newPlanBanner', { name: newPlans[0].coachName })}
                    </T>
                    <T v="small" color="rgba(255,255,255,0.9)">
                      {newPlans.map((a) => a.plan.name).join(', ')}
                    </T>
                  </View>
                </Row>
                <Button
                  small
                  kind="secondary"
                  title={t('coach.gotIt')}
                  onPress={seeNewPlans}
                  style={{ alignSelf: 'flex-start', backgroundColor: FLAG.white }}
                />
              </Card>
            )}
          </>
        }
        side={
          <>
            {/* 4) aktivní plán – kompaktně */}
            {plan && V === '0' && (
              <Card onPress={() => router.push(`/plan/${plan.id}`)} style={{ gap: 8 }}>
                <Row gap={12}>
                  <Ionicons name="calendar" size={20} color={colors.support} />
                  <View style={{ flex: 1 }}>
                    <Row gap={8} style={{ justifyContent: 'space-between' }}>
                      <T v="caption" color={colors.support} style={{ fontFamily: FONTS.bold, flexShrink: 1 }}>
                        {plan.fromCoach ? t('coach.planFrom', { name: plan.fromCoach.coachName }) : t('tr.activePlan')}
                      </T>
                      <T v="caption" muted>
                        {plan.weeks ? t('tr.weekOfTotal', { n: week, total: plan.weeks }) : t('tr.weekOf', { n: week })}
                      </T>
                    </Row>
                    <T v="h3" color={colors.text} numberOfLines={2}>
                      {plan.name || t('tr.newPlan')}
                    </T>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
                </Row>
                {plan.weeks ? <ProgressBar value={week / plan.weeks} color={colors.support} /> : null}
                {upcoming && (
                  <T v="caption" muted>
                    {t('tr.thenPlan')}: {upcoming.name} – {t('tr.since', { date: formatDate(upcoming.startDate, locale) })}
                  </T>
                )}
              </Card>
            )}

            {/* 5) přehled týdne a regenerace */}
            <SectionHead icon="stats-chart" color={colors.support} title={t('tr.thisWeek')} />
            <WeekHero data={data} plan={plan} />
            <WellnessCard />
          </>
        }
      />
    </ScrollView>
  );
}

/** Jednořádkové upozornění s ikonou a šipkou. */
function Notice({
  icon,
  color,
  title,
  sub,
  onPress,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  color: string;
  title: string;
  sub: string;
  onPress: () => void;
}) {
  const { colors } = useSettings();
  return (
    <Card onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderColor: color, borderWidth: 1.5 }}>
      <Ionicons name={icon} size={22} color={color} />
      <View style={{ flex: 1 }}>
        <T style={{ fontFamily: FONTS.bold }}>{title}</T>
        <T v="caption" muted>
          {sub}
        </T>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Card>
  );
}

/** Nadpis oddílu: název a volitelný podtitul (ikona a barva se už nekreslí) */
function SectionHead({
  icon,
  color,
  title,
  sub,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  color: string;
  title: string;
  sub?: string;
}) {
  return (
    // nadpis sekce bez barevného kolečka s ikonou: stačí text
    <Row gap={12} style={{ marginTop: 8 }}>
      <View style={{ flex: 1 }}>
        <T v="h2">{title}</T>
        {sub ? (
          <T v="small" muted>
            {sub.charAt(0).toUpperCase() + sub.slice(1)}
          </T>
        ) : null}
      </View>
    </Row>
  );
}

/** Cviky dne jako tabulka: nástupy, kila a procenta mají vlastní sloupce, aby čísla nebyla nalepená na sobě. */
function DayTable({ day, plan, week }: { day: PlanDay; plan: TrainingPlan; week: number }) {
  const { colors, settings } = useSettings();
  const { data } = useTraining();
  // na telefonu by vedle čísel na název nezbylo místo, jdou pod něj
  const narrow = useWindowDimensions().width < 600;
  const rows = day.exercises.map((e) => ({
    e,
    parts: e.schemes.map((sc) => ({ id: sc.id, ...schemeParts(sc, data, plan, week, settings.unit, ROUND_KG) })),
  }));
  const all = rows.flatMap((r) => r.parts);
  const hasLoad = all.some((p) => p.load);
  const hasExtra = all.some((p) => p.extra);
  return (
    <>
      {rows.map(({ e, parts }, i) => (
        <View
          key={e.id}
          style={{
            flexDirection: narrow ? 'column' : 'row',
            gap: narrow ? 4 : 12,
            paddingVertical: 10,
            borderTopWidth: i ? 1 : 0,
            borderTopColor: colors.border,
          }}
        >
          <T style={[{ fontWeight: '700' }, !narrow && { flex: 1 }]}>
            {exerciseName(e.exerciseId, settings.lang, data.customExercises, e.customName)}
          </T>
          <View style={{ gap: 4, maxWidth: narrow ? undefined : '62%' }}>
            {parts.map((p) => (
              <Row key={p.id} gap={16} style={{ alignItems: 'baseline', justifyContent: narrow ? 'flex-start' : 'flex-end' }}>
                <T tabular muted style={{ minWidth: 40 }}>
                  {p.base}
                </T>
                {hasLoad && (
                  <T tabular color={colors.support} style={{ fontFamily: FONTS.bold, minWidth: 54, textAlign: 'right' }}>
                    {p.load ?? ''}
                  </T>
                )}
                {hasExtra && (
                  <T v="caption" tabular muted style={{ minWidth: 42, textAlign: 'right' }}>
                    {p.extra ?? ''}
                  </T>
                )}
              </Row>
            ))}
            {e.note ? (
              <T v="small" muted style={{ textAlign: narrow ? 'left' : 'right' }}>
                {e.note}
              </T>
            ) : null}
          </View>
        </View>
      ))}
    </>
  );
}
