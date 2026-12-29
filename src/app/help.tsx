import { router } from 'expo-router';
import React, { useState } from 'react';
import { Platform, ScrollView, View } from 'react-native';
import { Button, Header, IconButton, ListGroup, ListItem, Screen, SearchBar, T } from '../components/ui';
import { helpFor } from '../data/help';
import { FONTS } from '../lib/theme';
import { startTour } from '../lib/tour';
import { useSettings } from '../providers/SettingsProvider';

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Nastavení → Návod: kompletní návod k ovládání aplikace + spuštění prohlídky. */
export default function HelpScreen() {
  const { t, settings } = useSettings();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const nq = norm(q.trim());
  const sections = helpFor(settings.lang)
    .map((s) => ({
      ...s,
      items: s.items.filter(
        (i) => !(i.nativeOnly && Platform.OS === 'web') && (!nq || norm(`${s.title} ${i.q} ${i.a}`).includes(nq)),
      ),
    }))
    .filter((s) => s.items.length > 0);

  return (
    <Screen>
      <Header
        left={<IconButton name="chevron-back" onPress={() => router.back()} label={t('common.back')} />}
        title={t('help.title')}
      />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <SearchBar value={q} onChangeText={setQ} placeholder={t('help.search')} />
        {!nq && (
          <ListGroup>
            <ListItem
              icon="play-outline"
              title={t('help.tourTitle')}
              subtitle={t('help.tourText')}
              onPress={() => {
                router.back();
                setTimeout(() => startTour(1), 400);
              }}
            />
          </ListGroup>
        )}
        {sections.length > 0 && (
          <ListGroup>
            {sections.map((s) => {
              const isOpen = !!nq || open === s.id;
              return (
                <View key={s.id}>
                  <ListItem title={s.title} expanded={isOpen} onPress={() => setOpen(isOpen ? null : s.id)} />
                  {isOpen && (
                    <View style={{ paddingHorizontal: 16, paddingBottom: 16, gap: 12 }}>
                      {s.items.map((i) => (
                        <View key={i.q} style={{ gap: 4 }}>
                          <T style={{ fontFamily: FONTS.bold }}>{i.q}</T>
                          <T v="small" muted style={{ lineHeight: 20 }}>
                            {i.a}
                          </T>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              );
            })}
          </ListGroup>
        )}
        {sections.length === 0 && (
          <T muted style={{ textAlign: 'center', padding: 16 }}>
            {t('help.noResults')}
          </T>
        )}
        {!nq && <Button kind="ghost" small title={t('help.welcomeAgain')} onPress={() => router.push('/welcome')} />}
      </ScrollView>
    </Screen>
  );
}
