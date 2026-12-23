import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, SectionList, View } from 'react-native';
import { DRILL_GROUP_LABEL, WARMUP_DRILLS, drillName, routineScheme, type DrillGroup } from '../../data/warmupDrills';
import { undoToast } from '../../lib/dialog';
import { uid } from '../../lib/id';
import { FONTS, radius, rounded } from '../../lib/theme';
import type { RoutineItem } from '../../lib/types';
import { useSettings } from '../../providers/SettingsProvider';
import { useTraining } from '../../providers/TrainingProvider';
import { Button, Chip, Field, IconButton, Row, SearchBar, Sheet, T } from '../ui';

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

const GROUPS: DrillGroup[] = ['warm', 'mobility', 'stretch', 'activation'];

/** Položka katalogu: vestavěný cvik, nebo vlastní (mine). */
interface Row_ {
  id: string;
  name: string;
  sets: number;
  reps: number;
  mine: boolean;
}

/**
 * Výběr cviků do rozcvičky: jde zaškrtnout víc najednou a přidat je jedním tlačítkem.
 * Vlastní cvik se uloží do katalogu do zvolené skupiny a je odlišený štítkem „Můj“.
 */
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
  const training = useTraining();
  const customDrills = training.data.customDrills;
  const custom = useMemo(() => customDrills ?? [], [customDrills]);
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<string[]>([]);
  const [newName, setNewName] = useState('');
  // vybraná záložka (skupina): výchozí je první vlevo, do ní se uloží i nový vlastní cvik
  const [newGroup, setNewGroup] = useState<DrillGroup>('warm');
  const list = useRef<SectionList<Row_, { key: DrillGroup; title: string; data: Row_[] }>>(null);

  const sections = useMemo(() => {
    const nq = norm(q);
    const hit = (name: string, en?: string) => !nq || norm(name).includes(nq) || (en ? norm(en).includes(nq) : false);
    return GROUPS.map((g) => {
      // vlastní cviky nahoře ve své skupině
      const mine: Row_[] = custom
        .filter((c) => c.group === g && hit(c.name))
        .map((c) => ({ id: c.id, name: c.name, sets: 1, reps: 10, mine: true }));
      const builtIn: Row_[] = WARMUP_DRILLS.filter((dr) => dr.group === g && hit(drillName(dr, settings.lang), dr.name.en)).map(
        (dr) => ({ id: dr.id, name: drillName(dr, settings.lang), sets: dr.sets, reps: dr.reps, mine: false }),
      );
      return { key: g, title: DRILL_GROUP_LABEL[g][settings.lang], data: [...mine, ...builtIn] };
    }).filter((s) => s.data.length);
  }, [q, settings.lang, custom]);

  const close = () => {
    setSel([]);
    setQ('');
    setNewName('');
    setNewGroup('warm');
    onClose();
  };
  const add = () => {
    // v pořadí katalogu: rozehřátí → mobilita → protažení → aktivace
    const items = sections
      .flatMap((s) => s.data)
      .filter((r) => sel.includes(r.id))
      .map<RoutineItem>((r) => ({ id: uid('ri'), text: r.name, sets: r.sets, reps: r.reps }));
    onPick(items);
    close();
  };
  const goTo = (g: DrillGroup) => {
    setNewGroup(g);
    const sectionIndex = sections.findIndex((x) => x.key === g);
    if (sectionIndex >= 0) list.current?.scrollToLocation({ sectionIndex, itemIndex: 0, viewOffset: 40, animated: true });
  };
  const frame = (g: DrillGroup) => (g === newGroup ? colors.outline : 'transparent');
  const create = () => {
    if (!newName.trim()) return;
    const id = training.addCustomDrill(newName, newGroup);
    setSel((s) => [...s, id]);
    setNewName('');
    setQ('');
  };

  return (
    <Sheet visible={visible} onClose={close} title={t('tr.addExercise')} full>
      <View style={{ paddingHorizontal: 16, gap: 10, flex: 1 }}>
        <SearchBar value={q} onChangeText={setQ} placeholder={t('tr.searchExercise')} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, flexShrink: 0 }} contentContainerStyle={{ gap: 6 }}>
          {GROUPS.map((g) => (
            <Chip key={g} label={DRILL_GROUP_LABEL[g][settings.lang]} on={newGroup === g} onPress={() => goTo(g)} />
          ))}
        </ScrollView>
        <SectionList
          ref={list}
          sections={sections}
          initialNumToRender={200}
          onScrollToIndexFailed={() => {}}
          keyExtractor={(i) => i.id}
          keyboardShouldPersistTaps="handled"
          stickySectionHeadersEnabled={false}
          ListHeaderComponent={
            <View style={{ gap: 8, padding: 12, backgroundColor: colors.surface, ...rounded(radius.lg), marginTop: 4 }}>
              <T v="label" muted>
                {t('rt.ownDrill')}
              </T>
              <Row gap={8}>
                <Field
                  style={{ flex: 1 }}
                  value={newName}
                  onChangeText={setNewName}
                  placeholder={t('rt.ownDrillPh')}
                  onSubmitEditing={create}
                  returnKeyType="done"
                />
                <Button small icon="add" title={t('common.add')} onPress={create} disabled={!newName.trim()} />
              </Row>
              <T v="caption" muted>
                {t('rt.ownDrillTo')} {DRILL_GROUP_LABEL[newGroup][settings.lang]}
              </T>
            </View>
          }
          // vybraná skupina je obtažená tenkým rámečkem (nadpis + cviky)
          renderSectionHeader={({ section }) => (
            <View
              style={{
                marginTop: 14,
                paddingTop: 10,
                paddingBottom: 4,
                paddingHorizontal: 10,
                borderWidth: 1,
                borderBottomWidth: 0,
                borderColor: frame(section.key),
                borderTopLeftRadius: radius.lg,
                borderTopRightRadius: radius.lg,
              }}
            >
              <T v="label" muted>
                {section.title}
              </T>
            </View>
          )}
          renderItem={({ item, index, section }) => {
            const on = sel.includes(item.id);
            const last = index === section.data.length - 1;
            return (
              <View
                style={{
                  paddingHorizontal: 10,
                  paddingBottom: last ? 6 : 0,
                  borderLeftWidth: 1,
                  borderRightWidth: 1,
                  borderBottomWidth: last ? 1 : 0,
                  borderColor: frame(section.key),
                  borderBottomLeftRadius: last ? radius.lg : 0,
                  borderBottomRightRadius: last ? radius.lg : 0,
                }}
              >
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  onPress={() => setSel((s) => (on ? s.filter((x) => x !== item.id) : [...s, item.id]))}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                    paddingVertical: 12,
                    paddingHorizontal: item.mine ? 10 : 0,
                    marginVertical: item.mine ? 2 : 0,
                    borderBottomWidth: item.mine || last ? 0 : 0.5,
                    borderBottomColor: colors.border,
                    backgroundColor: item.mine ? colors.primarySoft : 'transparent',
                    ...(item.mine ? rounded(radius.md) : null),
                  }}
                >
                  <Ionicons
                    name={on ? 'checkmark-circle' : 'ellipse-outline'}
                    size={22}
                    color={on ? colors.primary : colors.textMuted}
                  />
                  <View style={{ flex: 1 }}>
                    <T style={{ fontFamily: on || item.mine ? FONTS.semi : undefined }}>{item.name}</T>
                    {item.mine ? (
                      <T v="caption" color={colors.primaryText} style={{ fontFamily: FONTS.bold }}>
                        {t('rt.mine')}
                      </T>
                    ) : null}
                  </View>
                  {item.mine ? (
                    <IconButton
                      name="trash-outline"
                      size={18}
                      color={colors.textMuted}
                      label={t('common.delete')}
                      onPress={() => {
                        const removed = custom.find((c) => c.id === item.id);
                        training.deleteCustomDrill(item.id);
                        setSel((s) => s.filter((x) => x !== item.id));
                        if (removed)
                          undoToast(t('rt.drillDeleted'), t('common.undo'), () =>
                            training.addCustomDrill(removed.name, removed.group),
                          );
                      }}
                    />
                  ) : (
                    <T v="small" muted style={{ fontVariant: ['tabular-nums'] }}>
                      {routineScheme(item.sets, item.reps, settings.lang)}
                    </T>
                  )}
                </Pressable>
              </View>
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
