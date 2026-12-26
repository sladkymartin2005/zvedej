import React, { useEffect, useState } from 'react';
import { Animated, Modal, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBottomInset } from '../../lib/insets';
import { FLAG, lightPalette, radius, rounded } from '../../lib/theme';
import { spring, useReducedMotion } from '../../lib/motion';
import { useSettings } from '../../providers/SettingsProvider';
import { Button } from '../ui';
import { ShareSheet } from '../share/ShareSheet';
import { WorkoutPoster } from '../share/WorkoutPoster';
import type { WorkoutLog } from '../../lib/types';

/** poměr stran karty na široké obrazovce */
const CARD = 9 / 16;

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
  const [area, setArea] = useState<{ width: number; height: number } | null>(null);
  const reduce = useReducedMotion();
  const ready = !!area;
  useEffect(() => {
    if (ready) spring(rise, 1, { response: 0.5, damping: 0.85 }).start();
  }, [ready, rise]);
  const offerAccount = guest && onSaveAccount;
  /** na počítači a tabletu je plakát karta uprostřed, na telefonu celá obrazovka */
  const wide = !!area && area.width >= 600;
  const cardHeight = Math.min((area?.height ?? 0) - 48, 800);

  const share = (
    <Button
      title={t('share.title')}
      icon="share-outline"
      onPress={() => setSharing(true)}
      // hostovi je hlavní uložit si trénink do účtu, jinak sdílet
      style={[styles.button, offerAccount ? styles.soft : styles.main]}
      textColor={offerAccount ? FLAG.blue : FLAG.white}
    />
  );
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View
        style={[StyleSheet.absoluteFill, styles.wrap, { backgroundColor: wide ? lightPalette.primarySoft : FLAG.white }]}
        onLayout={(e) => setArea(e.nativeEvent.layout)}
      >
        {area ? (
          <View style={wide && styles.card}>
            <WorkoutPoster
              width={wide ? cardHeight * CARD : area.width}
              height={wide ? cardHeight : area.height}
              insetTop={wide ? 0 : insets.top}
              insetBottom={wide ? 0 : bottomInset}
              log={log}
              unit={settings.unit}
              rise={reduce ? undefined : rise}
              labels={{
                workoutDone: t('cel.title'),
                success: t('cel.success'),
                tonnage: t('tr.tonnage').toLowerCase(),
                time: t('share.time'),
              }}
              footer={
                <View style={styles.buttons}>
                  {offerAccount ? (
                    <>
                      {/* na nízké obrazovce by se vysvětlení mačkalo na čísla */}
                      {area.height >= 620 ? <Text style={styles.guestText}>{t('guest.saveText')}</Text> : null}
                      <Button title={t('guest.createAccount')} onPress={onSaveAccount} style={[styles.button, styles.main]} />
                    </>
                  ) : null}
                  {share}
                  <Button
                    title={t('cel.continue')}
                    onPress={onClose}
                    style={[styles.button, styles.soft]}
                    textColor={FLAG.blue}
                  />
                </View>
              }
            />
          </View>
        ) : null}
      </View>
      <ShareSheet visible={sharing} onClose={() => setSharing(false)} log={log} records={[]} />
    </Modal>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center' },
  card: { ...rounded(radius.lg), overflow: 'hidden' },
  buttons: { gap: 10 },
  button: { minHeight: 52, ...rounded(radius.md) },
  main: { backgroundColor: FLAG.blue },
  soft: { backgroundColor: lightPalette.primarySoft },
  guestText: { color: lightPalette.textMuted, fontSize: 13 },
});
