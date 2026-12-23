import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { exerciseName } from '../../data/exercises';
import { ROUTINE_PRESETS, isLegacyRoutine, routineFromPreset } from '../../data/routines';
import { routineScheme } from '../../data/warmupDrills';
import type { Lang } from '../../lib/i18n';
import { FONTS, radius, rounded } from '../../lib/theme';
import type { Routine, RoutineItem } from '../../lib/types';
import { formatNumber } from '../../lib/units';
import { useSettings } from '../../providers/SettingsProvider';
import { useTraining } from '../../providers/TrainingProvider';
import { Button, PressScale, Row, Sheet, T } from '../ui';
import { RoutineEditor, newRoutine } from './RoutineEditor';

/** Název položky rozcvičky: „Overhead squat“ / „Kolo nebo veslo 5 min“. */
export function routineItemName(it: RoutineItem, lang: Lang, custom?: { id: string; name: string }[]) {
  const name = it.exerciseId ? exerciseName(it.exerciseId, lang, custom) : (it.text ?? '');
  // „30 s“ a „5 min“ se nesmí rozdělit na dva řádky
  return name.replace(/(\d) (s|min)(?=$|[ ,(])/g, '$1\u00a0$2');
}

/** Rozpis položky do sloupce vedle názvu: „2 × 5 @ 20 kg“. */
export function routineItemScheme(it: RoutineItem, lang: Lang) {
  const kg = it.kg ? `${formatNumber(it.kg, 1)} kg` : '';
  return [routineScheme(it.sets, it.reps, lang), kg].filter(Boolean).join(' @ ');
}

/** Výběr rozcvičky / doplňků (moje uložené + předlohy). */
export function RoutinePickSheet({
  kind,
  visible,
  onClose,
  onPick,
  current,
}: {
  kind: Routine['kind'];
  visible: boolean;
  onClose: () => void;
  onPick: (r: Routine) => void;
  current?: string | null;
}) {
  const { t, settings } = useSettings();
  const training = useTraining();
  const [creating, setCreating] = useState<Routine | null>(null);
  const mine = (training.data.routines ?? []).filter((r) => r.kind === kind && !isLegacyRoutine(r)).sort((a, b) => a.name.localeCompare(b.name, 'cs'));
  // předlohy, které už mám uložené (stejný název), znovu nenabízíme
  const presets = ROUTINE_PRESETS.filter((p) => p.kind === kind && !mine.some((r) => r.name === p.build(settings.lang).name));

  return (
    <Sheet visible={visible} onClose={onClose} title={kind === 'warmup' ? t('rt.pickWarmup') : t('rt.pickAccessory')} full>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, gap: 10, paddingBottom: 16 }}>
        {mine.map((r) => (
          <RoutineCard key={r.id} r={r} kind={kind} current={current} onPress={() => onPick(r)} />
        ))}
        {presets.length > 0 && (
          <T v="label" muted style={{ marginTop: 6 }}>
            {t('rt.presets')}
          </T>
        )}
        {presets.map((p) => {
          const built = p.build(settings.lang);
          return (
            <RoutineCard
              key={p.id}
              r={built}
              kind={kind}
              preset
              onPress={() => {
                // předloha se uloží mezi moje, ať ji jde příště upravit
                const r = routineFromPreset(p, settings.lang);
                training.saveRoutine(r);
                onPick(r);
              }}
            />
          );
        })}
        <View style={{ height: 4 }} />
        <Button
          kind="secondary"
          icon="add"
          title={kind === 'warmup' ? t('rt.addOwnWarmup') : t('rt.addOwnAccessory')}
          onPress={() => setCreating(newRoutine(kind))}
        />
      </ScrollView>
      {creating && (
        <RoutineEditor
          key={creating.id}
          initial={creating}
          onClose={() => setCreating(null)}
          // nová rozcvička se rovnou vybere
          onSaved={onPick}
        />
      )}
    </Sheet>
  );
}

function RoutineCard({
  r,
  kind,
  current,
  onPress,
  preset,
}: {
  r: Pick<Routine, 'name' | 'items'>;
  kind: Routine['kind'];
  current?: string | null;
  onPress: () => void;
  preset?: boolean;
}) {
  const { t, settings, colors } = useSettings();
  const training = useTraining();
  return (
    <PressScale
      onPress={onPress}
      scaleTo={0.98}
      style={{
        backgroundColor: colors.surface,
        ...rounded(radius.lg),
        padding: 14,
        gap: 4,
        borderWidth: current === r.name ? 2 : 1,
        borderColor: current === r.name ? colors.primary : colors.border,
      }}
    >
      <Row gap={8}>
        <Ionicons name={kind === 'warmup' ? 'body-outline' : 'add-circle-outline'} size={18} color={colors.primaryText} />
        <T style={{ flex: 1, fontFamily: FONTS.bold }}>{r.name}</T>
        {preset ? (
          <T v="caption" color={colors.primaryText} style={{ fontFamily: FONTS.bold }}>
            {t('rt.preset')}
          </T>
        ) : null}
      </Row>
      <T v="small" muted numberOfLines={2}>
        {r.items.map((it) => routineItemName(it, settings.lang, training.data.customExercises)).join(', ')}
      </T>
    </PressScale>
  );
}
