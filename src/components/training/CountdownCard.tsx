import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { useFeed } from '../../hooks/useFeed';
import { useGoingRefresh } from '../../hooks/useGoing';
import { useToday } from '../../hooks/useToday';
import { daysTo, nextGoing } from '../../lib/countdown';
import { formatDate } from '../../lib/date';
import { pluralWord } from '../../lib/i18n';
import { FONTS } from '../../lib/theme';
import type { GoingMeet } from '../../lib/types';
import { useSettings } from '../../providers/SettingsProvider';
import { useTraining } from '../../providers/TrainingProvider';
import { Card, T } from '../ui';

/** Odpočet do nejbližšího závodu označeného „Jedu“. Bez označeného závodu se nic neukáže. */
export function CountdownCard() {
  const { data } = useTraining();
  const today = useToday();
  const meet = nextGoing(data.goingMeets, today);
  return meet && <Countdown meet={meet} days={daysTo(meet.date, today)} />;
}

function Countdown({ meet, days }: { meet: GoingMeet; days: number }) {
  const { t, colors, settings, locale } = useSettings();
  useGoingRefresh(useFeed('calendar'));
  return (
    <Card onPress={() => router.push('/calendar')} style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
      {days > 0 && (
        <T
          color={colors.support}
          style={{ fontFamily: FONTS.black, fontSize: 40, lineHeight: 48, fontVariant: ['tabular-nums'] }}
        >
          {days}
        </T>
      )}
      <View style={{ flex: 1 }}>
        <T v="h3">{days > 0 ? t('going.daysTo', { days: pluralWord(settings.lang, 'day', days) }) : t('going.today')}</T>
        <T v="small" muted numberOfLines={2}>
          {meet.title}
        </T>
        <T v="small" muted>
          {formatDate(meet.date, locale)}
        </T>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Card>
  );
}
