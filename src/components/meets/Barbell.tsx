import React from 'react';
import { StyleSheet, TextInput, View, type TextStyle } from 'react-native';
import { meetPlates } from '../../lib/meets';
import { FONTS } from '../../lib/theme';
import type { Gender } from '../../lib/types';
import { formatNumber, formatWeight, PLATE_COLORS, toDisplay } from '../../lib/units';
import { useSettings } from '../../providers/SettingsProvider';
import { T } from '../ui';

const H = 64;
/** šířka a výška kotoučů v poměru skutečných závodních kotoučů */
const SIZE: Record<string, [number, number]> = {
  '25': [18, 1],
  '20': [16, 1],
  '15': [13, 1],
  '10': [10, 1],
  '5': [8, 0.54],
  '2.5': [7, 0.48],
  '2': [7, 0.44],
  '1.5': [6, 0.4],
  '1': [5, 0.36],
  '0.5': [4, 0.32],
};

/** Pravý konec osy naložený skutečnou váhou v závodních barvách kotoučů. */
export function BarbellEnd({ kg, gender }: { kg: number | null; gender: Gender | null }) {
  const { colors } = useSettings();
  const { plates, collar } = meetPlates(kg ?? 0, gender);
  const steel = colors.textMuted;
  return (
    <View style={styles.bar} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      <View style={[styles.shaft, { backgroundColor: steel }]} />
      <View style={[styles.shoulder, { backgroundColor: steel }]} />
      {plates.map((p, i) => {
        const [w, h] = SIZE[String(p)];
        const white = p === 5 || p === 0.5;
        return (
          <View
            key={i}
            style={{
              width: w,
              height: H * h,
              marginRight: 1,
              borderRadius: 2,
              backgroundColor: PLATE_COLORS[String(p)],
              borderWidth: white ? 1 : 0,
              borderColor: steel,
            }}
          />
        );
      })}
      {collar && plates.length ? <View style={[styles.collar, { backgroundColor: steel }]} /> : null}
      <View style={[styles.sleeve, { backgroundColor: steel }]} />
    </View>
  );
}

/** Řádek „váha + naložená osa“. */
export function LiftLine({
  label,
  kg,
  gender,
  plus,
}: {
  label: string;
  kg: number | null;
  gender: Gender | null;
  plus?: boolean;
}) {
  const { settings } = useSettings();
  return (
    <LiftRow label={label} kg={kg} gender={gender} plus={plus}>
      <T style={BIG}>{kg ? formatNumber(toDisplay(kg, settings.unit), 0) : '–'}</T>
    </LiftRow>
  );
}

/** Totéž pro zápis: číslo se píše rovnou a kotouče se nakládají podle něj. */
export function LiftInput({
  label,
  value,
  onChange,
  kg,
  gender,
  plus,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  kg: number | null;
  gender: Gender | null;
  plus?: boolean;
}) {
  const { colors, settings } = useSettings();
  const [focused, setFocused] = React.useState(false);
  return (
    <LiftRow label={label} kg={kg} gender={gender} plus={plus}>
      <TextInput
        accessibilityLabel={`${label} (${settings.unit})`}
        value={value}
        onChangeText={(v) => onChange(v.replace(/[^0-9]/g, ''))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        keyboardType="number-pad"
        maxLength={3}
        placeholder="0"
        placeholderTextColor={colors.border}
        selectTextOnFocus
        style={[
          BIG,
          styles.input,
          { color: colors.text, borderBottomColor: focused ? colors.primary : colors.border },
          { outlineStyle: 'none' } as unknown as TextStyle,
        ]}
      />
    </LiftRow>
  );
}

function LiftRow({
  label,
  kg,
  gender,
  plus,
  children,
}: {
  label: string;
  kg: number | null;
  gender: Gender | null;
  plus?: boolean;
  children: React.ReactNode;
}) {
  const { settings } = useSettings();
  return (
    <View style={styles.row}>
      <T style={styles.plus} muted>
        {plus ? '+' : ''}
      </T>
      <View style={styles.number}>{children}</View>
      <View style={{ flex: 1 }}>
        <T v="small" muted>
          {`${label}, ${settings.unit}`}
        </T>
        <BarbellEnd kg={kg} gender={gender} />
      </View>
    </View>
  );
}

/** Součet pod silnou čarou, jako když se sčítá na papíře. */
export function TotalLine({ kg, label, note }: { kg: number | null; label: string; note?: string }) {
  const { colors, settings } = useSettings();
  return (
    <View style={[styles.total, { borderTopColor: colors.text }]}>
      <T style={styles.totalValue}>{kg ? formatWeight(kg, settings.unit, { suffix: false }) : '–'}</T>
      <View style={{ flex: 1, gap: 2 }}>
        <T v="h3">{`${label}, ${settings.unit}`}</T>
        {note ? (
          <T v="small" muted numberOfLines={3}>
            {note}
          </T>
        ) : null}
      </View>
    </View>
  );
}

/** stejná kurzíva jako u rekordů na profilu */
const ITALIC = [{ skewX: '-9deg' }] as const;
const BIG: TextStyle = {
  fontFamily: FONTS.black,
  fontSize: 44,
  lineHeight: 52,
  letterSpacing: -1.5,
  fontVariant: ['tabular-nums'],
  textAlign: 'right',
  transform: ITALIC as unknown as TextStyle['transform'],
};

const styles = StyleSheet.create({
  bar: { height: H, flexDirection: 'row', alignItems: 'center' },
  shaft: { flex: 1, height: 5 },
  shoulder: { width: 5, height: 18, borderRadius: 1, marginRight: 1 },
  collar: { width: 10, height: 18, borderRadius: 2 },
  sleeve: { width: 24, height: 9, borderTopRightRadius: 2, borderBottomRightRadius: 2 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6 },
  plus: { width: 28, fontFamily: FONTS.bold, fontSize: 24, lineHeight: 30 },
  number: { width: 108, marginRight: 20 },
  input: { width: 108, height: 60, padding: 0, borderBottomWidth: 2 },
  total: { flexDirection: 'row', alignItems: 'center', gap: 20, borderTopWidth: 3, marginTop: 8, paddingTop: 10 },
  totalValue: {
    width: 136,
    textAlign: 'right',
    fontFamily: FONTS.black,
    fontSize: 64,
    lineHeight: 72,
    letterSpacing: -2.5,
    fontVariant: ['tabular-nums'],
    transform: ITALIC as unknown as TextStyle['transform'],
  },
});
