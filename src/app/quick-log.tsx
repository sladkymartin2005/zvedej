import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useUnsavedGuard } from '../hooks/useUnsavedGuard';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { CalendarPicker } from '../components/CalendarPicker';
import { Banner, Button, Card, Chip, Field, Header, IconButton, Row, Screen, T, webNoOutline } from '../components/ui';
import { MaxButtons } from '../components/training/MaxButtons';
import { offerMaxes } from '../components/training/maxToast';
import { exerciseName } from '../data/exercises';
import { addDays, formatDate, toISODate, todayISO } from '../lib/date';
import { confirm, notify, toast } from '../lib/dialog';
import type { TKey } from '../lib/i18n';
import { uid } from '../lib/id';
import { parseQuickLog } from '../lib/quickLog';
import { firstSet, pickableExercises } from '../lib/training';
import { FONTS, radius, rounded } from '../lib/theme';
import type { LoggedExercise, LoggedSet, WorkoutLog } from '../lib/types';
import { ExercisePicker } from '../components/training/ExercisePicker';
import { GroupSheet, type SetGroup } from '../components/training/SchemeSheet';
import { SchemeText } from '../components/training/SchemeText';
import { summarizeSets } from '../components/training/format';
import { useSettings } from '../providers/SettingsProvider';
import { useTraining } from '../providers/TrainingProvider';

interface Entry {
  id: string;
  exerciseId: string;
  customName?: string;
  groups: SetGroup[];
}

/** stejné hotové nástupy za sebou jako jedna skupina */
function toGroups(sets: LoggedSet[]): SetGroup[] {
  const out: SetGroup[] = [];
  for (const { reps, kg } of sets.filter((s) => s.done)) {
    const last = out.at(-1);
    if (last && last.reps === reps && last.kg === kg) last.sets++;
    else out.push({ sets: 1, reps, kg });
  }
  return out;
}

/**
 * Rychlý zápis hotového tréninku: vyber cvik, pak nástupy, opakování a kila.
 * Kdo chce, trénink napíše nebo nadiktuje jako text.
 */
