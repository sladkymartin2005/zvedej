import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import { exerciseName } from '../../data/exercises';
import { swapsFor } from '../../data/swaps';
import { useUndoRemove } from '../../hooks/useUndoRemove';
import { uid } from '../../lib/id';
import { undoToast } from '../../lib/dialog';
import { firstSet, isLogged, withResult } from '../../lib/training';
import type { LoggedExercise, LoggedSet } from '../../lib/types';
import { formatNumber, formatWeight } from '../../lib/units';
import { adjustUndone, exerciseSuggestion, heavier, lowReadiness } from '../../lib/suggest';
import { FONTS, radius, rounded } from '../../lib/theme';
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
import { SwapSheet } from './SwapSheet';
import { HitArea } from '../HitArea';

export function WorkoutEditor({
  exercises,
  onChange,
  onSetDone,
  suggestDate,
  focus,
  percentOf,
}: {
  exercises: LoggedExercise[];
  onChange: (ex: LoggedExercise[]) => void;
  onSetDone?: (loggedExId: string, setIndex: number) => void;
  /** datum rozpracovaného tréninku – zapne návrhy vah podle minulého tréninku */
  suggestDate?: string;
  /** probíhající trénink: aktuální série se zvýrazní a hotové ustoupí do pozadí */
  focus?: boolean;
  /** z kolika procent maxima váha nástupu vznikla */
  percentOf?: (e: LoggedExercise, s: LoggedSet) => number | null;
}) {
  const { t, colors, settings, tap } = useSettings();
  const { data } = useTraining();
  // na nejmenších telefonech by se váha vedle dvou koleček zalomila, tužka ustoupí
  const { width } = useWindowDimensions();
  const narrow = width < 360;
  const [edit, setEdit] = useState<{ exId: string; i: number } | null>(null);
  const [picker, setPicker] = useState(false);
  const [swap, setSwap] = useState<LoggedExercise | null>(null);
  const used = exercises.map((e) => e.exerciseId);
  // návrhy, které uživatel použil nebo zavřel
  const [dismissed, setDismissed] = useState<Set<string>>(() => new Set());
  const [rowKeys] = useState(() => new RowKeys());
  const remove = useUndoRemove(exercises, onChange);

  const patchEx = (exId: string, fn: (e: LoggedExercise) => LoggedExercise) =>
    onChange(exercises.map((e) => (e.id === exId ? fn(e) : e)));

  const latest = useRef({ exercises, onChange });
  useEffect(() => {
    latest.current = { exercises, onChange };
  });
  /** odebere nástup hned, ukliknutí jde vrátit na původní místo */
  const removeSet = (exId: string, i: number) => {
    const removed = exercises.find((e) => e.id === exId)?.sets[i];
    if (!removed) return;
    rowKeys.remove(exId, i);
    patchEx(exId, (x) => ({ ...x, sets: x.sets.filter((_, j) => j !== i) }));
    undoToast(t('undo.item', { name: `${t('tr.setN')} ${i + 1}` }), t('common.undo'), () => {
      const now = latest.current;
      now.onChange(
        now.exercises.map((e) => (e.id === exId ? { ...e, sets: [...e.sets.slice(0, i), removed, ...e.sets.slice(i)] } : e)),
      );
    });
  };

  /** druhé klepnutí na stejný výsledek ho zruší */
  const mark = (exId: string, i: number, result: 'done' | 'failed') => {
    const set = exercises.find((e) => e.id === exId)?.sets[i];
    if (!set) return;
    const off = result === 'done' ? set.done : !!set.failed;
    tap(off || result === 'failed' ? 'light' : 'success');
    patchEx(exId, (x) => ({ ...x, sets: x.sets.map((y, j) => (j === i ? withResult(y, off ? null : result) : y)) }));
    // oprava výsledku už zapsaného pokusu pauzu znovu nespouští
    if (!isLogged(set)) onSetDone?.(exId, i);
  };

  const editing = edit ? exercises.find((e) => e.id === edit.exId) : null;
  const editingSet = editing && edit ? editing.sets[edit.i] : null;

  // první nezapsaná série v pořadí – na ni se soustředí pozornost
  let current: { exId: string; i: number } | null = null;
  if (focus)
    for (const e of exercises) {
      const i = e.sets.findIndex((s) => !isLogged(s));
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
          const doneCount = e.sets.filter(isLogged).length;
          const failedCount = e.sets.filter((s) => s.failed).length;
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
                      {failedCount ? `, ${plural(settings.lang, 'failed', failedCount)}` : ''}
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
                        patchEx(e.id, (x) => ({ ...x, sets: x.sets.map((st) => (isLogged(st) ? st : withResult(st, 'done'))) }));
                      }}
                    />
                  )}
                  {focus && doneCount < e.sets.length && swapsFor(e.exerciseId, used).length > 0 && (
                    <IconButton
                      name="swap-horizontal"
                      size={20}
                      color={colors.textMuted}
                      label={`${t('care.swap')}: ${name}`}
                      onPress={() => setSwap(e)}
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
                {e.sets.map((s, i) => {
                  const pct = s.kg ? (percentOf?.(e, s) ?? null) : null;
                  return (
                    <SetRow
                      key={keys[i]}
                      dim={!!focus && isLogged(s)}
                      current={current?.exId === e.id && current.i === i}
                      ring={colors.primary}
                      style={[
                        styles.setRow,
                        { backgroundColor: s.done ? colors.primarySoft : colors.bg, borderColor: colors.border },
                      ]}
                    >
                      <T v="small" muted style={{ width: narrow ? 18 : 26 }}>
                        {i + 1}.
                      </T>
                      <Pressable accessibilityRole="button" style={{ flex: 1 }} onPress={() => setEdit({ exId: e.id, i })}>
                        <Row gap={8} style={{ flexWrap: 'wrap', rowGap: 0 }}>
                          <T v="h3" muted={s.failed} style={s.failed && styles.struck}>
                            {s.kg ? `${s.reps} ×` : `${s.reps}×`}
                          </T>
                          {s.kg > 0 && (
                            <T
                              v="h3"
                              color={s.failed ? colors.textMuted : colors.primaryText}
                              style={[{ fontFamily: FONTS.logo, fontSize: 19 }, s.failed && styles.struck]}
                            >
                              {formatWeight(s.kg, settings.unit)}
                            </T>
                          )}
                          {pct !== null && (
                            <T v="caption" tabular muted numberOfLines={1}>
                              {`(${formatNumber(pct)} %)`}
                            </T>
                          )}
                          {!narrow && (pct === null || width >= 400) && (
                            <Ionicons name="create-outline" size={14} color={colors.textMuted} />
                          )}
                        </Row>
                      </Pressable>
                      <SetCheck
                        kind="failed"
                        on={!!s.failed}
                        label={`${t('tr.failed')} ${i + 1}`}
                        onToggle={() => mark(e.id, i, 'failed')}
                      />
                      <SetCheck
                        kind="done"
                        on={s.done}
                        label={`${t('tr.succeeded')} ${i + 1}`}
                        onToggle={() => mark(e.id, i, 'done')}
                      />
                    </SetRow>
                  );
                })}
                <Row gap={8} style={{ flexWrap: 'wrap', justifyContent: 'center' }}>
                  <Button
                    small
                    kind="ghost"
                    icon="add"
                    title={t('tr.addSet')}
                    onPress={() =>
                      patchEx(e.id, (x) => {
                        const last = x.sets.at(-1) ?? firstSet(data, x.exerciseId);
                        return { ...x, sets: [...x.sets, withResult(last, null)] };
                      })
                    }
                  />
                  {/* ukliknutý nástup je vždy ten poslední */}
                  {e.sets.length > 1 && (
                    <Button
                      small
                      kind="ghost"
                      icon="remove"
                      title={t('tr.removeSet')}
                      onPress={() => removeSet(e.id, e.sets.length - 1)}
                    />
                  )}
                </Row>
              </AnimatedRows>
            </Card>
          );
        })}
        <Button kind="secondary" icon="add" title={t('tr.addExercise')} onPress={() => setPicker(true)} />
      </AnimatedRows>

      <SwapSheet
        exercise={swap}
        used={used}
        onClose={() => setSwap(null)}
        onPick={(next) => swap && onChange(exercises.flatMap((e) => (e.id === swap.id ? next : [e])))}
      />
      <ExercisePicker
        visible={picker}
        onClose={() => setPicker(false)}
        onPick={(exerciseId) =>
          onChange([
            ...exercises,
            {
              id: uid('le'),
              exerciseId,
              sets: [firstSet(data, exerciseId)],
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
              j === edit.i ? { ...y, reps, kg } : j > edit.i && !isLogged(y) && y.kg === x.sets[edit.i].kg ? { ...y, kg } : y,
            ),
          }))
        }
        onDelete={() => {
          if (edit) removeSet(edit.exId, edit.i);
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
  struck: { textDecorationLine: 'line-through' },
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

/** kroužky jsou 8 px od sebe, jejich dotykové plochy se nesmí překrývat */
const CHECK_SLOP = { top: 8, bottom: 8, left: 4, right: 4 };

/** kroužek se pod prstem zmáčkne; hodnota = stisk 0–1 */
const PRESS: Track = { input: [0, 1], scale: [1, 0.88] };
const MARK: Track = { input: [0, 0.4, 1], opacity: [0, 1, 1], scale: [0.5, 0.7, 1] };

/**
 * Výsledek pokusu, úspěšný (fajfka) nebo neúspěšný (křížek): kroužek se při dotyku hned zmáčkne a značka v něm vyroste.
 * Animace jde přerušit (rychlé dvojí klepnutí plynule otočí směr).
 */
function SetCheck({ kind, on, label, onToggle }: { kind: 'done' | 'failed'; on: boolean; label: string; onToggle: () => void }) {
  const { colors } = useSettings();
  const failed = kind === 'failed';
  // povedený pokus zeleně, nepovedený červeně
  const fill = failed ? colors.danger : colors.success;
  const line = failed ? colors.dangerText : colors.success;
  const [press] = useState(() => new Glide(0, 0.01));
  const [mark] = useState(() => new Glide(on ? 1 : 0, 0.005));
  useEffect(() => mark.to(on ? 1 : 0, { response: on ? 0.28 : 0.2, fade: true }), [on, mark]);
  return (
    <Pressable
      accessibilityRole="checkbox"
      aria-checked={on}
      accessibilityLabel={label}
      hitSlop={CHECK_SLOP}
      onPressIn={() => press.to(1, { response: 0.15 })}
      onPressOut={() => press.to(0, { response: 0.28 })}
      onPress={onToggle}
    >
      <HitArea slop={CHECK_SLOP} />
      <GlideView glide={press} track={PRESS} style={[styles.check, { borderColor: line }]}>
        {/* prázdný křížek je vidět i před klepnutím, aby se kroužky nepletly */}
        {failed && <Ionicons name="close" size={20} color={line} />}
        <GlideView glide={mark} track={MARK} style={[styles.checkFill, { backgroundColor: fill }]}>
          <Ionicons name={failed ? 'close' : 'checkmark'} size={20} color={failed ? colors.onPrimary : colors.bg} />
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
