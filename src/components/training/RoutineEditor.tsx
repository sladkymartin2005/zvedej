import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { exerciseName } from '../../data/exercises';
import { confirm, undoToast } from '../../lib/dialog';
import { useUndoRemove } from '../../hooks/useUndoRemove';
import { uid } from '../../lib/id';
import { FONTS, radius, rounded } from '../../lib/theme';
import type { Routine, RoutineItem } from '../../lib/types';
import { formatNumber } from '../../lib/units';
import { useSettings } from '../../providers/SettingsProvider';
import { useTraining } from '../../providers/TrainingProvider';
import { AnimatedRows } from '../AnimatedRows';
import { Button, Empty, Field, IconButton, Row, Sheet, StepButton, T } from '../ui';
import { ExercisePicker } from './ExercisePicker';
import { WarmupDrillPicker } from './WarmupDrillPicker';

/** výška pole pro psaní, kroky vedle něj jsou zarovnané na jeho střed */
const INPUT_H = 44;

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
  routine,
  ...rest
}: {
  /** upravovaná rozcvička; null = panel je zavřený */
  routine: Routine | null;
  onClose: () => void;
  onSaved?: (r: Routine) => void;
}) {
  // naposled otevřená rozcvička zůstane v panelu, dokud nezajede; další otevření začíná znovu
  const [shown, setShown] = useState({ routine, last: routine, n: 0 });
  if (shown.routine !== routine)
    setShown({ routine, last: routine ?? shown.last, n: routine && !shown.routine ? shown.n + 1 : shown.n });
  return shown.last && <Editor key={shown.n} visible={!!routine} initial={shown.last} {...rest} />;
}

function Editor({
  visible,
  initial,
  onClose,
  onSaved,
}: {
  visible: boolean;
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
  const remove = useUndoRemove(r.items, (items) => setR({ ...r, items }));
  // rozdělaná rozcvička se zavřením panelu nesmí tiše ztratit
  const close = async () => {
    const dirty = JSON.stringify(r) !== JSON.stringify(initial) || !!text.trim();
    if (dirty && !(await confirm(t('unsaved.title'), { ok: t('unsaved.discard'), cancel: t('unsaved.keep'), destructive: true })))
      return;
    onClose();
  };
  const patch = (id: string, p: Partial<RoutineItem>) =>
    setR({ ...r, items: r.items.map((i) => (i.id === id ? { ...i, ...p } : i)) });
  const addText = () => {
    if (!text.trim()) return;
    setR({ ...r, items: [...r.items, { id: uid('ri'), text: text.trim(), sets: 1, reps: 1 }] });
    setText('');
  };

  return (
    <Sheet visible={visible} onClose={close} title={r.kind === 'warmup' ? t('rt.warmup') : t('rt.accessory')} full>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 12 }} keyboardShouldPersistTaps="handled">
        <AnimatedRows style={{ gap: 12 }}>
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
                    label={t('common.moveUp')}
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
                  label={t('common.delete')}
                  onPress={() =>
                    remove(
                      it.id,
                      it.exerciseId ? exerciseName(it.exerciseId, settings.lang, training.data.customExercises) : (it.text ?? ''),
                    )
                  }
                />
              </Row>
              <Row gap={12}>
                <Stepper label={t('rt.sets')} value={it.sets} onChange={(sets) => patch(it.id, { sets })} max={10} />
                <Stepper label={t('rt.reps')} value={it.reps} onChange={(reps) => patch(it.id, { reps })} max={50} />
                {it.exerciseId ? (
                  <View style={{ flex: 1, minWidth: 0, maxWidth: 88, alignItems: 'center', gap: 4 }}>
                    <T v="caption" muted>
                      kg
                    </T>
                    <Field
                      style={{ alignSelf: 'stretch' }}
                      inputStyle={{ textAlign: 'center', paddingHorizontal: 4 }}
                      keyboardType="number-pad"
                      accessibilityLabel={`${exerciseName(it.exerciseId, settings.lang, training.data.customExercises)} (kg)`}
                      placeholder="–"
                      value={it.kg ? formatNumber(it.kg, 0) : ''}
                      onChangeText={(v) => {
                        // jen celá kila; desetinná čárka by se při psaní hned ztratila
                        const n = Number(v.replace(/\D/g, ''));
                        patch(it.id, { kg: n ? Math.min(n, 500) : null });
                      }}
                    />
                  </View>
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
        </AnimatedRows>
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
  const step = (by: number) => onChange(Math.min(max, Math.max(1, value + by)));
  return (
    <View style={{ alignItems: 'center', gap: 4 }}>
      <T v="caption" muted>
        {label}
      </T>
      <Row gap={4} style={{ minHeight: INPUT_H }}>
        <StepButton icon="remove" label={label} onPress={() => step(-1)} />
        <T tabular style={{ minWidth: 24, textAlign: 'center', fontFamily: FONTS.bold }}>
          {value}
        </T>
        <StepButton icon="add" label={label} onPress={() => step(1)} />
      </Row>
    </View>
  );
}
