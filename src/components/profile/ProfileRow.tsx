import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet } from 'react-native';
import { FONTS } from '../../lib/theme';
import { useSettings } from '../../providers/SettingsProvider';
import { PressScale, T } from '../ui';

/** Řádek profilu, který vede na další obrazovku. */
export function ProfileRow({ title, value, onPress }: { title: string; value?: string; onPress: () => void }) {
  const { colors } = useSettings();
  return (
    <PressScale onPress={onPress} style={[styles.row, { borderColor: colors.border }]}>
      <T style={styles.title}>{title}</T>
      {value ? (
        <T muted tabular>
          {value}
        </T>
      ) : null}
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </PressScale>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 44,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  title: { flex: 1, fontFamily: FONTS.semi, fontSize: 15 },
});
