import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ScrollView, useWindowDimensions } from 'react-native';
import { formatTonnage } from '../../components/training/format';
import { offerMaxes } from '../../components/training/maxToast';
import { WorkoutEditor } from '../../components/training/WorkoutEditor';
import { LogFeedback } from '../../components/coach/LogFeedback';
import { api } from '../../lib/api';
import { useAuth } from '../../providers/AuthProvider';
import { Gone } from '../../components/Gone';
import { LogDetails } from '../../components/training/LogDetails';
import { Button, Card, Field, Header, IconButton, Row, Screen, Stat, useNarrow } from '../../components/ui';
import { useUnsavedGuard } from '../../hooks/useUnsavedGuard';
import { dayTitle, todayISO } from '../../lib/date';
import { confirm, undoToast } from '../../lib/dialog';
import { pluralWord } from '../../lib/i18n';
import { formatNumber } from '../../lib/units';
import { uid } from '../../lib/id';
import { logRecords, logSetCount, logTonnage, withResult } from '../../lib/training';
import { ShareSheet } from '../../components/share/ShareSheet';
import type { WorkoutLog } from '../../lib/types';
import { useSettings } from '../../providers/SettingsProvider';
import { useTraining } from '../../providers/TrainingProvider';

export default function LogScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useSettings();
  const { data } = useTraining();
  const found = data.logs.find((l) => l.id === id);
  // otevřený trénink zůstane na obrazovce i při odjezdu po smazání
  const [opened, setOpened] = useState(found);
  if (found && !opened) setOpened(found);
  return opened ? <LogDetail key={opened.id} orig={opened} /> : <Gone icon="barbell-outline" text={t('log.gone')} />;
}

function LogDetail({ orig }: { orig: WorkoutLog }) {
  const { t, settings, locale } = useSettings();
  const training = useTraining();
  const { width } = useWindowDimensions();
  const narrow = useNarrow();
  const [log, setLog] = useState<WorkoutLog>(orig);
  const allowLeave = useUnsavedGuard(JSON.stringify(log) !== JSON.stringify(orig));
  const [sharing, setSharing] = useState(false);
  const { session } = useAuth();
  // komentáře a videa ukážeme, když má svěřenec trenéra
  const [hasCoach, setHasCoach] = useState(false);
  useEffect(() => {
    api
      .myCoaches()
      .then((l) => setHasCoach(l.some((c) => c.status === 'accepted')))
      .catch(() => {});
  }, []);

  const repeat = async () => {
    if (
      training.active &&
      !(await confirm(t('tr.replaceActiveQ'), { ok: t('tr.replaceActive'), cancel: t('tr.keepActive'), destructive: true }))
    )
      return router.push('/workout');
    training.startWorkout({
      date: todayISO(),
      planId: log.planId,
      dayId: log.dayId,
      title: log.title,
      exercises: log.exercises.map((e) => ({ ...e, id: uid('le'), sets: e.sets.map((s) => withResult(s, null)) })),
    });
    router.replace('/workout');
  };

  return (
    <Screen>
      <Header
        left={<IconButton name="chevron-back" onPress={() => router.back()} label={t('common.back')} />}
        title={dayTitle(log.date, locale, width < 360)}
        right={
          <Button
            small
            title={t('common.save')}
            onPress={() => {
              training.saveLog({ ...log, title: log.title.trim() || orig.title });
              offerMaxes({
                data: training.data,
                log,
                before: orig,
                lang: settings.lang,
                unit: settings.unit,
                t,
                setMax: training.setMax,
              });
              allowLeave();
              router.back();
            }}
          />
        }
      />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Field
          value={log.title}
          onChangeText={(title) => setLog({ ...log, title })}
          placeholder={t('log.title')}
          accessibilityLabel={t('log.title')}
        />
        <Card style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
          <Stat value={logSetCount(log)} label={pluralWord(settings.lang, 'set', logSetCount(log))} />
          <Stat value={formatTonnage(logTonnage(log), settings.unit)} label={t('log.weekTonnage')} />
          {log.durationMin ? <Stat value={log.durationMin} label={pluralWord(settings.lang, 'minute', log.durationMin)} /> : null}
          {log.rpe ? <Stat value={formatNumber(log.rpe)} label="RPE" /> : null}
        </Card>
        <WorkoutEditor exercises={log.exercises} onChange={(exercises) => setLog({ ...log, exercises })} />
        <LogDetails log={log} onChange={(p) => setLog({ ...log, ...p })} />
        <Field
          label={t('tr.workoutNotes')}
          value={log.notes ?? ''}
          onChangeText={(notes) => setLog({ ...log, notes })}
          multiline
        />
        {hasCoach && session ? <LogFeedback athleteId={session.userId} logId={log.id} /> : null}
        <Row style={{ flexWrap: 'wrap' }}>
          <Button
            kind="secondary"
            icon="share-outline"
            title={t('share.shareLog')}
            style={narrow ? { flexGrow: 1 } : { flex: 1 }}
            onPress={() => setSharing(true)}
          />
          <Button
            kind="secondary"
            icon="repeat-outline"
            title={t('tr.repeatLast')}
            style={narrow ? { flexGrow: 1 } : { flex: 1 }}
            onPress={repeat}
          />
        </Row>
        <Button
          kind="ghost"
          icon="trash-outline"
          title={t('common.delete')}
          onPress={() => {
            allowLeave();
            const undo = training.removeWithUndo('log', log.id);
            router.back();
            undoToast(t('undo.log'), t('common.undo'), undo);
          }}
        />
      </ScrollView>
      <ShareSheet
        visible={sharing}
        onClose={() => setSharing(false)}
        log={log}
        records={logRecords(training.data, log)}
        customExercises={training.data.customExercises}
      />
    </Screen>
  );
}
