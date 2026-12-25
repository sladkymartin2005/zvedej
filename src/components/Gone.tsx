import { router } from 'expo-router';
import React from 'react';
import { useSettings } from '../providers/SettingsProvider';
import { Empty, Header, IconButton, Screen, type IconName } from './ui';

/** Odkaz vede na něco, co už neexistuje (smazané, nebo jen v jiném účtu). */
export function Gone({ text, icon }: { text: string; icon?: IconName }) {
  const { t } = useSettings();
  return (
    <Screen>
      <Header left={<IconButton name="chevron-back" onPress={() => router.back()} label={t('common.back')} />} />
      <Empty icon={icon} text={text} />
    </Screen>
  );
}
