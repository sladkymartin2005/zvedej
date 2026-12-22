import { exerciseName } from '../../data/exercises';
import { actionToast } from '../../lib/dialog';
import type { Lang, TKey } from '../../lib/i18n';
import { maxOffers } from '../../lib/training';
import type { TrainingData, WorkoutLog } from '../../lib/types';
import { formatNumber, toDisplay, type Unit } from '../../lib/units';

/** Po uložení tréninku s rekordem nabídne dole úpravu maxima. Vrací false, když není co nabídnout. */
export function offerMaxes(o: {
  data: TrainingData;
  log: WorkoutLog;
  before?: WorkoutLog;
  lang: Lang;
  unit: Unit;
  t: (k: TKey) => string;
  setMax: (exerciseId: string, kg: number) => void;
}) {
  const offers = maxOffers(o.data, o.log, o.before);
  if (!offers.length) return false;
  const list = offers
    .map((r) => `${exerciseName(r.exerciseId, o.lang, o.data.customExercises)} ${formatNumber(toDisplay(r.kg, o.unit), 1)} ${o.unit}`)
    .join(', ');
  actionToast(`${o.t('share.newRecords')}: ${list}`, o.t('tr.updateMax'), () => offers.forEach((r) => o.setMax(r.exerciseId, r.kg)));
  return true;
}