export default function QuickLogScreen() {
  const { t, colors, settings, locale } = useSettings();
  const training = useTraining();
  const { data } = training;
  const [entries, setEntries] = useState<Entry[]>([]);
  const [picker, setPicker] = useState(false);
  /** otevřená skupina nástupů; index za poslední skupinou = nová */
  const [edit, setEdit] = useState<{ entry: Entry; i: number } | null>(null);
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState('');
  const [date, setDate] = useState(todayISO());
  const [calendar, setCalendar] = useState(false);
  const [title, setTitle] = useState('');
  const allowLeave = useUnsavedGuard(!!(entries.length || text.trim() || title.trim()));
  const parsed = parseQuickLog(text, pickableExercises(data), data.maxes, settings.unit);
  const valid = parsed.filter((p) => !p.error && p.sets.length);
  const last = [...data.logs].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))[0];
  const canSave = entries.length > 0 || valid.length > 0;
  const nameOf = (e: Pick<LoggedExercise, 'exerciseId' | 'customName'>) =>
    exerciseName(e.exerciseId, settings.lang, data.customExercises, e.customName);

  const setGroups = (entry: Entry, groups: SetGroup[]) =>
    setEntries((list) => {
      if (!groups.length) return list.filter((e) => e.id !== entry.id);
      if (!list.some((e) => e.id === entry.id)) return [...list, { ...entry, groups }];
      return list.map((e) => (e.id === entry.id ? { ...e, groups } : e));
    });

  /** nový cvik začíná naposledy zvednutými kily, další skupina tou předchozí */
  const editedGroup = (): SetGroup => {
    if (!edit) return { sets: 3, reps: 3, kg: 0 };
    const known = edit.entry.groups[edit.i] ?? edit.entry.groups.at(-1);
    if (known) return known;
    const { reps, kg } = firstSet(data, edit.entry.exerciseId);
    return { sets: 3, reps, kg };
  };

  const save = async () => {
    if (!canSave) return notify(t('ql.nothing'));
    // řádky s chybou se neuloží, ať to není překvapení
    const skipped = parsed.filter((p) => !valid.includes(p)).map((p) => p.name);
    if (
      skipped.length &&
      !(await confirm(t('ql.skipQ', { names: skipped.join(', ') }), { ok: t('common.save'), cancel: t('common.cancel') }))
    )
      return;
    const picked: LoggedExercise[] = entries.map((e) => ({
      id: uid('le'),
      exerciseId: e.exerciseId,
      ...(e.customName ? { customName: e.customName } : {}),
      sets: e.groups.flatMap((g) => Array.from({ length: g.sets }, () => ({ reps: g.reps, kg: g.kg, done: true }))),
    }));
    const typed: LoggedExercise[] = valid.map((p) => {
      // neznámý cvik se uloží jako vlastní (příště už se pozná)
      const exerciseId = p.exerciseId ?? training.addCustomExercise(p.name);
      return { id: uid('le'), exerciseId, sets: p.sets };
    });
    const log: WorkoutLog = {
      id: uid('wl'),
      date,
      planId: null,
      dayId: null,
      title: title.trim() || t('ql.defaultTitle'),
      exercises: [...picked, ...typed],
      createdAt: new Date().toISOString(),
    };
    training.saveLog(log);
    if (!offerMaxes({ data, log, lang: settings.lang, unit: settings.unit, t, setMax: training.setMax })) toast(t('ql.saved'));
    allowLeave();
    router.back();
  };

  const dates = [todayISO(), toISODate(addDays(new Date(), -1)), toISODate(addDays(new Date(), -2))];

  return (
    <Screen>
      <Header
        left={<IconButton name="close" onPress={() => router.back()} label={t('common.back')} />}
        title={t('ql.title')}
        right={<Button small title={t('common.save')} onPress={save} disabled={!canSave} />}
      />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
          <Row gap={8} style={{ flexWrap: 'wrap' }}>
            {dates.map((d, i) => (
              <Chip key={d} label={t(`ql.day.${i}` as TKey)} on={date === d} onPress={() => setDate(d)} />
            ))}
            <Chip
              icon="calendar-outline"
              label={dates.includes(date) ? t('tr.pickDate') : formatDate(date, locale, { day: 'numeric', month: 'numeric' })}
              on={calendar || !dates.includes(date)}
              onPress={() => setCalendar((c) => !c)}
            />
          </Row>
          {calendar && (
            <CalendarPicker
              value={date}
              onChange={(d) => {
                setDate(d > todayISO() ? todayISO() : d);
                setCalendar(false);
              }}
            />
          )}
          {entries.map((e) => (
            <Card key={e.id} style={{ gap: 4 }}>
              <T style={{ fontFamily: FONTS.bold }}>{nameOf(e)}</T>
              {e.groups.map((g, i) => {
                const [parts] = summarizeSets([g], settings.unit);
                return (
                  <Pressable
                    key={i}
                    accessibilityRole="button"
                    onPress={() => setEdit({ entry: e, i })}
                    style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8 }}
                  >
                    <SchemeText v="body" parts={{ ...parts, base: `${g.sets} × ${g.reps}` }} />
                    <Ionicons name="create-outline" size={16} color={colors.textMuted} />
                  </Pressable>
                );
              })}
              <Button
                small
                kind="ghost"
                icon="add"
                title={t('ql.addWeight')}
                onPress={() => setEdit({ entry: e, i: e.groups.length })}
                style={{ alignSelf: 'flex-start' }}
              />
            </Card>
          ))}
          <Button
            kind={entries.length ? 'secondary' : 'primary'}
            icon="add"
            title={t('tr.addExercise')}
            onPress={() => setPicker(true)}
          />
          {!entries.length && !text && last ? (
            <Button
              kind="secondary"
              icon="repeat-outline"
              title={t('ql.fromLast', { date: formatDate(last.date, locale, { day: 'numeric', month: 'numeric' }) })}
              onPress={() => {
                setEntries(
                  last.exercises
                    .map((e) => ({ id: uid('le'), exerciseId: e.exerciseId, customName: e.customName, groups: toGroups(e.sets) }))
                    .filter((e) => e.groups.length),
                );
                setTitle(last.title);
              }}
            />
          ) : null}
          {typing ? (
            <>
              <TextInput
                value={text}
                onChangeText={setText}
                multiline
                autoFocus
                placeholder={t('ql.placeholder')}
                placeholderTextColor={colors.textMuted}
                style={[
                  {
                    minHeight: 150,
                    ...rounded(radius.md),
                    borderWidth: 1,
                    borderColor: colors.border,
                    backgroundColor: colors.surface,
                    color: colors.text,
                    padding: 16,
                    fontFamily: FONTS.regular,
                    fontSize: 17,
                    lineHeight: 25,
                    textAlignVertical: 'top',
                  },
                  webNoOutline,
                ]}
              />
              <T v="caption" muted>
                {t('ql.help')}
              </T>
              <Banner icon="mic-outline" text={t('ql.voice')} />
              {parsed.length > 0 && (
                <Card style={{ gap: 12 }}>
                  {parsed.map((p, i) => (
                    <View key={i} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
                      <Ionicons
                        name={p.error ? 'alert-circle' : 'checkmark-circle'}
                        size={20}
                        color={p.error ? colors.accentText : colors.success}
                        style={{ marginTop: 2 }}
                      />
                      <View style={{ flex: 1 }}>
                        <T style={{ fontFamily: FONTS.bold }}>
                          {p.exerciseId ? exerciseName(p.exerciseId, settings.lang, data.customExercises) : p.name}
                          {!p.exerciseId && !p.error ? (
                            <T v="caption" muted>
                              {'  '}
                              {t('ql.newExercise')}
                            </T>
                          ) : null}
                        </T>
                        {p.error ? (
                          <View style={{ gap: 8 }}>
                            <T v="small" color={colors.accentText}>
                              {t(`ql.err.${p.error}` as TKey)}
                            </T>
                            {p.error === 'noMax' && p.exerciseId ? <MaxButtons lifts={[p.exerciseId]} /> : null}
                          </View>
                        ) : (
                          summarizeSets(p.sets, settings.unit).map((parts, k) => <SchemeText key={k} parts={parts} />)
                        )}
                      </View>
                    </View>
                  ))}
                </Card>
              )}
            </>
          ) : (
            <Button small kind="ghost" title={t('ql.type')} onPress={() => setTyping(true)} />
          )}
          <Field label={t('ql.titleLabel')} placeholder={t('ql.defaultTitle')} value={title} onChangeText={setTitle} />
        </ScrollView>
      </KeyboardAvoidingView>
      <ExercisePicker
        visible={picker}
        onClose={() => setPicker(false)}
        onPick={(exerciseId) => setEdit({ entry: { id: uid('le'), exerciseId, groups: [] }, i: 0 })}
      />
      <GroupSheet
        visible={!!edit}
        title={edit ? nameOf(edit.entry) : ''}
        group={editedGroup()}
        onClose={() => setEdit(null)}
        onSave={(g) =>
          edit && setGroups(edit.entry, [...edit.entry.groups.slice(0, edit.i), g, ...edit.entry.groups.slice(edit.i + 1)])
        }
        onDelete={
          edit && edit.i < edit.entry.groups.length
            ? () =>
                setGroups(
                  edit.entry,
                  edit.entry.groups.filter((_, i) => i !== edit.i),
                )
            : undefined
        }
      />
    </Screen>
  );
}
