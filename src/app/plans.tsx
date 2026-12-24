import { router } from 'expo-router';
import React from 'react';
import { PlansView } from '../components/training/PlansView';
import { Header, IconButton, Screen } from '../components/ui';
import { useAuth } from '../providers/AuthProvider';
import { useSettings } from '../providers/SettingsProvider';

export default function PlansScreen() {
  const { t } = useSettings();
  const { profile } = useAuth();
  return (
    <Screen>
      <Header
        left={<IconButton name="chevron-back" onPress={() => router.back()} label={t('common.back')} />}
        // trenér má vedle svých plánů i plány svěřenců, ať je jasné, čí jsou
        title={profile?.isCoach ? t('tr.myPlans') : t('tr.sheetPlans')}
      />
      <PlansView />
    </Screen>
  );
}
