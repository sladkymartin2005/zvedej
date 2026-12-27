import React, { useState } from 'react';
import { maxName } from '../../data/exercises';
import { FONTS } from '../../lib/theme';
import { useSettings } from '../../providers/SettingsProvider';
import { useTraining } from '../../providers/TrainingProvider';
import { Button, Card, Row, T } from '../ui';
import { WeightSheet } from './ToolsView';

/** Plán počítá z procent, ale chybí maxima: jdou doplnit rovnou tady. */
export function MissingMaxes({ lifts, onSet }: { lifts: string[]; onSet?: (id: string, kg: number) => void }) {
  const { t, settings, colors } = useSettings();
  const { data, setMax } = useTraining();
  const [edit, setEdit] = useState<string | null>(null);
  const name = (id: string) => maxName(id, settings.lang, data.customExercises);
  if (!lifts.length && !edit) return null;
  return (
    <Card style={{ borderColor: colors.primary }}>
      <T style={{ fontFamily: FONTS.bold }}>{t('tr.missingMaxes')}</T>
      <T v="small" muted>
        {t('tr.missingMaxesSub')}
      </T>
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
    </Card>
  );
}
