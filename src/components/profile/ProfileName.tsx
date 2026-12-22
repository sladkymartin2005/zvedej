import React, { useState } from 'react';
import { Platform, StyleSheet, Text, View, type TextStyle } from 'react-native';
import { FONTS } from '../../lib/theme';
import { useSettings } from '../../providers/SettingsProvider';

const MAX = 44;
/** ubírá sousedním řádkům výšku, kterou písmo nechává nad a pod písmeny */
const LINE = 0.98;

/** Velké jméno kurzívou: křestní obrysem, příjmení plné. Dlouhé se zmenší, aby se vešlo na řádek. */
export function ProfileName({ firstName, lastName }: { firstName: string; lastName: string }) {
  const [width, setWidth] = useState(0);
  return (
    <View
      style={{ flex: 1 }}
      accessible
      accessibilityRole="header"
      accessibilityLabel={`${firstName} ${lastName}`.trim()}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      <Line text={firstName || (lastName ? '' : '—')} room={width} outline={!!lastName} />
      <Line text={lastName} room={width} />
    </View>
  );
}

function Line({ text, room, outline }: { text: string; room: number; outline?: boolean }) {
  const { colors } = useSettings();
  const [natural, setNatural] = useState(0);
  if (!text) return null;
  const spacing = outline ? -0.01 : -0.055;
  // zkosení přidá na šířce asi šestinu výšky písma, proto rezerva
  const size = natural && room ? Math.min(MAX, Math.floor((MAX * room) / (natural + MAX * 0.16))) : MAX;
  return (
    <View style={{ opacity: natural && room ? 1 : 0 }}>
      {/* neviditelná předloha v plné velikosti, podle které se jméno zmenší */}
      <View style={styles.measure} pointerEvents="none" aria-hidden>
        <Text
          numberOfLines={1}
          style={[styles.name, { fontSize: MAX, letterSpacing: MAX * spacing }]}
          onLayout={(e) => setNatural(e.nativeEvent.layout.width)}
        >
          {text}
        </Text>
      </View>
      <Text
        style={[
          styles.name,
          styles.shown,
          { color: colors.nameText, fontSize: size, lineHeight: Math.round(size * LINE), letterSpacing: size * spacing },
          outline && outlined(colors.nameText, colors.bg, size),
        ]}
      >
        {text}
      </Text>
    </View>
  );
}

/** Obrys umí jen web; v nativní aplikaci zůstane křestní jméno plné. */
function outlined(line: string, fill: string, size: number): TextStyle | null {
  if (Platform.OS !== 'web') return null;
  return {
    color: fill,
    WebkitTextStroke: `${Math.max(2.5, size / 14).toFixed(1)}px ${line}`,
    paintOrder: 'stroke fill',
  } as TextStyle;
}

const styles = StyleSheet.create({
  // široká obálka, aby předlohu nezúžil rodič
  measure: { position: 'absolute', width: 3000, height: 0, overflow: 'hidden', opacity: 0, alignItems: 'flex-start' },
  name: { fontFamily: FONTS.black, alignSelf: 'flex-start' },
  shown: { transform: [{ skewX: '-9deg' }], ...(Platform.OS === 'web' ? ({ whiteSpace: 'pre' } as TextStyle) : null) },
});
