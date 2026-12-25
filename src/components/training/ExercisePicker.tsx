import React, { useMemo, useState } from 'react';
import { SectionList, View } from 'react-native';
import { CATALOG, GROUP_LABEL, type ExerciseGroup } from '../../data/exercises';
import { useSettings } from '../../providers/SettingsProvider';
import { useTraining } from '../../providers/TrainingProvider';
import { undoToast } from '../../lib/dialog';
import { pickableExercises } from '../../lib/training';
import type { CustomExercise } from '../../lib/types';
import { Button, Field, IconButton, ListItem, Row, SearchBar, Sheet, T } from '../ui';

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

export function ExercisePicker({
  visible,
  onClose,
  onPick,
}: {
  visible: boolean;
  onClose: () => void;
  onPick: (exerciseId: string) => void;
}) {
  const { t, settings, colors } = useSettings();
  const { data, addCustomExercise } = useTraining();
  const [editing, setEditing] = useState<CustomExercise | null>(null);
  const [q, setQ] = useState('');
  const [custom, setCustom] = useState('');

  const sections = useMemo(() => {
    const nq = norm(q);
    const groups = new Map<string, { id: string; name: string }[]>();
    const own = pickableExercises(data);
    if (own.length)
      groups.set(
        t('tr.customExercise'),
        own.filter((c) => !nq || norm(c.name).includes(nq)),
      );
    for (const e of CATALOG) {
      const name = e.name[settings.lang];
      if (nq && !norm(name).includes(nq) && !norm(e.name.en).includes(nq)) continue;
      const g = GROUP_LABEL[e.group as ExerciseGroup][settings.lang];
      groups.set(g, [...(groups.get(g) ?? []), { id: e.id, name }]);
    }
    return [...groups.entries()]
      .filter(([, v]) => v.length)
      .map(([title, data]) => ({ title, data, own: title === t('tr.customExercise') }));
  }, [q, data, settings.lang, t]);

  const pick = (id: string) => {
    onPick(id);
    setQ('');
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={t('tr.addExercise')} full>
      <View style={{ paddingHorizontal: 16, gap: 12, flex: 1 }}>
        <SearchBar value={q} onChangeText={setQ} placeholder={t('tr.searchExercise')} />
        <Row>
          <Field
            value={custom}
            onChangeText={setCustom}
            placeholder={t('tr.customExercisePh')}
            style={{ flex: 1 }}
            returnKeyType="done"
          />
          <Button
            small
            icon="add"
            title={t('common.add')}
            disabled={!custom.trim()}
            onPress={() => {
              const id = addCustomExercise(custom);
              setCustom('');
              pick(id);
            }}
          />
        </Row>
        <SectionList
          sections={sections}
          keyExtractor={(i) => i.id}
          keyboardShouldPersistTaps="handled"
          stickySectionHeadersEnabled={false}
          renderSectionHeader={({ section }) => (
            <T v="label" muted style={{ marginTop: 16, marginBottom: 4 }}>
              {section.title}
            </T>
          )}
          renderItem={({ item, section }) => (
            <Row gap={0} style={{ borderBottomWidth: 0.5, borderBottomColor: colors.border }}>
              <View style={{ flex: 1 }}>
                <ListItem title={item.name} onPress={() => pick(item.id)} />
              </View>
              {section.own && (
                <IconButton
                  name="create-outline"
                  size={20}
                  color={colors.textMuted}
                  label={t('tr.editExercise', { name: item.name })}
                  onPress={() => setEditing(item)}
                />
              )}
            </Row>
          )}
        />
      </View>
      <Sheet visible={!!editing} onClose={() => setEditing(null)} title={t('tr.customExercise')}>
        {editing && <EditExercise key={editing.id} exercise={editing} onClose={() => setEditing(null)} />}
      </Sheet>
    </Sheet>
  );
}

/** Přejmenování vlastního cviku (platí všude, i v historii) nebo jeho odebrání z nabídky. */
function EditExercise({ exercise, onClose }: { exercise: CustomExercise; onClose: () => void }) {
  const { t } = useSettings();
  const { renameCustomExercise, removeCustomExercise } = useTraining();
  const [name, setName] = useState(exercise.name);
  return (
    <View style={{ paddingHorizontal: 16, gap: 12 }}>
      <Field
        label={t('tr.exerciseName')}
        value={name}
        onChangeText={setName}
        hint={t('tr.exerciseNameHint')}
        returnKeyType="done"
      />
      <Button
        title={t('common.save')}
        disabled={!name.trim()}
        onPress={() => {
          renameCustomExercise(exercise.id, name);
          onClose();
        }}
      />
      <Button
        kind="ghost"
        icon="trash-outline"
        title={t('tr.removeExercise')}
        onPress={() => {
          const undo = removeCustomExercise(exercise.id);
          onClose();
          undoToast(t('undo.item', { name: exercise.name }), t('common.undo'), undo);
        }}
      />
    </View>
  );
}
