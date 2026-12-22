import { router } from 'expo-router';
import React, { useMemo } from 'react';
import { trainingPrs } from '../../lib/training';
import { formatNumber, toDisplay } from '../../lib/units';
import { useSettings } from '../../providers/SettingsProvider';
import { useTraining } from '../../providers/TrainingProvider';
import { ProfileRow } from './ProfileRow';

/** Osobáky v trhu a nadhozu z tréninku – jen na vlastním profilu, tréninky ostatní nevidí. */
export function TrainingPrs() {
  const { t, settings } = useSettings();
  const { data } = useTraining();
  const { snatch, cleanJerk } = useMemo(() => trainingPrs({ logs: data.logs }), [data.logs]);
  if (!snatch && !cleanJerk) return null;
  const show = (kg: number | null) => (kg ? formatNumber(toDisplay(kg, settings.unit), 0) : '—');
  return (
    <ProfileRow
      title={t('pr.trainingPrs')}
      value={`${show(snatch)} / ${show(cleanJerk)}`}
      onPress={() => router.push('/progress')}
    />
  );
}
