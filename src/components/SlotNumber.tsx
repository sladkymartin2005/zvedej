import React, { useEffect, useLayoutEffect, useState } from 'react';
import { StyleSheet, View, type StyleProp, type TextStyle } from 'react-native';
import { Glide } from '../lib/glide';
import { slotCells, slotDirection } from '../lib/slot';
import { GlideView, type Track } from './GlideView';
import { T } from './ui';

/** hodnota doplněná hned po otevření (načtení) se ukáže rovnou, točí se až změny od člověka */
const SETTLE_MS = 400;

/**
 * Číslo, které se při změně přetočí: změněné číslice odjedou a nové přijedou, nahoru při zvýšení, dolů při snížení.
 * Nezměněné číslice stojí. Další změna naváže tam, kde číslice právě jsou. Celé trvá do půl vteřiny.
 */
export function SlotNumber({ text, height, style }: { text: string; height: number; style?: StyleProp<TextStyle> }) {
  const [last, setLast] = useState({ text, up: true });
  const [live, setLive] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLive(true), SETTLE_MS);
    return () => clearTimeout(timer);
  }, []);
  // směr platí pro celé číslo, ne pro jednotlivé číslice (z 199 na 200 jede všechno nahoru)
  if (last.text !== text) setLast({ text, up: slotDirection(last.text, text) });
  const line = [style, { height, lineHeight: height }];
  return (
    <View accessible accessibilityLabel={text} style={styles.row}>
      {slotCells(text).map(({ key, char, digit }) =>
        digit ? (
          <Reel key={key} char={char} up={last.up} live={live} height={height} style={line} />
        ) : (
          <T key={key} style={line}>
            {char}
          </T>
        ),
      )}
    </View>
  );
}

interface ReelProps {
  char: string;
  up: boolean;
  /** false = číslo se teprve otevřelo, nic se netočí */
  live: boolean;
  height: number;
  style: StyleProp<TextStyle>;
}

/** Jedna číslice. Místa jsou pod sebou, `at` je to, na kterém má číslice skončit. */
function Reel({ char, up, live, height, style }: ReelProps) {
  const [glide] = useState(() => new Glide(0, 0.004));
  const [reel, setReel] = useState(() => {
    // číslice, která k číslu přibyla, přijede z prázdného místa
    const at = live ? (up ? 1 : -1) : 0;
    return { char, at, places: [{ at, char }] };
  });

  if (reel.char !== char) {
    if (!live) {
      setReel({ char, at: reel.at, places: [{ at: reel.at, char }] });
    } else {
      const x = glide.value;
      const at = up ? Math.ceil(x) + 1 : Math.floor(x) - 1;
      setReel({ char, at, places: [...reel.places.filter((p) => Math.abs(p.at - x) < 1), { at, char }] });
    }
  }

  useLayoutEffect(() => glide.to(reel.at, { response: 0.32 }), [glide, reel.at]);

  const track: Track = { input: [0, 1], translateY: [0, -height], extend: true };
  return (
    <View style={styles.window} aria-hidden importantForAccessibility="no-hide-descendants">
      {/* drží šířku a výšku číslice */}
      <T style={[style, styles.ghost]}>{char}</T>
      <GlideView glide={glide} track={track} style={StyleSheet.absoluteFill}>
        {reel.places.map((p) => (
          <T key={p.at} style={[style, styles.place, { top: p.at * height }]}>
            {p.char}
          </T>
        ))}
      </GlideView>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  window: { overflow: 'hidden' },
  ghost: { opacity: 0 },
  place: { position: 'absolute', left: 0, right: 0, textAlign: 'center' },
});
