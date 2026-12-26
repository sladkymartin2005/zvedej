import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useToday } from '../../hooks/useToday';
import { addDays, parseISODate, startOfWeek, toISODate, weekdayMon0 } from '../../lib/date';
import { plural, type TKey } from '../../lib/i18n';
import { Glide } from '../../lib/glide';
import { withAlpha } from '../../lib/gradient';
import { FLAG, FONTS, GOLD_CARD, radius, rounded } from '../../lib/theme';
import { weekStats, weekStreak } from '../../lib/training';
import type { TrainingData, TrainingPlan } from '../../lib/types';
import { useSettings } from '../../providers/SettingsProvider';
import { GlideView, type Track } from '../GlideView';
import { TiltCard } from '../TiltCard';

const SIZE = 86;
const STROKE = 9;

// půlkruh zprava se otočí za prvních 50 %, půlkruh zleva za druhých 50 %; každý je vidět jen ve své půlce
const RIGHT: Track = { input: [0, 0.5], rotate: [-180, 0] };
const LEFT: Track = { input: [0.5, 1], rotate: [-180, 0] };
const TIP: Track = { input: [0, 0.01, 1], rotate: [0, 3.6, 360], opacity: [0, 1, 1] };
// dole se půlkruhy stýkají, tečka překryje vlasovou mezeru mezi nimi
const SEAM: Track = { input: [0.5, 0.51], opacity: [0, 1] };
const START: Track = { input: [0, 0.01], opacity: [0, 1] };

/** Kroužek postupu (0–1). Při otevření ukáže stav rovnou, po změně se dotočí jen o rozdíl, a to až když je obrazovka vidět. */
function Ring({ progress, color }: { progress: number; color: string }) {
  const goal = Math.min(1, Math.max(0, progress));
  const [turn] = useState(() => new Glide(goal, 0.002));
  useFocusEffect(useCallback(() => turn.to(goal, { response: 0.4 }), [turn, goal]));
  return (
    <View style={styles.ring}>
      <View style={[styles.ringArc, { borderColor: withAlpha(color, 0.18) }]} />
      <View style={[styles.half, { right: 0 }]}>
        <GlideView glide={turn} track={RIGHT} style={[styles.ringBox, { right: 0 }]}>
          <View style={[styles.halfArc, styles.arcRight, { borderColor: color }]} />
        </GlideView>
      </View>
      <View style={[styles.half, { left: 0 }]}>
        <GlideView glide={turn} track={LEFT} style={[styles.ringBox, { left: 0 }]}>
          <View style={[styles.halfArc, styles.arcLeft, { borderColor: color }]} />
        </GlideView>
      </View>
      {/* zaoblený začátek a konec */}
      <GlideView glide={turn} track={START} style={styles.ringBox}>
        <View style={[styles.cap, { backgroundColor: color }]} />
      </GlideView>
      <GlideView glide={turn} track={SEAM} style={styles.ringBox}>
        <View style={[styles.cap, { top: SIZE - STROKE, backgroundColor: color }]} />
      </GlideView>
      <GlideView glide={turn} track={TIP} style={styles.ringBox}>
        <View style={[styles.cap, { backgroundColor: color }]} />
      </GlideView>
    </View>
  );
}

/**
 * Hlavní karta záložky Dnes jako výsledková tabule: jednobarevná plocha, velká čísla,
 * kroužek týdenního cíle a pás sedmi dní (odtrénované dny, dnešek, naplánované dny).
 * Po splnění týdenního cíle zezlátne.
 */
