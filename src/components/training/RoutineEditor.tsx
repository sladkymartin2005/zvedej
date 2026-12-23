import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { exerciseName } from '../../data/exercises';
import { undoToast } from '../../lib/dialog';
import { uid } from '../../lib/id';
import { FONTS, radius, rounded } from '../../lib/theme';
import type { Routine, RoutineItem } from '../../lib/types';
import { formatNumber } from '../../lib/units';
import { useSettings } from '../../providers/SettingsProvider';
import { useTraining } from '../../providers/TrainingProvider';
import { Button, Empty, Field, IconButton, Row, Sheet, T } from '../ui';
import { ExercisePicker } from './ExercisePicker';
import { WarmupDrillPicker } from './WarmupDrillPicker';

/** Nová rozcvička / doplňky. */
export const newRoutine = (kind: Routine['kind']): Routine => ({
  id: uid('rt'),
  kind,
  name: '',
  items: [],
  updatedAt: new Date().toISOString(),
});

/**
 * Úprava rozcvičky nebo doplňků. Do rozcvičky se cviky vybírají z katalogu procvičovacích cviků
 * (mobilita, protažení, aktivace), do doplňků z běžného katalogu cviků.
 */
export function RoutineEditor({
  initial,
  onClose,
  onSaved,
}: {
  initial: Routine;
  onClose: () => void;
  onSaved?: (r: Routine) => void;
}) {
  const { t, settings, colors } = useSettings();
  const training = useTraining();
  const [r, setR] = useState<Routine>(initial);
  const [picker, setPicker] = useState(false);
  const [text, setText] = useState('');
  // přejmenování položky: id a rozepsaný název
  const [rename, setRename] = useState<{ id: string; text: string } | null>(null);
  const finishRename = () => {
    if (rename && rename.text.trim()) patch(rename.id, { text: rename.text.trim() });
    setRename(null);
  };
  const exists = (training.data.routines ?? []).some((x) => x.id === r.id);
  const patch = (id: string, p: Partial<RoutineItem>) =>
    setR({ ...r, items: r.items.map((i) => (i.id === id ? { ...i, ...p } : i)) });
  const addText = () => {
    if (!text.trim()) return;
    setR({ ...r, items: [...r.items, { id: uid('ri'), text: text.trim(), sets: 1, reps: 1 }] });
    setText('');
  };

  return (
    <Sheet visible onClose={onClose} title={r.kind === 'warmup' ? t('rt.warmup') : t('rt.accessory')} full>
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 16, gap: 12, paddingBottom: 12 }}
        keyboardShouldPersistTaps="handled"
      >
        <Field
          label={t('rt.name')}
          value={r.name}
          onChangeText={(name) => setR({ ...r, name })}
          placeholder={r.kind === 'warmup' ? t('rt.namePhWarmup') : t('rt.namePhAccessory')}
        />
        {r.items.length === 0 && <Empty icon="list-outline" text={t('rt.noItems')} />}
        {r.items.map((it, idx) => (
          <View key={it.id} style={{ backgroundColor: colors.surface, ...rounded(radius.lg), padding: 12, gap: 8 }}>
            <Row gap={8}>
              {rename?.id === it.id ? (
                <Field
                  style={{ flex: 1 }}
                  value={rename.text}
                  onChangeText={(v) => setRename({ id: it.id, text: v })}
                  onSubmitEditing={finishRename}
                  onBlur={finishRename}
                  returnKeyType="done"
                  autoFocus
                />
              ) : (
                <T style={{ flex: 1, fontFamily: FONTS.semi }}>
                  {it.exerciseId ? exerciseName(it.exerciseId, settings.lang, training.data.customExercises) : it.text}
                </T>
              )}
              {idx > 0 && (
                <IconButton
                  name="arrow-up"
                  size={18}
                  color={colors.textMuted}
                  onPress={() => {
                    const items = [...r.items];
                    [items[idx - 1], items[idx]] = [items[idx], items[idx - 1]];
                    setR({ ...r, items });
                  }}
                />
              )}
              {!it.exerciseId && rename?.id !== it.id ? (
                <IconButton
                  name="create-outline"
                  size={18}
                  color={colors.textMuted}
                  label={t('rt.renameItem')}
                  onPress={() => setRename({ id: it.id, text: it.text ?? '' })}
                />
              ) : null}
              <IconButton
                name="trash-outline"
                size={18}
                color={colors.textMuted}
                onPress={() => setR({ ...r, items: r.items.filter((x) => x.id !== it.id) })}
              />
            </Row>
            <Row gap={10}>
              <Stepper label={t('rt.sets')} value={it.sets} onChange={(sets) => patch(it.id, { sets })} max={10} />
              <Stepper label={t('rt.reps')} value={it.reps} onChange={(reps) => patch(it.id, { reps })} max={50} />
              {it.exerciseId ? (
                <Field
                  style={{ width: 76 }}
                  inputStyle={{ textAlign: 'center', paddingHorizontal: 6 }}
                  keyboardType="number-pad"
                  placeholder="kg"
                  value={it.kg ? formatNumber(it.kg, 0) : ''}
                  onChangeText={(v) => {
                    // jen celá kila; desetinná čárka by se při psaní hned ztratila
                    const n = Number(v.replace(/\D/g, ''));
                    patch(it.id, { kg: n ? Math.min(n, 500) : null });
                  }}
                />
              ) : null}
            </Row>
          </View>
        ))}
        <Button
          kind="secondary"
          icon={r.kind === 'warmup' ? 'body-outline' : 'barbell-outline'}
          title={t('tr.addExercise')}
          onPress={() => setPicker(true)}
        />
        {/* rozcvička: vlastní cvik se zakládá v katalogu (zůstane tam), doplňky mají volnou položku */}
        {r.kind !== 'warmup' && (
          <Row gap={8}>
            <Field
              style={{ flex: 1 }}
              value={text}
              onChangeText={setText}
              placeholder={t('rt.textPh')}
              onSubmitEditing={addText}
              returnKeyType="done"
            />
            <Button small icon="add" title={t('common.add')} onPress={addText} disabled={!text.trim()} />
          </Row>
        )}
      </ScrollView>
      <View style={{ paddingHorizontal: 16, gap: 8, paddingTop: 8 }}>
        <Button
          icon="checkmark"
          title={t('common.save')}
          disabled={!r.name.trim() || r.items.length === 0}
          onPress={() => {
            const saved = { ...r, name: r.name.trim(), updatedAt: new Date().toISOString() };
            training.saveRoutine(saved);
            onClose();
            onSaved?.(saved);
          }}
        />
        {exists && (
          <Button
            kind="ghost"
            icon="trash-outline"
            title={t('common.delete')}
            onPress={() => {
              const undo = training.removeWithUndo('routine', r.id);
              onClose();
              undoToast(t('undo.routine'), t('common.undo'), undo);
            }}
          />
        )}
      </View>
      {r.kind === 'warmup' ? (
        <WarmupDrillPicker
          visible={picker}
          onClose={() => setPicker(false)}
          onPick={(items) => setR({ ...r, items: [...r.items, ...items] })}
        />
      ) : (
        <ExercisePicker
          visible={picker}
          onClose={() => setPicker(false)}
          onPick={(exerciseId) => {
            setR({
              ...r,
              items: [...r.items, { id: uid('ri'), exerciseId, sets: 3, reps: r.kind === 'warmup' ? 5 : 10, kg: null }],
            });
            setPicker(false);
          }}
        />
      )}
    </Sheet>
  );
}

function Stepper({ label, value, onChange, max }: { label: string; value: number; onChange: (v: number) => void; max: number }) {
  const { colors } = useSettings();
  const btn = (icon: 'remove' | 'add', next: number) => (
    <Pressable
      accessibilityRole="button"
      onPress={() => onChange(Math.min(max, Math.max(1, next)))}
      style={{
        width: 30,
        height: 30,
        borderRadius: 15,
        backgroundColor: colors.primarySoft,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Ionicons name={icon} size={16} color={colors.support} />
    </Pressable>
  );
  return (
    <View style={{ alignItems: 'center', gap: 2 }}>
      <T v="caption" muted>
        {label}
      </T>
      <Row gap={6}>
        {btn('remove', value - 1)}
        <T style={{ minWidth: 22, textAlign: 'center', fontFamily: FONTS.bold }}>{value}</T>
        {btn('add', value + 1)}
      </Row>
    </View>
  );
}
