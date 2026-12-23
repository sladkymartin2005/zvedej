import React, { useState } from 'react';
import { View } from 'react-native';
import { api } from '../lib/api';
import { errorKey, errorText } from '../lib/errors';
import { forgetDevice } from '../lib/push';
import { useSettings } from '../providers/SettingsProvider';
import { Captcha, captchaRequired } from './Captcha';
import { Button, Field, Sheet, T } from './ui';

/** Smazání účtu až po zadání hesla: odemčený telefon v cizí ruce na to nestačí. Host heslo nemá, potvrzuje jen dialog. */
export function DeleteAccountSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t, colors } = useSettings();
  const useCaptcha = captchaRequired && api.mode === 'supabase';
  const [password, setPassword] = useState('');
  const [captcha, setCaptcha] = useState<string | null>(null);
  const [captchaKey, setCaptchaKey] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    setPassword('');
    setError(null);
    onClose();
  };
  const remove = async () => {
    setError(null);
    try {
      await api.deleteAccount(password, captcha);
      await forgetDevice();
    } catch (e) {
      setError(errorKey(e) === 'err.login' ? t('st.deleteWrongPassword') : errorText(e, t));
      // ověření proti robotům platí na jeden pokus
      setCaptcha(null);
      setCaptchaKey((k) => k + 1);
    }
  };

  return (
    <Sheet visible={visible} onClose={close} title={t('st.deleteAccount')}>
      <View style={{ gap: 14, paddingHorizontal: 16 }}>
        <T>{t('st.deleteAccountQ')}</T>
        <Field
          label={t('st.deletePassword')}
          hint={t('st.deletePasswordHint')}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="current-password"
        />
        {useCaptcha && <Captcha key={captchaKey} onToken={setCaptcha} />}
        {error && (
          <View accessibilityLiveRegion="polite">
            <T v="small" color={colors.danger}>
              {error}
            </T>
          </View>
        )}
        <Button
          kind="danger"
          title={t('st.deleteAccount')}
          disabled={!password || (useCaptcha && !captcha)}
          onPress={remove}
        />
      </View>
    </Sheet>
  );
}
