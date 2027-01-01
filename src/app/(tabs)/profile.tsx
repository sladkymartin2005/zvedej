import { router } from 'expo-router';
import React from 'react';
import { ProfileLoading, ProfileView } from '../../components/profile/ProfileView';
import { SocialButtons } from '../../components/SocialButtons';
import { Header, IconButton, Screen } from '../../components/ui';
import { useIsDesktop } from '../../lib/layout';
import { useAuth } from '../../providers/AuthProvider';
import { useSettings } from '../../providers/SettingsProvider';

export default function ProfileTab() {
  const { t } = useSettings();
  const desktop = useIsDesktop();
  const { profile, refreshProfile } = useAuth();
  return (
    <Screen wide>
      <Header
        // na počítači jsou zprávy a přátelé v navigaci vlevo
        left={desktop ? undefined : <SocialButtons />}
        plain
        // na telefonu je hned pod záhlavím velké jméno
        title={desktop ? t('tab.profile') : ''}
        right={
          <IconButton
            name="create-outline"
            label={t('pr.edit')}
            onPress={() => router.push('/profile-edit')}
            style={{ marginLeft: 'auto' }}
          />
        }
      />
      {profile ? <ProfileView profile={profile} own onRefresh={refreshProfile} /> : <ProfileLoading own />}
    </Screen>
  );
}
