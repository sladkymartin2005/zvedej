import React, { useState } from 'react';
import { View } from 'react-native';
import { useAttempt } from '../../hooks/useRemote';
import { api } from '../../lib/api';
import { toast } from '../../lib/dialog';
import { useAuth } from '../../providers/AuthProvider';
import { useSettings } from '../../providers/SettingsProvider';
import { QrCode } from '../coach/QrCode';
import { Banner, Button, Field, Sheet, T } from '../ui';
import { FONTS } from '../../lib/theme';

/**
 * Dvoufázové ověření správce (kód z aplikace typu Google Authenticator).
 * Jakmile je zapnuté, databáze pustí správcovské funkce jen po zadání kódu (is_admin vyžaduje aal2).
 */
export function AdminMfa() {
  const { t } = useSettings();
  const { profile, refreshProfile } = useAuth();
  const attempt = useAttempt();
  const [setup, setSetup] = useState<{ id: string; secret: string; uri: string } | null>(null);

  if (profile?.adminMfa === 'locked')
    return (
      <View style={{ padding: 16, gap: 12 }}>
        <T v="h3">{t('mfa.enterTitle')}</T>
        <T muted>{t('mfa.enterText')}</T>
        <CodeForm button={t('mfa.unlock')} onCode={(code) => attempt(api.mfaVerify(null, code))} onDone={refreshProfile} />
      </View>
    );
  if (!profile?.isAdmin || profile.adminMfa !== 'off') return null;
  return (
    <View style={{ paddingHorizontal: 16, paddingTop: 12, gap: 8 }}>
      <Banner icon="shield-half-outline" text={t('mfa.offText')} />
      <Button
        small
        kind="secondary"
        icon="key-outline"
        title={t('mfa.turnOn')}
        style={{ alignSelf: 'flex-start' }}
        onPress={() => attempt(api.mfaEnroll().then(setSetup))}
      />
      <Sheet visible={!!setup} onClose={() => setSetup(null)} title={t('mfa.turnOn')}>
        <View style={{ paddingHorizontal: 16, gap: 12 }}>
          <T muted>{t('mfa.setupText')}</T>
          {setup ? (
            <>
              <View style={{ alignSelf: 'center', padding: 8, backgroundColor: '#FFF' }}>
                <QrCode value={setup.uri} size={180} />
              </View>
              <T v="small" muted>
                {t('mfa.secret')}
              </T>
              <T selectable style={{ fontFamily: FONTS.bold }}>
                {setup.secret}
              </T>
              <CodeForm
                button={t('mfa.confirm')}
                onCode={(code) => attempt(api.mfaVerify(setup.id, code))}
                onDone={() => {
                  setSetup(null);
                  toast(t('mfa.done'));
                  refreshProfile();
                }}
              />
            </>
          ) : null}
        </View>
      </Sheet>
    </View>
  );
}

function CodeForm({
  button,
  onCode,
  onDone,
}: {
  button: string;
  onCode: (code: string) => Promise<boolean>;
  onDone: () => void;
}) {
  const { t } = useSettings();
  const [code, setCode] = useState('');
  const send = async () => {
    if (await onCode(code)) onDone();
    else setCode('');
  };
  return (
    <>
      <Field
        label={t('mfa.code')}
        value={code}
        onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))}
        keyboardType="number-pad"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        maxLength={7}
        onSubmitEditing={() => code.length === 6 && send()}
      />
      <Button title={button} disabled={code.length !== 6} onPress={send} />
    </>
  );
}
