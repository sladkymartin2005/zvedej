import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect } from 'react';
import { ScrollView, View } from 'react-native';
import { LogFeedback } from '../../components/coach/LogFeedback';
import { formatTonnage } from '../../components/training/format';
import { Card, Empty, Header, IconButton, LoadFailed, Loading, Row, Screen, Stat, T } from '../../components/ui';
import { exerciseName } from '../../data/exercises';
import { api } from '../../lib/api';
import { dayTitle } from '../../lib/date';
import { pluralWord, type TKey } from '../../lib/i18n';
import { logSetCount, logTonnage } from '../../lib/training';
import { formatBodyweight, formatNumber, formatWeight } from '../../lib/units';
import { useSettings } from '../../providers/SettingsProvider';
import { radius, rounded } from '../../lib/theme';
import { useRemote } from '../../hooks/useRemote';

/** Trenér: trénink svěřence (jen ke čtení) s komentáři a videi. */
export default function CoachLogScreen() {
  const { athlete, log: logId } = useLocalSearchParams<{ athlete: string; log: string }>();
  const { t, settings, locale, colors } = useSettings();
  const { data, failed, reload } = useRemote(
    useCallback(async () => ({ training: await api.athleteTraining(athlete) }), [athlete]),
  );
  useEffect(reload, [reload]);

  const log = data?.training?.logs.find((l) => l.id === logId);

  return (
    <Screen>
      <Header
        left={<IconButton name="chevron-back" onPress={() => router.back()} label={t('common.back')} />}
        title={log ? dayTitle(log.date, locale) : ''}
      />
      {!data ? (
        failed ? (
          <LoadFailed text={failed} onRetry={reload} />
        ) : (
          <Loading like="event" />
        )
      ) : !log ? (
        <Empty text={t('tr.noLogs')} />
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
          <T v="h2">{log.title}</T>
          <Card style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
            <Stat value={logSetCount(log)} label={pluralWord(settings.lang, 'set', logSetCount(log))} />
            <Stat value={formatTonnage(logTonnage(log), settings.unit)} label={t('log.weekTonnage')} />
            {log.durationMin ? (
              <Stat value={log.durationMin} label={pluralWord(settings.lang, 'minute', log.durationMin)} />
            ) : null}
            {log.rpe ? <Stat value={formatNumber(log.rpe)} label="RPE" /> : null}
          </Card>
          {(log.feeling || log.bodyweight) && (
            <Row gap={16}>
              {log.feeling ? <T>{t(`tr.feeling.${log.feeling}` as TKey)}</T> : null}
              {log.bodyweight ? (
                <T muted>
                  {t('pr.bodyweight')}: {formatBodyweight(log.bodyweight, settings.unit)}
                </T>
              ) : null}
            </Row>
          )}
          {log.notes ? (
            <Card>
              <T v="label" muted>
                {t('tr.workoutNotes')}
              </T>
              <T style={{ fontStyle: 'italic' }}>„{log.notes}“</T>
            </Card>
          ) : null}
          {log.exercises.map((e) => (
            <Card key={e.id} style={{ gap: 8 }}>
              <T v="h3">{exerciseName(e.exerciseId, settings.lang, data?.training?.customExercises ?? [], e.customName)}</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {e.sets.map((s, i) => (
                  <View
                    key={i}
                    accessibilityLabel={
                      s.failed ? `${s.reps} × ${formatWeight(s.kg, settings.unit)}, ${t('tr.failed')}` : undefined
                    }
                    style={{
                      backgroundColor: colors.bg,
                      ...rounded(radius.sm),
                      paddingHorizontal: 12,
                      paddingVertical: 4,
                      borderWidth: 1,
                      borderColor: colors.outline,
                    }}
                  >
                    <T
                      v="small"
                      muted={s.failed}
                      style={{ fontWeight: '700', textDecorationLine: s.failed ? 'line-through' : 'none' }}
                    >
                      {s.reps} × {formatWeight(s.kg, settings.unit)}
                    </T>
                  </View>
                ))}
              </View>
              {e.note ? (
                <T v="small" muted style={{ fontStyle: 'italic' }}>
                  {e.note}
                </T>
              ) : null}
            </Card>
          ))}
          <LogFeedback athleteId={athlete} logId={log.id} />
        </ScrollView>
      )}
    </Screen>
  );
}
