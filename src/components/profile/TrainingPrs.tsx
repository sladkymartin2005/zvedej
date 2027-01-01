import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../../lib/api';
import { trainingPrs } from '../../lib/training';
import type { Profile, TrainingPrValues } from '../../lib/types';
import { formatNumber, toDisplay } from '../../lib/units';
import { useSettings } from '../../providers/SettingsProvider';
import { useTraining } from '../../providers/TrainingProvider';
import { ProfileRow } from './ProfileRow';

/** Osobáky v trhu a nadhozu z tréninku na vlastním profilu; zámek, dokud je člověk neukáže ostatním. */
export function TrainingPrs({ shared }: { shared: boolean }) {
  const { data } = useTraining();
  const prs = useMemo(() => trainingPrs({ logs: data.logs }), [data.logs]);
  return <TrainingPrsRow prs={prs} locked={!shared} />;
}

/** `undefined` = ještě se načítají, řádek už drží místo */
export function TrainingPrsRow({ prs, locked = false }: { prs: TrainingPrValues | undefined; locked?: boolean }) {
  const { t, settings } = useSettings();
  if (prs && !prs.snatch && !prs.cleanJerk) return null;
  const show = (kg: number | null) => (kg ? formatNumber(toDisplay(kg, settings.unit), 0) : '—');
  return (
    <ProfileRow
      title={t('pr.trainingPrs')}
      value={prs ? `${show(prs.snatch)} / ${show(prs.cleanJerk)}` : undefined}
      locked={locked}
    />
  );
}

const NONE: TrainingPrValues = { snatch: null, cleanJerk: null };

/** Osobáky z tréninku na cizím profilu, jen když je člověk ukazuje. */
export function useSharedPrs(profile: Profile, own: boolean): TrainingPrValues | undefined {
  const ask = !own && !!profile.showTrainingPrs;
  const [loaded, setLoaded] = useState<{ id: string; prs: TrainingPrValues }>();
  useEffect(() => {
    if (!ask) return;
    let alive = true;
    api
      .sharedTrainingPrs(profile.id)
      .catch(() => null)
      .then((prs) => alive && setLoaded({ id: profile.id, prs: prs ?? NONE }));
    return () => {
      alive = false;
    };
  }, [ask, profile.id]);
  if (!ask) return NONE;
  return loaded?.id === profile.id ? loaded.prs : undefined;
}
