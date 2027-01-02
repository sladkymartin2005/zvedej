import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { Banner, Button, Field, Header, Row, Screen, Segmented, T } from '../components/ui';
import { AgeNote } from '../components/AgeNote';
import { LEGAL_UPDATED } from '../data/legal';
import type { Country } from '../lib/types';
import { api } from '../lib/api';
import { CLOSED, PASSWORD_MIN } from '../lib/config';
import { isTooYoung, parseBirthDate } from '../lib/age';
import { confirm, notify } from '../lib/dialog';
import { useAuth } from '../providers/AuthProvider';
import { useSettings } from '../providers/SettingsProvider';
import { errorText } from '../lib/errors';
import { forgetDevice } from '../lib/push';
import { FONTS } from '../lib/theme';

/**
 * Jediná obrazovka pro toho, kdo kdysi začal bez registrace: založí si účet a tréninky, plány i maxima mu zůstanou.
 * Nového hosta už aplikace nepustí, bez účtu by nešlo hlídat věk.
 */
export default function AccountScreen() {
  const { t, colors, settings } = useSettings();
  const { refreshProfile } = useAuth();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [bDay, setBDay] = useState('');
  const [bMonth, setBMonth] = useState('');
  const [bYear, setBYear] = useState('');
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [country, setCountry] = useState<Country>(settings.lang === 'sk' ? 'SK' : 'CZ');

  // odkaz z e-mailu mohl otevřít v jiném prohlížeči nebo telefonu, tady se to pozná až po dotazu na server
  useEffect(() => {
    api.guestConfirmed().catch(() => {});
  }, []);

  const checkConfirmed = async () => {
    setBusy(true);
    try {
      if (!(await api.guestConfirmed())) notify(t('guest.notYet'));
    } catch (e) {
      notify(errorText(e, t));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!(await confirm(t('guest.deleteQ'), { ok: t('common.delete'), cancel: t('common.cancel'), destructive: true }))) return;
    try {
      await api.deleteAccount();
      await forgetDevice();
    } catch (e) {
      notify(errorText(e, t));
    }
  };

  const submit = async () => {
    const birthDate = parseBirthDate(bDay, bMonth, bYear);
    if (!firstName.trim() || !lastName.trim()) return notify(t('auth.nameRequired'));
    if (!birthDate) return notify(t('auth.birthInvalid'));
    if (isTooYoung(birthDate, country)) return notify(t('auth.underAge'));
    if (!email.includes('@')) return notify(t('auth.invalid', { n: PASSWORD_MIN }));
    if (!consent) return notify(t('auth.consentRequired'));
    setBusy(true);
    try {
      const r = await api.upgradeGuest({ email, firstName, lastName, birthDate, country, termsVersion: LEGAL_UPDATED });
      await refreshProfile();
      if (r.needsConfirmation) setSent(true);
    } catch (e) {
      notify(errorText(e, t));
    } finally {
      setBusy(false);
    }
  };

  const num = (value: string, set: (v: string) => void, ph: string, max: number, flex: number) => (
    <Field
      value={value}
      onChangeText={(v) => set(v.replace(/\D/g, '').slice(0, max))}
      placeholder={ph}
      keyboardType="number-pad"
      maxLength={max}
      style={{ flex }}
      inputStyle={{ textAlign: 'center' }}
    />
  );

  return (
    <Screen>
      <Header title={t(CLOSED ? 'app.name' : 'guest.createAccount')} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        {CLOSED ? (
          <View style={{ padding: 16, gap: 12 }}>
            <Banner icon="time-outline" text={t('guest.closed')} />
            <Button kind="ghost" title={t('guest.delete')} onPress={remove} />
          </View>
        ) : sent ? (
          <View style={{ padding: 28, gap: 16, alignItems: 'center' }}>
            <Ionicons name="mail-open-outline" size={56} color={colors.primaryText} />
            <T v="h2" style={{ textAlign: 'center' }}>
              {t('guest.checkEmailTitle')}
            </T>
            <T muted style={{ textAlign: 'center' }}>
              {t('guest.checkEmail', { email })}
            </T>
            <Button title={t('guest.confirmed')} onPress={checkConfirmed} loading={busy} style={{ alignSelf: 'stretch' }} />
            <Button kind="ghost" title={t('guest.otherEmail')} onPress={() => setSent(false)} />
          </View>
        ) : (
          <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
            <Banner icon="cloud-done-outline" text={t('guest.keepData')} />
            <Row gap={12}>
              <Field
                label={t('auth.firstName')}
                value={firstName}
                onChangeText={setFirstName}
                style={{ flex: 1 }}
                autoComplete="given-name"
              />
              <Field
                label={t('auth.lastName')}
                value={lastName}
                onChangeText={setLastName}
                style={{ flex: 1 }}
                autoComplete="family-name"
              />
            </Row>
            <View style={{ gap: 8 }}>
              <T v="label" muted>
                {t('auth.birthDate')}
              </T>
              <Row gap={12}>
                {num(bDay, setBDay, t('auth.dd'), 2, 1)}
                {num(bMonth, setBMonth, t('auth.mm'), 2, 1)}
                {num(bYear, setBYear, t('auth.yyyy'), 4, 1.6)}
              </Row>
              <AgeNote day={bDay} month={bMonth} year={bYear} country={country} />
            </View>
            <View style={{ gap: 8 }}>
              <T v="label" muted>
                {t('auth.country')}
              </T>
              <Segmented<Country>
                value={country}
                onChange={setCountry}
                options={[
                  { key: 'CZ', label: t('auth.countryCZ') },
                  { key: 'SK', label: t('auth.countrySK') },
                  { key: 'OTHER', label: t('auth.countryOther') },
                ]}
              />
            </View>
            <Field
              label={t('auth.email')}
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
            />
            <Pressable
              accessibilityRole="checkbox"
              aria-checked={consent}
              onPress={() => setConsent(!consent)}
              style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start', paddingVertical: 4 }}
            >
              <Ionicons
                name={consent ? 'checkbox' : 'square-outline'}
                size={24}
                color={consent ? colors.primaryText : colors.textMuted}
              />
              <T v="small" style={{ flex: 1, lineHeight: 20 }}>
                {t('auth.consentPre')}
                <T v="small" color={colors.primaryText} style={{ fontFamily: FONTS.bold }} onPress={() => router.push('/legal/terms')}>
                  {t('auth.consentTerms')}
                </T>
                {t('auth.consentMid')}
                <T
                  v="small"
                  color={colors.primaryText}
                  style={{ fontFamily: FONTS.bold }}
                  onPress={() => router.push('/legal/privacy')}
                >
                  {t('auth.consentPrivacy')}
                </T>
                {t('auth.consentAge')}
              </T>
            </Pressable>
            <Button icon="person-add-outline" title={t('guest.createAccount')} onPress={submit} loading={busy} />
            <T v="caption" muted style={{ textAlign: 'center' }}>
              {t('guest.passwordLater')}
            </T>
            <Button kind="ghost" small title={t('guest.delete')} onPress={remove} />
          </ScrollView>
        )}
      </KeyboardAvoidingView>
    </Screen>
  );
}
