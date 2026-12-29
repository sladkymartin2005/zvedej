import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useState } from 'react';
import { AnimatedRows } from '../AnimatedRows';
import { RoutineEditor, newRoutine } from './RoutineEditor';
import { routineItemName } from './RoutineSheet';
import { Button, PressScale, Row, T } from '../ui';
import { ROUTINE_PRESETS, isLegacyRoutine, routineFromPreset } from '../../data/routines';
import { FONTS, radius, rounded } from '../../lib/theme';
import type { Routine } from '../../lib/types';
import { useSettings } from '../../providers/SettingsProvider';
import { useTraining } from '../../providers/TrainingProvider';

/** Nástroje → Rozcvičky: vlastní seznamy, které jde vložit do tréninku nebo do dne plánu. */
export function Routines() {
  const { t, settings, colors } = useSettings();
  const training = useTraining();
  const [edit, setEdit] = useState<Routine | null>(null);
  const mine = training.data.routines ?? [];
  const list = mine.filter((r) => r.kind === 'warmup' && !isLegacyRoutine(r)).sort((a, b) => a.name.localeCompare(b.name, 'cs'));
  const presets = ROUTINE_PRESETS.filter((p) => p.kind === 'warmup' && !mine.some((r) => r.name === p.build(settings.lang).name));

  return (
    <>
      <AnimatedRows style={{ gap: 12 }}>
        {list.map((r) => (
          <PressScale
            key={r.id}
            onPress={() => setEdit(r)}
            scaleTo={0.98}
            style={{
              backgroundColor: colors.surface,
              ...rounded(radius.lg),
              borderWidth: 1,
              borderColor: colors.border,
              padding: 16,
              gap: 4,
            }}
          >
            <Row gap={8}>
              <T style={{ flex: 1, fontFamily: FONTS.bold }}>{r.name}</T>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Row>
            <T v="small" muted numberOfLines={2}>
              {r.items.map((it) => routineItemName(it, settings.lang, training.data.customExercises)).join(', ')}
            </T>
          </PressScale>
        ))}
        {!list.length && (
          <T v="small" muted>
            {t('rt.emptyWarmup')}
          </T>
        )}
        <Row gap={8} style={{ flexWrap: 'wrap' }}>
          <Button small icon="add" title={t('rt.newWarmup')} onPress={() => setEdit(newRoutine('warmup'))} />
          {presets.map((p) => (
            <Button
              key={p.id}
              small
              kind="secondary"
              icon="copy-outline"
              title={p.build(settings.lang).name}
              onPress={() => training.saveRoutine(routineFromPreset(p, settings.lang))}
            />
          ))}
        </Row>
      </AnimatedRows>
      <RoutineEditor routine={edit} onClose={() => setEdit(null)} />
    </>
  );
}
