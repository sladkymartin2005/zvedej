import { useEffect, useState } from 'react';
import { Animated, Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { spring, useReducedMotion } from '../../lib/motion';
import { FONTS } from '../../lib/theme';
import { useSettings } from '../../providers/SettingsProvider';

/**
 * Konec pauzy: červená vyjede ze spodní lišty přes celou obrazovku a zůstane,
 * dokud se jí někdo nedotkne. Schválně nebliká (velká červená plocha může vyvolat záchvat).
 */
export function RestOverScreen({ name, load, onClose }: { name?: string; load?: string; onClose: () => void }) {
  const { t, colors } = useSettings();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const [y] = useState(() => new Animated.Value(height));
  useEffect(() => {
    spring(y, 0, { response: 0.4 }).start();
  }, [y]);
  const close = () => spring(y, height, { response: 0.35 }).start(({ finished }) => finished && onClose());

  const shown = y.interpolate({ inputRange: [0, height], outputRange: [1, 0], extrapolate: 'clamp' });
  // heslo ve dvou řádcích, ať je vidět i od osy
  const size = Math.min(width * 0.35, height * 0.24, 240);

  return (
    <Modal visible transparent animationType="none" onRequestClose={close} statusBarTranslucent>
      {/* barva patří sem, ne na tlačítko: to pod myší zprůsvitní a prosvítal by trénink */}
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: colors.primary },
          reduce ? { opacity: shown } : { transform: [{ translateY: y }] },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={name ? `${t('tr.go')} ${name}, ${load}` : t('tr.go')}
          onPress={close}
          style={[styles.fill, { paddingTop: insets.top, paddingBottom: insets.bottom }]}
        >
          <Text style={[styles.go, { fontSize: size, lineHeight: size * 0.92 }]}>{t('tr.go').replace(' ', '\n')}</Text>
          {name ? (
            <View style={styles.next}>
              <Text style={styles.name} numberOfLines={2}>
                {name}
              </Text>
              <Text style={styles.load}>{load}</Text>
            </View>
          ) : null}
        </Pressable>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 28 },
  go: { color: '#FFF', fontFamily: FONTS.logo, textAlign: 'center' },
  next: { alignItems: 'center', gap: 4, paddingHorizontal: 24 },
  name: { color: '#FFF', fontFamily: FONTS.bold, fontSize: 26, lineHeight: 32, textAlign: 'center' },
  load: { color: '#FFF', fontFamily: FONTS.black, fontSize: 34, lineHeight: 42, textAlign: 'center', fontVariant: ['tabular-nums'] },
});
