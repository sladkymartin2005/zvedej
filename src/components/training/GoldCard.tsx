import { LinearGradient } from 'expo-linear-gradient';
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, G, Path, Pattern, Rect } from 'react-native-svg';
import { pluralWord, type TKey } from '../../lib/i18n';
import { withAlpha } from '../../lib/gradient';
import { FLAG, FONTS, GOLD_CARD, radius, rounded } from '../../lib/theme';
import { useSettings } from '../../providers/SettingsProvider';
import { TiltCard } from '../TiltCard';

const INK = GOLD_CARD.ink;
const WREATH = 112;
/** pod touto šířkou karty (malý telefon) se obsah úměrně zmenší */
const FULL_WIDTH = 330;

// vavřínový věnec: dvě větvičky od spodku nahoru, na každé osm párů listů, které se ke špičce zmenšují, a jeden na konci
const R = 50;
const RAD = Math.PI / 180;
const at = (side: number, deg: number) => ({ x: side * Math.sin(deg * RAD) * R, y: Math.cos(deg * RAD) * R });
const along = (side: number, deg: number) => Math.atan2(-Math.sin(deg * RAD), side * Math.cos(deg * RAD)) / RAD;
const leaf = (l: number, w: number) => `M0 0C${l * 0.3} ${-w} ${l * 0.72} ${-w} ${l} 0C${l * 0.72} ${w} ${l * 0.3} ${w} 0 0Z`;
const LEAVES = [1, -1].flatMap((side) => [
  ...Array.from({ length: 8 }, (_, k) => k / 7).flatMap((up) => {
    const deg = 14 + up * 136;
    return [30, -30].map((open) => ({ ...at(side, deg), turn: along(side, deg) + open, d: leaf(19 - 6 * up, 4.6 - 1.3 * up) }));
  }),
  { ...at(side, 158), turn: along(side, 158), d: leaf(12, 3) },
]);
const STEMS = [1, -1].map((side) => {
  const [from, to] = [at(side, -5), at(side, 158)];
  return `M${from.x} ${from.y}A${R} ${R} 0 0 ${side > 0 ? 0 : 1} ${to.x} ${to.y}`;
});

/** Karta týdne po splnění cíle: broušené zlato, velké „Cíl splněn“ a týdny v řadě ve vavřínovém věnci. */
export function GoldCard({ streak, text, trained }: { streak: number; text: string; trained: boolean[] }) {
  const { t, settings } = useSettings();
  const [width, setWidth] = useState(FULL_WIDTH);
  const k = Math.min(1, width / FULL_WIDTH);
  const size = (fontSize: number, lineHeight: number) => ({ fontSize: fontSize * k, lineHeight: lineHeight * k });

  return (
    <TiltCard shine={0.75} always backdrop={<Gold />} style={styles.card}>
      <View style={styles.row} onLayout={(e) => setWidth(e.nativeEvent.layout.width + 2 * PAD)}>
        <View style={styles.left}>
          <Text style={[styles.title, size(36, 44)]}>{t('tr.weekGoalDone')}</Text>
          <Text style={[styles.sub, size(14, 20)]}>{text}</Text>
          <View
            role="img"
            aria-label={trained.flatMap((on, i) => (on ? [t(`tr.weekdayFull.${i}` as TKey)] : [])).join(', ')}
            style={[styles.days, { gap: 9 * k }]}
          >
            {trained.map((on, i) => (
              <Text key={i} style={[styles.day, on && styles.dayOn, size(12, 16)]}>
                {t(`tr.weekday.${i}` as TKey).slice(0, 2)}
              </Text>
            ))}
          </View>
        </View>
        <View style={{ width: WREATH * k, height: WREATH * k }}>
          <Svg width="100%" height="100%" viewBox="-68 -68 136 136" aria-hidden>
            <G fill={INK}>
              {LEAVES.map(({ x, y, turn, d }, i) => (
                <Path key={i} d={d} transform={`translate(${x} ${y}) rotate(${turn})`} />
              ))}
            </G>
            {STEMS.map((d) => (
              <Path key={d} d={d} fill="none" stroke={INK} strokeWidth={1.3} strokeLinecap="round" />
            ))}
          </Svg>
          <View style={styles.inside}>
            <Text style={[styles.count, size(29, 30)]}>{streak}</Text>
            <Text style={[styles.weeks, size(9.5, 11)]}>
              {pluralWord(settings.lang, 'week', streak)}
              {'\n'}
              {t('cel.inRow')}
            </Text>
          </View>
        </View>
      </View>
    </TiltCard>
  );
}

/** Zlatá plocha s jemným svislým broušením a světlou horní hranou. */
function Gold() {
  return (
    <>
      <LinearGradient
        colors={GOLD_CARD.colors}
        locations={GOLD_CARD.locations}
        start={{ x: 0, y: 0.1 }}
        end={{ x: 1, y: 0.9 }}
        style={StyleSheet.absoluteFill}
      />
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} aria-hidden>
        <Defs>
          <Pattern id="gold-brush" width={4} height={4} patternUnits="userSpaceOnUse">
            <Rect width={1} height={4} fill={FLAG.white} fillOpacity={0.08} />
            <Rect x={1} width={1} height={4} fill={GOLD_CARD.groove} fillOpacity={0.04} />
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#gold-brush)" />
      </Svg>
      <View style={[StyleSheet.absoluteFill, styles.edge]} />
    </>
  );
}

const PAD = 22;

const styles = StyleSheet.create({
  // stejně vysoká jako modrá karta, aby se stránka po splnění cíle neposunula
  card: { ...rounded(radius.xl), padding: PAD, minHeight: 218, overflow: 'hidden', backgroundColor: GOLD_CARD.colors[1] },
  row: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  left: { flexShrink: 1, gap: 6 },
  title: { color: INK, fontFamily: FONTS.gold, letterSpacing: -0.8 },
  sub: { color: INK, fontFamily: FONTS.semi },
  days: { flexDirection: 'row', marginTop: 6 },
  day: { color: withAlpha(INK, 0.5), fontFamily: FONTS.semi },
  dayOn: { color: INK, fontFamily: FONTS.black },
  inside: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  count: { color: INK, fontFamily: FONTS.gold },
  weeks: { color: INK, fontFamily: FONTS.semi, textAlign: 'center' },
  edge: {
    ...rounded(radius.xl),
    boxShadow: `inset 0 1px 0 ${withAlpha(FLAG.white, 0.65)}, inset 0 -1px 0 ${withAlpha(GOLD_CARD.groove, 0.35)}`,
  },
});
