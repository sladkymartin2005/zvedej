import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { useToday } from '../../hooks/useToday';
import { toast } from '../../lib/dialog';
import { readiness, wellnessFor } from '../../lib/wellness';
import { FONTS } from '../../lib/theme';
import { useSettings } from '../../providers/SettingsProvider';
import { useTraining } from '../../providers/TrainingProvider';
import { Card, Row, T } from '../ui';
import { CheckIn } from './CheckIn';
import { ReadinessRing, readinessText } from './ReadinessBadge';

/** Obrazovka Dnes: rychlý denní záznam regenerace (asi 10 s) nebo dnešní připravenost. */
export function WellnessCard() {
  const { t, colors } = useSettings();
  const training = useTraining();
  const { data } = training;
  const [open, setOpen] = useState(false);
  const date = useToday();
  const today = wellnessFor(data, date);

  if (!data.wellnessConsentAt)
    return (
      <Card onPress={() => router.push('/wellness')} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Ionicons name="moon-outline" size={24} color={colors.support} />
        <View style={{ flex: 1 }}>
          <T style={{ fontFamily: FONTS.bold }}>{t('well.title')}</T>
          <T v="caption" muted>
            {t('well.intro')}
          </T>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </Card>
    );

  if (today) {
    const score = readiness(today);
    return (
      <Card onPress={() => router.push('/wellness')} style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <ReadinessRing score={score} size={58} />
        <View style={{ flex: 1, gap: 2 }}>
          <T v="label" muted>
            {t('well.readinessToday')}
          </T>
          <T style={{ fontFamily: FONTS.bold }}>{readinessText(score, t)}</T>
          {today.pain ? (
            <T v="caption" color={colors.accentText}>
              {t('well.painNoted')}
            </T>
          ) : null}
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </Card>
    );
  }

  return (
    <Card style={{ gap: 12 }}>
      <Row style={{ justifyContent: 'space-between' }} gap={12}>
        <Ionicons name="moon" size={22} color={colors.support} />
        <View style={{ flex: 1 }}>
          <T style={{ fontFamily: FONTS.bold }}>{t('well.howToday')}</T>
          <T v="caption" muted>
            {t('well.tenSeconds')}
          </T>
        </View>
        {!open && (
          <T color={colors.primaryText} style={{ fontFamily: FONTS.bold }} onPress={() => setOpen(true)}>
            {t('well.fillIn')}
          </T>
        )}
      </Row>
      {open && (
        <CheckIn
          compact
          initial={null}
          date={date}
          onSave={(e) => {
            training.saveWellness(e);
            setOpen(false);
            toast(t('well.saved'));
          }}
        />
      )}
    </Card>
  );
}
