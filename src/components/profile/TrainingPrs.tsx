import { router } from 'expo-router';
import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { FONTS } from '../../lib/theme';
import { trainingPrs } from '../../lib/training';
import { formatNumber, toDisplay } from '../../lib/units';
import { useSettings } from '../../providers/SettingsProvider';
import { useTraining } from '../../providers/TrainingProvider';
import { PressScale, T } from '../ui';

/** Osobáky v trhu a nadhozu z tréninku – jen na vlastním profilu, tréninky ostatní nevidí. */
export function TrainingPrs() {
  const { t, colors } = useSettings();
  const { data } = useTraining();
  const { snatch, cleanJerk } = useMemo(() => trainingPrs({ logs: data.logs }), [data.logs]);
  if (!snatch && !cleanJerk) return null;
  return (
    <PressScale onPress={() => router.push('/progress')} style={{ gap: 8 }}>
      <T style={styles.kicker} color={colors.text}>
        {t('pr.trainingPrs').toUpperCase()}
      </T>
      <View style={[styles.lines, { borderColor: colors.border }]}>
        <Lift label={t('pr.snatch')} kg={snatch} />
        <View style={[styles.vsep, { backgroundColor: colors.border }]} />
        <Lift label={t('pr.cj')} kg={cleanJerk} />
      </View>
    </PressScale>
  );
}

function Lift({ label, kg }: { label: string; kg: number | null }) {
  const { settings, colors } = useSettings();
  return (
    <View style={styles.lift}>
      <T style={styles.value} color={colors.text}>
        {kg ? formatNumber(toDisplay(kg, settings.unit), 0) : '—'}
      </T>
      <T style={styles.label} muted>
        {label.toUpperCase()}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  kicker: { fontFamily: FONTS.bold, fontSize: 12, letterSpacing: 2 },
  lines: { flexDirection: 'row', borderTopWidth: 1 },
  vsep: { width: StyleSheet.hairlineWidth, marginVertical: 10 },
  lift: { flex: 1, alignItems: 'center', paddingVertical: 8, gap: 2 },
  value: {
    fontFamily: FONTS.black,
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.8,
    fontVariant: ['tabular-nums'],
    transform: [{ skewX: '-9deg' }],
  },
  label: { fontFamily: FONTS.bold, fontSize: 10.5, letterSpacing: 1.4 },
});
