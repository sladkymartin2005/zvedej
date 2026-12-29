import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { radius } from '../../lib/theme';
import { ConsentSheet } from '../../components/coach/ConsentSheet';
import { Avatar, Button, Empty, Header, IconButton, LoadFailed, Screen, Skeleton, SkeletonGroup, T } from '../../components/ui';
import { api } from '../../lib/api';
import { toast } from '../../lib/dialog';
import { useAuth } from '../../providers/AuthProvider';
import { useSettings } from '../../providers/SettingsProvider';
import { useTraining } from '../../providers/TrainingProvider';
import { useRemote } from '../../hooks/useRemote';

/** Připojení k trenérovi odkazem nebo QR kódem. */
export default function JoinCoachScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useSettings();
  const { session } = useAuth();
  const training = useTraining();
  const { data, failed, reload } = useRemote(useCallback(async () => ({ coach: await api.getCoach(id) }), [id]));
  const coach = data?.coach;
  const [open, setOpen] = useState(false);

  useEffect(reload, [reload]);

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const name = coach ? `${coach.firstName} ${coach.lastName}`.trim() : '';

  return (
    <Screen>
      <Header left={<IconButton name="chevron-back" onPress={leave} label={t('common.back')} />} title={t('coach.joinTitle')} />
      {!data ? (
        failed ? (
          <LoadFailed text={failed} onRetry={reload} />
        ) : (
          <SkeletonGroup>
            <View style={{ padding: 24, gap: 16, alignItems: 'center' }}>
              <Skeleton width={88} height={88} r={44} />
              <Skeleton width="55%" height={27} />
              <Skeleton width="85%" height={36} />
              <Skeleton height={48} r={radius.md} />
            </View>
          </SkeletonGroup>
        )
      ) : !coach || coach.id === session?.userId ? (
        <Empty icon="alert-circle-outline" text={t('coach.badLink')} />
      ) : (
        <View style={{ padding: 24, gap: 16, alignItems: 'center' }}>
          <Avatar uri={coach.avatarUrl} color={coach.avatarColor} name={name} size={88} ring />
          <T v="h2" style={{ textAlign: 'center' }}>
            {name}
          </T>
          <T muted style={{ textAlign: 'center' }}>
            {t('coach.joinHint')}
          </T>
          <Button icon="people" title={t('coach.joinBtn')} onPress={() => setOpen(true)} style={{ alignSelf: 'stretch' }} />
        </View>
      )}
      <ConsentSheet
        coach={open ? (coach ?? null) : null}
        onClose={() => setOpen(false)}
        onDone={() => {
          setOpen(false);
          toast(t('coach.joined'));
          training.syncCoachPlans();
          router.replace('/coaches');
        }}
      />
    </Screen>
  );
}