export function WeekHero({ data, plan }: { data: TrainingData; plan: TrainingPlan | null }) {
  const { t, colors, settings } = useSettings();
  const now = parseISODate(useToday());
  const today = weekdayMon0(now);
  // memoizaci řeší React Compiler
  const stats = weekStats(data);
  const streak = weekStreak(data);
  const mondayISO = toISODate(startOfWeek(now));
  const loggedDates = new Set(data.logs.map((l) => l.date));
  const monday = parseISODate(mondayISO);
  const trained = Array.from({ length: 7 }, (_, i) => loggedDates.has(toISODate(addDays(monday, i))));
  const planned = new Set(plan?.days.flatMap((d) => d.weekdays) ?? []);
  // cíl: počet tréninkových dní v plánu, bez plánu 3 tréninky týdně
  const goal = Math.max(1, planned.size || 3);
  const done = stats.count;
  const reached = done >= goal;
  const ink = reached ? GOLD_CARD.ink : FLAG.white;
  const soft = { color: withAlpha(ink, reached ? 1 : 0.95) };

  return (
    <TiltCard
      shine={reached ? 0.75 : 0.3}
      always={reached}
      backdrop={
        reached && (
          <LinearGradient
            colors={GOLD_CARD.colors}
            locations={GOLD_CARD.locations}
            start={{ x: 0, y: 0.1 }}
            end={{ x: 1, y: 0.9 }}
            style={StyleSheet.absoluteFill}
          />
        )
      }
      style={[styles.card, { backgroundColor: reached ? GOLD_CARD.colors[1] : colors.supportFill }]}
    >
      <View style={styles.top}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[styles.big, { color: streak ? ink : withAlpha(ink, 0.7) }]}>{streak}</Text>
          <Text style={[styles.sub, soft]}>
            {streak > 0 ? `${plural(settings.lang, 'week', streak).replace(/^\d+ /, '')} ${t('cel.inRow')}` : t('tr.streakStart')}
          </Text>
        </View>
        <View style={styles.ringWrap}>
          <Ring progress={done / goal} color={ink} />
          <View style={styles.ringCenter}>
            {reached ? (
              <Ionicons name="trophy" size={26} color={ink} />
            ) : (
              <Text style={styles.ringText}>
                {done}
                <Text style={styles.ringOf}>/{goal}</Text>
              </Text>
            )}
          </View>
          <Text style={[styles.ringLabel, soft]}>{reached ? t('tr.weekGoalDone') : t('tr.weekGoal')}</Text>
        </View>
      </View>

      <View style={styles.days}>
        {trained.map((on, i) => {
          const isToday = i === today;
          const plannedDay = planned.has(i);
          return (
            <View key={i} style={{ alignItems: 'center', gap: 8, flex: 1 }}>
              <Text style={[styles.dayName, isToday ? { color: ink } : soft]}>{t(`tr.weekday.${i}` as TKey)}</Text>
              <View
                style={[
                  styles.dot,
                  { borderColor: withAlpha(ink, reached ? 0.4 : 0.25) },
                  on && { backgroundColor: ink, borderColor: ink },
                  !on && plannedDay && { borderStyle: 'dashed', borderColor: withAlpha(ink, 0.7) },
                  isToday && !on && { borderColor: ink, borderWidth: 2 },
                ]}
              >
                {on && <Ionicons name="checkmark" size={16} color={reached ? GOLD_CARD.check : colors.supportFill} />}
              </View>
            </View>
          );
        })}
      </View>
    </TiltCard>
  );
}

const styles = StyleSheet.create({
  card: { ...rounded(radius.xl), padding: 20, gap: 20, overflow: 'hidden' },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  big: { fontSize: 52, lineHeight: 56, fontFamily: FONTS.black, fontVariant: ['tabular-nums'] },
  sub: { fontSize: 15, fontWeight: '500' },
  ring: { width: SIZE, height: SIZE },
  ringBox: { position: 'absolute', top: 0, width: SIZE, height: SIZE },
  ringArc: { width: SIZE, height: SIZE, borderRadius: SIZE / 2, borderWidth: STROKE },
  half: { position: 'absolute', top: 0, width: SIZE / 2, height: SIZE, overflow: 'hidden' },
  halfArc: { position: 'absolute', top: 0, width: SIZE / 2, height: SIZE, borderWidth: STROKE },
  arcRight: { right: 0, borderLeftWidth: 0, borderTopRightRadius: SIZE / 2, borderBottomRightRadius: SIZE / 2 },
  arcLeft: { left: 0, borderRightWidth: 0, borderTopLeftRadius: SIZE / 2, borderBottomLeftRadius: SIZE / 2 },
  cap: { position: 'absolute', top: 0, left: (SIZE - STROKE) / 2, width: STROKE, height: STROKE, borderRadius: STROKE / 2 },
  ringWrap: { alignItems: 'center', gap: 4 },
  ringCenter: { position: 'absolute', top: 0, height: SIZE, width: SIZE, alignItems: 'center', justifyContent: 'center' },
  ringText: { color: FLAG.white, fontSize: 28, fontFamily: FONTS.black, fontVariant: ['tabular-nums'] },
  ringOf: { color: 'rgba(255,255,255,0.95)', fontSize: 15, fontFamily: FONTS.semi },
  ringLabel: { fontSize: 12, fontFamily: FONTS.semi, letterSpacing: 0.4 },
  days: { flexDirection: 'row', justifyContent: 'space-between' },
  dayName: { fontSize: 12, fontFamily: FONTS.semi },
  dot: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
