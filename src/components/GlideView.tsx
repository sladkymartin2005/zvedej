import React from 'react';
import { Animated, Platform, View, type ViewProps, type ViewStyle } from 'react-native';
import type { Glide, GlideFrame } from '../lib/glide';
import { mapRange } from '../lib/spring';

/** Jak se hodnota promítne do vzhledu: body `input` a k nim hodnoty jednotlivých vlastností. Hýbe se jen transform a opacity. */
export interface Track {
  input: readonly number[];
  translateX?: readonly number[];
  translateY?: readonly number[];
  scale?: readonly number[];
  /** ve stupních */
  rotate?: readonly number[];
  /** náklon v prostoru kolem vodorovné a svislé osy, ve stupních */
  tiltX?: readonly number[];
  tiltY?: readonly number[];
  opacity?: readonly number[];
  /** posun v procentech vlastní velikosti (jen web, nemusí se nic měřit) */
  percent?: boolean;
  /** za krajními body pokračuje dál (tažení za kraj) */
  extend?: boolean;
}

/** hodnota = posun v bodech */
export const MOVE_X: Track = { input: [0, 1], translateX: [0, 1], extend: true };
export const MOVE_Y: Track = { input: [0, 1], translateY: [0, 1], extend: true };
/** hodnota = průhlednost */
export const FADE: Track = { input: [0, 1], opacity: [0, 1] };

/** vzdálenost oka od plochy u náklonu, v bodech */
const PERSPECTIVE = 800;
const TILTS = [
  ['tiltX', 'rotateX'],
  ['tiltY', 'rotateY'],
] as const;
const TRANSFORMS = ['translateX', 'translateY', 'scale', 'rotate'] as const;

export function paint(track: Track, x: number): GlideFrame {
  const at = (out: readonly number[]) => mapRange(x, track.input, out, track.extend);
  const parts: string[] = [];
  for (const k of TRANSFORMS) {
    const out = track[k];
    if (out) parts.push(`${k}(${round(at(out))}${k === 'scale' ? '' : k === 'rotate' ? 'deg' : track.percent ? '%' : 'px'})`);
  }
  for (const [k, css] of TILTS) {
    const out = track[k];
    if (out) parts.push(`perspective(${PERSPECTIVE}px) ${css}(${round(at(out))}deg)`);
  }
  return {
    ...(parts.length ? { transform: parts.join(' ') } : null),
    ...(track.opacity ? { opacity: round(at(track.opacity)) } : null),
  };
}

const round = (n: number) => Math.round(n * 1000) / 1000;

function nativeStyle(value: Animated.Value, track: Track) {
  const at = (out: readonly number[], unit = '') =>
    track.input.length === 1
      ? out[0] + unit
      : value.interpolate({
          inputRange: [...track.input],
          outputRange: (unit ? out.map((n) => n + unit) : [...out]) as string[],
          extrapolate: track.extend ? 'extend' : 'clamp',
        });
  const transform: object[] = TRANSFORMS.flatMap((k) => (track[k] ? [{ [k]: at(track[k], k === 'rotate' ? 'deg' : '') }] : []));
  for (const [k, css] of TILTS) if (track[k]) transform.push({ perspective: PERSPECTIVE }, { [css]: at(track[k], 'deg') });
  return {
    ...(transform.length ? { transform } : null),
    ...(track.opacity ? { opacity: at(track.opacity) } : null),
  } as unknown as ViewStyle;
}

/**
 * Ref, který napojí prvek na `Glide` (web): kreslí se přímo do něj, React se nepřekresluje.
 * `outRef` dostane samotný prvek, když ho komponenta potřebuje i jinak.
 */
export function useGlideRef(glide: Glide, track: Track, outRef?: React.RefObject<HTMLElement | null>) {
  const unbindRef = React.useRef<() => void>(undefined);
  const key = JSON.stringify(track);
  return React.useCallback(
    (node: unknown) => {
      unbindRef.current?.();
      unbindRef.current = undefined;
      if (Platform.OS !== 'web') return;
      const el = node as HTMLElement | null;
      if (outRef) outRef.current = el;
      if (!el) return;
      const t = JSON.parse(key) as Track;
      unbindRef.current = glide.bind(el, (x) => paint(t, x));
    },
    [glide, key, outRef],
  );
}

/** Styl pro prvek z `Animated` v nativní aplikaci; na webu nic. */
export const glideStyle = (glide: Glide, track: Track) => (glide.native ? nativeStyle(glide.native, track) : null);

/** `View`, jehož posun, měřítko a průhlednost řídí `Glide`. */
export function GlideView({ glide, track, style, ...rest }: ViewProps & { glide: Glide; track: Track }) {
  const ref = useGlideRef(glide, track);
  const Box = glide.native ? Animated.View : View;
  return <Box ref={ref} style={[style, glideStyle(glide, track)]} {...rest} />;
}
