import React, { useState } from 'react';
import { maxName } from '../../data/exercises';
import { formatWeight } from '../../lib/units';
import { useAuth } from '../../providers/AuthProvider';
import { useSettings } from '../../providers/SettingsProvider';
import { useTraining } from '../../providers/TrainingProvider';
import { Button, Row } from '../ui';
import { WeightSheet } from './ToolsView';

type OnSet = (id: string, kg: number) => void;

/** Rekordy ze závodů jako maxima jedním klepnutím. Zapsané maximum se nikdy nepřepíše. */
export function MeetMaxesButton({ lifts = ['snatch', 'clean_jerk'], onSet }: { lifts?: string[]; onSet?: OnSet }) {
  const { t, settings } = useSettings();
  const { profile } = useAuth();
  const { data, setMax } = useTraining();
  const records = [
    { id: 'snatch', kg: profile?.prSnatch },
    { id: 'clean_jerk', kg: profile?.prCleanJerk },
  ].filter((r): r is { id: string; kg: number } => !!r.kg && lifts.includes(r.id) && !data.maxes[r.id]);
  if (!records.length) return null;
  const last = formatWeight(records.at(-1)!.kg, settings.unit);
  const kg =
    records.length > 1 ? `${formatWeight(records[0].kg, settings.unit, { suffix: false })} ${t('common.and')} ${last}` : last;
  return (
    <Button
      small
      icon="trophy-outline"
      title={t('tr.useMeetMaxes', { kg })}
      onPress={() => {
        for (const r of records) {
          setMax(r.id, r.kg);
          onSet?.(r.id, r.kg);
        }
      }}
    />
  );
}

/** Chybějící maxima jdou zapsat rovnou na místě, bez cesty do Nástrojů. */
export function MaxButtons({ lifts, onSet }: { lifts: string[]; onSet?: OnSet }) {
  const { settings } = useSettings();
  const { data, setMax } = useTraining();
  const [edit, setEdit] = useState<string | null>(null);
  const name = (id: string) => maxName(id, settings.lang, data.customExercises);
  return (
    <>
      <MeetMaxesButton lifts={lifts} onSet={onSet} />
      <Row gap={8} style={{ flexWrap: 'wrap' }}>
        {lifts.map((id) => (
          <Button key={id} small kind="secondary" icon="add" title={name(id)} onPress={() => setEdit(id)} />
        ))}
      </Row>
      <WeightSheet
        visible={!!edit}
        title={edit ? name(edit) : ''}
        kg={60}
        onClose={() => setEdit(null)}
        onSave={(kg) => {
          if (!edit || !kg) return;
          setMax(edit, kg);
          onSet?.(edit, kg);
        }}
      />
    </>
  );
}
