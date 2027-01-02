import React, { useLayoutEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Glide } from '../../lib/glide';
import { useSettings } from '../../providers/SettingsProvider';
import { GlideView, MOVE_Y } from '../GlideView';
import { useFirstSeen } from '../Reveal';
import { T } from '../ui';
import { FONTS } from '../../lib/theme';

const H = 150;
const GAP = 4;
/** šířka popisku pod sloupcem */
const LABEL_W = 44;
/** prázdný týden má nízký průhledný sloupek, aby osa nebyla prázdná */
const LOW = 4;

/** Sloupcový graf (tonáž po týdnech). Napoprvé sloupce vyjedou, při změně období přejdou na nové hodnoty. */
export function BarChart({ bars, format }: { bars: { label: string; value: number }[]; format: (v: number) => string }) {
  const { colors } = useSettings();
  const [w, setW] = useState(0);
  const seen = useFirstSeen();
  const max = Math.max(1, ...bars.map((b) => b.value));
  const empty = bars.every((b) => !b.value);
  const n = bars.length;
  const bw = w ? (w - GAP * (n - 1)) / n : 0;
  // popisek posledního sloupce je opřený o kraj, předchozí se do něj nesmí opřít
  const every = n <= 8 ? 1 : Math.max(3, Math.ceil((66 - bw / 2) / (bw + GAP)));
  const heights = bars.map((b) => Math.max(LOW, (b.value / max) * H));

  // jiný počet sloupců: nové začnou ve výšce těch, které na jejich místě stály předtím
  const [set, setSet] = useState<{ n: number; heights: number[]; from: number[] | null }>({ n, heights, from: null });
  if (set.n !== n) setSet({ n, heights, from: set.heights });
  else if (set.heights.join() !== heights.join()) setSet({ ...set, heights });
  const start = (i: number) => (set.from ? set.from[Math.floor(((i + 0.5) / n) * set.from.length)] : 0);

  return (
    <View style={{ gap: 8 }}>
      <T v="caption" muted tabular>
        {empty ? ' ' : `max ${format(max)}`}
      </T>
      <View style={{ height: H }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        {w > 0 && (
          <View key={n} style={styles.bars}>
            {bars.map((b, i) => (
              <Bar
                key={i}
                from={start(i)}
                to={seen ? heights[i] : start(i)}
                color={i === n - 1 ? colors.accentText : colors.support}
                faint={!b.value}
              />
            ))}
          </View>
        )}
      </View>
      {/* popisky jsou širší než sloupec (např. „24. 11.“), proto se centrují pod sloupcem a nepřetékají ořezem */}
      <View style={{ height: 16 }}>
        {w > 0 &&
          bars.map((b, i) =>
            (n - 1 - i) % every === 0 ? (
              <T
                key={i}
                v="caption"
                muted
                tabular
                numberOfLines={1}
                style={[
                  styles.label,
                  {
                    left: Math.min(Math.max(i * (bw + GAP) + bw / 2 - LABEL_W / 2, 0), w - LABEL_W),
                    textAlign: i === 0 && bw < LABEL_W ? 'left' : i === n - 1 && bw < LABEL_W ? 'right' : 'center',
                  },
                ]}
              >
                {b.label}
              </T>
            ) : null,
          )}
      </View>
    </View>
  );
}

/** Sloupec má plnou výšku a zdola vyjíždí do okénka, výška se nemění. */
function Bar({ from, to, color, faint }: { from: number; to: number; color: string; faint: boolean }) {
  const [y] = useState(() => new Glide(H - from));
  useLayoutEffect(() => y.to(H - to, { response: 0.4 }), [y, to]);
  return (
    <View style={styles.window}>
      <GlideView glide={y} track={MOVE_Y} style={[styles.bar, { backgroundColor: color, opacity: faint ? 0.2 : 1 }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  bars: { flexDirection: 'row', gap: GAP, height: H },
  window: { flex: 1, overflow: 'hidden', borderBottomLeftRadius: 4, borderBottomRightRadius: 4 },
  bar: { height: H, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  label: { position: 'absolute', width: LABEL_W, fontFamily: FONTS.semi },
});
