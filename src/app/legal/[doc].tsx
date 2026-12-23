import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { Platform, ScrollView, View } from 'react-native';
import { Banner, Button, Header, IconButton, Screen, T } from '../../components/ui';
import { LEGAL_UPDATED, OPERATOR, legalDoc, type LegalDoc } from '../../data/legal';
import { useSettings } from '../../providers/SettingsProvider';

/** Zásady ochrany osobních údajů / Podmínky použití (dostupné i bez přihlášení). */
export default function LegalScreen() {
  const { doc } = useLocalSearchParams<{ doc: string }>();
  const { t, settings, locale } = useSettings();
  const kind: LegalDoc = doc === 'terms' ? 'terms' : doc === 'contact' ? 'contact' : 'privacy';
  const title = kind === 'terms' ? t('legal.terms') : kind === 'contact' ? t('legal.contact') : t('legal.privacy');
  const sections = legalDoc(kind, settings.lang);
  const draft = OPERATOR.name.startsWith('[');
  const updated = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' }).format(
    new Date(LEGAL_UPDATED),
  );

  return (
    <Screen>
      <Header
        left={
          <IconButton
            name="chevron-back"
            label={t('common.back')}
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          />
        }
        title={title}
      />
      <ScrollView
        // dlouhý text bez tlačítek: bez výběru by ho klávesnice neuměla posouvat
        {...(Platform.OS === 'web' ? { tabIndex: 0 as const } : {})}
        contentContainerStyle={{ padding: 20, gap: 18, maxWidth: 760, width: '100%', alignSelf: 'center' }}
      >
        <T v="h2">{title}</T>
        <T v="small" muted>
          {t('legal.updated')} {updated}
        </T>
        {draft && <Banner icon="construct-outline" text={t('legal.draft')} />}
        {sections.map((s) => (
          <View key={s.h} style={{ gap: 8 }}>
            <T v="h3">{s.h}</T>
            {s.p.map((p, i) => (
              <T key={i} style={{ lineHeight: 22 }} selectable>
                {p}
              </T>
            ))}
          </View>
        ))}
        {kind !== 'privacy' && (
          <Button
            kind="secondary"
            icon="flag-outline"
            title={t('dsa.open')}
            onPress={() => router.push('/report-content')}
            style={{ alignSelf: 'flex-start' }}
          />
        )}
        <View style={{ height: 24 }} />
      </ScrollView>
    </Screen>
  );
}
