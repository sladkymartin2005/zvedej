import { Captcha, captchaRequired } from '../components/Captcha';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { Banner, Button, Field, Row, Segmented, T } from '../components/ui';
import { api } from '../lib/api';
import { PASSWORD_MIN } from '../lib/config';
import { LANG_LABELS, type Lang } from '../lib/i18n';
import { radius, rounded } from '../lib/theme';
import { GlideView, type Track } from '../components/GlideView';
import { Glide } from '../lib/glide';
import { useBottomInset, useTopInset } from '../lib/insets';
import { useIsDesktop } from '../lib/layout';
import { isTooYoung, parseBirthDate } from '../lib/age';
import { pendingInvite } from '../lib/invite';
import { LEGAL_UPDATED } from '../data/legal';
import type { Country } from '../lib/types';
import { AgeNote } from '../components/AgeNote';
import { useSettings } from '../providers/SettingsProvider';
import { errorKey, errorText } from '../lib/errors';
import { HitArea } from '../components/HitArea';

export default function AuthScreen() {
  const { t, colors, settings, update } = useSettings();
  const desktop = useIsDesktop();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  // mobil: nejdřív vzdušná úvodní obrazovka (činka, nápis, tlačítka dole), formulář až po klepnutí
  const [showForm, setShowForm] = useState(false);
  const formOpen = desktop || showForm;
  const topInset = useTopInset();
  const bottomInset = useBottomInset();
  const isDark = settings.theme === 'dark';
  const { width: screenW } = useWindowDimensions();
  const [appear] = useState(() => new Glide(0, 0.005));
  useEffect(() => {
    appear.to(1, { response: 0.45 });
  }, [appear]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [bDay, setBDay] = useState('');
  const [bMonth, setBMonth] = useState('');
  const [bYear, setBYear] = useState('');
  const [consent, setConsent] = useState(false);
  const [guestBusy, setGuestBusy] = useState(false);
  const [country, setCountry] = useState<Country>(settings.lang === 'sk' ? 'SK' : 'CZ');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; error: boolean } | null>(null);
  // účet čeká na potvrzení e-mailu: odkaz jde poslat znovu
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [invited, setInvited] = useState(false);
  useEffect(() => {
    pendingInvite().then((id) => setInvited(!!id));
  }, []);

  const notify = (text: string) => setMsg({ text, error: true });
  const inform = (text: string) => setMsg({ text, error: false });
  // CAPTCHA (Cloudflare Turnstile): token platí na jeden pokus, po každém se widget obnoví
  const useCaptcha = captchaRequired && api.mode === 'supabase';
  const [captcha, setCaptcha] = useState<string | null>(null);
  const [captchaKey, setCaptchaKey] = useState(0);
  const renewCaptcha = () => {
    setCaptcha(null);
    setCaptchaKey((k) => k + 1);
  };
  const needCaptcha = () => {
    if (useCaptcha && !captcha) {
      notify(t('auth.captcha'));
      return true;
    }
    return false;
  };

  const submit = async () => {
    if (!email.includes('@') || password.length < (mode === 'login' ? 6 : PASSWORD_MIN))
      return notify(t('auth.invalid', { n: mode === 'login' ? 6 : PASSWORD_MIN }));
    // nejdřív formulář: ověření proti robotům platí na jeden pokus a na překlep by se zbytečně spotřebovalo
    const birthDate = parseBirthDate(bDay, bMonth, bYear);
    if (mode === 'register') {
      if (!firstName.trim() || !lastName.trim()) return notify(t('auth.nameRequired'));
      if (!birthDate) return notify(t('auth.birthInvalid'));
      if (isTooYoung(birthDate, country)) return notify(t('auth.underAge'));
      if (!consent) return notify(t('auth.consentRequired'));
    }
    if (needCaptcha()) return;
    setBusy(true);
    setMsg(null);
    try {
      if (mode === 'login') await api.signIn(email, password, captcha);
      else if (birthDate) {
        const r = await api.signUp({
          email,
          password,
          firstName,
          lastName,
          birthDate,
          termsAcceptedAt: new Date().toISOString(),
          country,
          termsVersion: LEGAL_UPDATED,
          captchaToken: captcha,
        });
        if (r.needsConfirmation) {
          inform(t('auth.checkEmail'));
          setUnconfirmed(true);
        }
      }
    } catch (e) {
      notify(errorText(e, t));
      if (errorKey(e) === 'err.emailNotConfirmed') setUnconfirmed(true);
    } finally {
      setBusy(false);
      if (useCaptcha) renewCaptcha();
    }
  };

  /** odešle e-mail (obnova hesla, potvrzení účtu) na adresu z formuláře */
  const sendLink = async (send: (email: string, captcha: string | null) => Promise<void>, done: string) => {
    if (!email.includes('@')) return notify(t('auth.emailFirst'));
    if (needCaptcha()) return;
    try {
      await send(email, captcha);
      inform(done);
    } catch (e) {
      notify(errorText(e, t));
    } finally {
      if (useCaptcha) renewCaptcha();
    }
  };

  const startGuest = async () => {
    if (needCaptcha()) return;
    setGuestBusy(true);
    try {
      await api.signInGuest(captcha);
    } catch (e) {
      notify(errorText(e, t));
    } finally {
      setGuestBusy(false);
      if (useCaptcha) renewCaptcha();
    }
  };

  const openForm = (m: 'login' | 'register') => {
    setMsg(null);
    setUnconfirmed(false);
    setMode(m);
    setShowForm(true);
  };

  const numField = (
    value: string,
    set: (v: string) => void,
    label: string,
    placeholder: string,
    max: number,
    flex: number,
    autoComplete: 'birthdate-day' | 'birthdate-month' | 'birthdate-year',
  ) => (
    <Field
      label={label}
      value={value}
      onChangeText={(v) => set(v.replace(/\D/g, '').slice(0, max))}
      placeholder={placeholder}
      keyboardType="number-pad"
      autoComplete={autoComplete}
      maxLength={max}
      style={{ flex }}
      inputStyle={{ textAlign: 'center' }}
    />
  );

  // nápis Zvedej (Kanit skloněný, modrá z vlajky);
  // obrázek generuje scripts/make-wordmark.mjs, v tmavém režimu bílá verze
  const wordmark = (width: number) => (
    <Image
      source={isDark ? WORDMARK_WHITE : WORDMARK}
      style={{ width, height: width / WORDMARK_RATIO }}
      resizeMode="contain"
      accessibilityRole="header"
      accessibilityLabel="Zvedej!"
    />
  );

  /** drobná patička: podmínky, soukromí a jazyk v jednom řádku */
  const footer = (
    <Row style={{ justifyContent: 'center', flexWrap: 'wrap', marginTop: 4, rowGap: 0 }} gap={12}>
      <T v="caption" muted style={styles.footLink} onPress={() => router.push('/legal/terms')}>
        {t('legal.terms')}
      </T>
      <T v="caption" muted style={styles.footLink} onPress={() => router.push('/legal/privacy')}>
        {t('legal.privacy')}
      </T>
      <Row gap={0}>
        {(Object.keys(LANG_LABELS) as Lang[]).map((l) => (
          <T
            key={l}
            v="caption"
            color={settings.lang === l ? colors.primaryText : undefined}
            muted={settings.lang !== l}
            style={[styles.footLink, { paddingHorizontal: 8 }, settings.lang === l && { fontWeight: '700' }]}
            onPress={() => update({ lang: l })}
          >
            {l.toUpperCase()}
          </T>
        ))}
      </Row>
    </Row>
  );

  // ---------- mobil: úvodní obrazovka ----------
  if (!formOpen) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <GlideView glide={appear} track={APPEAR} style={[styles.heroArea, { paddingTop: topInset + 16 }]}>
          <View style={{ alignItems: 'center', gap: 16 }}>
            {wordmark(Math.min(screenW - 56, 380))}
            <T muted style={{ textAlign: 'center', paddingHorizontal: 40, lineHeight: 22 }}>
              {t('auth.subtitle')}
            </T>
          </View>
        </GlideView>

        <View style={{ paddingHorizontal: 16, paddingBottom: Math.max(bottomInset, 8) + 28, gap: 12 }}>
          {useCaptcha && <Captcha key={captchaKey} onToken={setCaptcha} />}
          {invited && <Banner icon="people-outline" text={t('auth.invited')} />}
          {msg && <Banner {...msg} />}
          <Button
            title={t('guest.start')}
            loading={guestBusy}
            onPress={startGuest}
            style={{ minHeight: 56, ...rounded(radius.md), backgroundColor: colors.accent }}
          />
          <Button
            icon="mail-outline"
            title={t('auth.withEmail')}
            onPress={() => openForm('login')}
            style={{ minHeight: 56, ...rounded(radius.md), backgroundColor: colors.supportFill }}
          />
          <Button kind="ghost" small title={t('auth.toRegister')} onPress={() => openForm('register')} />
          <T v="caption" muted style={{ textAlign: 'center', paddingHorizontal: 12, fontSize: 12, lineHeight: 16 }}>
            {t('guest.startHint')}
          </T>
          {footer}
          {api.mode === 'demo' && (
            <Button kind="secondary" icon="flash-outline" title={t('auth.demo')} onPress={() => api.signInDemo?.()} />
          )}
        </View>
      </View>
    );
  }

  // ---------- formulář (mobil po klepnutí, počítač vždy) ----------
  return (
    // na počítači: vlevo světlá úvodní plocha s činkou a nápisem, vpravo formulář
    <View style={{ flex: 1, backgroundColor: colors.bg, flexDirection: desktop ? 'row' : 'column' }}>
      {desktop ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface }}>
          <View style={{ alignItems: 'center', gap: 20 }}>
            {wordmark(420)}
            <T muted style={{ textAlign: 'center', paddingHorizontal: 40 }}>
              {t('auth.subtitle')}
            </T>
          </View>
        </View>
      ) : (
        <View style={[styles.formHeader, { paddingTop: topInset + 8 }]}>
          <Pressable
            onPress={() => {
              setMsg(null);
              setShowForm(false);
              setMode('login');
            }}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={t('common.back')}
            style={styles.back}
          >
            <HitArea slop={12} />
            <Ionicons name="chevron-back" size={26} color={colors.text} />
          </Pressable>
          {wordmark(150)}
        </View>
      )}

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={desktop ? { width: 520, justifyContent: 'center' } : { flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={[{ padding: 16, gap: 12 }, desktop && { padding: 48, flexGrow: 1, justifyContent: 'center' }]}
          keyboardShouldPersistTaps="handled"
        >
          {useCaptcha && <Captcha key={captchaKey} onToken={setCaptcha} />}
          {invited && <Banner icon="people-outline" text={t('auth.invited')} />}
          {desktop && mode === 'login' && (
            <View style={{ gap: 8, marginBottom: 8 }}>
              <Button
                title={t('guest.start')}
                loading={guestBusy}
                onPress={startGuest}
                style={{ minHeight: 54, ...rounded(radius.md), backgroundColor: colors.accent }}
              />
              <T v="caption" muted style={{ textAlign: 'center' }}>
                {t('guest.startHint')}
              </T>
              <Row gap={12} style={{ marginTop: 12 }}>
                <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
                <T v="caption" muted>
                  {t('guest.orLogin')}
                </T>
                <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
              </Row>
            </View>
          )}
          <T v="h2">{mode === 'login' ? t('auth.login') : t('auth.register')}</T>
          {mode === 'register' && (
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
          )}
          {mode === 'register' && (
            <View style={{ gap: 8 }}>
              <T v="label" muted>
                {t('auth.birthDate')}
              </T>
              <Row gap={12}>
                {numField(bDay, setBDay, '', t('auth.dd'), 2, 1, 'birthdate-day')}
                {numField(bMonth, setBMonth, '', t('auth.mm'), 2, 1, 'birthdate-month')}
                {numField(bYear, setBYear, '', t('auth.yyyy'), 4, 1.6, 'birthdate-year')}
              </Row>
              <AgeNote day={bDay} month={bMonth} year={bYear} country={country} />
            </View>
          )}
          {mode === 'register' && (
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
          )}
          <Field
            label={t('auth.email')}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
          />
          <Field
            label={t('auth.password')}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            onSubmitEditing={submit}
          />
          {mode === 'register' && (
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
                <T v="small" color={colors.primaryText} style={{ fontWeight: '700' }} onPress={() => router.push('/legal/terms')}>
                  {t('auth.consentTerms')}
                </T>
                {t('auth.consentMid')}
                <T
                  v="small"
                  color={colors.primaryText}
                  style={{ fontWeight: '700' }}
                  onPress={() => router.push('/legal/privacy')}
                >
                  {t('auth.consentPrivacy')}
                </T>
                {t('auth.consentAge')}
              </T>
            </Pressable>
          )}
          {msg && <Banner {...msg} />}
          {unconfirmed && (
            <Button
              kind="secondary"
              icon="mail-outline"
              title={t('auth.resend')}
              onPress={() => sendLink(api.resendConfirmation, t('auth.resent'))}
            />
          )}
          <Button title={mode === 'login' ? t('auth.login') : t('auth.register')} onPress={submit} loading={busy} />
          <Button
            kind="ghost"
            title={mode === 'login' ? t('auth.toRegister') : t('auth.toLogin')}
            onPress={() => openForm(mode === 'login' ? 'register' : 'login')}
          />
          {mode === 'login' && api.mode === 'supabase' && (
            <Button
              kind="ghost"
              small
              title={t('auth.forgot')}
              onPress={() => sendLink(api.resetPassword, t('auth.resetSent'))}
            />
          )}
          {api.mode === 'demo' && (
            <>
              <Banner text={t('common.demo')} />
              <Button kind="secondary" icon="flash-outline" title={t('auth.demo')} onPress={() => api.signInDemo?.()} />
            </>
          )}
          {footer}
          <T v="caption" muted style={{ textAlign: 'center' }}>
            {t('app.by')}
          </T>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const WORDMARK = require('../../assets/images/wordmark.png');
const WORDMARK_WHITE = require('../../assets/images/wordmark-white.png');
/** poměr stran obrázku loga (šířka / výška) */
const WORDMARK_RATIO = 1433 / 381;

const APPEAR: Track = { input: [0, 1], opacity: [0, 1], translateY: [16, 0] };

const styles = StyleSheet.create({
  heroArea: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 12 },
  formHeader: { alignItems: 'center', paddingBottom: 12 },
  footLink: { paddingVertical: 12, fontWeight: '600', fontSize: 12, flexShrink: 0 },
  back: { position: 'absolute', left: 12, bottom: 22, padding: 4 },
});
