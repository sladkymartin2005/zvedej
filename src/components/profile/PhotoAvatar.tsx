import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Modal, Platform, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useTopInset } from '../../lib/insets';
import { useReducedMotion } from '../../lib/motion';
import { radius } from '../../lib/theme';
import { useSettings } from '../../providers/SettingsProvider';
import { Avatar } from '../ui';

interface Origin {
  /** střed a velikost profilové fotky na obrazovce */
  x: number;
  y: number;
  size: number;
}

const NATIVE = Platform.OS !== 'web';

/** Profilová fotka, která se po klepnutí zvětší přes celou obrazovku. Bez fotky (jen iniciály) se nezvětšuje. */
export function PhotoAvatar({ uri, name, size }: { uri: string | null; name: string; size: number }) {
  const { t } = useSettings();
  const ref = useRef<React.ComponentRef<typeof View>>(null);
  const [origin, setOrigin] = useState<Origin | null>(null);
  const close = useCallback(() => setOrigin(null), []);
  if (!uri) return <Avatar uri={uri} name={name} size={size} />;
  return (
    <>
      <Pressable
        ref={ref}
        accessibilityRole="button"
        accessibilityLabel={`${t('pr.enlargePhoto')}: ${name}`}
        onPress={() => ref.current?.measureInWindow((x, y, w, h) => setOrigin({ x: x + w / 2, y: y + h / 2, size: w }))}
      >
        <Avatar uri={uri} name={name} size={size} />
      </Pressable>
      {origin && <PhotoViewer uri={uri} name={name} origin={origin} onClose={close} />}
    </>
  );
}

function PhotoViewer({ uri, name, origin, onClose }: { uri: string; name: string; origin: Origin; onClose: () => void }) {
  const { t } = useSettings();
  const { width, height } = useWindowDimensions();
  const top = useTopInset();
  const reduced = useReducedMotion();
  const [aspect, setAspect] = useState<number | null>(null);
  const [open] = useState(() => new Animated.Value(0));
  const closing = useRef(false);

  // fotka nemusí být čtvercová: ukáže se celá, co největší
  const ratio = aspect ?? 1;
  const w = Math.min(width - 32, 560, (height - 2 * (top + 72)) * ratio);
  const h = w / ratio;

  // zvětšovat se začne, až je známý tvar fotky, aby uprostřed pohybu neposkočila
  useEffect(() => {
    if (aspect === null) return;
    Animated.timing(open, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }).start();
  }, [aspect, open]);
  useEffect(() => {
    const timer = setTimeout(() => setAspect((a) => a ?? 1), 1500);
    return () => clearTimeout(timer);
  }, []);

  const close = () => {
    if (closing.current) return;
    closing.current = true;
    Animated.timing(open, { toValue: 0, duration: 200, easing: Easing.in(Easing.cubic), useNativeDriver: NATIVE }).start(onClose);
  };

  const from = (value: number, to: number) => open.interpolate({ inputRange: [0, 1], outputRange: [value, to] });
  return (
    <Modal visible transparent animationType="none" onRequestClose={close} statusBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: open }]} />
      <Pressable style={styles.center} onPress={close} accessibilityLabel={t('common.close')}>
        <Animated.View
          style={{
            width: w,
            height: h,
            borderRadius: radius.lg,
            overflow: 'hidden',
            opacity: open.interpolate({ inputRange: [0, 0.3], outputRange: [0, 1], extrapolate: 'clamp' }),
            // vyletí z místa, kde je malá fotka v profilu
            transform: reduced
              ? []
              : [
                  { translateX: from(origin.x - width / 2, 0) },
                  { translateY: from(origin.y - height / 2, 0) },
                  { scale: from(origin.size / Math.min(w, h), 1) },
                ],
          }}
        >
          <Image
            source={{ uri }}
            style={{ width: w, height: h }}
            contentFit="cover"
            accessibilityLabel={name}
            onLoad={(e) => setAspect(e.source.width && e.source.height ? e.source.width / e.source.height : 1)}
            onError={() => setAspect(1)}
          />
        </Animated.View>
      </Pressable>
      <Animated.View style={[styles.close, { top: top + 10, opacity: open }]}>
        <Pressable onPress={close} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('common.close')} style={styles.closeBtn}>
          <Ionicons name="close" size={24} color="#FFF" />
        </Pressable>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: 'rgba(0,0,0,0.88)' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  close: { position: 'absolute', right: 14 },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
