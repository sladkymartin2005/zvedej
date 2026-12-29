import React from 'react';
import { Pressable, View } from 'react-native';
import { exerciseName } from '../../data/exercises';
import { swapsFor } from '../../data/swaps';
import { uid } from '../../lib/id';
import { swapped } from '../../lib/planCare';
import { setGroups } from '../../lib/training';
import type { LoggedExercise } from '../../lib/types';
import { FONTS, radius, rounded } from '../../lib/theme';
import { useSettings } from '../../providers/SettingsProvider';
import { useTraining } from '../../providers/TrainingProvider';
import { Sheet, T, TABULAR } from '../ui';
import { formatSet } from './format';

/** Náhrady cviku se stejným účelem, váha je rovnou přepočítaná. */
export function SwapSheet({ exercise, used, onClose, onPick }: { exercise: LoggedExercise | null; used: string[]; onClose: () => void; onPick: (next: LoggedExercise[]) => void }) {
  const { t, settings, colors, tap } = useSettings();
  const { data } = useTraining();
  return (
    <Sheet visible={!!exercise} onClose={onClose} title={t('care.swap')}>
      <View style={{ paddingHorizontal: 16, paddingBottom: 8, gap: 10 }}>
        {exercise &&
          swapsFor(exercise.exerciseId, used).map((id) => {
            const next = swapped(data, exercise, id, uid('le'));
            const sets = next[next.length - 1].sets;
            const name = exerciseName(id, settings.lang);
            return (
              <Pressable
                key={id}
                accessibilityRole="button"
                accessibilityLabel={name}
                onPress={() => {
                  tap('success');
                  onPick(next);
                  onClose();
                }}
                style={{ backgroundColor: colors.surface, ...rounded(radius.lg), padding: 16, gap: 2 }}
              >
                <T color={colors.title} style={{ fontFamily: FONTS.bold, fontSize: 17 }}>
                  {name}
                </T>
                <T v="small" muted style={TABULAR}>
                  {setGroups(sets.map((s) => ({ ...s, done: true })))
                    .map((g) => `${g.count > 1 ? `${g.count} × ` : ''}${formatSet(g.reps, g.kg, settings.unit)}`)
                    .join(', ')}
                </T>
              </Pressable>
            );
          })}
      </View>
    </Sheet>
  );
}
