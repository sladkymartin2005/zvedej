import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect } from 'react';
import { ActivityText } from '../../components/ActivityText';
import { ProfileLoading, ProfileView } from '../../components/profile/ProfileView';
import { UserSafetyMenu } from '../../components/safety/UserSafetyMenu';
import { usePresence } from '../../hooks/usePresence';
import { useSession } from '../../hooks/useSession';
import { Empty, Header, IconButton, LoadFailed, Screen } from '../../components/ui';
import { api } from '../../lib/api';
import { useAuth } from '../../providers/AuthProvider';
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
  const { profile: mine } = useAuth();
  // cizí aktivitu server vydá jen u přátel, vlastní tu nemá smysl
  const seen = usePresence([id], id !== me && mine?.showActivity !== false)[id];

  return (
    <Screen wide>
      <Header
        left={<IconButton name="chevron-back" onPress={() => router.back()} label={t('common.back')} />}
        title={profile ? `${profile.firstName} ${profile.lastName}` : ''}
        sub={profile ? <ActivityText seen={seen} tight /> : undefined}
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
