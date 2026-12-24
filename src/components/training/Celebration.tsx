import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useEffect, useState } from 'react';
import {
  Animated,
  Easing,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBottomInset } from '../../lib/insets';
import { plural, pluralWord, type TKey } from '../../lib/i18n';
import { BRAND, FLAG, FONTS, GOLD, radius, rounded } from '../../lib/theme';
import { spring, useReducedMotion } from '../../lib/motion';
import { useSettings } from '../../providers/SettingsProvider';
import { Button } from '../ui';
import type { ShareRecord } from '../share/ShareCard';
import { ShareSheet } from '../share/ShareSheet';
import { maxName } from '../../data/exercises';
import type { WorkoutLog } from '../../lib/types';
import { raisesMax } from '../../lib/training';
import { formatNumber, toDisplay } from '../../lib/units';
import { useTraining } from '../../providers/TrainingProvider';
import { HitArea } from '../HitArea';

const COLORS = [FLAG.red, FLAG.white, GOLD, '#4F86C9', FLAG.red, FLAG.white];
const PIECES = 46;

/** Jeden kousek konfet: padá s mírným kýváním a otáčením */
function Piece({ i, width, height }: { i: number; width: number; height: number }) {
  const [p] = useState(() => new Animated.Value(0));
  const [cfg] = useState(() => ({
    x: Math.random() * width,
    drift: (Math.random() - 0.5) * 120,
    size: 7 + Math.random() * 7,
    delay: Math.random() * 500,
    dur: 1900 + Math.random() * 1400,
    spin: (Math.random() > 0.5 ? 1 : -1) * (360 + Math.random() * 540),
    round: Math.random() > 0.6,
  }));
  useEffect(() => {
    Animated.timing(p, {
      toValue: 1,
      duration: cfg.dur,
      delay: cfg.delay,
      easing: Easing.out(Easing.quad),
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [p, cfg]);
  const translateY = p.interpolate({ inputRange: [0, 1], outputRange: [-40, height * 0.95] });
  const translateX = p.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, cfg.drift, cfg.drift * 0.4] });
  const rotate = p.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${cfg.spin}deg`] });
  const opacity = p.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1, 0] });
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: cfg.x,
        top: 0,
        width: cfg.size,
        height: cfg.round ? cfg.size : cfg.size * 1.8,
        borderRadius: cfg.round ? cfg.size / 2 : 2,
        backgroundColor: COLORS[i % COLORS.length],
        opacity,
        transform: [{ translateX }, { translateY }, { rotate }],
      }}
    />
  );
}

export interface CelebrationData {
  sets: number;
  tonnage: string;
  minutes: number | null;
  streak: number;
  /** uložený trénink – pro sdílecí kartu */
  log?: WorkoutLog;
  /** nové osobní rekordy v tréninku */
  records?: ShareRecord[];
  customExercises?: { id: string; name: string }[];
}

/** Oslava po dokončení tréninku: konfety a shrnutí. */
export function Celebration({
  data,
  onClose,
  guest,
  onSaveAccount,
}: {
  data: CelebrationData | null;
  onClose: () => void;
  /** host bez účtu – nabídne uložení tréninků do účtu */
  guest?: boolean;
  onSaveAccount?: () => void;
}) {
  const bottomInset = useBottomInset();
  const { t, settings } = useSettings();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [pop] = useState(() => new Animated.Value(0));
  const [cheer] = useState(() => Math.floor(Math.random() * 4));
  const [sharing, setSharing] = useState(false);
  const reduce = useReducedMotion();
  // malé telefony (iPhone SE)
  const compact = height < 740;
  useEffect(() => {
    if (!data) return;
    pop.setValue(0);
    spring(pop, 1, { response: 0.5, damping: 0.8 }).start();
  }, [data, pop]);
  if (!data) return null;
  const scale = pop.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] });

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: BRAND }]} />
      {/* konfety padají za obsahem – nepřekryjí text ani tlačítka; při omezeném pohybu nejsou */}
      {!reduce && Array.from({ length: PIECES }, (_, i) => <Piece key={i} i={i} width={width} height={height} />)}
      <View
        style={[
          styles.wrap,
          {
            paddingTop: insets.top + (compact ? 20 : 40),
            paddingBottom: bottomInset + (compact ? 14 : 24),
            gap: compact ? 12 : 22,
          },
        ]}
      >
        {/* obsah se na malém telefonu posouvá, tlačítka dole jsou vidět vždy */}
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={{ alignItems: 'center', gap: compact ? 14 : 22 }}
          showsVerticalScrollIndicator={false}
          alwaysBounceVertical={false}
        >
          <Animated.View style={{ alignItems: 'center', gap: compact ? 6 : 10, opacity: pop, transform: [{ scale }] }}>
            <View style={[styles.medal, compact && styles.medalCompact]}>
              <Ionicons name="trophy" size={compact ? 38 : 56} color={GOLD} />
            </View>
            <Text style={styles.title}>{t('cel.title')}</Text>
            <Text style={styles.cheer}>{t(`cel.cheer.${cheer}` as TKey)}</Text>
          </Animated.View>

          <View style={styles.stats}>
            <Stat value={String(data.sets)} label={pluralWord(settings.lang, 'set', data.sets)} />
            <Stat value={data.tonnage} label={t('tr.tonnage')} />
            {data.minutes ? (
              <Stat value={String(data.minutes)} label={pluralWord(settings.lang, 'minute', data.minutes)} />
            ) : null}
          </View>

          {data.streak > 0 && (
            <View style={styles.streak}>
              <Text style={styles.streakText}>
                {plural(settings.lang, 'week', data.streak)} {t('cel.inRow')}
              </Text>
            </View>
          )}

          {data.records?.length ? (
            <View style={styles.record}>
              <Text style={styles.recordTitle}>{t('share.newRecords')}</Text>
              {data.records.map((r) => (
                <RecordRow key={r.exerciseId} record={r} customExercises={data.customExercises} />
              ))}
            </View>
          ) : null}
        </ScrollView>
        {guest && onSaveAccount ? (
          <View style={styles.guest}>
            <Ionicons name="cloud-upload-outline" size={26} color={FLAG.white} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.guestTitle}>{t('guest.saveTitle')}</Text>
              <Text style={styles.guestText}>{t('guest.saveText')}</Text>
            </View>
          </View>
        ) : null}
        {guest && onSaveAccount ? (
          <Button
            title={t('guest.createAccount')}
            icon="person-add-outline"
            kind="secondary"
            onPress={onSaveAccount}
            style={{ alignSelf: 'stretch', minHeight: 56, ...rounded(radius.md), backgroundColor: FLAG.white }}
          />
        ) : null}
        {data.log ? (
          <Button
            title={t('share.title')}
            icon="share-outline"
            kind="secondary"
            onPress={() => setSharing(true)}
            style={{ alignSelf: 'stretch', minHeight: 56, ...rounded(radius.md), backgroundColor: FLAG.white }}
            textColor={BRAND}
          />
        ) : null}
        <Button
          title={t('cel.continue')}
          onPress={onClose}
          style={{ alignSelf: 'stretch', minHeight: 56, ...rounded(radius.md), backgroundColor: FLAG.blue }}
        />
      </View>
      {data.log ? (
        <ShareSheet
          visible={sharing}
          onClose={() => setSharing(false)}
          log={data.log}
          records={data.records ?? []}
          streak={data.streak}
          customExercises={data.customExercises}
        />
      ) : null}
    </Modal>
  );
}

/** Jeden rekord; u cviků z „Moje maxima“ jde maximum upravit jedním klepnutím. */
function RecordRow({ record, customExercises }: { record: ShareRecord; customExercises?: CelebrationData['customExercises'] }) {
  const { t, settings } = useSettings();
  const { data, setMax } = useTraining();
  // jestli se úprava nabízela, se pozná při otevření oslavy – po klepnutí se tlačítko změní na potvrzení
  const [offered] = useState(() => raisesMax(data, record));
  const updated = offered && !raisesMax(data, record);
  return (
    <View style={styles.recordRow}>
      <Text style={[styles.recordText, { flex: 1 }]}>
        {maxName(record.exerciseId, settings.lang, customExercises, record.customName)}{' '}
        {`${formatNumber(toDisplay(record.kg, settings.unit), 1)}\u00A0${settings.unit}`}
      </Text>
      {updated ? (
        <View style={styles.maxDone} accessibilityLiveRegion="polite">
          <Ionicons name="checkmark" size={16} color={FLAG.white} />
          <Text style={styles.recordText}>{t('tr.maxUpdated')}</Text>
        </View>
      ) : offered ? (
        <Pressable
          accessibilityRole="button"
          hitSlop={6}
          onPress={() => setMax(record.exerciseId, record.kg)}
          style={({ pressed }) => [styles.maxButton, { opacity: pressed ? 0.7 : 1 }]}
        >
          <HitArea slop={6} />
          <Text style={styles.maxButtonText}>{t('tr.updateMax')}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ alignItems: 'center', flex: 1 }}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', paddingHorizontal: 24, gap: 22, width: '100%', maxWidth: 520, alignSelf: 'center' },
  medal: {
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 2,
    borderColor: GOLD,
    alignItems: 'center',
    justifyContent: 'center',
  },
  medalCompact: { width: 68, height: 68, borderRadius: 34 },
  scroll: { flex: 1, alignSelf: 'stretch' },
  title: { color: FLAG.white, fontSize: 34, fontFamily: FONTS.black, textAlign: 'center' },
  cheer: { color: 'rgba(255,255,255,0.85)', fontSize: 17, fontWeight: '500', textAlign: 'center' },
  stats: {
    flexDirection: 'row',
    alignSelf: 'stretch',
    backgroundColor: 'rgba(255,255,255,0.1)',
    ...rounded(radius.lg),
    paddingVertical: 16,
  },
  statValue: { color: FLAG.white, fontSize: 28, fontFamily: FONTS.black },
  statLabel: { color: 'rgba(255,255,255,0.7)', fontSize: 13, fontWeight: '500' },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  streakText: { color: FLAG.white, fontSize: 17, fontFamily: FONTS.bold },
  guest: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    alignSelf: 'stretch',
    backgroundColor: 'rgba(255,255,255,0.12)',
    ...rounded(radius.lg),
    padding: 14,
  },
  record: {
    gap: 4,
    alignSelf: 'stretch',
    backgroundColor: 'rgba(241,177,0,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(241,177,0,0.5)',
    ...rounded(radius.lg),
    padding: 14,
  },
  recordTitle: { color: GOLD, fontSize: 17, fontFamily: FONTS.black },
  recordText: { color: FLAG.white, fontSize: 13, fontFamily: FONTS.semi },
  recordRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 40 },
  maxButton: { backgroundColor: FLAG.white, ...rounded(radius.md), paddingHorizontal: 12, paddingVertical: 8 },
  maxButtonText: { color: BRAND, fontSize: 15, fontFamily: FONTS.bold },
  maxDone: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  guestTitle: { color: FLAG.white, fontSize: 17, fontFamily: FONTS.bold },
  guestText: { color: 'rgba(255,255,255,0.85)', fontSize: 13 },
});
