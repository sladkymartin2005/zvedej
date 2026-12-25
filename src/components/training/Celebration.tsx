import React, { useEffect, useState } from 'react';
import { Animated, Modal, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBottomInset } from '../../lib/insets';
import { pluralWord } from '../../lib/i18n';
import { FLAG, lightPalette, radius, rounded } from '../../lib/theme';
import { spring, useReducedMotion } from '../../lib/motion';
import { useSettings } from '../../providers/SettingsProvider';
import { Button } from '../ui';
import { ShareSheet } from '../share/ShareSheet';
import { POSTER, WorkoutPoster } from '../share/WorkoutPoster';
import type { WorkoutLog } from '../../lib/types';

/** Shrnutí po dokončení tréninku: stejný plakát, jaký jde sdílet. Bílý i v tmavém režimu. */
export function Celebration({
  log,
  onClose,
  guest,
  onSaveAccount,
}: {
  log: WorkoutLog;
  onClose: () => void;
  /** host bez účtu – nabídne uložení tréninků do účtu */
  guest?: boolean;
  onSaveAccount?: () => void;
}) {
  const bottomInset = useBottomInset();
  const { t, settings } = useSettings();
  const insets = useSafeAreaInsets();
  const [rise] = useState(() => new Animated.Value(0));
  const [sharing, setSharing] = useState(false);
  /** místo nad tlačítky; plakát se do něj vejde celý */
  const [area, setArea] = useState<{ width: number; height: number } | null>(null);
  const reduce = useReducedMotion();
  const ready = !!area;
  useEffect(() => {
    if (ready) spring(rise, 1, { response: 0.5, damping: 0.85 }).start();
  }, [ready, rise]);
  const offerAccount = guest && onSaveAccount;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: FLAG.white }]} />
      <View style={[styles.wrap, { paddingTop: insets.top, paddingBottom: bottomInset + 16 }]}>
        <View style={styles.area} onLayout={(e) => setArea(e.nativeEvent.layout)}>
          {area ? (
            <WorkoutPoster
              width={Math.min(area.width, (area.height * POSTER.width) / POSTER.height)}
              log={log}
              unit={settings.unit}
              rise={reduce ? undefined : rise}
              labels={{
                workoutDone: t('cel.title'),
                success: t('cel.success'),
                tonnage: t('tr.tonnage').toLowerCase(),
                minutes: pluralWord(settings.lang, 'minute', log.durationMin ?? 0),
              }}
            />
          ) : null}
        </View>
        {offerAccount ? (
          <View style={styles.guest}>
            <Text style={styles.guestText}>{t('guest.saveText')}</Text>
            <Button title={t('guest.createAccount')} onPress={onSaveAccount} style={[styles.button, styles.main]} />
          </View>
        ) : null}
        <View style={styles.buttons}>
          <Button
            title={t('cel.continue')}
            onPress={onClose}
            style={[styles.button, styles.half, styles.soft]}
            textColor={FLAG.blue}
          />
          <Button
            title={t('share.title')}
            icon="share-outline"
            onPress={() => setSharing(true)}
            // hostovi je hlavní uložit si trénink do účtu, jinak sdílet
            style={[styles.button, styles.half, offerAccount ? styles.soft : styles.main]}
            textColor={offerAccount ? FLAG.blue : FLAG.white}
          />
        </View>
      </View>
      <ShareSheet visible={sharing} onClose={() => setSharing(false)} log={log} records={[]} />
    </Modal>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, gap: 12, width: '100%', maxWidth: 520, alignSelf: 'center' },
  area: { flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  buttons: { flexDirection: 'row', gap: 10, paddingHorizontal: 20 },
  button: { minHeight: 54, ...rounded(radius.md) },
  half: { flex: 1 },
  main: { backgroundColor: FLAG.blue },
  soft: { backgroundColor: lightPalette.primarySoft },
  guest: { gap: 10, paddingHorizontal: 20 },
  guestText: { color: lightPalette.textMuted, fontSize: 13, textAlign: 'center' },
});
