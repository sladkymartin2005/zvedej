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
/** rozměry návrhu; na obrázku ke sdílení (9 : 16) je dole navíc výzva */
export const POSTER = { width: 360, height: 492, shareHeight: 640 };
/** logo na výšku: levý kraj, délka a šířka po otočení */
const LOGO = { x: 20, length: 440, thick: 440 / LOGO_RATIO };
/** levý kraj čísel */
const LEFT = 134;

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
  const height = invite ? POSTER.shareHeight : POSTER.height;
  const top = invite ? 44 : 28;
  const bottom = top + LOGO.length;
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
    <View style={{ width, height: height * u, backgroundColor: FLAG.white }}>
      <View
        style={{
          position: 'absolute',
          left: (LOGO.x + (LOGO.thick - LOGO.length) / 2) * u,
          top: (bottom - (LOGO.length + LOGO.thick) / 2) * u,
          width: LOGO.length * u,
          height: LOGO.thick * u,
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
          left: 158 * u,
          right: 0,
          top: (top - 6) * u,
          fontFamily: FONTS.logo,
          fontSize: 48 * u,
          lineHeight: 50 * u,
          letterSpacing: -1 * u,
          color: FLAG.blue,
        }}
      >
        {labels.workoutDone.replace(' ', '\n')}
      </Text>
      {rate !== null ? (
        <Animated.View
          accessible
          accessibilityLabel={`${rate} % ${labels.success}`}
          style={[
            { position: 'absolute', left: LEFT * u, right: 0, bottom: (height - bottom + 96) * u },
            rise && {
              opacity: rise,
              transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [60 * u, 0] }) }],
            },
          ]}
        >
          <Text
            // skloněná číslice přesahuje doleva, bez okraje by se uřízla
            style={{
              paddingLeft: 8 * u,
              marginLeft: -8 * u,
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
      <View style={{ position: 'absolute', left: LEFT * u, top: (bottom - 57) * u, flexDirection: 'row', gap: 22 * u }}>
        {stat(formatTonnage(logTonnage(log), unit), labels.tonnage)}
        {log.durationMin ? stat(String(log.durationMin), labels.minutes) : null}
      </View>
      {invite ? (
        <View style={{ position: 'absolute', left: 22 * u, top: (bottom + 40) * u }}>
          <Text style={{ fontFamily: FONTS.logo, fontSize: 40 * u, lineHeight: 48 * u, letterSpacing: -0.8 * u, color: BRAND }}>
            {invite.title}
          </Text>
          <Text style={{ fontFamily: FONTS.bold, fontSize: 16 * u, lineHeight: 22 * u, color: FLAG.blue }}>{invite.text}</Text>
        </View>
      ) : null}
    </View>
  );
}
