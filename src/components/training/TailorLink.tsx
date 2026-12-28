import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { useSettings } from '../../providers/SettingsProvider';
import { PressScale, T } from '../ui';
import { FLAG, radius, rounded } from '../../lib/theme';

/** Odkaz na sestavení tréninku na míru. */
export function TailorLink() {
  const { t, colors } = useSettings();
  return (
    <PressScale
      onPress={() => router.push('/tailored')}
      scaleTo={0.98}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 16,
        ...rounded(radius.lg),
        backgroundColor: colors.primarySoft,
      }}
    >
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: 20,
          backgroundColor: colors.supportFill,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Ionicons name="options" size={20} color={FLAG.white} />
      </View>
      <View style={{ flex: 1 }}>
        <T v="h3" color={colors.support}>
          {t('tm.title')}
        </T>
        <T v="caption" muted>
          {t('tm.openSub')}
        </T>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.support} />
    </PressScale>
  );
}
