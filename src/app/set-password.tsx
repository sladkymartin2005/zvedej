import { router } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView } from 'react-native';
import { Banner, Button, Field, Header, IconButton, Screen } from '../components/ui';
import { api } from '../lib/api';
import { PASSWORD_MIN } from '../lib/config';
import { notify, toast } from '../lib/dialog';
import { useAuth } from '../providers/AuthProvider';
import { useSettings } from '../providers/SettingsProvider';
import { errorText } from '../lib/errors';

/** Nové heslo: po odkazu „obnovit heslo“, nebo když si bývalý host potvrdil e-mail. */
export default function SetPasswordScreen() {
  const { t } = useSettings();
  const { session } = useAuth();
  // drží se po celou dobu, uložením hesla příznak zmizí
  const [recovery] = useState(!!session?.recovery);
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (busy) return;
    if (pw.length < PASSWORD_MIN) return notify(t('auth.passwordShort', { n: PASSWORD_MIN }));
    if (pw !== pw2) return notify(t('guest.passwordMismatch'));
    setBusy(true);
    try {
      await api.setPassword(pw);
      toast(t(recovery ? 'auth.passwordChanged' : 'guest.passwordSet'));
      if (router.canGoBack()) router.back();
      else router.replace('/');
    } catch (e) {
      notify(errorText(e, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Header
        left={
          <IconButton
            name="close"
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
            label={t('common.back')}
          />
        }
        title={t(recovery ? 'auth.newPassword' : 'guest.setPassword')}
      />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }} keyboardShouldPersistTaps="handled">
        <Banner icon="lock-closed-outline" text={t(recovery ? 'auth.newPasswordHint' : 'guest.setPasswordHint')} />
        <Field label={t('auth.password')} value={pw} onChangeText={setPw} secureTextEntry autoComplete="new-password" />
        <Field
          label={t('guest.passwordAgain')}
          value={pw2}
          onChangeText={setPw2}
          secureTextEntry
          autoComplete="new-password"
          onSubmitEditing={save}
        />
        <Button icon="checkmark" title={t('common.save')} onPress={save} loading={busy} />
      </ScrollView>
    </Screen>
  );
}
