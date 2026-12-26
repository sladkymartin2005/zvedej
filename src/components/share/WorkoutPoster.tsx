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
/** sloupec vpravo od loga: všechno v něm začíná na stejné levé hraně jako nadpis */
const COLUMN = { left: 160, width: 172 };

export interface PosterLabels {
  workoutDone: string;
  success: string;
  tonnage: string;
  minutes: string;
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
  // logo je stejně vysoké jako sloupec vedle něj; `thick` je jeho šířka po otočení
  const length = invite ? 484 : 440;
  const logo = { x: invite ? 18 : 20, length, thick: length / LOGO_RATIO };
  const top = (height - length) / 2;
  // „100“ je o číslici delší
  const size = rate === 100 ? 88 : 112;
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
          left: (logo.x + (logo.thick - logo.length) / 2) * u,
          top: (top + (logo.length - logo.thick) / 2) * u,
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
      <View
        style={{
          position: 'absolute',
          left: COLUMN.left * u,
          right: 0,
          // řádky textu mají nahoře a dole volné místo, písmena tak lícují s logem
          top: (top - 6) * u,
          height: (length + 10) * u,
          justifyContent: 'space-between',
        }}
      >
        <Text style={{ fontFamily: FONTS.logo, fontSize: 48 * u, lineHeight: 50 * u, letterSpacing: -1 * u, color: FLAG.blue }}>
          {labels.workoutDone.replace(' ', '\n')}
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
                letterSpacing: -0.04 * size * u,
                color: BRAND,
              }}
            >
              {rate}
              <Text style={{ fontSize: size * 0.5 * u, letterSpacing: 0 }}>%</Text>
            </Text>
            {/* pruh zaplněný podle úspěšnosti, skloněný jako písmo loga */}
            <View
              style={{
                width: COLUMN.width * u,
                height: 12 * u,
                marginTop: -0.09 * size * u,
                marginBottom: 10 * u,
                marginLeft: 1 * u,
                backgroundColor: lightPalette.primarySoft,
                transform: [{ skewX: '-12deg' }],
              }}
            >
              <View style={{ width: `${rate}%`, height: '100%', backgroundColor: BRAND }} />
            </View>
            <Text style={{ fontFamily: FONTS.black, fontSize: 18 * u, lineHeight: 24 * u, color: BRAND }}>{labels.success}</Text>
          </Animated.View>
        ) : null}
        <View style={{ flexDirection: 'row', gap: 22 * u }}>
          {stat(formatTonnage(logTonnage(log), unit), labels.tonnage)}
          {log.durationMin ? stat(String(log.durationMin), labels.minutes) : null}
        </View>
        {invite ? (
          <View>
            <Text style={{ fontFamily: FONTS.logo, fontSize: 40 * u, lineHeight: 46 * u, letterSpacing: -0.8 * u, color: BRAND }}>
              {invite.title}
            </Text>
            <Text style={{ width: 190 * u, fontFamily: FONTS.bold, fontSize: 16 * u, lineHeight: 21 * u, color: FLAG.blue }}>
              {invite.text}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}
