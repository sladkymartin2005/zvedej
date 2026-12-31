import { router } from 'expo-router';
import React from 'react';
import { PROFILE_FILL, ProfileLoading, ProfileView } from '../../components/profile/ProfileView';
import { SocialButtons } from '../../components/SocialButtons';
import { Header, IconButton, Screen } from '../../components/ui';
import { useStatusBarTint } from '../../hooks/useStatusBarTint';
import { useIsDesktop } from '../../lib/layout';
import { FLAG } from '../../lib/theme';
import { useAuth } from '../../providers/AuthProvider';
import { useSettings } from '../../providers/SettingsProvider';

export default function ProfileTab() {
  const { t } = useSettings();
  const desktop = useIsDesktop();
  const { profile, refreshProfile } = useAuth();
  const fill = desktop ? undefined : PROFILE_FILL;
  useStatusBarTint(fill);
  return (
    <Screen wide style={fill && { backgroundColor: fill }}>
      <Header
        // na počítači jsou zprávy a přátelé v navigaci vlevo
        left={desktop ? undefined : <SocialButtons fill={fill} />}
        fill={fill}
        // na telefonu je hned pod záhlavím velké jméno
        title={desktop ? t('tab.profile') : ''}
        right={
          <IconButton
            name="create-outline"
            color={fill && FLAG.white}
            label={t('pr.edit')}
            onPress={() => router.push('/profile-edit')}
            style={{ marginLeft: 'auto' }}
          />
        }
      />
      {profile ? <ProfileView profile={profile} own onRefresh={refreshProfile} /> : <ProfileLoading />}
    </Screen>
  );
}
