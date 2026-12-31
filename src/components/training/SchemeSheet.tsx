import React, { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { exerciseName, maxName } from '../../data/exercises';
import { defaultPctOf, maxLiftIds, schemeAt } from '../../lib/training';
import type { LoadSpec, SetScheme, TrainingPlan } from '../../lib/types';
import { editedKg, formatNumber, formatWeight, ROUND_KG, roundTo, toDisplay, toStoredKg } from '../../lib/units';
import { useSettings } from '../../providers/SettingsProvider';
import { useTraining } from '../../providers/TrainingProvider';
import { ChipScroller } from '../ChipScroller';
import { Button, Row, Segmented, Sheet, T } from '../ui';
import { range, Wheel } from '../WheelPicker';

const SETS = range(1, 20);
const REPS = range(1, 30);
const PCT = range(20, 150, 1);
/** hodnota mimo kolečko (77,5 % po změně plánu) se do něj přidá, jinak by se potichu změnila */
const withValue = (values: number[], v: number) => (values.includes(v) ? values : [...values, v].sort((a, b) => a - b));
const RPE = range(5, 10, 0.5);
const KG_VALUES = range(0, 400, 1);
const LB_VALUES = range(0, 880, 1);

interface SchemeSheetProps {
  visible: boolean;
  scheme: SetScheme | null;
  exerciseId: string;
  /** plán a týden, pro který se váhy ukazují: procenta s týdenní progresí se zadávají pro 1. týden */
  plan: TrainingPlan;
  week: number;
  onClose: () => void;
  onSave: (s: SetScheme) => void;
  onDelete?: () => void;
}

export function SchemeSheet(props: SchemeSheetProps) {
  const { settings } = useSettings();
  const { data } = useTraining();
  return (
    <Sheet
      visible={props.visible}
      onClose={props.onClose}
      title={exerciseName(props.exerciseId, settings.lang, data.customExercises)}
    >
      {/* obsah se vytvoří při otevření, takže převezme aktuální hodnoty */}
      {props.visible && <SchemeBody {...props} />}
    </Sheet>
  );
}

function SchemeBody({ scheme, exerciseId, plan, week, onClose, onSave, onDelete }: SchemeSheetProps) {
  const { t, settings } = useSettings();
  const { data } = useTraining();
  const unit = settings.unit;
  const l = scheme?.load;
  const [sets, setSets] = useState(scheme?.sets ?? 3);
  const [reps, setReps] = useState(scheme?.reps ?? 3);
  const [type, setType] = useState<LoadSpec['type']>(l?.type ?? 'percent');
  const [pct, setPct] = useState(l?.type === 'percent' ? l.value : 75);
  const [of, setOf] = useState(l?.type === 'percent' ? l.of : defaultPctOf(exerciseId));
  const [kgDisp, setKgDisp] = useState(l?.type === 'kg' ? Math.round(toDisplay(l.value, unit)) : unit === 'kg' ? 60 : 135);
  const [rpe, setRpe] = useState(l?.type === 'rpe' ? l.value : 8);

  const lifts = useMemo(() => Array.from(new Set([defaultPctOf(exerciseId), ...maxLiftIds(data)])), [exerciseId, data]);
  const max = data.maxes[of];
  const pcts = useMemo(() => (l?.type === 'percent' ? withValue(PCT, l.value) : PCT), [l]);
  // při změně opakování přestanou platit opakování nastavená po týdnech
  const byWeek = scheme?.byWeek?.map((r) => (reps === scheme.reps ? r : { pct: r.pct, rpe: r.rpe, sets: r.sets }));
  const now = schemeAt({ id: '', sets, reps, load: { type: 'percent', value: pct, of }, byWeek }, plan, week).pct ?? pct;

  const rpeNow = schemeAt({ id: '', sets, reps, load: { type: 'rpe', value: rpe }, byWeek }, plan, week).rpe ?? rpe;

  const save = () => {
    let load: LoadSpec;
    if (type === 'percent') load = { type, value: pct, of };
    else if (type === 'kg') load = { type, value: l?.type === 'kg' ? editedKg(l.value, kgDisp, unit) : toStoredKg(kgDisp, unit) };
    else if (type === 'rpe') load = { type, value: rpe };
    else load = { type: 'none' };
    onSave({ id: scheme?.id ?? '', sets, reps, load, ...(byWeek ? { byWeek } : {}) });
    onClose();
  };

  return (
    <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 16, paddingBottom: 8 }}>
      <Segmented
        value={type}
        onChange={setType}
        options={[
          { key: 'percent', label: t('tr.loadPercent') },
          { key: 'kg', label: unit },
          { key: 'rpe', label: t('tr.loadRpe') },
          { key: 'none', label: t('tr.loadNone') },
        ]}
      />
      <Row style={{ justifyContent: 'space-around' }} gap={0}>
        <Wheel label={t('tr.sets')} values={SETS} value={sets} onChange={setSets} />
        <T v="h2" muted style={{ marginTop: 24 }}>
          ×
        </T>
        <Wheel label={t('tr.reps')} values={REPS} value={reps} onChange={setReps} />
        {type === 'percent' && (
          <Wheel label="%" values={pcts} value={pct} onChange={setPct} format={(v) => `${formatNumber(v)} %`} width={100} />
        )}
        {type === 'kg' && (
          <Wheel
            label={unit}
            values={unit === 'kg' ? KG_VALUES : LB_VALUES}
            value={kgDisp}
            onChange={setKgDisp}
            format={(v) => formatNumber(v)}
            width={100}
          />
        )}
        {type === 'rpe' && <Wheel label="RPE" values={RPE} value={rpe} onChange={setRpe} format={(v) => formatNumber(v)} />}
      </Row>

      {type === 'rpe' && rpeNow !== rpe && (
        <T v="small" muted>
          {t('tr.rpeWeek', { n: week, rpe: formatNumber(rpeNow) })}
        </T>
      )}
      {type === 'percent' && (
        <View style={{ gap: 8 }}>
          <T v="label" muted>
            {t('tr.fromMyMax')}
          </T>
          <ChipScroller
            items={lifts.map((l) => ({ key: l, label: maxName(l, settings.lang, data.customExercises) }))}
            value={of}
            onChange={setOf}
          />
          {now !== pct && (
            <T v="small" muted>
              {t('tr.pctWeek', { n: week, pct: formatNumber(now) })}
            </T>
          )}
          <T v="small" muted>
            {max
              ? `${maxName(of, settings.lang, data.customExercises)}: ${formatWeight(max, unit)} → ${formatNumber(now)} % = ${formatWeight(
                  roundTo((max * now) / 100, ROUND_KG),
                  unit,
                )}`
              : t('tr.maxesHint')}
          </T>
        </View>
      )}

      <Row>
        {onDelete && (
          <Button
            kind="ghost"
            icon="trash-outline"
            title={t('common.delete')}
            onPress={() => {
              onDelete();
              onClose();
            }}
          />
        )}
        <Button title={t('common.done')} onPress={save} style={{ flex: 1 }} />
      </Row>
    </ScrollView>
  );
}

