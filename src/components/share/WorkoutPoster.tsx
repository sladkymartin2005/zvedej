import { Asset } from 'expo-asset';
import React from 'react';
import { Animated, Image, Platform, Text, View, type TextStyle, type ViewStyle } from 'react-native';
import { BRAND, FLAG, FONTS, lightPalette } from '../../lib/theme';
import { logAttempts, logTonnage, successRate } from '../../lib/training';
import type { WorkoutLog } from '../../lib/types';
import type { Unit } from '../../lib/units';
import { formatTonnage } from '../training/format';

const WORDMARK = require('../../../assets/images/wordmark.png');
const LOGO_RATIO = 1433 / 381;
/** rozměr návrhu; poměr 9 : 16 je stejný jako u obrázku ke sdílení */
export const POSTER = { width: 360, height: 640 };
const BOTTOM = 624;

/** Pruh otočený na výšku (čte se zdola nahoru): x = levý kraj, spodek = BOTTOM, thick = šířka po otočení. */
const upright = (u: number, x: number, length: number, thick: number): ViewStyle => ({
  position: 'absolute',
  left: (x + (thick - length) / 2) * u,
  top: (BOTTOM - (length + thick) / 2) * u,
  width: length * u,
  height: thick * u,
  transform: [{ rotate: '-90deg' }],
});

export interface PosterLabels {
  workoutDone: string;
  success: string;
  tonnage: string;
  minutes: string;
  /** jen na obrázku ke sdílení: co je Zvedej, pro lidi, kteří aplikaci neznají */
  tagline?: string;
}

/**
 * Plakát tréninku: logo a úspěšnost na výšku přes celou plochu.
 * Stejný je na obrazovce po tréninku i na obrázku ke sdílení. Rozměry se počítají z `width`.
 */
export function WorkoutPoster({
  width,
  log,
  unit,
  labels,
  rise,
}: {
  width: number;
  log: WorkoutLog;
  unit: Unit;
  labels: PosterLabels;
  /** 0 → 1: číslo se zvedne zespodu na místo */
  rise?: Animated.Value;
}) {
  const u = width / POSTER.width;
  const rate = successRate(logAttempts(log));
  const logo = { width: 608, height: 608 / LOGO_RATIO };
  // „100%“ je o číslici delší, musí se vejít pod čísla vpravo nahoře
  const size = rate === 100 ? 152 : 170;
  const line = size * 1.5;
  const small: TextStyle = { fontFamily: FONTS.medium, fontSize: 13 * u, lineHeight: 17 * u, color: lightPalette.textMuted };
  const stat = (value: string, label: string) => (
    <View>
      <Text style={{ fontFamily: FONTS.logo, fontSize: 36 * u, lineHeight: 42 * u, letterSpacing: -0.7 * u, color: FLAG.blue }}>
        {value}
      </Text>
      <Text style={small}>{label}</Text>
    </View>
  );
  return (
    <View style={{ width, height: POSTER.height * u, backgroundColor: FLAG.white }}>
      <View style={upright(u, 8, logo.width, logo.height)}>
        {Platform.OS === 'web' ? (
          // na webu obyčejný <img>, html2canvas ho vykreslí ostře
          React.createElement('img', {
            src: Asset.fromModule(WORDMARK).uri,
            alt: 'Zvedej!',
            style: { width: '100%', height: '100%', display: 'block' },
          })
        ) : (
          <Image source={WORDMARK} style={{ width: '100%', height: '100%' }} accessibilityLabel="Zvedej!" />
        )}
      </View>
      {labels.tagline ? (
        <View style={upright(u, 142, 420, 26)}>
          <Text style={{ fontFamily: FONTS.bold, fontSize: 19 * u, lineHeight: 26 * u, color: FLAG.blue }}>{labels.tagline}</Text>
        </View>
      ) : null}
      <View style={{ position: 'absolute', left: 212 * u, top: 28 * u, gap: 12 * u }}>
        <Text style={{ fontFamily: FONTS.black, fontSize: 18 * u, lineHeight: 22 * u, width: 90 * u, color: FLAG.blue }}>
          {labels.workoutDone}
        </Text>
        {stat(formatTonnage(logTonnage(log), unit), labels.tonnage)}
        {log.durationMin ? stat(String(log.durationMin), labels.minutes) : null}
      </View>
      {rate !== null ? (
        <Animated.View
          accessible
          accessibilityLabel={`${rate} % ${labels.success}`}
          style={[
            { position: 'absolute', left: 0, top: 0, width, height: POSTER.height * u },
            rise && {
              opacity: rise,
              transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [90 * u, 0] }) }],
            },
          ]}
        >
          <View style={upright(u, 212 - size * 0.45, 460, line)}>
            <Text
              numberOfLines={1}
              style={{
                fontFamily: FONTS.logo,
                fontSize: size * u,
                lineHeight: line * u,
                letterSpacing: -0.03 * size * u,
                color: BRAND,
              }}
            >{`${rate}%`}</Text>
          </View>
          <View style={upright(u, 330, 300, 22)}>
            <Text style={{ fontFamily: FONTS.bold, fontSize: 16 * u, lineHeight: 22 * u, color: BRAND }}>{labels.success}</Text>
          </View>
        </Animated.View>
      ) : null}
    </View>
  );
}
