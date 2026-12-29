import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { View } from 'react-native';
import { useToday } from '../../hooks/useToday';
import { formatDate, parseISODate } from '../../lib/date';
import { plural } from '../../lib/i18n';
import { FLAG, radius, rounded } from '../../lib/theme';
import { planRunning, planWeek } from '../../lib/training';
import type { TrainingPlan } from '../../lib/types';
import { useSettings } from '../../providers/SettingsProvider';
import { PressScale, Row, T } from '../ui';

const SOFT = 'rgba(255,255,255,0.9)';

/** Modrá karta plánu: název, kolikátý je týden a kolikrát týdně se trénuje */
export function PlanHero({ plan, onPress }: { plan: TrainingPlan; onPress?: () => void }) {
  const { t, colors, locale, settings } = useSettings();
  const today = useToday();
  const week = planWeek(plan, parseISODate(today));
  const running = planRunning(plan, today);
  const perWeek = new Set(plan.days.flatMap((d) => d.weekdays)).size || plan.days.length;
  const when = running
    ? plan.weeks
      ? t('tr.weekOfTotal', { n: week, total: plan.weeks })
      : t('tr.weekOf', { n: week })
    : `${t('tr.since', { date: formatDate(plan.startDate, locale) })}${plan.weeks ? `, ${plural(settings.lang, 'week', plan.weeks)}` : ''}`;
  const style = { backgroundColor: colors.supportFill, padding: 20, gap: 12, ...rounded(radius.xl) };
  const body = (
    <>
      <Row>
        <T v="h1" color={FLAG.white} style={{ flex: 1 }}>
          {plan.name || t('tr.newPlan')}
        </T>
        {onPress && <Ionicons name="chevron-forward" size={20} color={FLAG.white} />}
      </Row>
      {plan.fromCoach ? (
        <T v="small" color={SOFT}>
          {t('coach.planFrom', { name: plan.fromCoach.coachName })}
        </T>
      ) : null}
      {running && plan.weeks ? (
        <View style={{ height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.2)', overflow: 'hidden' }}>
          <View
            style={{
              width: `${Math.min(100, (week / plan.weeks) * 100)}%`,
              height: 8,
              borderRadius: 4,
              backgroundColor: FLAG.white,
            }}
          />
        </View>
      ) : null}
      <Row style={{ justifyContent: 'space-between' }}>
        <T v="small" color={SOFT}>
          {when}
        </T>
        {perWeek > 0 && (
          <T v="small" color={SOFT}>
            {t('tr.perWeek', { n: perWeek })}
          </T>
        )}
      </Row>
    </>
  );
  return onPress ? (
    <PressScale onPress={onPress} scaleTo={0.98} style={style}>
      {body}
    </PressScale>
  ) : (
    <View style={style}>{body}</View>
  );
}
