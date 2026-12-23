import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { Pressable, SectionList, View } from 'react-native';
import { DRILL_GROUP_LABEL, WARMUP_DRILLS, drillName, routineScheme, type DrillGroup, type WarmupDrill } from '../../data/warmupDrills';
import { uid } from '../../lib/id';
import { FONTS } from '../../lib/theme';
import type { RoutineItem } from '../../lib/types';
import { useSettings } from '../../providers/SettingsProvider';
import { Button, Row, SearchBar, Sheet, T } from '../ui';

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

/** Výběr cviků do rozcvičky: jde zaškrtnout víc najednou a přidat je jedním tlačítkem. */
export function WarmupDrillPicker({
  visible,
  onClose,
  onPick,
}: {
  visible: boolean;
  onClose: () => void;
  onPick: (items: RoutineItem[]) => void;
}) {
  const { t, settings, colors } = useSettings();
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<string[]>([]);

  const sections = useMemo(() => {
    const nq = norm(q);
    const groups = new Map<DrillGroup, WarmupDrill[]>();
    for (const dr of WARMUP_DRILLS) {
      if (nq && !norm(drillName(dr, settings.lang)).includes(nq) && !norm(dr.name.en).includes(nq)) continue;
      groups.set(dr.group, [...(groups.get(dr.group) ?? []), dr]);
    }
    return [...groups.entries()].map(([g, data]) => ({ title: DRILL_GROUP_LABEL[g][settings.lang], data }));
  }, [q, settings.lang]);

  const close = () => {
    setSel([]);
    setQ('');
    onClose();
  };
  const add = () => {
    // v pořadí katalogu: rozehřátí → mobilita → protažení → aktivace
    const items = WARMUP_DRILLS.filter((dr) => sel.includes(dr.id)).map<RoutineItem>((dr) => ({
      id: uid('ri'),
      text: drillName(dr, settings.lang),
      sets: dr.sets,
      reps: dr.reps,
    }));
    onPick(items);
    close();
  };

  return (
    <Sheet visible={visible} onClose={close} title={t('tr.addExercise')} full>
      <View style={{ paddingHorizontal: 16, gap: 10, flex: 1 }}>
        <SearchBar value={q} onChangeText={setQ} placeholder={t('tr.searchExercise')} />
        <SectionList
          sections={sections}
          keyExtractor={(i) => i.id}
          keyboardShouldPersistTaps="handled"
          stickySectionHeadersEnabled={false}
          renderSectionHeader={({ section }) => (
            <T v="label" muted style={{ marginTop: 14, marginBottom: 4 }}>
              {section.title}
            </T>
          )}
          renderItem={({ item }) => {
            const on = sel.includes(item.id);
            return (
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                onPress={() => setSel((s) => (on ? s.filter((x) => x !== item.id) : [...s, item.id]))}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  paddingVertical: 12,
                  borderBottomWidth: 0.5,
                  borderBottomColor: colors.border,
                }}
              >
                <Ionicons
                  name={on ? 'checkmark-circle' : 'ellipse-outline'}
                  size={22}
                  color={on ? colors.primary : colors.textMuted}
                />
                <T style={{ flex: 1, fontFamily: on ? FONTS.semi : undefined }}>{drillName(item, settings.lang)}</T>
                <T v="small" muted style={{ fontVariant: ['tabular-nums'] }}>
                  {routineScheme(item.sets, item.reps)}
                </T>
              </Pressable>
            );
          }}
        />
      </View>
      <Row style={{ paddingHorizontal: 16, paddingTop: 8 }}>
        <Button
          style={{ flex: 1 }}
          icon="add"
          title={sel.length ? `${t('common.add')} (${sel.length})` : t('common.add')}
          disabled={!sel.length}
          onPress={add}
        />
      </Row>
    </Sheet>
  );
}
