import Ionicons from '@expo/vector-icons/Ionicons';
import type { ErrorBoundaryProps } from 'expo-router';
import Constants from 'expo-constants';
import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '../lib/api';
import { HAS_BACKEND } from '../lib/config';
import { currentLang } from '../lib/currentLang';
import { errorReport } from '../lib/errorReport';
import { translate, type TKey } from '../lib/i18n';
import { radius, rounded } from '../lib/theme';

/**
 * Obrazovka při neočekávané chybě (místo prázdné stránky). Nesmí záviset na providerech
 * (mohly spadnout i ony), proto má vlastní styly a jazyk si bere mimo ně.
 */
export function ErrorScreen({ error, retry }: ErrorBoundaryProps) {
  const [sent, setSent] = useState<'no' | 'busy' | 'yes' | 'failed'>('no');
  // adresu si pamatujeme hned: po pádu ji router přepíše na úvodní
  const [path] = useState(() => (Platform.OS === 'web' && typeof location !== 'undefined' ? location.pathname : ''));
  const t = (key: TKey) => translate(currentLang(), key);
  // posílá se jen po klepnutí a bez údaje, kdo to byl
  const report = () => {
    setSent('busy');
    api
      .reportError(errorReport(error, path, Platform.OS, Constants.expoConfig?.version ?? ''))
      .then(() => setSent('yes'))
      .catch(() => setSent('failed'));
  };
  return (
    <View style={styles.wrap}>
      <Ionicons name="barbell-outline" size={44} color="#A50F15" style={styles.icon} />
      <Text style={styles.title}>{t('common.error')}</Text>
      <Text style={styles.text}>{t('crash.text')}</Text>
      <Pressable accessibilityRole="button" onPress={retry} style={styles.btn}>
        <Text style={styles.btnText}>{t('common.retry')}</Text>
      </Pressable>
      {!HAS_BACKEND ? null : sent === 'yes' ? (
        <Text style={styles.sub}>{t('crash.reported')}</Text>
      ) : (
        <Pressable accessibilityRole="button" onPress={report} disabled={sent === 'busy'} style={styles.link}>
          <Text style={styles.linkText}>{t('crash.report')}</Text>
        </Pressable>
      )}
      {sent === 'failed' ? <Text style={styles.sub}>{t('crash.reportFailed')}</Text> : null}
      <Text style={styles.detail} numberOfLines={3}>
        {error?.message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 10, backgroundColor: '#FFFFFF' },
  icon: { marginBottom: 4 },
  title: { fontSize: 24, fontWeight: '800', color: '#0B1B33', textAlign: 'center' },
  text: { fontSize: 16, color: '#0B1B33', textAlign: 'center', lineHeight: 22 },
  sub: { fontSize: 13, color: '#5B6B84', textAlign: 'center' },
  btn: { marginTop: 10, backgroundColor: '#A50F15', ...rounded(radius.md), paddingHorizontal: 28, paddingVertical: 14 },
  btnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  link: { padding: 10 },
  linkText: { color: '#A50F15', fontWeight: '700' },
  detail: { marginTop: 12, fontSize: 12, color: '#51617E', textAlign: 'center' },
});
