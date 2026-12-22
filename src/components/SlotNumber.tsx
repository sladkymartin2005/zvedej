import React, { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View, type StyleProp, type TextStyle } from 'react-native';
import { useReducedMotion } from '../lib/motion';
import { T } from './ui';

// kotouč má číslice 0–9 čtyřikrát pod sebou, aby se mohl protočit víckrát dokola
const STRIP = Array.from({ length: 40 }, (_, i) => i % 10);

/** Číslo, jehož číslice se při změně protočí jako válce výherního automatu a zastavují se zleva. */
export function SlotNumber({ text, height, style }: { text: string; height: number; style?: StyleProp<TextStyle> }) {
  // hodnota uložená dřív se při otevření ukáže rovnou, točí se až změny
  const [opened, setOpened] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setOpened(true), 0);
    return () => clearTimeout(id);
  }, []);
  const line = [style, { height, lineHeight: height }];
  const chars = [...text];
  return (
    <View accessible accessibilityLabel={text} style={styles.row}>
      {chars.map((c, i) => {
        // klíč podle místa od konce: jednotky zůstanou jednotkami, i když číslice přibude
        const key = chars.length - i;
        return /\d/.test(c) ? (
          <Reel key={`d${key}`} digit={Number(c)} order={i} spinIn={opened} text={text} height={height} style={line} />
        ) : (
          <T key={`c${key}`} style={line}>
            {c === ' ' ? '\u00a0' : c}
          </T>
        );
      })}
    </View>
  );
}

function Reel({
  digit,
  order,
  spinIn,
  text,
  height,
  style,
}: {
  digit: number;
  order: number;
  spinIn: boolean;
  text: string;
  height: number;
  style: StyleProp<TextStyle>;
}) {
  const reduced = useReducedMotion();
  const [pos] = useState(() => new Animated.Value(spinIn ? 0 : digit));
  const [first] = useState(spinIn ? null : text);

  useEffect(() => {
    if (text === first && !spinIn) return;
    if (reduced) {
      pos.setValue(digit);
      return;
    }
    let live = true;
    // změna uprostřed točení naváže tam, kde válec právě je
    pos.stopAnimation((v) => {
      if (!live) return;
      pos.setValue(v % 10);
      Animated.timing(pos, {
        toValue: digit + 10 * Math.min(order + 1, 2) + (order > 1 ? 10 : 0),
        duration: 650 + order * 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== 'web',
      }).start();
    });
    return () => {
      live = false;
    };
    // spinIn jen říká, jak začít, sám točení nespouští
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, digit, order, reduced, pos, first]);

  const translateY = pos.interpolate({ inputRange: [0, 39], outputRange: [0, -39 * height] });
  return (
    <View style={{ height, overflow: 'hidden' }} aria-hidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={{ transform: [{ translateY }] }}>
        {STRIP.map((n, i) => (
          <T key={i} style={style}>
            {n}
          </T>
        ))}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row' } });
