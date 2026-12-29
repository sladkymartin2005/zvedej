import { router, useFocusEffect } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { ConsentSheet } from '../components/coach/ConsentSheet';
import {
  Avatar,
  Banner,
  Button,
  Card,
  Empty,
  Header,
  IconButton,
  ListGroup,
  ListItem,
  LoadFailed,
  Loading,
  Row,
  Screen,
  T,
} from '../components/ui';
import { api } from '../lib/api';
import { confirm, toast } from '../lib/dialog';
import type { Profile } from '../lib/types';
import { useAuth } from '../providers/AuthProvider';
import { useSettings } from '../providers/SettingsProvider';
import { useTraining } from '../providers/TrainingProvider';
import { useAttempt, useRemote } from '../hooks/useRemote';

/** Svěřenec: moji trenéři, pozvánky a co trenér vidí. */
export default function CoachesScreen() {
  const { t } = useSettings();
  const { session } = useAuth();
  const training = useTraining();
  const { data: list, failed, reload: load } = useRemote(api.myCoaches);
  const attempt = useAttempt();
  const [consent, setConsent] = useState<Profile | null>(null);
  const me = session?.userId ?? '';

  useFocusEffect(load);

  const pending = (list ?? []).filter((c) => c.status === 'pending');
  const accepted = (list ?? []).filter((c) => c.status === 'accepted');

  return (
    <Screen>
      <Header
        left={<IconButton name="chevron-back" onPress={() => router.back()} label={t('common.back')} />}
        title={t('coach.myCoaches')}
      />
      {list === null ? (
        failed ? (
          <LoadFailed text={failed} onRetry={load} />
        ) : (
          <Loading like="group" />
        )
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 48 }}>
          {pending.map((c) => {
            const name = `${c.profile.firstName} ${c.profile.lastName}`.trim();
            return (
              <Card key={c.profile.id} style={{ gap: 12 }}>
                <Row gap={12}>
                  <Avatar uri={c.profile.avatarUrl} color={c.profile.avatarColor} name={name} size={44} />
                  <View style={{ flex: 1 }}>
                    <T v="h3">{name}</T>
                    <T v="small" muted>
                      {t('coach.invitesYou')}
                    </T>
                  </View>
                </Row>
                <Row>
                  <Button title={t('coach.showInvite')} style={{ flex: 1 }} onPress={() => setConsent(c.profile)} />
                  <Button
                    kind="secondary"
                    title={t('soc.decline')}
                    onPress={async () => {
                      await attempt(api.removeCoachLink(c.profile.id, me));
                      load();
                    }}
                  />
                </Row>
              </Card>
            );
          })}

          {accepted.length === 0 && pending.length === 0 ? <Empty icon="people-outline" text={t('coach.noCoaches')} /> : null}

          {accepted.map((c) => {
            const name = `${c.profile.firstName} ${c.profile.lastName}`.trim();
            return (
              <View key={c.profile.id} style={{ gap: 8 }}>
                <ListGroup>
                  <ListItem
                    left={<Avatar uri={c.profile.avatarUrl} color={c.profile.avatarColor} name={name} size={36} />}
                    title={name}
                    subtitle={t('coach.yourCoach')}
                    onPress={() => router.push(`/user/${c.profile.id}`)}
                  />
                  <ListItem
                    icon="scale-outline"
                    title={t('coach.shareBw')}
                    subtitle={t('coach.shareBwHint')}
                    toggle={c.shareBodyweight}
                    onToggle={async (v) => {
                      await attempt(api.setCoachShare(c.profile.id, v));
                      load();
                    }}
                  />
                  <ListItem
                    icon="person-remove-outline"
                    danger
                    title={t('coach.leave')}
                    onPress={async () => {
                      if (
                        !(await confirm(t('coach.leaveQ', { name }), {
                          ok: t('coach.leave'),
                          cancel: t('common.cancel'),
                          destructive: true,
                        }))
                      )
                        return;
                      if (await attempt(api.removeCoachLink(c.profile.id, me))) toast(t('coach.left'));
                      load();
                      training.syncCoachPlans();
                    }}
                  />
                </ListGroup>
              </View>
            );
          })}
          <Banner icon="shield-checkmark-outline" text={t('coach.privacyNote')} />
        </ScrollView>
      )}
      <ConsentSheet
        coach={consent}
        onClose={() => setConsent(null)}
        onDone={() => {
          setConsent(null);
          toast(t('coach.joined'));
          load();
          training.syncCoachPlans();
        }}
      />
    </Screen>
  );
}
