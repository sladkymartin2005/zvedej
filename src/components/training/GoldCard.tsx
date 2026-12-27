import { LinearGradient } from 'expo-linear-gradient';
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, Ellipse, G, Pattern, Rect } from 'react-native-svg';
import { pluralWord } from '../../lib/i18n';
import { withAlpha } from '../../lib/gradient';
import { FLAG, FONTS, GOLD_CARD, radius, rounded } from '../../lib/theme';
import { useSettings } from '../../providers/SettingsProvider';
import { TiltCard } from '../TiltCard';

const INK = GOLD_CARD.ink;
const WREATH = 124;
/** pod touto šířkou karty (malý telefon) se obsah úměrně zmenší */
const FULL_WIDTH = 330;

// vavřínový věnec: dvě větve od spodku nahoru, na každé devět párů listů
const LEAVES = [-1, 1].flatMap((side) =>
  Array.from({ length: 9 }, (_, k) => ((100 + k * 17.5) * Math.PI) / 180).flatMap((a) =>
    [1, -1].map((edge) => {
      const r = 58 + edge * 6;
      return {
        x: -side * Math.cos(a) * r,
        y: Math.sin(a) * r,
        turn: (Math.atan2(-Math.cos(a), -side * Math.sin(a)) * 180) / Math.PI + side * edge * 28,
      };
    }),
  ),
);

/** Karta týdne po splnění cíle: broušené zlato, velké „Cíl splněn“ a týdny v řadě ve vavřínovém věnci. */
export function GoldCard({ streak, text }: { streak: number; text: string }) {
  const { t, settings } = useSettings();
  const [width, setWidth] = useState(FULL_WIDTH);
  const k = Math.min(1, width / FULL_WIDTH);
  const size = (fontSize: number, lineHeight: number) => ({ fontSize: fontSize * k, lineHeight: lineHeight * k });

  return (
    <TiltCard shine={0.75} always backdrop={<Gold />} style={styles.card}>
      <View style={styles.row} onLayout={(e) => setWidth(e.nativeEvent.layout.width + 2 * PAD)}>
        <View style={styles.left}>
          <Text style={[styles.title, size(40, 42)]}>{t('tr.weekGoalDone').replace(' ', '\n')}</Text>
          <Text style={[styles.sub, size(14, 20)]}>{text}</Text>
        </View>
        <View style={{ width: WREATH * k, height: WREATH * k }}>
          <Svg width="100%" height="100%" viewBox="-70 -70 140 140" aria-hidden>
            <G fill={INK}>
              {LEAVES.map(({ x, y, turn }, i) => (
                <Ellipse key={i} cx={x} cy={y} rx={8} ry={3.4} transform={`rotate(${turn} ${x} ${y})`} />
              ))}
            </G>
          </Svg>
          <View style={styles.inside}>
            <Text style={[styles.count, size(36, 37)]}>{streak}</Text>
            <Text style={[styles.weeks, size(11, 13)]}>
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
  left: { flexShrink: 1, gap: 10 },
  title: { color: INK, fontFamily: FONTS.black, letterSpacing: -1.2 },
  sub: { color: INK, fontFamily: FONTS.semi },
  inside: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  count: { color: INK, fontFamily: FONTS.black, fontVariant: ['tabular-nums'] },
  weeks: { color: INK, fontFamily: FONTS.bold, textAlign: 'center' },
  edge: {
    ...rounded(radius.xl),
    boxShadow: `inset 0 1px 0 ${withAlpha(FLAG.white, 0.65)}, inset 0 -1px 0 ${withAlpha(GOLD_CARD.groove, 0.35)}`,
  },
});
