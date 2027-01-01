import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { FONTS } from '../../lib/theme';
import { useSettings } from '../../providers/SettingsProvider';
import { PressScale, T } from '../ui';

/** Řádek profilu, který vede na další obrazovku; bez `onPress` jen informuje. Zámek = ostatní to nevidí. */
export function ProfileRow({
  title,
  value,
  onPress,
  locked = !onPress,
}: {
  title: string;
  value?: string;
  onPress?: () => void;
  locked?: boolean;
}) {
  const { colors } = useSettings();
  const style = [styles.row, { borderColor: colors.border }];
  const body = (
    <>
      <T style={styles.title} muted={!onPress}>
        {title}
      </T>
      {value ? (
        <T muted tabular>
          {value}
        </T>
      ) : null}
      {onPress || locked ? (
        <Ionicons
          name={onPress ? 'chevron-forward' : 'lock-closed-outline'}
          size={onPress ? 18 : 16}
          color={colors.textMuted}
        />
      ) : null}
    </>
  );
  return onPress ? (
    <PressScale onPress={onPress} style={style}>
      {body}
    </PressScale>
  ) : (
    <View style={style}>{body}</View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 44,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  title: { flex: 1, fontFamily: FONTS.semi, fontSize: 15 },
});
