import { Asset } from 'expo-asset';
import React from 'react';
import { Animated, Image, Platform, Text, View, type TextStyle } from 'react-native';
import { BRAND, FLAG, FONTS, lightPalette } from '../../lib/theme';
import { logAttempts, logTonnage, successRate } from '../../lib/training';
import type { WorkoutLog } from '../../lib/types';
import type { Unit } from '../../lib/units';
import { formatTonnage } from '../training/format';

const WORDMARK = require('../../../assets/images/wordmark-allwhite.png');
const LOGO_RATIO = 1433 / 381;
/** rozměry návrhu, stejný poměr 9 : 16 jako obrázek ke sdílení */
const DESIGN = { width: 360, height: 640 };
/** modrý pruh vlevo a v něm logo na výšku */
const BAND = 124;
const LOGO = { length: 400, thick: 400 / LOGO_RATIO, bottom: 36 };
/** sloupec vedle pruhu: všechno v něm začíná na stejné levé hraně */
const COLUMN = { left: 164, right: 18, maxWidth: 200, top: 40, bottom: 36 };

export interface PosterLabels {
  workoutDone: string;
  success: string;
  tonnage: string;
  time: string;
  /** jen na obrázku ke sdílení: výzva a co je Zvedej, pro lidi, kteří aplikaci neznají */
  invite?: { title: string; text: string };
}

/**
 * Plakát tréninku: vlevo modrý pruh s bílým logem na výšku, vpravo nadpis, úspěšnost a čísla.
 * Stejný je na obrazovce po tréninku (dole má tlačítka) i na obrázku ke sdílení (dole má výzvu).
 */
export function WorkoutPoster({
  width,
  height,
  log,
  unit,
  labels,
  rise,
  insetTop = 0,
  insetBottom = 0,
  footer,
}: {
  width: number;
  height: number;
  log: WorkoutLog;
  unit: Unit;
  labels: PosterLabels;
  /** 0 → 1: číslo se zvedne zespodu na místo */
  rise?: Animated.Value;
  /** výřez a spodní lišta telefonu: pruh jde až pod ně, obsah ne */
  insetTop?: number;
  insetBottom?: number;
  /** tlačítka pod čísly */
  footer?: React.ReactNode;
}) {
  const u = Math.min(width / DESIGN.width, (height - insetTop - insetBottom) / DESIGN.height);
  const rate = successRate(logAttempts(log));
  const { invite } = labels;
  // „100“ je o číslici delší
  const size = rate === 100 ? 66 : 88;
  const logoBottom = insetBottom + LOGO.bottom * u;
  const title = (fontSize: number): TextStyle => ({
    fontFamily: FONTS.logo,
    fontSize: fontSize * u,
    lineHeight: fontSize * u,
    letterSpacing: -0.03 * fontSize * u,
    color: FLAG.blue,
  });
  const muted = (fontSize: number): TextStyle => ({
    fontFamily: FONTS.medium,
    fontSize: fontSize * u,
    lineHeight: fontSize * 1.3 * u,
    color: lightPalette.textMuted,
  });
  const stat = (value: string, unitLabel: string, label: string) => (
    <View>
      <Text style={{ fontFamily: FONTS.black, fontSize: 28 * u, lineHeight: 34 * u, letterSpacing: -0.8 * u, color: FLAG.blue }}>
        {value}
        <Text style={{ fontSize: 15 * u, letterSpacing: 0 }}>{`\u00A0${unitLabel}`}</Text>
      </Text>
      <Text style={muted(14)}>{label}</Text>
    </View>
  );
  const tonnage = formatTonnage(logTonnage(log), unit);
  // „4,28 t“, „12,5k lb“: jednotka je menší než číslo
  const split = tonnage.lastIndexOf(' ');
  return (
    <View style={{ width, height, backgroundColor: FLAG.white, overflow: 'hidden' }}>
      <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: BAND * u, backgroundColor: FLAG.blue }} />
      <View
        style={{
          position: 'absolute',
          // otáčí se kolem středu
          left: ((BAND - LOGO.length) / 2) * u,
          bottom: logoBottom + ((LOGO.length - LOGO.thick) / 2) * u,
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
          left: COLUMN.left * u,
          width: Math.min(width - (COLUMN.left + COLUMN.right) * u, COLUMN.maxWidth * u),
          top: insetTop + COLUMN.top * u,
          bottom: insetBottom + COLUMN.bottom * u,
          justifyContent: 'space-between',
        }}
      >
        <Text style={title(42)}>{labels.workoutDone}</Text>
        <View style={{ gap: 26 * u }}>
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
                style={{ ...title(size), lineHeight: size * 1.05 * u, paddingLeft: 8 * u, marginLeft: -8 * u, color: BRAND }}
              >
                {`${rate}%`}
              </Text>
              <Text style={muted(16)}>{labels.success}</Text>
            </Animated.View>
          ) : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 18 * u, rowGap: 12 * u }}>
            {stat(tonnage.slice(0, split), tonnage.slice(split + 1), labels.tonnage)}
            {log.durationMin ? stat(`${log.durationMin}`, 'min', labels.time) : null}
          </View>
        </View>
        {invite ? (
          <View style={{ gap: 6 * u }}>
            <Text style={title(36)}>{invite.title}</Text>
            <Text style={muted(16)}>{invite.text}</Text>
          </View>
        ) : null}
        {footer}
      </View>
    </View>
  );
}
