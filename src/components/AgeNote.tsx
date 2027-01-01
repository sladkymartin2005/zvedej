import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { View } from 'react-native';
import { isTooYoung, parseBirthDate } from '../lib/age';
import type { Country } from '../lib/types';
import { useSettings } from '../providers/SettingsProvider';
import { T } from './ui';

/** Pod datem narození: když je člověk mladší než věková hranice jeho země, řekne to hned, ne až po odeslání. */
export function AgeNote({ day, month, year, country }: { day: string; month: string; year: string; country: Country }) {
  const { t, colors } = useSettings();
  const birthDate = parseBirthDate(day, month, year);
  if (!birthDate || !isTooYoung(birthDate, country)) return null;
  return (
    <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start', marginTop: 2 }}>
      <Ionicons name="close-circle" size={16} color={colors.dangerText} style={{ marginTop: 2 }} />
      <T v="caption" color={colors.dangerText} style={{ flex: 1 }}>
        {t('auth.underAge')}
      </T>
    </View>
  );
}
