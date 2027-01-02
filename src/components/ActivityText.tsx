import React from 'react';
import { activityLabel, isOnline } from '../lib/presence';
import { useSettings } from '../providers/SettingsProvider';
import { T } from './ui';
import { FONTS } from '../lib/theme';

/** Řádek „Aktivní před 5 min“; bez údaje (cizí člověk, vypnutá aktivita) se nekreslí nic. */
export function ActivityText({ seen, tight }: { seen: string | undefined; tight?: boolean }) {
  const { t, colors } = useSettings();
  const label = activityLabel(seen, t);
  if (!label) return null;
  return (
    <T
      v="caption"
      numberOfLines={1}
      color={isOnline(seen) ? colors.successText : colors.textMuted}
      // v hlavičce těsně pod jménem
      style={{ fontFamily: FONTS.bold, marginTop: tight ? -1 : 0 }}
    >
      {label}
    </T>
  );
}
