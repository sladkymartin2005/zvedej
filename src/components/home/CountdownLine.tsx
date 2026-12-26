import React from 'react';
import { View } from 'react-native';
import { daysTo, nextGoing } from '../../lib/countdown';
import { plural } from '../../lib/i18n';
import { FONTS } from '../../lib/theme';
import { useSettings } from '../../providers/SettingsProvider';
import { useTraining } from '../../providers/TrainingProvider';
import { T } from '../ui';

/** Nenápadný řádek nad kartami závodů: kolik zbývá do nejbližšího závodu se zapnutým zvonkem. Bez něj se nic neukáže. */
export function CountdownLine({ today }: { today: string }) {
  const { t, colors, settings } = useSettings();
  const { data } = useTraining();
  const meet = nextGoing(data.goingMeets, today);
  if (!meet) return null;
  const days = daysTo(meet.date, today);
  return (
    <View style={{ flexDirection: 'row', gap: 6, marginTop: -6, marginBottom: 10 }}>
      <T v="small" muted numberOfLines={1} style={{ flexShrink: 1 }}>
        {meet.title}
      </T>
      <T v="small" color={colors.primaryText} style={{ fontFamily: FONTS.semi }}>
        {days > 0 ? t('going.in', { days: plural(settings.lang, 'day', days) }) : t('going.today')}
      </T>
    </View>
  );
}
