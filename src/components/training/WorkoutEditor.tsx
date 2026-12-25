import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { exerciseName } from '../../data/exercises';
import { useUndoRemove } from '../../hooks/useUndoRemove';
import { uid } from '../../lib/id';
import { lastWeightFor } from '../../lib/training';
import type { LoggedExercise } from '../../lib/types';
import { formatNumber, formatWeight } from '../../lib/units';
import { adjustUndone, exerciseSuggestion, heavier, lowReadiness } from '../../lib/suggest';
import { radius, rounded } from '../../lib/theme';
import { Glide } from '../../lib/glide';
import { RowKeys } from '../../lib/rowKeys';
import { plural } from '../../lib/i18n';
import { useSettings } from '../../providers/SettingsProvider';
import { useTraining } from '../../providers/TrainingProvider';
import { AnimatedRows } from '../AnimatedRows';
import { FADE, GlideView, type Track } from '../GlideView';
import { Button, Card, IconButton, Row, T } from '../ui';
import { ExercisePicker } from './ExercisePicker';
import { SetSheet } from './SchemeSheet';
import { HitArea } from '../HitArea';

export function WorkoutEditor({
  exercises,
  onChange,
  onSetDone,
  suggestDate,
  focus,
}: {
  exercises: LoggedExercise[];
  onChange: (ex: LoggedExercise[]) => void;
  onSetDone?: (loggedExId: string, setIndex: number) => void;
  /** datum rozpracovaného tréninku – zapne návrhy vah podle minulého tréninku */
  suggestDate?: string;
  /** probíhající trénink: aktuální série se zvýrazní a hotové ustoupí do pozadí */
  focus?: boolean;
}) {
  const { t, colors, settings, tap } = useSettings();
  const { data } = useTraining();
  const [edit, setEdit] = useState<{ exId: string; i: number } | null>(null);
  const [picker, setPicker] = useState(false);
  // návrhy, které uživatel použil nebo zavřel
  const [dismissed, setDismissed] = useState<Set<string>>(() => new Set());
  const [rowKeys] = useState(() => new RowKeys());
  const remove = useUndoRemove(exercises, onChange);

  const patchEx = (exId: string, fn: (e: LoggedExercise) => LoggedExercise) =>
    onChange(exercises.map((e) => (e.id === exId ? fn(e) : e)));

  const editing = edit ? exercises.find((e) => e.id === edit.exId) : null;
  const editingSet = editing && edit ? editing.sets[edit.i] : null;

  // první nezapsaná série v pořadí – na ni se soustředí pozornost
  let current: { exId: string; i: number } | null = null;
  if (focus)
    for (const e of exercises) {
      const i = e.sets.findIndex((s) => !s.done);
      if (i >= 0) {
        current = { exId: e.id, i };
        break;
      }
    }

  return (
    <>
      <AnimatedRows style={{ gap: 12 }}>
        {exercises.map((e) => {
          const name = exerciseName(e.exerciseId, settings.lang, data.customExercises, e.customName);
          const doneCount = e.sets.filter((s) => s.done).length;
          const keys = rowKeys.of(e.id, e.sets.length);
          return (
            <Card key={e.id}>
              <AnimatedRows style={{ gap: 12 }}>
                <Row>
                  <View style={{ flex: 1 }}>
                    <T v="h3" color={colors.text}>
                      {name}
                    </T>
                    {e.note ? <T v="small">{e.note}</T> : null}
                    <T
                      v="caption"
                      tabular
                      muted={doneCount < e.sets.length}
                      color={doneCount === e.sets.length && e.sets.length ? colors.successText : undefined}
                    >
                      {doneCount}/{plural(settings.lang, 'set', e.sets.length)}
                    </T>
                  </View>
                  {/* rychlé odškrtnutí všech nástupů cviku (např. když se zapisuje až po tréninku) */}
                  {e.sets.length > 0 && doneCount < e.sets.length && (
                    <IconButton
                      name="checkmark-done"
                      size={22}
                      color={colors.success}
                      label={t('ql.tickAll')}
                      onPress={() => {
                        tap('success');
                        patchEx(e.id, (x) => ({ ...x, sets: x.sets.map((st) => ({ ...st, done: true })) }));
                      }}
                    />
                  )}
                  <IconButton
                    name="trash-outline"
                    size={20}
                    color={colors.textMuted}
                    label={t('common.delete')}
                    onPress={() => remove(e.id, name)}
                  />
                </Row>
                {suggestDate && !dismissed.has(e.id)
                  ? (() => {
                      const sug = exerciseSuggestion(data, e, suggestDate);
                      // při nízké připravenosti nepřidáváme
                      if (!sug || (sug.kind === 'up' && lowReadiness(data, suggestDate) !== null)) return null;
                      const close = () => setDismissed((d) => new Set(d).add(e.id));
                      return (
                        <Row
                          gap={8}
                          style={{
                            backgroundColor: sug.kind === 'up' ? colors.primarySoft : colors.surface,
                            ...rounded(radius.md),
                            paddingVertical: 8,
                            paddingHorizontal: 12,
                          }}
                        >
                          <Ionicons
                            name={sug.kind === 'up' ? 'trending-up' : 'pause-circle-outline'}
                            size={18}
                            color={sug.kind === 'up' ? colors.success : colors.textMuted}
                          />
                          <T v="small" style={{ flex: 1 }}>
                            {sug.kind === 'up'
                              ? t('sug.up', {
                                  what: `${sug.rpe === null ? '' : `RPE ${formatNumber(sug.rpe)}, `}${formatWeight(sug.lastKg, settings.unit)}`,
                                })
                              : t('sug.hold', { kg: formatWeight(sug.lastKg, settings.unit) })}
                          </T>
                          {sug.kind === 'up' && (
                            <Button
                              small
                              title={`+${formatWeight(sug.deltaKg, settings.unit)}`}
                              onPress={() => {
                                tap('success');
                                patchEx(e.id, (x) => adjustUndone(x, heavier));
                                close();
                              }}
                            />
                          )}
                          <IconButton name="close" size={18} color={colors.textMuted} label={t('common.close')} onPress={close} />
                        </Row>
                      );
                    })()
                  : null}
                {e.sets.map((s, i) => (
                  <SetRow
                    key={keys[i]}
                    dim={!!focus && s.done}
                    current={current?.exId === e.id && current.i === i}
                    ring={colors.primary}
                    style={[
                      styles.setRow,
                      { backgroundColor: s.done ? colors.primarySoft : colors.bg, borderColor: colors.border },
                    ]}
                  >
                    <T v="small" muted style={{ width: 26 }}>
                      {i + 1}.
                    </T>
                    <Pressable accessibilityRole="button" style={{ flex: 1 }} onPress={() => setEdit({ exId: e.id, i })}>
                      <Row gap={8}>
                        <T v="h3">{s.reps} ×</T>
                        <T v="h3" color={colors.primaryText}>
                          {formatWeight(s.kg, settings.unit)}
                        </T>
                        <Ionicons name="create-outline" size={14} color={colors.textMuted} />
                      </Row>
                    </Pressable>
                    <SetCheck
                      done={s.done}
                      color={colors.primary}
                      onToggle={() => {
                        tap(s.done ? 'light' : 'success');
                        patchEx(e.id, (x) => ({ ...x, sets: x.sets.map((y, j) => (j === i ? { ...y, done: !y.done } : y)) }));
                        if (!s.done) onSetDone?.(e.id, i);
                      }}
                    />
                  </SetRow>
                ))}
                <Button
                  small
                  kind="ghost"
                  icon="add"
                  title={t('tr.addSet')}
                  onPress={() =>
                    patchEx(e.id, (x) => {
                      const last = x.sets.at(-1) ?? { reps: 3, kg: lastWeightFor(data, x.exerciseId) ?? 20, done: false };
                      return { ...x, sets: [...x.sets, { ...last, done: false }] };
                    })
                  }
                />
              </AnimatedRows>
            </Card>
          );
        })}
        <Button kind="secondary" icon="add" title={t('tr.addExercise')} onPress={() => setPicker(true)} />
      </AnimatedRows>

      <ExercisePicker
        visible={picker}
        onClose={() => setPicker(false)}
        onPick={(exerciseId) =>
          onChange([
            ...exercises,
            {
              id: uid('le'),
              exerciseId,
              sets: [{ reps: 3, kg: lastWeightFor(data, exerciseId) ?? 20, done: false }],
            },
          ])
        }
      />
      <SetSheet
        visible={!!editingSet}
        title={
          editing
            ? `${exerciseName(editing.exerciseId, settings.lang, data.customExercises, editing.customName)}, ${t('tr.setN').toLowerCase()} ${(edit?.i ?? 0) + 1}`
            : ''
        }
        reps={editingSet?.reps ?? 1}
        kg={editingSet?.kg ?? 0}
        onClose={() => setEdit(null)}
        onSave={(reps, kg) =>
          edit &&
          patchEx(edit.exId, (x) => ({
            ...x,
            // změna váhy se propíše i do dalších nezapsaných sérií
            sets: x.sets.map((y, j) =>
              j === edit.i ? { ...y, reps, kg } : j > edit.i && !y.done && y.kg === x.sets[edit.i].kg ? { ...y, kg } : y,
            ),
          }))
        }
        onDelete={() => {
          if (!edit) return;
          rowKeys.remove(edit.exId, edit.i);
          patchEx(edit.exId, (x) => ({ ...x, sets: x.sets.filter((_, j) => j !== edit.i) }));
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  setRow: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    ...rounded(radius.md),
    borderWidth: StyleSheet.hairlineWidth,
    minHeight: 52,
  },
  check: { width: 36, height: 36, borderRadius: 18, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  focusRing: { position: 'absolute', top: -1, left: -1, right: -1, bottom: -1, borderWidth: 2, ...rounded(radius.md + 1) },
  checkFill: {
    position: 'absolute',
    top: -2,
    left: -2,
    right: -2,
    bottom: -2,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

/** kroužek se pod prstem zmáčkne; hodnota = stisk 0–1 */
const PRESS: Track = { input: [0, 1], scale: [1, 0.88] };
const MARK: Track = { input: [0, 0.4, 1], opacity: [0, 1, 1], scale: [0.5, 0.7, 1] };

/**
 * Odškrtnutí série: kroužek se při dotyku hned zmáčkne a fajfka v něm vyroste.
 * Animace jde přerušit (rychlé dvojí klepnutí plynule otočí směr).
 */
function SetCheck({ done, color, onToggle }: { done: boolean; color: string; onToggle: () => void }) {
  const { colors } = useSettings();
  const [press] = useState(() => new Glide(0, 0.01));
  const [mark] = useState(() => new Glide(done ? 1 : 0, 0.005));
  useEffect(() => mark.to(done ? 1 : 0, { response: done ? 0.28 : 0.2, fade: true }), [done, mark]);
  return (
    <Pressable
      accessibilityRole="checkbox"
      aria-checked={done}
      hitSlop={10}
      onPressIn={() => press.to(1, { response: 0.15 })}
      onPressOut={() => press.to(0, { response: 0.28 })}
      onPress={onToggle}
    >
      <HitArea slop={10} />
      <GlideView glide={press} track={PRESS} style={[styles.check, { borderColor: color }]}>
        <GlideView glide={mark} track={MARK} style={[styles.checkFill, { backgroundColor: color }]}>
          <Ionicons name="checkmark" size={20} color={colors.onPrimary} />
        </GlideView>
      </GlideView>
    </Pressable>
  );
}

const DIM: Track = { input: [0, 1], opacity: [1, 0.75] };

/**
 * Řádek série při tréninku: hotové ustoupí (ztlumí se), aktuální dostane obrys,
 * aby bylo na první pohled jasné, co se zvedá teď.
 */
function SetRow({
  dim,
  current,
  ring,
  style,
  children,
}: {
  dim: boolean;
  current: boolean;
  ring: string;
  style: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const [away] = useState(() => new Glide(dim ? 1 : 0, 0.005));
  const [focus] = useState(() => new Glide(current ? 1 : 0, 0.005));
  useEffect(() => away.to(dim ? 1 : 0, { response: 0.3, fade: true }), [dim, away]);
  useEffect(() => focus.to(current ? 1 : 0, { response: 0.3, fade: true }), [current, focus]);
  return (
    // vnější obal patří posunu v seznamu, ztlumení má vlastní vrstvu
    <View>
      <GlideView glide={away} track={DIM} style={[style, styles.line]}>
        <GlideView glide={focus} track={FADE} pointerEvents="none" style={[styles.focusRing, { borderColor: ring }]} />
        {children}
      </GlideView>
    </View>
  );
}
