import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useEffect, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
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
import { pluralWord } from '../../lib/i18n';
import { FLAG, FONTS, GOLD, radius, rounded } from '../../lib/theme';
import { spring, useReducedMotion } from '../../lib/motion';
import { useSettings } from '../../providers/SettingsProvider';
import { Button } from '../ui';
import type { ShareRecord } from '../share/ShareCard';
import { ShareSheet } from '../share/ShareSheet';
import { maxName } from '../../data/exercises';
import type { WorkoutLog } from '../../lib/types';
import { raisesMax, successRate } from '../../lib/training';
import { formatNumber, toDisplay } from '../../lib/units';
import { useTraining } from '../../providers/TrainingProvider';
import { HitArea } from '../HitArea';
import { AttemptRing } from './AttemptRing';

const WORDMARK_WHITE = require('../../../assets/images/wordmark-white.png');
const LOGO_RATIO = 1433 / 381;

const COLORS = ['#8CB8EE', '#4F86C9', GOLD, '#2F6EC0'];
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
  /** pokusy v pořadí, jak šly za sebou: true = úspěšný */
  attempts: boolean[];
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
  const scale = pop.interpolate({ inputRange: [0, 1], outputRange: [reduce ? 1 : 0.85, 1] });
  const rate = successRate(data.attempts);
  const logoHeight = compact ? 34 : 44;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: FLAG.blue }]} />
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
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center', gap: compact ? 18 : 32 }}
          showsVerticalScrollIndicator={false}
          alwaysBounceVertical={false}
        >
          <Animated.View style={{ alignItems: 'center', gap: compact ? 16 : 26, opacity: pop, transform: [{ scale }] }}>
            <Image
              source={WORDMARK_WHITE}
              style={{ width: logoHeight * LOGO_RATIO, height: logoHeight }}
              resizeMode="contain"
              accessibilityLabel="Zvedej!"
            />
            <Text style={[styles.title, compact && styles.titleCompact]}>{t('cel.title')}</Text>
            {rate !== null ? (
              <AttemptRing
                attempts={data.attempts}
                rate={rate}
                label={t('cel.success')}
                size={compact ? (data.records?.length ? 164 : 196) : 244}
              />
            ) : null}
          </Animated.View>

          <View style={styles.stats}>
            <Stat value={data.tonnage} label={t('tr.tonnage').toLowerCase()} />
            {data.minutes ? (
              <Stat value={String(data.minutes)} label={pluralWord(settings.lang, 'minute', data.minutes)} />
            ) : null}
            {data.streak > 0 ? (
              <Stat value={String(data.streak)} label={`${pluralWord(settings.lang, 'week', data.streak)} ${t('cel.inRow')}`} />
            ) : null}
          </View>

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
            style={[styles.button, styles.main]}
            textColor={FLAG.blue}
          />
        ) : null}
        {data.log ? (
          <Button
            title={t('share.title')}
            icon="share-outline"
            kind="secondary"
            onPress={() => setSharing(true)}
            style={[styles.button, styles.quiet]}
            textColor={FLAG.white}
          />
        ) : null}
        <Button
          title={t('cel.continue')}
          onPress={onClose}
          // hostovi je hlavní uložit si trénink do účtu, jinak pokračovat
          style={[styles.button, guest && onSaveAccount ? styles.quiet : styles.main]}
          textColor={guest && onSaveAccount ? FLAG.white : FLAG.blue}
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
  scroll: { flex: 1, alignSelf: 'stretch' },
  title: { color: FLAG.white, fontSize: 34, fontFamily: FONTS.black, textAlign: 'center' },
  titleCompact: { fontSize: 30 },
  button: { alignSelf: 'stretch', minHeight: 56, ...rounded(radius.md) },
  main: { backgroundColor: FLAG.white },
  quiet: { backgroundColor: 'rgba(255,255,255,0.14)' },
  stats: { flexDirection: 'row', alignSelf: 'stretch', paddingVertical: 4 },
  statValue: { color: FLAG.white, fontSize: 28, fontFamily: FONTS.black },
  statLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 13, fontWeight: '500', textAlign: 'center' },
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
  maxButtonText: { color: FLAG.blue, fontSize: 15, fontFamily: FONTS.bold },
  maxDone: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  guestTitle: { color: FLAG.white, fontSize: 17, fontFamily: FONTS.bold },
  guestText: { color: 'rgba(255,255,255,0.85)', fontSize: 13 },
});
