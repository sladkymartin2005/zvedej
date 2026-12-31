import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { radius, rounded } from '../../lib/theme';
import { useSettings } from '../../providers/SettingsProvider';
import { Button, Card, Row, T } from '../ui';

/** Bez plánu: napsat si vlastní, nebo sestavit na míru. Stejná karta v Dnes i v Plánech. */
export function NoPlanCard({ children }: { children?: React.ReactNode }) {
  const { t, colors } = useSettings();
  return (
    <Card style={{ ...rounded(radius.lg), padding: 16, gap: 12, borderWidth: 1.5, borderColor: colors.primary }}>
      <Row gap={12}>
        <View
          style={{
            width: 48,
            height: 48,
            borderRadius: 24,
            backgroundColor: colors.primarySoft,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name="barbell" size={24} color={colors.support} />
        </View>
        <View style={{ flex: 1 }}>
          <T v="h2">{t('tr.noActivePlan')}</T>
          <T v="small" muted>
            {t('tr.noPlanShort')}
          </T>
        </View>
      </Row>
      <Button
        icon="add"
        title={t('tr.writeOwn')}
        onPress={() => router.push('/plan/new')}
        style={{ minHeight: 54, ...rounded(radius.md) }}
      />
      <Button kind="secondary" icon="options-outline" title={t('tr.tailorPlan')} onPress={() => router.push('/tailored')} />
      {children}
    </Card>
  );
}
