import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { Platform } from 'react-native';
import { useSettings } from '../providers/SettingsProvider';

/** Stavový řádek prohlížeče v barvě záhlaví, dokud je obrazovka otevřená. Potom se vrátí barva aplikace. */
export function useStatusBarTint(fill: string | undefined) {
  const { colors } = useSettings();
  useFocusEffect(
    useCallback(() => {
      if (!fill || Platform.OS !== 'web') return;
      const meta = document.querySelector('meta[name="theme-color"]');
      meta?.setAttribute('content', fill);
      return () => meta?.setAttribute('content', colors.bg);
    }, [fill, colors.bg]),
  );
}
