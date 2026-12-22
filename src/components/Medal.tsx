import React from 'react';
import Svg, { Circle, Path, Text } from 'react-native-svg';
import { FONTS } from '../lib/theme';

const METAL = {
  1: { face: '#F2C230', edge: '#C08A12', ink: '#5C3F00' },
  2: { face: '#CDD3DA', edge: '#8D97A3', ink: '#37404B' },
  3: { face: '#D08B52', edge: '#96572A', ink: '#4A2508' },
} as const;

export type MedalRank = keyof typeof METAL;
export const MEDALS: MedalRank[] = [1, 2, 3];
export const isMedal = (rank: number | null): rank is MedalRank => rank === 1 || rank === 2 || rank === 3;

/** Medaile za 1.–3. místo na stuze v barvách trikolory. */
export function Medal({ rank, size = 24 }: { rank: MedalRank; size?: number }) {
  const m = METAL[rank];
  return (
    <Svg width={size} height={size * 1.25} viewBox="0 0 24 30">
      <Path d="M4 0h7l3 11H9z" fill="#D7141A" />
      <Path d="M20 0h-7l-3 11h5z" fill="#11457E" />
      <Circle cx={12} cy={19} r={10} fill={m.face} stroke={m.edge} strokeWidth={1.5} />
      <Text x={12} y={23.2} fontSize={12} fontFamily={FONTS.black} fill={m.ink} textAnchor="middle">
        {rank}
      </Text>
    </Svg>
  );
}
