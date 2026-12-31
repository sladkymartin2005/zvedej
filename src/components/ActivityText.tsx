import React from 'react';
import { activityLabel, isOnline } from '../lib/presence';
import { useSettings } from '../providers/SettingsProvider';
import { T } from './ui';

/** Řádek „Aktivní před 5 min“; bez údaje (cizí člověk, vypnutá aktivita) se nekreslí nic. */
export function ActivityText({ seen, tight, color }: { seen: string | undefined; tight?: boolean; color?: string }) {
  const { t, colors } = useSettings();
  const label = activityLabel(seen, t);
  if (!label) return null;
  return (
    <T
      v="caption"
      numberOfLines={1}
      color={color ?? (isOnline(seen) ? colors.successText : colors.textMuted)}
      // v hlavičce těsně pod jménem
      style={{ fontWeight: '700', marginTop: tight ? -1 : 0 }}
    >
      {label}
    </T>
  );
}
