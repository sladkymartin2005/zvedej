import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { FLAG, FONTS } from '../../lib/theme';

/** neúspěšný pokus na modré ploše: světlejší červená, tmavá z loga by na ní zanikla */
const MISS = '#FF6B6F';
/** mezera mezi pokusy ve stupních; u hodně pokusů se zmenší, aby z nich něco zbylo */
const gapFor = (n: number) => (n < 2 ? 0 : Math.min(5, 120 / n));

function arc(c: number, r: number, from: number, to: number) {
  const at = (deg: number) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return `${(c + r * Math.cos(a)).toFixed(2)} ${(c + r * Math.sin(a)).toFixed(2)}`;
  };
  return `M ${at(from)} A ${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${at(to)}`;
}

/**
 * Kotouč z pokusů: každý dílek je jeden pokus v pořadí, jak šly za sebou.
 * Barvy jsou jako světla rozhodčích: bílá platný, červená neplatný. Uprostřed je úspěšnost.
 */
export function AttemptRing({ attempts, rate, label, size }: { attempts: boolean[]; rate: number; label: string; size: number }) {
  const stroke = size * 0.085;
  const c = size / 2;
  const r = c - stroke / 2;
  const step = 360 / attempts.length;
  const gap = gapFor(attempts.length);
  return (
    <View accessible accessibilityLabel={`${rate} % ${label}`} style={[styles.wrap, { width: size, height: size }]}>
      <View style={StyleSheet.absoluteFill} aria-hidden>
        <Svg width={size} height={size}>
          {attempts.map((ok, i) => (
            <Path
              key={i}
              // celý kruh jedním obloukem nakreslit nejde, chybějící setinka není vidět
              d={arc(c, r, i * step + gap / 2, Math.min((i + 1) * step - gap / 2, i * step + 359.99))}
              stroke={ok ? FLAG.white : MISS}
              strokeWidth={stroke}
              fill="none"
            />
          ))}
        </Svg>
      </View>
      <Text style={[styles.value, { fontSize: size * 0.235, lineHeight: size * 0.29 }]}>{`${rate}\u00A0%`}</Text>
      <Text style={[styles.label, { fontSize: Math.min(15, size * 0.075) }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center' },
  value: { color: FLAG.white, fontFamily: FONTS.black, fontVariant: ['tabular-nums'] },
  label: { color: 'rgba(255,255,255,0.8)', fontFamily: FONTS.medium },
});
