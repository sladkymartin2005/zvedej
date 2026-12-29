import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { toast } from '../../lib/dialog';
import { plural } from '../../lib/i18n';
import { planCare, resumed, TUNE, tuned } from '../../lib/planCare';
import { activePlan } from '../../lib/training';
import type { PlanDay } from '../../lib/types';
import { FONTS } from '../../lib/theme';
import { useSettings } from '../../providers/SettingsProvider';
import { useTraining } from '../../providers/TrainingProvider';
import { Button, Card, Row, T } from '../ui';

/** Jeden návrh k rozběhnutému plánu: konec bloku, vynechané tréninky, nebo úprava vah. */
export function PlanCareCard({ today, name, onDay }: { today: string; name: (d: PlanDay) => string; onDay: (id: string) => void }) {
  const { t, settings, colors } = useSettings();
  const { data, savePlan } = useTraining();
  const plan = activePlan(data, today);
  const care = plan && planCare(data, today);
  if (!plan || !care) return null;

  const skip = () => savePlan({ ...plan, caredAt: today });
  const card = {
    review: () => ({ title: t('care.review'), yes: t('care.reviewDo'), onYes: () => router.push('/block') }),
    gap: (c: Extract<typeof care, { kind: 'gap' }>) => ({
      title: t('care.gap', { what: plural(settings.lang, 'week', c.weeks) }),
      yes: t('care.resume'),
      onYes: () => savePlan(resumed(plan, c, false, today)),
      no: t('care.easier'),
      onNo: () => savePlan(resumed(plan, c, true, today)),
    }),
    tune: (c: Extract<typeof care, { kind: 'tune' }>) => ({
      title: t(`care.${c.way}`),
      sub: t(`care.${c.way}Why`),
      yes: t(`care.${c.way}Do`),
      onYes: () => {
        savePlan(tuned(plan, c.way, c.week, today));
        toast(t(`care.${c.way}Done`, { n: c.week, pct: Math.abs(TUNE[c.way]) }));
      },
      no: t('care.keep'),
      onNo: () => savePlan({ ...plan, tunedAt: today }),
    }),
    missed: (c: Extract<typeof care, { kind: 'missed' }>) => ({
      title: t('care.missed', { name: name(c.day) }),
      yes: t('care.today'),
      onYes: () => {
        onDay(c.day.id);
        skip();
      },
      no: t('care.skip'),
      onNo: skip,
    }),
  };
  const x: { title: string; sub?: string; yes: string; onYes: () => void; no?: string; onNo?: () => void } = (card[care.kind] as (c: typeof care) => never)(care);

  return (
    <Card style={{ gap: 12 }}>
      <View style={{ gap: 2 }}>
        <T v="h3" style={{ fontFamily: FONTS.bold }} color={colors.title}>
          {x.title}
        </T>
        {x.sub ? (
          <T v="small" muted>
            {x.sub}
          </T>
        ) : null}
      </View>
      <Row gap={8}>
        <Button small kind="secondary" title={x.yes} onPress={x.onYes} style={{ flex: 1 }} />
        {x.no ? <Button small kind="ghost" title={x.no} onPress={x.onNo} style={{ flex: 1 }} /> : null}
      </Row>
    </Card>
  );
}
