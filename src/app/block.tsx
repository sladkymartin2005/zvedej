import { router } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Gone } from '../components/Gone';
import { Button, Card, Header, IconButton, Row, Screen, StepButton, T, TABULAR } from '../components/ui';
import { maxName } from '../data/exercises';
import { useToday } from '../hooks/useToday';
import { formatDate, nextMonday, parseISODate, toISODate } from '../lib/date';
import { toast } from '../lib/dialog';
import { plural } from '../lib/i18n';
import { nextAnswers, reviewBlock } from '../lib/planCare';
import { buildTailored, startFor } from '../lib/tailor';
import { activePlan, continuedPlan, newPlan, planFinished } from '../lib/training';
import { FONTS } from '../lib/theme';
import { formatWeight, roundTo } from '../lib/units';
import { useAuth } from '../providers/AuthProvider';
import { useSettings } from '../providers/SettingsProvider';
import { useTraining } from '../providers/TrainingProvider';

/** Konec bloku: jak to šlo, nová maxima a další blok jedním klepnutím. */
export default function BlockScreen() {
  const { t, settings, locale, colors } = useSettings();
  const { profile } = useAuth();
  const training = useTraining();
  const today = useToday();
  // vyhodnocuje se blok, se kterým se obrazovka otevřela; po spuštění dalšího už je aktivní jiný
  const [plan] = useState(() => activePlan(training.data, today));
  const [review] = useState(() => plan && reviewBlock(training.data, plan, today));
  const [maxes, setMaxes] = useState<Record<string, number>>(() => Object.fromEntries((review?.maxes ?? []).map((m) => [m.id, m.to])));
  if (!plan || !review || plan.fromCoach) return <Gone icon="calendar-outline" text={t('tr.planGone')} />;

  const unit = settings.unit;
  // běžící poslední týden se nechá doběhnout
  const now = parseISODate(today);
  const from = !plan.weeks || planFinished(plan, now) ? now : nextMonday(now);
  const answers = nextAnswers(plan, maxes, toISODate(from), profile);
  const built = answers && buildTailored(answers, settings.lang, from);
  const start = built?.startDate ?? toISODate(startFor([...new Set(plan.days.flatMap((d) => d.weekdays))], from));

  const go = () => {
    for (const m of review.maxes) if (maxes[m.id] !== m.from) training.setMax(m.id, maxes[m.id]);
    const next = built ? newPlan({ ...built.plan, tailor: answers, startDate: start, status: 'draft' }) : { ...continuedPlan(plan, start), status: 'draft' as const };
    training.savePlan(next);
    const saved = training.activatePlan(next.id, start);
    toast(t(saved ? 'tr.oldSaved' : 'tm.started'));
    router.dismissTo('/training');
  };

  return (
    <Screen>
      <Header left={<IconButton name="chevron-back" onPress={() => router.back()} label={t('common.back')} />} title={t('block.title')} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 40 }}>
        <Row gap={12}>
          <Stat value={`${review.done}/${review.planned}`} label={t('block.workouts')} />
          {review.rate !== null && <Stat value={`${review.rate} %`} label={t('block.rate')} />}
        </Row>

        {review.maxes.length > 0 && (
          <Card style={{ gap: 14 }}>
            <T v="h3">{t('block.maxes')}</T>
            {review.maxes.map((m) => {
              const name = maxName(m.id, settings.lang, training.data.customExercises);
              const move = (by: number) => setMaxes((x) => ({ ...x, [m.id]: Math.max(1, roundTo(x[m.id] + by, 1)) }));
              const diff = maxes[m.id] - m.from;
              return (
                <Row key={m.id} gap={10}>
                  <T style={{ flex: 1, fontFamily: FONTS.semi }}>{name}</T>
                  {Math.abs(diff) >= 0.5 && (
                    <T v="small" muted style={TABULAR}>
                      {formatWeight(m.from, unit)}
                    </T>
                  )}
                  <StepButton icon="remove" label={name} onPress={() => move(-1)} />
                  <T v="h3" color={colors.title} style={[{ minWidth: 68, textAlign: 'center' }, TABULAR]}>
                    {formatWeight(maxes[m.id], unit)}
                  </T>
                  <StepButton icon="add" label={name} onPress={() => move(1)} />
                </Row>
              );
            })}
          </Card>
        )}

        <Card style={{ gap: 4 }}>
          <T v="small" muted>
            {t('block.next')}
          </T>
          <T v="h2">{built?.plan.name ?? plan.name}</T>
          <T muted>
            {[
              ...((built?.plan ?? plan).weeks ? [plural(settings.lang, 'week', (built?.plan ?? plan).weeks!)] : []),
              t('tr.since', { date: formatDate(start, locale) }),
            ].join(', ')}
          </T>
        </Card>

        <View style={{ gap: 8 }}>
          <Button icon="play" title={t('block.start')} onPress={go} style={{ minHeight: 56 }} />
          <Button kind="ghost" title={t('block.other')} onPress={() => router.replace('/tailored')} />
        </View>
      </ScrollView>
    </Screen>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  const { colors } = useSettings();
  return (
    <Card style={{ flex: 1, gap: 2 }}>
      <T color={colors.title} style={[{ fontFamily: FONTS.black, fontSize: 28, lineHeight: 34 }, TABULAR]}>
        {value}
      </T>
      <T v="small" muted>
        {label}
      </T>
    </Card>
  );
}
