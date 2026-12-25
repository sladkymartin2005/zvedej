import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { Button, Empty, Screen } from '../components/ui';
import { useSettings } from '../providers/SettingsProvider';

/** Adresa, která v aplikaci není (starý nebo překlepnutý odkaz). */
export default function NotFoundScreen() {
  const { t } = useSettings();
  return (
    <Screen>
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <Empty
          icon="compass-outline"
          text={t('nf.text')}
          action={<Button title={t('nf.home')} onPress={() => router.replace('/')} />}
        />
      </View>
    </Screen>
  );
}
