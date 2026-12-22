import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useBottomInset, useTopInset } from '../lib/insets';
import { FALL_PHASES, FALL_TOTAL_MS, HOLD_MS, fallKeyframes } from '../lib/splashFall';
import { FONTS } from '../lib/theme';
import { BarbellHalf, SPLASH_BAR } from './Logo';


const LOGO = require('../../assets/images/wordmark.png');
/** poměr stran loga (scripts/make-wordmark.mjs) */
const LOGO_RATIO = 1433 / 381;
/**
 * Úvodní obrazovka při načítání. Nahoře uprostřed velký nápis Zvedej! stejně jako logo aplikace
 * (obrázek z scripts/make-wordmark.mjs); logo plynule vyjede a pak stojí.
 * Pod ním činka se třemi červenými kotouči: spadne z výšky a jako gumová činka se několikrát
 * odrazí, pokaždé méně. Stín na zemi se při dopadu zvětší a ztmavne.
 * Když činka leží a aplikace je načtená, nápis odjede nahoru a obrazovka zmizí.
 */
/** jak dlouho činka leží na zemi, než obrazovka zmizí (ms) */
const REST_MS = 1450;
/** stín: čím výš činka je, tím je menší a světlejší (hodnoty u země a nahoře) */
const SHADOW_SCALE = [1, 0.45];
const SHADOW_OPACITY = [1, 0.25];
const MUTED = '#52627A';
/** tmavší červená pro podpis dole (klidnější než červená vlajky) */
const BY_RED = '#A50F15';

