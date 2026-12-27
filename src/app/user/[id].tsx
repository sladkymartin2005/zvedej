import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect } from 'react';
import { ProfileLoading, ProfileView } from '../../components/profile/ProfileView';
import { UserSafetyMenu } from '../../components/safety/UserSafetyMenu';
import { useSession } from '../../hooks/useSession';
import { Empty, Header, IconButton, LoadFailed, Screen } from '../../components/ui';
import { api } from '../../lib/api';
import { useSettings } from '../../providers/SettingsProvider';
import { useRemote } from '../../hooks/useRemote';

export default function UserScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useSettings();
  const me = useSession();
  // { profile: null } = účet neexistuje nebo ho nesmím vidět
  const { data, failed, reload } = useRemote(useCallback(async () => ({ profile: await api.getProfile(id) }), [id]));
  useEffect(reload, [reload]);
  const profile = data?.profile;

  return (
    <Screen wide>
      <Header
        left={<IconButton name="chevron-back" onPress={() => router.back()} label={t('common.back')} />}
        title={profile ? `${profile.firstName} ${profile.lastName}` : ''}
        right={
          profile && profile.id !== me ? (
            <UserSafetyMenu userId={profile.id} name={`${profile.firstName} ${profile.lastName}`.trim()} />
          ) : undefined
        }
      />
      {!data ? (
        failed ? (
          <LoadFailed text={failed} onRetry={reload} />
        ) : (
          <ProfileLoading />
        )
      ) : profile ? (
        <ProfileView profile={profile} own={false} />
      ) : (
        <Empty icon="person-outline" text={t('soc.profileGone')} />
      )}
    </Screen>
  );
}
