import React from 'react';
import { FONTS } from '../../lib/theme';
import { useSettings } from '../../providers/SettingsProvider';
import { Card, T } from '../ui';
import { MaxButtons } from './MaxButtons';

/** Plán počítá z procent, ale chybí maxima: jdou doplnit rovnou tady. */
export function MissingMaxes({ lifts, onSet }: { lifts: string[]; onSet?: (id: string, kg: number) => void }) {
  const { t, colors } = useSettings();
  if (!lifts.length) return null;
  return (
    <Card style={{ borderColor: colors.primary }}>
      <T style={{ fontFamily: FONTS.bold }}>{t('tr.missingMaxes')}</T>
      <T v="small" muted>
        {t('tr.missingMaxesSub')}
      </T>
      <MaxButtons lifts={lifts} onSet={onSet} />
    </Card>
  );
}