export function AnimatedSplash({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const topInset = useTopInset();
  const bottomInset = useBottomInset();
  const { width, height } = useWindowDimensions();
  const side = 24;
  // logo je obrázek (stejný jako na přihlášení) – celé se hýbe jako jeden kus, vykřičník se necuká;
  // animace čeká, až se obrázek načte, aby nenaskočil až v půlce
  const [logoReady, setLogoReady] = useState(false);
  const logoW = Math.min(width, 520) - side * 2;
  const logoH = logoW / LOGO_RATIO;
  // činka jako vždy: dvě poloviny a mezi nimi střed osy (dřív s nápisem uprostřed)
  const mid = Math.max(130, Math.min(196, width - 40 - 140));
  const half = Math.min(130, Math.max(70, (width - 40 - mid) / 2));
  const barH = (half * 8) / 120;
  // výchozí výška pádu (px); nemění se, aby změna velikosti okna při startu nespustila pád znovu
  const [drop] = useState(() => Math.round(Math.min(height * 0.22, half * 1.4)));
  // kotouče leží přímo na zemi (v kresbě jsou o ~7,8 % výšky odsazené od spodku)
  const [restY] = useState(() => half * 0.078);
  const barRef = useRef<React.ComponentRef<typeof View>>(null);
  const shadowRef = useRef<React.ComponentRef<typeof View>>(null);

  const [word] = useState(() => new Animated.Value(0));
  const [sub] = useState(() => new Animated.Value(0));
  const [lift] = useState(() => new Animated.Value(drop));
  const [leave] = useState(() => new Animated.Value(0));
  const readyRef = useRef(ready);
  const doneRef = useRef(onDone);
  useEffect(() => {
    readyRef.current = ready;
    doneRef.current = onDone;
  }, [ready, onDone]);

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const finish = () => {
      if (!alive) return;
      if (!readyRef.current) {
        timer = setTimeout(finish, 100);
        return;
      }
      Animated.timing(leave, { toValue: 1, duration: 420, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(() =>
        doneRef.current(),
      );
    };
    const landed = () => {
      if (alive) timer = setTimeout(finish, REST_MS);
    };

    // Web: pohyb předáme prohlížeči (Web Animations API). Animated tu počítá každý snímek v JavaScriptu
    // a při startu, kdy se zároveň skládá celá aplikace, by činka vynechávala snímky.
    const bar = barRef.current as unknown as HTMLElement | null;
    const shadow = shadowRef.current as unknown as HTMLElement | null;
    if (Platform.OS === 'web' && bar && shadow && typeof bar.animate === 'function') {
      const timing: KeyframeAnimationOptions = { duration: FALL_TOTAL_MS, fill: 'both' };
      const mix = ([ground, top]: number[], h: number) => ground + (top - ground) * h;
      const fall = bar.animate(fallKeyframes((h) => ({ transform: `translateY(${restY - drop * h}px)` })), timing);
      const shade = shadow.animate(
        fallKeyframes((h) => ({ transform: `scaleX(${mix(SHADOW_SCALE, h)})`, opacity: mix(SHADOW_OPACITY, h) })),
        timing,
      );
      fall.onfinish = landed;
      return () => {
        alive = false;
        if (timer) clearTimeout(timer);
        fall.cancel();
        shade.cancel();
      };
    }

    // mobilní aplikace: pád = zrychlení dolů, odraz = zpomalení nahoru (parabola), počítá nativní vlákno
    lift.setValue(drop);
    const fall = Animated.sequence([
      Animated.delay(HOLD_MS),
      ...FALL_PHASES.map(({ to, ms }) =>
        Animated.timing(lift, {
          toValue: drop * to,
          duration: ms,
          easing: to === 0 ? Easing.in(Easing.quad) : Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ),
    ]);
    fall.start(({ finished }) => {
      if (finished) landed();
    });
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
      fall.stop();
    };
  }, [lift, leave, drop, restY]);

  // celé slovo plynule vyjede zespodu (bez pružiny a bez skákání po písmenech), až je načtené písmo
  useEffect(() => {
    if (!logoReady) return;
    Animated.timing(word, { toValue: 1, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    Animated.timing(sub, { toValue: 1, duration: 500, delay: 380, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [logoReady, word, sub]);

  const barbellY = lift.interpolate({ inputRange: [0, drop], outputRange: [restY, restY - drop] });
  const shadowScale = lift.interpolate({ inputRange: [0, drop], outputRange: SHADOW_SCALE, extrapolate: 'clamp' });
  const shadowOpacity = lift.interpolate({ inputRange: [0, drop], outputRange: SHADOW_OPACITY, extrapolate: 'clamp' });
  const opacity = leave.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  const titleLeave = leave.interpolate({ inputRange: [0, 1], outputRange: [0, -40] });

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.root, { opacity }]} pointerEvents={ready ? 'none' : 'auto'}>
      <Animated.View
        style={{ paddingTop: topInset + Math.round(height * 0.09), paddingHorizontal: side, transform: [{ translateY: titleLeave }] }}
      >
        <View style={styles.titleRow}>
          <Animated.Image
            source={LOGO}
            onLoad={() => setLogoReady(true)}
            onError={() => setLogoReady(true)}
            accessibilityRole="header"
            accessibilityLabel="Zvedej!"
            resizeMode="contain"
            style={{
              width: logoW,
              height: logoH,
              opacity: word,
              transform: [{ translateY: word.interpolate({ inputRange: [0, 1], outputRange: [logoH * 0.25, 0] }) }],
            }}
          />
        </View>
        <Animated.Text
          style={[
            styles.sub,
            { opacity: sub, transform: [{ translateY: sub.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] },
          ]}
        >
          Zvedej víc, přemýšlej míň.
        </Animated.Text>
      </Animated.View>

      <View style={styles.stage}>
        <View style={{ alignItems: 'center' }}>
          <Animated.View ref={barRef} style={[styles.barbell, { transform: [{ translateY: barbellY }] }]}>
            <BarbellHalf height={half} />
            <View style={{ width: mid, height: barH, backgroundColor: SPLASH_BAR, marginHorizontal: -1 }} />
            <BarbellHalf height={half} flip />
          </Animated.View>
          {/* stín pod činkou */}
          <Animated.View
            ref={shadowRef}
            style={[
              styles.shadow,
              { width: (half * 2 + mid) * 0.86, opacity: shadowOpacity, transform: [{ scaleX: shadowScale }] },
            ]}
          />
        </View>
      </View>

      <View style={[styles.byWrap, { bottom: bottomInset + 36 }]}>
        <Text style={styles.byWord}>By</Text>
        <Text style={styles.by}>{'Sladký&Vejvoda'}</Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { zIndex: 100, backgroundColor: '#FFFFFF' },
  titleRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center' },
  sub: { color: MUTED, fontFamily: FONTS.semi, fontSize: 17, lineHeight: 22, marginTop: 6, textAlign: 'center' },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 60 },
  barbell: { flexDirection: 'row', alignItems: 'center', zIndex: 2 },
  shadow: { height: 8, borderRadius: 999, backgroundColor: 'rgba(11,27,51,0.08)', marginTop: -2 },
  byWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', gap: 4 },
  byWord: { color: BY_RED, fontFamily: FONTS.medium, fontSize: 13, letterSpacing: 1 },
  by: { color: BY_RED, fontFamily: FONTS.bold, fontSize: 15, letterSpacing: 0.2 },
});
