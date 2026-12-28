import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { MAX_PROBLEMS, PROBLEM_AREAS, problemText, toggleProblem } from '../../data/problems';
import { BRAND, FLAG, FONTS, radius, rounded } from '../../lib/theme';
import { useSettings } from '../../providers/SettingsProvider';
import { T } from '../ui';

/** Co brzdí: zaškrtnout jde celá oblast, nebo po rozbalení jen konkrétní problém. */
export function ProblemPicker({ picked, onChange }: { picked: string[]; onChange: (p: string[]) => void }) {
  const { t, settings, colors, tap } = useSettings();
  const l = settings.lang;
  const [open, setOpen] = useState<string | null>(null);
  const toggle = (id: string) => {
    tap();
    onChange(toggleProblem(picked, id));
  };
  // zaškrtnout víc nejde, jen vyměnit část za celou oblast a naopak
  const locked = (id: string) => !picked.includes(id) && toggleProblem(picked, id) === picked;

  return (
    <View style={{ gap: 10 }}>
      {PROBLEM_AREAS.map((a) => {
        const name = problemText(a.name, l);
        const whole = picked.includes(a.id);
        const parts = a.items.filter((i) => picked.includes(i.id));
        const on = whole || parts.length > 0;
        const isOpen = open === a.id;
        return (
          <View
            key={a.id}
            style={{ ...rounded(radius.lg), backgroundColor: on ? colors.primarySoft : colors.surface, borderWidth: 2, borderColor: on ? colors.outline : colors.surface }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'stretch' }}>
              <Check
                state={whole ? 'on' : parts.length ? 'part' : 'off'}
                label={t('tm.weakWhole', { what: name })}
                disabled={locked(a.id)}
                onPress={() => toggle(a.id)}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={name}
                aria-expanded={isOpen}
                onPress={() => {
                  tap();
                  setOpen(isOpen ? null : a.id);
                }}
                style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingRight: 16 }}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <T color={colors.title} style={{ fontFamily: FONTS.bold, fontSize: 17 }}>
                    {name}
                  </T>
                  {!isOpen && parts.length > 0 && (
                    <T v="small" muted>
                      {parts.map((i) => problemText(i.name, l)).join(', ')}
                    </T>
                  )}
                </View>
                <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={20} color={colors.textMuted} />
              </Pressable>
            </View>
            {isOpen && (
              <View style={{ paddingBottom: 8 }}>
                {a.items.map((i) => {
                  const sel = picked.includes(i.id);
                  const off = locked(i.id);
                  return (
                    <Pressable
                      key={i.id}
                      accessibilityRole="checkbox"
                      accessibilityLabel={problemText(i.name, l)}
                      aria-checked={sel}
                      disabled={off}
                      onPress={() => toggle(i.id)}
                      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 46, paddingLeft: 52, paddingRight: 16, paddingVertical: 8, opacity: off ? 0.45 : 1 }}
                    >
                      <Ionicons name={sel ? 'checkbox' : 'square-outline'} size={22} color={sel ? BRAND : colors.textMuted} />
                      <T style={{ flex: 1, fontFamily: FONTS.semi }}>{problemText(i.name, l)}</T>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>
        );
      })}
      {picked.length === 0 || picked.length >= MAX_PROBLEMS ? (
        <T v="small" muted>
          {t(picked.length ? 'tm.weakFull' : 'tm.weakEmpty')}
        </T>
      ) : null}
    </View>
  );
}

function Check({ state, label, disabled, onPress }: { state: 'on' | 'part' | 'off'; label: string; disabled: boolean; onPress: () => void }) {
  const { colors } = useSettings();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      aria-checked={state === 'on' ? true : state === 'part' ? 'mixed' : false}
      disabled={disabled}
      onPress={onPress}
      style={{ width: 52, minHeight: 52, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.45 : 1 }}
    >
      {state === 'part' ? (
        <View style={{ width: 20, height: 20, ...rounded(4), backgroundColor: BRAND, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="remove" size={16} color={FLAG.white} />
        </View>
      ) : (
        <Ionicons name={state === 'on' ? 'checkbox' : 'square-outline'} size={24} color={state === 'on' ? BRAND : colors.textMuted} />
      )}
    </Pressable>
  );
}
