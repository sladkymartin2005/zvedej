import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { ScrollView } from 'react-native';
import { TOOL_NAMES, TOOLS } from '../../components/training/ToolsView';
import { Header, IconButton, Screen } from '../../components/ui';
import { useSettings } from '../../providers/SettingsProvider';

/** Jedna pomůcka z Nástrojů: kotouče, Sinclair nebo převod */
export default function ToolScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useSettings();
  const key = (id in TOOLS ? id : 'plates') as keyof typeof TOOLS;
  const Tool = TOOLS[key];
  return (
    <Screen>
      <Header
        left={<IconButton name="chevron-back" onPress={() => router.back()} label={t('common.back')} />}
        title={t(TOOL_NAMES[key])}
      />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <Tool />
      </ScrollView>
    </Screen>
  );
}