/** Výběr opakování a váhy pro jednu sérii při zapisování tréninku. */
interface SetSheetProps {
  visible: boolean;
  reps: number;
  kg: number;
  title: string;
  onClose: () => void;
  onSave: (reps: number, kg: number) => void;
  onDelete?: () => void;
}

export function SetSheet(props: SetSheetProps) {
  return (
    <Sheet visible={props.visible} onClose={props.onClose} title={props.title}>
      {props.visible && <SetBody {...props} />}
    </Sheet>
  );
}

function SetBody({ reps, kg, onClose, onSave, onDelete }: SetSheetProps) {
  const { t, settings } = useSettings();
  const unit = settings.unit;
  const [r, setR] = useState(reps);
  const [w, setW] = useState(() => Math.round(toDisplay(kg, unit)));

  return (
    <View style={{ paddingHorizontal: 16, gap: 16 }}>
      <Row style={{ justifyContent: 'space-evenly' }}>
        <Wheel label={t('tr.reps')} values={REPS} value={r} onChange={setR} />
        <T v="h2" muted style={{ marginTop: 24 }}>
          ×
        </T>
        <Wheel
          label={unit}
          values={unit === 'kg' ? KG_VALUES : LB_VALUES}
          value={w}
          onChange={setW}
          format={(v) => formatNumber(v)}
          width={110}
        />
      </Row>
      <Row>
        {onDelete && (
          <Button
            kind="ghost"
            icon="trash-outline"
            title={t('common.delete')}
            onPress={() => {
              onDelete();
              onClose();
            }}
          />
        )}
        <Button
          title={t('common.done')}
          style={{ flex: 1 }}
          onPress={() => {
            onSave(r, editedKg(kg, w, unit));
            onClose();
          }}
        />
      </Row>
    </View>
  );
}

export interface SetGroup {
  sets: number;
  reps: number;
  kg: number;
}

/** Zápis hotového cviku: nástupy, opakování a kila v tomhle pořadí. */
interface GroupSheetProps {
  visible: boolean;
  group: SetGroup;
  title: string;
  onClose: () => void;
  onSave: (group: SetGroup) => void;
  onDelete?: () => void;
}

export function GroupSheet(props: GroupSheetProps) {
  return (
    <Sheet visible={props.visible} onClose={props.onClose} title={props.title}>
      {props.visible && <GroupBody {...props} />}
    </Sheet>
  );
}

function GroupBody({ group, onClose, onSave, onDelete }: GroupSheetProps) {
  const { t, settings } = useSettings();
  const unit = settings.unit;
  const [sets, setSets] = useState(group.sets);
  const [reps, setReps] = useState(group.reps);
  const [w, setW] = useState(() => Math.round(toDisplay(group.kg, unit)));

  return (
    <View style={{ paddingHorizontal: 16, gap: 16 }}>
      <Row style={{ justifyContent: 'space-around' }} gap={0}>
        <Wheel label={t('tr.sets')} values={withValue(SETS, group.sets)} value={sets} onChange={setSets} />
        <T v="h2" muted style={{ marginTop: 24 }}>
          ×
        </T>
        <Wheel label={t('tr.reps')} values={withValue(REPS, group.reps)} value={reps} onChange={setReps} />
        <Wheel
          label={unit}
          values={unit === 'kg' ? KG_VALUES : LB_VALUES}
          value={w}
          onChange={setW}
          format={(v) => formatNumber(v)}
          width={100}
        />
      </Row>
      <Row>
        {onDelete && (
          <Button
            kind="ghost"
            icon="trash-outline"
            title={t('common.delete')}
            onPress={() => {
              onDelete();
              onClose();
            }}
          />
        )}
        <Button
          title={t('common.done')}
          style={{ flex: 1 }}
          onPress={() => {
            onSave({ sets, reps, kg: editedKg(group.kg, w, unit) });
            onClose();
          }}
        />
      </Row>
    </View>
  );
}
