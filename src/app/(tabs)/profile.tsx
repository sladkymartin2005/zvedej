import { router } from 'expo-router';
import React from 'react';
import { ProfileView } from '../../components/profile/ProfileView';
import { SocialButtons } from '../../components/SocialButtons';
import { Header, IconButton, Loading, Screen } from '../../components/ui';
import { useAuth } from '../../providers/AuthProvider';
import { useSettings } from '../../providers/SettingsProvider';

export default function ProfileTab() {
  const { t } = useSettings();
  const { profile, refreshProfile } = useAuth();
  return (
    <Screen>
      <Header
        left={<SocialButtons />}
        title={t('tab.profile')}
        right={
          <IconButton
            name="create-outline"
            label={t('pr.edit')}
            onPress={() => router.push('/profile-edit')}
            style={{ marginLeft: 'auto' }}
          />
        }
      />
      {profile ? <ProfileView profile={profile} own onRefresh={refreshProfile} /> : <Loading />}
    </Screen>
  );
}
