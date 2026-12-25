import React, { useEffect, useState } from 'react';
import { Animated, Image, Modal, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBottomInset } from '../../lib/insets';
import { pluralWord } from '../../lib/i18n';
import { FLAG, FONTS, lightPalette, radius, rounded } from '../../lib/theme';
import { spring, useReducedMotion } from '../../lib/motion';
import { useSettings } from '../../providers/SettingsProvider';
import { Button } from '../ui';
import { ShareSheet } from '../share/ShareSheet';
import type { WorkoutLog } from '../../lib/types';
import { logAttempts, logTonnage, successRate } from '../../lib/training';
import { AttemptRing } from './AttemptRing';
import { formatTonnage } from './format';

const WORDMARK = require('../../../assets/images/wordmark.png');
const LOGO_RATIO = 1433 / 381;

/** Shrnutí po dokončení tréninku. Bílé i v tmavém režimu, stejně jako obrázek ke sdílení. */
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
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [pop] = useState(() => new Animated.Value(0));
  const [sharing, setSharing] = useState(false);
  const reduce = useReducedMotion();
  // malé telefony (iPhone SE)
  const compact = height < 740;
  useEffect(() => {
    spring(pop, 1, { response: 0.5, damping: 0.8 }).start();
  }, [pop]);
  const scale = pop.interpolate({ inputRange: [0, 1], outputRange: [reduce ? 1 : 0.85, 1] });
  const attempts = logAttempts(log);
  const rate = successRate(attempts);
  const logoHeight = compact ? 44 : 54;
  const offerAccount = guest && onSaveAccount;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: FLAG.white }]} />
      <View
        style={[styles.wrap, { paddingTop: insets.top + (compact ? 20 : 40), paddingBottom: bottomInset + (compact ? 10 : 20) }]}
      >
        {/* obsah se na malém telefonu posouvá, tlačítka dole jsou vidět vždy */}
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.content, { gap: compact ? 22 : 34 }]}
          showsVerticalScrollIndicator={false}
          alwaysBounceVertical={false}
        >
          <Image
            source={WORDMARK}
            style={{ width: logoHeight * LOGO_RATIO, height: logoHeight }}
            resizeMode="contain"
            accessibilityLabel="Zvedej!"
          />
          {rate !== null ? (
            <Animated.View style={{ opacity: pop, transform: [{ scale }] }}>
              <AttemptRing attempts={attempts} rate={rate} label={t('cel.success')} size={compact ? 232 : 280} />
            </Animated.View>
          ) : null}
          <View style={{ alignSelf: 'stretch', gap: compact ? 14 : 20 }}>
            <Text style={styles.title}>{t('cel.title')}</Text>
            <View style={styles.stats}>
              <Stat value={formatTonnage(logTonnage(log), settings.unit)} label={t('tr.tonnage').toLowerCase()} />
              {log.durationMin ? (
                <Stat value={String(log.durationMin)} label={pluralWord(settings.lang, 'minute', log.durationMin)} />
              ) : null}
            </View>
          </View>
        </ScrollView>
        {offerAccount ? (
          <>
            <Text style={styles.guestText}>{t('guest.saveText')}</Text>
            <Button title={t('guest.createAccount')} onPress={onSaveAccount} style={[styles.button, styles.main]} />
          </>
        ) : null}
        <Button
          title={t('share.title')}
          icon="share-outline"
          onPress={() => setSharing(true)}
          // hostovi je hlavní uložit si trénink do účtu, jinak sdílet
          style={[styles.button, offerAccount ? styles.soft : styles.main]}
          textColor={offerAccount ? FLAG.blue : FLAG.white}
        />
        <Button title={t('cel.continue')} kind="ghost" onPress={onClose} style={styles.button} textColor={FLAG.blue} />
      </View>
      <ShareSheet visible={sharing} onClose={() => setSharing(false)} log={log} records={[]} />
    </Modal>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ alignItems: 'center', minWidth: 96 }}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, paddingHorizontal: 24, gap: 8, width: '100%', maxWidth: 520, alignSelf: 'center' },
  scroll: { flex: 1, alignSelf: 'stretch' },
  content: { flexGrow: 1, justifyContent: 'center', alignItems: 'center' },
  title: { color: FLAG.blue, fontSize: 28, fontFamily: FONTS.black, textAlign: 'center' },
  stats: { flexDirection: 'row', justifyContent: 'center', gap: 32 },
  statValue: { color: FLAG.blue, fontSize: 26, fontFamily: FONTS.black },
  statLabel: { color: lightPalette.textMuted, fontSize: 13, fontFamily: FONTS.medium },
  button: { alignSelf: 'stretch', minHeight: 54, ...rounded(radius.md) },
  main: { backgroundColor: FLAG.blue },
  soft: { backgroundColor: lightPalette.primarySoft },
  guestText: { color: lightPalette.textMuted, fontSize: 13, textAlign: 'center' },
});
