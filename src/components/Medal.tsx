import React, { useId } from 'react';
import Svg, { Circle, Defs, G, LinearGradient, Path, Stop, Text } from 'react-native-svg';
import { FONTS } from '../lib/theme';

/** světlo → stín kovu, tmavá hrana a barva ražby */
const METAL = {
  1: { light: '#FFE58A', mid: '#EDB92E', dark: '#B97A0A', ink: '#7A4C00' },
  2: { light: '#FAFBFC', mid: '#C3CAD2', dark: '#7F8A96', ink: '#4A5560' },
  3: { light: '#F2BC8C', mid: '#C67C42', dark: '#83461C', ink: '#5E2E0E' },
} as const;

export type MedalRank = keyof typeof METAL;
export const MEDALS: MedalRank[] = [1, 2, 3];
export const isMedal = (rank: number | null): rank is MedalRank => rank === 1 || rank === 2 || rank === 3;

/** lístky vavřínu po levé straně (úhel od svislice dolů), pravá strana je zrcadlová */
const LEAVES = [28, 54, 80, 106, 132];

/** Medaile za 1.–3. místo: ražený kov s vavřínem na stuze v barvách trikolory. */
export function Medal({ rank, size = 40 }: { rank: MedalRank; size?: number }) {
  const m = METAL[rank];
  // víc medailí na obrazovce nesmí sdílet stejné id přechodu
  const id = `medal${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  // v malé velikosti by se vavřín slil do šmouhy
  const detail = size >= 36;
  return (
    <Svg width={size} height={size * 1.3} viewBox="0 0 60 78">
      <Defs>
        <LinearGradient id={`${id}a`} x1="0.15" y1="0" x2="0.85" y2="1">
          <Stop offset="0" stopColor={m.light} />
          <Stop offset="0.5" stopColor={m.mid} />
          <Stop offset="1" stopColor={m.dark} />
        </LinearGradient>
        <LinearGradient id={`${id}b`} x1="0.85" y1="1" x2="0.15" y2="0">
          <Stop offset="0" stopColor={m.light} />
          <Stop offset="1" stopColor={m.mid} />
        </LinearGradient>
      </Defs>
      {/* stuha: zadní a přední pruh se kříží nad očkem */}
      <Path d="M48 0H34L23 24h13z" fill="#003E71" />
      <Path d="M43.300 0H38.700L27.200 24h4.600z" fill="#FFFFFF" />
      <Path d="M12 0h14l11 24H24z" fill="#A50F15" />
      <Path d="M16.700 0h4.600l11.500 24h-4.600z" fill="#FFFFFF" />
      <Circle cx={30} cy={25.5} r={4} fill="none" stroke={m.dark} strokeWidth={2.4} />
      <Circle cx={30} cy={52} r={25} fill={m.dark} />
      <Circle cx={30} cy={52} r={23.8} fill={`url(#${id}a)`} />
      <Circle cx={30} cy={52} r={19.5} fill={`url(#${id}b)`} stroke={m.dark} strokeWidth={1} />
      {detail
        ? [1, -1].map((side) => (
            <G key={side} transform={`translate(30 52) scale(${side} 1)`}>
              {LEAVES.map((a) => (
                <Path
                  key={a}
                  transform={`rotate(${a}) translate(0 15.500) rotate(62)`}
                  d="M0 -4C2 -1.800 2 1.800 0 4C-2 1.800 -2 -1.800 0 -4z"
                  fill={m.ink}
                  opacity={0.6}
                />
              ))}
            </G>
          ))
        : null}
      <Text x={30} y={detail ? 60.5 : 63} fontSize={detail ? 24 : 31} fontFamily={FONTS.black} fill={m.ink} textAnchor="middle">
        {rank}
      </Text>
    </Svg>
  );
}
