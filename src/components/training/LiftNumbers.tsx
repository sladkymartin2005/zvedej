import React from 'react';
import { StyleSheet } from 'react-native';
import { trainingPrs } from '../../lib/training';
import { FONTS } from '../../lib/theme';
import { formatWeight } from '../../lib/units';
import { useAuth } from '../../providers/AuthProvider';
import { useSettings } from '../../providers/SettingsProvider';
import { useTraining } from '../../providers/TrainingProvider';
import { Card, Row, T } from '../ui';

/** Trh a nadhoz pod sebou ze všech tří míst: závody, tréninky a maximum, ze kterého se počítají váhy v plánu. */
export function LiftNumbers() {
  const { t, settings, colors } = useSettings();
  const { profile } = useAuth();
  const { data } = useTraining();
  const best = trainingPrs(data);
  const rows = [
    { label: t('prog.meetRecord'), snatch: profile?.prSnatch, cleanJerk: profile?.prCleanJerk },
    { label: t('prog.trainingRecord'), ...best },
    { label: t('prog.usedMax'), snatch: data.maxes.snatch, cleanJerk: data.maxes.clean_jerk },
  ];
  if (!rows.some((r) => r.snatch || r.cleanJerk)) return null;
  const kg = (v?: number | null) => (v ? formatWeight(v, settings.unit) : '—');
  return (
    <Card>
      <Row gap={12} style={{ paddingBottom: 8 }}>
        <T v="h3" style={{ flex: 1 }}>
          {t('prog.lifts')}
        </T>
        <T v="small" muted style={styles.cell}>
          {t('pr.snatch')}
        </T>
        <T v="small" muted style={styles.cell}>
          {t('pr.cj')}
        </T>
      </Row>
      {rows.map((r) => (
        <Row
          key={r.label}
          gap={12}
          style={{ minHeight: 44, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }}
        >
          <T style={{ flex: 1 }}>{r.label}</T>
          <T tabular style={[styles.cell, styles.kg]}>
            {kg(r.snatch)}
          </T>
          <T tabular style={[styles.cell, styles.kg]}>
            {kg(r.cleanJerk)}
          </T>
        </Row>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  cell: { width: 72, textAlign: 'right' },
  kg: { fontFamily: FONTS.bold },
});
