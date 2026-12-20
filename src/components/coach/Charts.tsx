import React, { useState } from 'react';
import { View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { useSettings } from '../../providers/SettingsProvider';
import { T } from '../ui';

const H = 150;
/** šířka popisku pod sloupcem */
const LABEL_W = 44;

/** Sloupcový graf (tonáž po týdnech). */
export function BarChart({ bars, format }: { bars: { label: string; value: number }[]; format: (v: number) => string }) {
  const { colors } = useSettings();
  const [w, setW] = useState(0);
  const max = Math.max(1, ...bars.map((b) => b.value));
  const empty = bars.every((b) => !b.value);
  const gap = 6;
  const bw = w ? (w - gap * (bars.length - 1)) / bars.length : 0;
  return (
    <View style={{ gap: 6 }}>
      <T v="caption" muted>
        {empty ? ' ' : `max ${format(max)}`}
      </T>
      <View style={{ height: H }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        {w > 0 && (
          <Svg width={w} height={H}>
            {bars.map((b, i) => {
              // prázdný týden má nízký průhledný sloupek, aby osa nebyla prázdná
              const h = Math.max(4, (b.value / max) * (H - 4));
              return (
                <Rect
                  key={i}
                  x={i * (bw + gap)}
                  y={H - h}
                  width={bw}
                  height={h}
                  rx={5}
                  fill={i === bars.length - 1 ? colors.accentText : colors.primaryText}
                  opacity={b.value ? 1 : 0.2}
                />
              );
            })}
          </Svg>
        )}
      </View>
      {/* popisky jsou širší než sloupec (např. „24. 11.“), proto se centrují pod sloupcem a nepřetékají ořezem */}
      <View style={{ height: 16 }}>
        {w > 0 &&
          bars.map((b, i) =>
            bars.length <= 8 || (bars.length - 1 - i) % 3 === 0 ? (
              <T
                key={i}
                v="caption"
                muted
                numberOfLines={1}
                style={{
                  position: 'absolute',
                  width: LABEL_W,
                  left: Math.min(Math.max(i * (bw + gap) + bw / 2 - LABEL_W / 2, 0), w - LABEL_W),
                  textAlign: i === 0 && bw < LABEL_W ? 'left' : i === bars.length - 1 && bw < LABEL_W ? 'right' : 'center',
                  fontSize: 11,
                  fontWeight: '600',
                }}
              >
                {b.label}
              </T>
            ) : null,
          )}
      </View>
    </View>
  );
}
