import React, { useState } from 'react';
import { View } from 'react-native';
import { api } from '../lib/api';
import { PASSWORD_MIN } from '../lib/config';
import { toast } from '../lib/dialog';
import { errorKey, errorText } from '../lib/errors';
import type { TKey } from '../lib/i18n';
import { forgetDevice } from '../lib/push';
import { useSettings } from '../providers/SettingsProvider';
import { Captcha, captchaRequired } from './Captcha';
import { Banner, Button, Field, Sheet, T } from './ui';

/** Změny účtu až po zadání hesla: odemčený telefon v cizí ruce na ně nestačí. */
export type AccountSheet = 'password' | 'email' | 'delete';

export function AccountSheets({ open, onClose }: { open: AccountSheet | null; onClose: () => void }) {
  return (
    <>
      <ChangePasswordSheet visible={open === 'password'} onClose={onClose} />
      <ChangeEmailSheet visible={open === 'email'} onClose={onClose} />
      <DeleteAccountSheet visible={open === 'delete'} onClose={onClose} />
    </>
  );
}

type SheetProps = { visible: boolean; onClose: () => void };

/** Společná část: současné heslo, ověření proti robotům a chyba. */
function useCheckedPassword(wrong: TKey) {
  const { t } = useSettings();
  const useCaptcha = captchaRequired && api.mode === 'supabase';
  const [password, setPassword] = useState('');
  const [captcha, setCaptcha] = useState<string | null>(null);
  const [captchaKey, setCaptchaKey] = useState(0);
  const [error, setError] = useState<string | null>(null);

  return {
    ready: !!password && (!useCaptcha || !!captcha),
    setError,
    clear: () => {
      setPassword('');
      setError(null);
    },
    run: async (action: (password: string, captcha: string | null) => Promise<void>) => {
      setError(null);
      try {
        await action(password, captcha);
        return true;
      } catch (e) {
        setError(errorKey(e) === 'err.login' ? t(wrong) : errorText(e, t));
        return false;
      } finally {
        // ověření proti robotům platí na jeden pokus
        setCaptcha(null);
        setCaptchaKey((k) => k + 1);
      }
    },
    field: (label: TKey) => (
      <Field
        label={t(label)}
        hint={t('st.deletePasswordHint')}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="current-password"
      />
    ),
    foot: (
      <>
        {useCaptcha && <Captcha key={captchaKey} onToken={setCaptcha} />}
        {error && <Banner error text={error} />}
      </>
    ),
  };
}

function ChangePasswordSheet({ visible, onClose }: SheetProps) {
  const { t } = useSettings();
  const check = useCheckedPassword('st.wrongPassword');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');

  const close = () => {
    check.clear();
    setNext('');
    setAgain('');
    onClose();
  };
  const save = async () => {
    if (next.length < PASSWORD_MIN) return check.setError(t('auth.passwordShort', { n: PASSWORD_MIN }));
    if (next !== again) return check.setError(t('guest.passwordMismatch'));
    if (await check.run((password, captcha) => api.changePassword(password, next, captcha))) {
      close();
      toast(t('auth.passwordChanged'));
    }
  };

  return (
    <Sheet visible={visible} onClose={close} title={t('st.changePassword')}>
      <View style={{ gap: 16, paddingHorizontal: 16 }}>
        {check.field('st.currentPassword')}
        <Field
          label={t('auth.newPassword')}
          hint={t('auth.newPasswordHint')}
          value={next}
          onChangeText={setNext}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="new-password"
        />
        <Field
          label={t('guest.passwordAgain')}
          value={again}
          onChangeText={setAgain}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="new-password"
        />
        {check.foot}
        <Button title={t('common.save')} disabled={!check.ready || !next || !again} onPress={save} />
      </View>
    </Sheet>
  );
}

function ChangeEmailSheet({ visible, onClose }: SheetProps) {
  const { t } = useSettings();
  const check = useCheckedPassword('st.wrongPassword');
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);

  const close = () => {
    check.clear();
    setEmail('');
    setSentTo(null);
    onClose();
  };
  const send = async () => {
    if (!email.includes('@')) return check.setError(t('err.email'));
    if (await check.run((password, captcha) => api.changeEmail(password, email, captcha))) {
      check.clear();
      setSentTo(email.trim());
    }
  };

  return (
    <Sheet visible={visible} onClose={close} title={t('st.changeEmail')}>
      <View style={{ gap: 16, paddingHorizontal: 16 }}>
        {sentTo ? (
          <>
            <T>{t('st.emailLinkSent', { email: sentTo })}</T>
            <Button title={t('common.done')} onPress={close} />
          </>
        ) : (
          <>
            <Field
              label={t('st.newEmail')}
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
            />
            {check.field('st.currentPassword')}
            {check.foot}
            <Button title={t('st.sendLink')} disabled={!check.ready || !email.trim()} onPress={send} />
          </>
        )}
      </View>
    </Sheet>
  );
}

function DeleteAccountSheet({ visible, onClose }: SheetProps) {
  const { t } = useSettings();
  const check = useCheckedPassword('st.deleteWrongPassword');
  const close = () => {
    check.clear();
    onClose();
  };
  return (
    <Sheet visible={visible} onClose={close} title={t('st.deleteAccount')}>
      <View style={{ gap: 16, paddingHorizontal: 16 }}>
        <T>{t('st.deleteAccountQ')}</T>
        {check.field('st.deletePassword')}
        {check.foot}
        <Button
          kind="danger"
          title={t('st.deleteAccount')}
          disabled={!check.ready}
          onPress={() =>
            check.run(async (password, captcha) => {
              await api.deleteAccount(password, captcha);
              await forgetDevice();
            })
          }
        />
      </View>
    </Sheet>
  );
}
