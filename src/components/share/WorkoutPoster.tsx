import { Asset } from 'expo-asset';
import React from 'react';
import { Animated, Image, Platform, Text, View, type TextStyle } from 'react-native';
import { BRAND, FLAG, FONTS, lightPalette } from '../../lib/theme';
import { logAttempts, logTonnage, successRate } from '../../lib/training';
import type { WorkoutLog } from '../../lib/types';
import type { Unit } from '../../lib/units';
import { formatTonnage } from '../training/format';

const WORDMARK = require('../../../assets/images/wordmark.png');
const LOGO_RATIO = 1433 / 381;
/** rozměr návrhu; poměr 9 : 16 je stejný jako u obrázku ke sdílení */
export const POSTER = { width: 360, height: 640 };
const PAD = 16;
/** modrý pruh s výzvou dole na obrázku ke sdílení */
const STRIP = 78;
/** levý kraj čísel */
const LEFT = 158;

export interface PosterLabels {
  workoutDone: string;
  success: string;
  tonnage: string;
  minutes: string;
  /** jen na obrázku ke sdílení: výzva a co je Zvedej, pro lidi, kteří aplikaci neznají */
  invite?: { title: string; text: string };
}

/**
 * Plakát tréninku: logo na výšku přes celou plochu, vedle něj velká úspěšnost.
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
  const { invite } = labels;
  const bottom = POSTER.height - (invite ? STRIP : 0);
  const logo = { length: bottom - 2 * PAD, thick: (bottom - 2 * PAD) / LOGO_RATIO };
  // „100“ je o číslici delší
  const size = rate === 100 ? 112 : 128;
  const line = size * 1.1;
  const small: TextStyle = { fontFamily: FONTS.medium, fontSize: 13 * u, lineHeight: 17 * u, color: lightPalette.textMuted };
  const stat = (value: string, label: string) => (
    <View>
      <Text style={{ fontFamily: FONTS.logo, fontSize: 32 * u, lineHeight: 38 * u, letterSpacing: -0.6 * u, color: FLAG.blue }}>
        {value}
      </Text>
      <Text style={small}>{label}</Text>
    </View>
  );
  return (
    <View style={{ width, height: POSTER.height * u, backgroundColor: FLAG.white }}>
      <View
        style={{
          position: 'absolute',
          left: (8 + (logo.thick - logo.length) / 2) * u,
          top: (bottom - PAD - (logo.length + logo.thick) / 2) * u,
          width: logo.length * u,
          height: logo.thick * u,
          transform: [{ rotate: '-90deg' }],
        }}
      >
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
      <Text
        style={{
          position: 'absolute',
          left: 212 * u,
          top: 30 * u,
          width: 100 * u,
          fontFamily: FONTS.black,
          fontSize: 18 * u,
          lineHeight: 22 * u,
          color: FLAG.blue,
        }}
      >
        {labels.workoutDone}
      </Text>
      {rate !== null ? (
        <Animated.View
          accessible
          accessibilityLabel={`${rate} % ${labels.success}`}
          style={[
            { position: 'absolute', left: LEFT * u, right: 0, bottom: (POSTER.height - bottom + 150) * u },
            rise && {
              opacity: rise,
              transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [60 * u, 0] }) }],
            },
          ]}
        >
          <Text
            numberOfLines={1}
            style={{
              fontFamily: FONTS.logo,
              fontSize: size * u,
              lineHeight: line * u,
              letterSpacing: -0.04 * size * u,
              color: BRAND,
            }}
          >
            {rate}
          </Text>
          <Text
            style={{ fontFamily: FONTS.black, fontSize: 16 * u, lineHeight: 22 * u, color: BRAND }}
          >{`% ${labels.success}`}</Text>
        </Animated.View>
      ) : null}
      <View style={{ position: 'absolute', left: LEFT * u, top: (bottom - 96) * u, flexDirection: 'row', gap: 22 * u }}>
        {stat(formatTonnage(logTonnage(log), unit), labels.tonnage)}
        {log.durationMin ? stat(String(log.durationMin), labels.minutes) : null}
      </View>
      {invite ? (
        <View
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            height: STRIP * u,
            paddingHorizontal: 22 * u,
            justifyContent: 'center',
            backgroundColor: FLAG.blue,
          }}
        >
          <Text style={{ fontFamily: FONTS.logo, fontSize: 28 * u, lineHeight: 34 * u, color: FLAG.white }}>{invite.title}</Text>
          <Text style={{ fontFamily: FONTS.semi, fontSize: 15 * u, lineHeight: 20 * u, color: FLAG.white }}>{invite.text}</Text>
        </View>
      ) : null}
    </View>
  );
}
