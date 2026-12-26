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
export const POSTER = { width: 360, height: 356, shareHeight: 640 };
/** logo na výšku: levý kraj, délka a šířka po otočení */
const LOGO = { x: 20, length: 300, thick: 300 / LOGO_RATIO };
/** sloupec vedle loga: všechno v něm začíná na stejné levé hraně */
const LEFT = 132;

export interface PosterLabels {
  workoutDone: string;
  success: string;
  tonnage: string;
  time: string;
  /** jen na obrázku ke sdílení: výzva a co je Zvedej, pro lidi, kteří aplikaci neznají */
  invite?: { title: string; text: string };
}

/**
 * Plakát tréninku: vlevo logo na výšku, vpravo sloupec s nadpisem, úspěšností a čísly.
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
  const top = invite ? 94 : (height - LOGO.length) / 2;
  // „100“ je o číslici delší
  const size = rate === 100 ? 84 : 112;
  const muted = (fontSize: number): TextStyle => ({
    fontFamily: FONTS.medium,
    fontSize: fontSize * u,
    lineHeight: fontSize * 1.3 * u,
    color: lightPalette.textMuted,
  });
  const stat = (value: string, label: string) => (
    <View style={{ minWidth: 88 * u }}>
      <Text style={{ fontFamily: FONTS.black, fontSize: 24 * u, lineHeight: 31 * u, color: FLAG.blue }}>{value}</Text>
      <Text style={muted(14)}>{label}</Text>
    </View>
  );
  return (
    <View style={{ width, height: height * u, backgroundColor: FLAG.white }}>
      <View
        style={{
          position: 'absolute',
          left: (LOGO.x + (LOGO.thick - LOGO.length) / 2) * u,
          top: (top + (LOGO.length - LOGO.thick) / 2) * u,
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
      <View
        style={{
          position: 'absolute',
          left: LEFT * u,
          right: 0,
          // řádky textu mají nahoře a dole volné místo, písmena tak lícují s logem
          top: (top - 2) * u,
          height: (LOGO.length + 5) * u,
          justifyContent: 'space-between',
        }}
      >
        <Text style={{ fontFamily: FONTS.logo, fontSize: 30 * u, lineHeight: 38 * u, letterSpacing: -0.9 * u, color: FLAG.blue }}>
          {labels.workoutDone}
        </Text>
        {rate !== null ? (
          <Animated.View
            accessible
            accessibilityLabel={`${rate} % ${labels.success}`}
            style={
              rise && {
                opacity: rise,
                transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [60 * u, 0] }) }],
              }
            }
          >
            <Text
              // skloněná číslice přesahuje doleva, bez okraje by se uřízla
              style={{
                paddingLeft: 8 * u,
                marginLeft: -8 * u,
                fontFamily: FONTS.logo,
                fontSize: size * u,
                lineHeight: size * 1.05 * u,
                letterSpacing: -0.03 * size * u,
                color: BRAND,
              }}
            >
              {`${rate}%`}
            </Text>
            <Text style={muted(17)}>{labels.success}</Text>
          </Animated.View>
        ) : null}
        <View style={{ flexDirection: 'row', gap: 20 * u }}>
          {stat(formatTonnage(logTonnage(log), unit), labels.tonnage)}
          {log.durationMin ? stat(`${log.durationMin} min`, labels.time) : null}
        </View>
      </View>
      {invite ? (
        <View style={{ position: 'absolute', left: LEFT * u, top: (top + LOGO.length + 64) * u }}>
          <Text
            style={{ fontFamily: FONTS.logo, fontSize: 34 * u, lineHeight: 42 * u, letterSpacing: -0.7 * u, color: FLAG.blue }}
          >
            {invite.title}
          </Text>
          <Text style={{ ...muted(16), width: 200 * u }}>{invite.text}</Text>
        </View>
      ) : null}
    </View>
  );
}
