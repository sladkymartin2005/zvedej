import React, { useState } from 'react';
import { Platform, StyleSheet, Text, View, type TextStyle } from 'react-native';
import { NAME_LINE } from '../../lib/profileFit';
import { FONTS } from '../../lib/theme';
import { useSettings } from '../../providers/SettingsProvider';

/** velikost neviditelné předlohy, podle které se měří šířka */
const MAX = 44;

/** zkosení přidá na šířce asi šestinu výšky písma */
const SKEW_ROOM = MAX * 0.16;

/**
 * Velké jméno kurzívou: křestní modrým obrysem, příjmení plné červené, obě stejně velká.
 * Velikost určuje to delší z nich, aby se vešlo na řádek.
 */
export function ProfileName({ firstName, lastName, max = MAX }: { firstName: string; lastName: string; max?: number }) {
  const [room, setRoom] = useState(0);
  const [widths, setWidths] = useState<Record<string, number>>({});
  const lines = [
    { text: firstName || (lastName ? '' : '—'), outline: !!lastName },
    { text: lastName, outline: false },
  ].filter((l) => l.text);
  const key = (l: { text: string; outline: boolean }) => `${l.outline}:${l.text}`;
  const ready = room > 0 && lines.every((l) => widths[key(l)]);
  const longest = Math.max(...lines.map((l) => widths[key(l)] ?? 0));
  const size = ready ? Math.min(max, Math.floor((MAX * room) / (longest + SKEW_ROOM))) : max;
  return (
    <View
      style={{ flex: 1 }}
      accessible
      accessibilityRole="header"
      accessibilityLabel={`${firstName} ${lastName}`.trim()}
      onLayout={(e) => setRoom(e.nativeEvent.layout.width)}
    >
      {lines.map((l) => (
        <Line
          key={key(l)}
          text={l.text}
          outline={l.outline}
          size={size}
          visible={ready}
          onMeasure={(w) => setWidths((all) => ({ ...all, [key(l)]: w }))}
        />
      ))}
    </View>
  );
}

function Line({
  text,
  outline,
  size,
  visible,
  onMeasure,
}: {
  text: string;
  outline: boolean;
  size: number;
  visible: boolean;
  /** šířka textu v plné velikosti */
  onMeasure: (width: number) => void;
}) {
  const { colors } = useSettings();
  const color = outline ? colors.support : colors.nameText;
  const spacing = outline ? -0.01 : -0.055;
  return (
    <View style={{ opacity: visible ? 1 : 0 }}>
      {/* neviditelná předloha v plné velikosti, podle které se jméno zmenší */}
      <View style={styles.measure} pointerEvents="none" aria-hidden>
        <Text
          numberOfLines={1}
          style={[styles.name, { fontSize: MAX, letterSpacing: MAX * spacing }]}
          onLayout={(e) => onMeasure(e.nativeEvent.layout.width)}
        >
          {text}
        </Text>
      </View>
      <Text
        style={[
          styles.name,
          styles.shown,
          { color, fontSize: size, lineHeight: Math.round(size * NAME_LINE), letterSpacing: size * spacing },
          outline && outlined(color, colors.bg, size),
        ]}
      >
        {text}
      </Text>
    </View>
  );
}

/** Obrys umí jen web; v nativní aplikaci zůstane křestní jméno plné (modré). */
export function outlined(line: string, fill: string, size: number): TextStyle | null {
  if (Platform.OS !== 'web') return null;
  return {
    color: fill,
    WebkitTextStroke: `${Math.max(2, size / 16).toFixed(1)}px ${line}`,
    paintOrder: 'stroke fill',
  } as TextStyle;
}

const styles = StyleSheet.create({
  // široká obálka, aby předlohu nezúžil rodič
  measure: { position: 'absolute', width: 3000, height: 0, overflow: 'hidden', opacity: 0, alignItems: 'flex-start' },
  name: { fontFamily: FONTS.black, alignSelf: 'flex-start' },
  shown: { transform: [{ skewX: '-9deg' }], ...(Platform.OS === 'web' ? ({ whiteSpace: 'pre' } as TextStyle) : null) },
});
