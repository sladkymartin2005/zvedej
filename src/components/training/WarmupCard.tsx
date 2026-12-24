import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { copyRoutine } from '../../lib/training';
import { radius, rounded } from '../../lib/theme';
import { useSettings } from '../../providers/SettingsProvider';
import { useTraining } from '../../providers/TrainingProvider';
import { Button, IconButton, Row, SwapIcon, T } from '../ui';
import { RoutinePickSheet, routineItemName, routineItemScheme } from './RoutineSheet';

/** V tréninku: rozcvička k odškrtání (doplňkové cviky se přidávají přes „Přidat cvik“). */
export function WarmupCard() {
  const { t, settings, colors, tap } = useSettings();
  const training = useTraining();
  const w = training.active?.warmup ?? null;
  const [pick, setPick] = useState(false);
  const [open, setOpen] = useState(true);
  if (!training.active) return null;
  const done = new Set(w?.done ?? []);
  const all = w ? w.items.length > 0 && w.items.every((i) => done.has(i.id)) : false;

  return (
    <View style={{ gap: 12 }}>
      {w ? (
        <View
          style={{
            backgroundColor: all ? colors.primarySoft : colors.surface,
            ...rounded(radius.lg),
            borderWidth: 1,
            borderColor: colors.border,
            padding: 16,
            gap: 8,
          }}
        >
          <Row gap={8}>
            <SwapIcon name={all ? 'checkmark-circle' : 'body-outline'} size={20} color={all ? colors.success : colors.support} />
            <Pressable accessibilityRole="button" aria-expanded={open} style={{ flex: 1 }} onPress={() => setOpen((o) => !o)}>
              <T v="h3" color={colors.text}>
                {t('rt.warmup')}
              </T>
              <T v="caption" muted>
                {w.name}
              </T>
            </Pressable>
            <T v="small" muted style={{ fontVariant: ['tabular-nums'] }}>
              {done.size}/{w.items.length}
            </T>
            <IconButton
              name={open ? 'chevron-up' : 'chevron-down'}
              size={20}
              label={t(open ? 'common.collapse' : 'common.expand')}
              onPress={() => setOpen((o) => !o)}
            />
            <IconButton
              name="close"
              size={20}
              color={colors.textMuted}
              label={t('rt.removeWarmup')}
              onPress={() => training.updateActive((a) => ({ ...a, warmup: null }))}
            />
          </Row>
          {open &&
            w.items.map((it) => {
              const on = done.has(it.id);
              return (
                <Pressable
                  key={it.id}
                  accessibilityRole="checkbox"
                  aria-checked={on}
                  onPress={() => {
                    tap(on ? 'light' : 'success');
                    training.updateActive((a) =>
                      a.warmup
                        ? {
                            ...a,
                            warmup: {
                              ...a.warmup,
                              done: on ? a.warmup.done.filter((x) => x !== it.id) : [...a.warmup.done, it.id],
                            },
                          }
                        : a,
                    );
                  }}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 }}
                >
                  <SwapIcon name={on ? 'checkbox' : 'square-outline'} size={24} color={on ? colors.success : colors.textMuted} />
                  <T style={{ flex: 1, textDecorationLine: on ? 'line-through' : 'none', opacity: on ? 0.6 : 1 }}>
                    {routineItemName(it, settings.lang, training.data.customExercises)}
                  </T>
                  <T v="small" muted style={{ fontVariant: ['tabular-nums'] }}>
                    {routineItemScheme(it, settings.lang)}
                  </T>
                </Pressable>
              );
            })}
        </View>
      ) : null}
      {!w && (
        <Button
          small
          kind="ghost"
          icon="body-outline"
          title={t('rt.addWarmupLong')}
          onPress={() => setPick(true)}
          style={{ alignSelf: 'flex-start', paddingHorizontal: 4 }}
        />
      )}
      <RoutinePickSheet
        kind="warmup"
        visible={pick}
        onClose={() => setPick(false)}
        onPick={(r) => {
          const c = copyRoutine(r);
          training.updateActive((a) => ({ ...a, warmup: { name: c.name, items: c.items, done: [] } }));
          setPick(false);
        }}
      />
    </View>
  );
}
