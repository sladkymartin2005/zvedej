import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useState } from 'react';
import { View } from 'react-native';
import { exerciseName } from '../../data/exercises';
import { useUndoRemove } from '../../hooks/useUndoRemove';
import { uid } from '../../lib/id';
import { defaultScheme, labelWeek } from '../../lib/training';
import type { PlanDay, PlanExercise, SetScheme, TrainingPlan } from '../../lib/types';
import { FONTS } from '../../lib/theme';
import { ROUND_KG } from '../../lib/units';
import { useSettings } from '../../providers/SettingsProvider';
import { useTraining } from '../../providers/TrainingProvider';
import { Button, Chip, Field, IconButton, PressScale, Row, T } from '../ui';
import { AnimatedRows } from '../AnimatedRows';
import { ExercisePicker } from './ExercisePicker';
import { SchemeSheet } from './SchemeSheet';
import { SchemeText } from './SchemeText';
import { schemeParts } from './format';

/**
 * Seznam cviků jednoho tréninkového dne: klepnutím na „3 × 2  70 kg (70 %)“ se otevře výběr
 * nástupů a opakování (kolečka). Používá se v editoru plánu i přímo v záložce Dnes.
 */
export function DayExercises({
  plan,
  day,
  onChange,
  showNotes,
  compact,
}: {
  plan: TrainingPlan;
  day: PlanDay;
  onChange: (fn: (d: PlanDay) => PlanDay) => void;
  showNotes?: boolean;
  /** cviky jsou na jednom řádku a otevře se jen ten, na který se klepne */
  compact?: boolean;
}) {
  const { t, colors, settings } = useSettings();
  const training = useTraining();
  const week = labelWeek(plan);
  const [picker, setPicker] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [edit, setEdit] = useState<{ exId: string; scheme: SetScheme | null } | null>(null);

  const remove = useUndoRemove(day.exercises, (exercises) => onChange((d) => ({ ...d, exercises })));

  const patchEx = (exId: string, fn: (e: PlanExercise) => PlanExercise) =>
    onChange((d) => ({ ...d, exercises: d.exercises.map((e) => (e.id === exId ? fn(e) : e)) }));

  const move = (exId: string, dir: -1 | 1) =>
    onChange((d) => {
      const i = d.exercises.findIndex((e) => e.id === exId);
      const j = i + dir;
      if (j < 0 || j >= d.exercises.length) return d;
      const ex = [...d.exercises];
      [ex[i], ex[j]] = [ex[j], ex[i]];
      return { ...d, exercises: ex };
    });

  const editing = edit ? day.exercises.find((e) => e.id === edit.exId) : null;
  const fallback = editing
    ? {
        ...(editing.schemes.at(-1) ?? defaultScheme(editing.exerciseId)),
        id: '',
      }
    : null;

  return (
    <>
      <AnimatedRows style={{ gap: 4 }}>
        {day.exercises.length === 0 && (
          <T muted style={{ paddingVertical: 8 }}>
            {t('tr.noExercises')}
          </T>
        )}
        {day.exercises.map((e, idx) => {
          const name = exerciseName(e.exerciseId, settings.lang, training.data.customExercises, e.customName);
          const line = { borderTopWidth: idx ? 1 : 0, borderTopColor: colors.border, paddingVertical: 12 };
          if (compact && open !== e.id)
            return (
              <PressScale
                key={e.id}
                onPress={() => setOpen(e.id)}
                scaleTo={0.98}
                style={[line, { flexDirection: 'row', alignItems: 'center', gap: 12 }]}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <T style={{ fontFamily: FONTS.semi }}>{name}</T>
                  {e.schemes.map((s) => (
                    <SchemeText key={s.id} parts={schemeParts(s, training.data, plan, week, settings.unit, ROUND_KG)} />
                  ))}
                  {e.note ? (
                    <T v="small" muted>
                      {e.note}
                    </T>
                  ) : null}
                </View>
                <Ionicons name="chevron-down" size={18} color={colors.textMuted} />
              </PressScale>
            );
          return (
            <View key={e.id} style={[line, { gap: 8 }]}>
              <Row>
                <T v="h3" color={colors.text} style={{ flex: 1 }}>
                  {name}
                </T>
                {idx > 0 && (
                  <IconButton
                    name="arrow-up"
                    size={18}
                    color={colors.textMuted}
                    label={t('common.moveUp')}
                    onPress={() => move(e.id, -1)}
                  />
                )}
                {idx < day.exercises.length - 1 && (
                  <IconButton
                    name="arrow-down"
                    size={18}
                    color={colors.textMuted}
                    label={t('common.moveDown')}
                    onPress={() => move(e.id, 1)}
                  />
                )}
                <IconButton
                  name="trash-outline"
                  size={18}
                  color={colors.textMuted}
                  label={t('common.delete')}
                  onPress={() => remove(e.id, name)}
                />
                {compact && (
                  <IconButton
                    name="chevron-up"
                    size={18}
                    color={colors.textMuted}
                    label={t('common.close')}
                    onPress={() => setOpen(null)}
                  />
                )}
              </Row>
              <Row style={{ flexWrap: 'wrap' }} gap={8}>
                {e.schemes.map((s) => (
                  <Chip
                    key={s.id}
                    icon="create-outline"
                    label={<SchemeText parts={schemeParts(s, training.data, plan, week, settings.unit, ROUND_KG)} />}
                    onPress={() => setEdit({ exId: e.id, scheme: s })}
                  />
                ))}
                <Chip icon="add" label={t('tr.addScheme')} onPress={() => setEdit({ exId: e.id, scheme: null })} />
              </Row>
              {showNotes && (
                <Field
                  placeholder={`${t('tr.note')} (${t('common.optional')})`}
                  value={e.note ?? ''}
                  onChangeText={(note) => patchEx(e.id, (x) => ({ ...x, note }))}
                />
              )}
            </View>
          );
        })}
        <Button small kind="secondary" icon="add" title={t('tr.addExercise')} onPress={() => setPicker(true)} />
      </AnimatedRows>

      <ExercisePicker
        visible={picker}
        onClose={() => setPicker(false)}
        onPick={(exerciseId) =>
          onChange((d) => ({
            ...d,
            exercises: [
              ...d.exercises,
              {
                id: uid('pe'),
                exerciseId,
                schemes: [{ id: uid('ss'), ...defaultScheme(exerciseId) }],
              },
            ],
          }))
        }
      />
      <SchemeSheet
        visible={!!edit}
        scheme={edit?.scheme ?? fallback}
        exerciseId={editing?.exerciseId ?? 'snatch'}
        plan={plan}
        week={week}
        onClose={() => setEdit(null)}
        onDelete={
          edit?.scheme
            ? () => patchEx(edit.exId, (e) => ({ ...e, schemes: e.schemes.filter((s) => s.id !== edit.scheme!.id) }))
            : undefined
        }
        onSave={(s) => {
          if (!edit) return;
          patchEx(edit.exId, (e) =>
            edit.scheme
              ? { ...e, schemes: e.schemes.map((x) => (x.id === edit.scheme!.id ? { ...s, id: x.id } : x)) }
              : { ...e, schemes: [...e.schemes, { ...s, id: uid('ss') }] },
          );
        }}
      />
    </>
  );
}
