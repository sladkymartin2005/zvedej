import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView } from 'react-native';
import { AnimatedRows } from '../components/AnimatedRows';
import { RoutineEditor, newRoutine } from '../components/training/RoutineEditor';
import { routineItemName } from '../components/training/RoutineSheet';
import { Button, Header, IconButton, PressScale, Row, Screen, SectionTitle, T } from '../components/ui';
import { ROUTINE_PRESETS, isLegacyRoutine, routineFromPreset } from '../data/routines';
import { FONTS, radius, rounded } from '../lib/theme';
import type { Routine } from '../lib/types';
import { useSettings } from '../providers/SettingsProvider';
import { useTraining } from '../providers/TrainingProvider';

/** Nástroje → Rozcvičky a doplňky: vlastní seznamy, které jde vložit do tréninku nebo do dne plánu. */
export default function RoutinesScreen() {
  const { t, settings, colors } = useSettings();
  const training = useTraining();
  const [edit, setEdit] = useState<Routine | null>(null);
  const mine = training.data.routines ?? [];

  const section = (kind: Routine['kind']) => {
    const list = mine.filter((r) => r.kind === kind && !isLegacyRoutine(r)).sort((a, b) => a.name.localeCompare(b.name, 'cs'));
    const presets = ROUTINE_PRESETS.filter((p) => p.kind === kind && !mine.some((r) => r.name === p.build(settings.lang).name));
    return (
      <AnimatedRows style={{ gap: 12 }}>
        <SectionTitle>{kind === 'warmup' ? t('rt.warmups') : t('rt.accessories')}</SectionTitle>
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
            {kind === 'warmup' ? t('rt.emptyWarmup') : t('rt.emptyAccessory')}
          </T>
        )}
        <Row gap={8} style={{ flexWrap: 'wrap' }}>
          <Button
            small
            icon="add"
            title={kind === 'warmup' ? t('rt.newWarmup') : t('rt.newAccessory')}
            onPress={() => setEdit(newRoutine(kind))}
          />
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
    );
  };

  return (
    <Screen>
      <Header
        left={<IconButton name="chevron-back" onPress={() => router.back()} label={t('common.back')} />}
        title={t('rt.title')}
      />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 24, paddingBottom: 48 }}>
        <T muted>{t('rt.intro')}</T>
        {section('warmup')}
      </ScrollView>
      <RoutineEditor routine={edit} onClose={() => setEdit(null)} />
    </Screen>
  );
}
