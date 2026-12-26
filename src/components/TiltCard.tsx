import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';
import { Glide } from '../lib/glide';
import { withAlpha } from '../lib/gradient';
import { isReducedMotion } from '../lib/motion';
import { FLAG } from '../lib/theme';
import { GlideView, type Track } from './GlideView';

/** největší náklon ve stupních */
const TILT = 7;
/** za jak dlouho karta dožene prst; potom už ho sleduje přímo */
const CATCH_MS = 180;

// hodnoty: poloha prstu na kartě od -1 (vlevo, nahoře) do 1 (vpravo, dole); strana pod prstem klesá
const TILT_X: Track = { input: [-1, 1], tiltX: [TILT, -TILT] };
const TILT_Y: Track = { input: [-1, 1], tiltY: [-TILT, TILT] };
const SHINE: Track = { input: [0, 1], opacity: [0, 1] };

const WEB = Platform.OS === 'web';
const clamp = (v: number) => Math.max(-1, Math.min(1, v));

/**
 * Karta, která se pod prstem (na počítači pod myší) nakloní a přejede po ní odlesk. Po puštění se pružně vrátí.
 * Svislé posouvání stránky má přednost, tah do strany patří kartě. Při omezení pohybu zůstane v klidu.
 */
export function TiltCard({
  children,
  style,
  backdrop,
  shine = 0.3,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** pozadí pod odleskem; písmo je až nad ním, aby ho odlesk nevybělil */
  backdrop?: React.ReactNode;
  /** síla odlesku 0–1, na světlé ploše musí být větší */
  shine?: number;
}) {
  const [px] = React.useState(() => new Glide(0, 0.002));
  const [py] = React.useState(() => new Glide(0, 0.002));
  const [lit] = React.useState(() => new Glide(0, 0.005));
  const [size, setSize] = React.useState({ w: 0, h: 0 });
  const root = React.useRef<React.ComponentRef<typeof View>>(null);

  const [touch] = React.useState(() => {
    let box = { x: 0, y: 0, w: 1, h: 1 };
    let since = 0;
    let on = false;
    const move = (x: number, y: number) => {
      if (!on) return;
      const to = [clamp(((x - box.x) / box.w) * 2 - 1), clamp(((y - box.y) / box.h) * 2 - 1)];
      [px, py].forEach((g, i) => (Date.now() - since < CATCH_MS ? g.to(to[i], { response: 0.18 }) : g.set(to[i])));
    };
    return {
      move,
      start: (x: number, y: number, at: typeof box) => {
        if (isReducedMotion()) return;
        box = { ...at, w: at.w || 1, h: at.h || 1 };
        since = Date.now();
        on = true;
        lit.to(1, { response: 0.25 });
        move(x, y);
      },
      end: () => {
        if (!on) return;
        on = false;
        px.to(0, { response: 0.5, damping: 0.65 });
        py.to(0, { response: 0.5, damping: 0.65 });
        lit.to(0, { response: 0.4 });
      },
    };
  });

  React.useEffect(() => {
    if (!WEB) return;
    const el = root.current as unknown as HTMLElement;
    const start = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      touch.start(e.clientX, e.clientY, { x: r.left, y: r.top, w: r.width, h: r.height });
    };
    const move = (e: PointerEvent) => touch.move(e.clientX, e.clientY);
    // myši stačí najet; u prstu přijde `pointerenter` spolu s dotykem a `pointercancel`, když se začne posouvat stránka
    el.addEventListener('pointerenter', start);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', touch.end);
    el.addEventListener('pointercancel', touch.end);
    return () => {
      el.removeEventListener('pointerenter', start);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerleave', touch.end);
      el.removeEventListener('pointercancel', touch.end);
    };
  }, [touch]);

  const handlers: ViewProps = WEB
    ? ({ dataSet: { noswipe: '1' } } as object)
    : {
        onStartShouldSetResponder: () => true,
        onResponderTerminationRequest: () => true,
        onResponderGrant: (e) => {
          const { pageX, pageY } = e.nativeEvent;
          root.current?.measureInWindow((x, y, w, h) => touch.start(pageX, pageY, { x, y, w, h }));
        },
        onResponderMove: (e) => touch.move(e.nativeEvent.pageX, e.nativeEvent.pageY),
        onResponderRelease: touch.end,
        onResponderTerminate: touch.end,
      };

  // odlesk jede proti náklonu jako světlo odražené od lesklé plochy
  const shineX: Track = { input: [-1, 1], translateX: [-size.w * 0.6, size.w * 0.1] };
  const shineY: Track = { input: [-1, 1], translateY: [-size.h * 0.5, size.h * 0.1] };
  return (
    <View
      ref={root}
      onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      {...handlers}
      style={HOLD}
    >
      <GlideView glide={py} track={TILT_X}>
        <GlideView glide={px} track={TILT_Y} style={style}>
          {backdrop}
          {size.w > 0 && (
            <GlideView glide={lit} track={SHINE} pointerEvents="none" style={StyleSheet.absoluteFill} aria-hidden>
              <GlideView glide={px} track={shineX} style={StyleSheet.absoluteFill}>
                <GlideView glide={py} track={shineY} style={{ width: size.w * 1.5, height: size.h * 1.4 }}>
                  <LinearGradient
                    colors={[0, 0.6, 1, 0.6, 0].map((a) => withAlpha(FLAG.white, a * shine)) as [string, string, ...string[]]}
                    locations={[0.25, 0.42, 0.5, 0.58, 0.75]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={StyleSheet.absoluteFill}
                  />
                </GlideView>
              </GlideView>
            </GlideView>
          )}
          {children}
        </GlideView>
      </GlideView>
    </View>
  );
}

/** podržení prstu nesmí označit text ani přepnout sekci */
const HOLD = (WEB ? { touchAction: 'pan-y', userSelect: 'none' } : {}) as ViewStyle;
