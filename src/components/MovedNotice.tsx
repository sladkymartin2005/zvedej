import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import React, { useEffect } from 'react';
import { View } from 'react-native';
import { emailLink } from '../lib/emailLink';
import { MOVED_TO } from '../lib/config';
import { movedUrl, openedAt } from '../lib/moved';
import { radius, rounded } from '../lib/theme';
import { useAuth } from '../providers/AuthProvider';
import { useSettings } from '../providers/SettingsProvider';
import { Button, Row, T } from './ui';

let first = true;

/** Stará adresa: kdo tu není přihlášený, nemá co ztratit, a jde rovnou na stejnou stránku nové adresy. */
export function MovedGate() {
  const { session } = useAuth();
  const signedIn = !!session;
  useEffect(() => {
    if (!MOVED_TO) return;
    const from = first ? openedAt : null;
    first = false;
    // odkaz z e-mailu se musí dokončit tady, bez signálu by se nová adresa neotevřela
    if (signedIn || emailLink || !navigator.onLine) return;
    location.replace(from ? movedUrl(from, '/zvedej', MOVED_TO) : MOVED_TO);
  }, [signedIn]);
  return null;
}

/** Stará adresa: přihlášenému řekne, kde Zvedej najde teď. Host si nejdřív musí vytvořit účet, jinak by o tréninky přišel. */
export function MovedNotice() {
  const { session } = useAuth();
  const { t, colors } = useSettings();
  if (!MOVED_TO || !session) return null;
  const guest = session.isAnonymous;
  return (
    <View style={{ backgroundColor: colors.primarySoft, ...rounded(radius.md), padding: 12, gap: 12, marginBottom: 12 }}>
      <Row gap={12} style={{ alignItems: 'flex-start' }}>
        <Ionicons name="navigate-outline" size={22} color={colors.support} />
        <View style={{ flex: 1, gap: 4 }}>
          <T v="h3">{t('moved.title', { host: new URL(MOVED_TO).host })}</T>
          <T v="small">{t(guest ? 'moved.guest' : 'moved.text')}</T>
        </View>
      </Row>
      {guest ? (
        <Button small icon="person-add-outline" title={t('guest.createAccount')} onPress={() => router.push('/account')} />
      ) : (
        <Button small icon="open-outline" title={t('moved.open')} onPress={() => void window.open(MOVED_TO, '_blank', 'noopener')} />
      )}
    </View>
  );
}
