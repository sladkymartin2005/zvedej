import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useDrag } from '../../hooks/useDrag';
import { Glide } from '../../lib/glide';
import { useTopInset } from '../../lib/insets';
import { project, useReducedMotion } from '../../lib/motion';
import { useSettings } from '../../providers/SettingsProvider';
import { FADE, GlideView, MOVE_Y, type Track } from '../GlideView';
import { Avatar } from '../ui';
import { HitArea } from '../HitArea';
import { FLAG } from '../../lib/theme';
import type { AvatarColor } from '../../lib/types';

interface Origin {
  /** střed a velikost profilové fotky na obrazovce */
  x: number;
  y: number;
  size: number;
}

/** o kolik fotku odtáhnout, aby se zavřela, a kdy pozadí úplně zprůhlední (px) */
const AWAY = 120;
const CLEAR: Track = { input: [-400, 0, 400], opacity: [0, 1, 0] };

/** Profilová fotka, která se po klepnutí zvětší do velkého kruhu. Bez fotky (jen iniciály) se nezvětšuje. */
export function PhotoAvatar({
  uri,
  color,
  name,
  size,
}: {
  uri: string | null;
  color?: AvatarColor | null;
  name: string;
  size: number;
}) {
  const { t } = useSettings();
  const ref = useRef<React.ComponentRef<typeof View>>(null);
  const [origin, setOrigin] = useState<Origin | null>(null);
  const close = useCallback(() => setOrigin(null), []);
  if (!uri) return <Avatar color={color} name={name} size={size} />;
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
  const [loaded, setLoaded] = useState(false);
  const [open] = useState(() => new Glide(0, 0.003));
  const [pull] = useState(() => new Glide(0));
  const closing = useRef(false);

  // stejný kruh i výřez jako malá fotka, jen větší
  const d = Math.min(width - 40, 480, height - 2 * (top + 72));

  // zvětšovat se začne, až je fotka načtená, aby nevyletěl prázdný kruh
  useEffect(() => {
    if (!loaded) return;
    open.to(1, { response: 0.35, fade: true });
  }, [loaded, open]);
  useEffect(() => {
    const timer = setTimeout(() => setLoaded(true), 1500);
    return () => clearTimeout(timer);
  }, []);

  const close = () => {
    if (closing.current) return;
    closing.current = true;
    pull.to(0, { response: 0.3 });
    open.to(0, { response: 0.3, fade: true, onEnd: onClose });
  };

  // tahem nahoru nebo dolů jde fotku vyhodit, vrátí se na své místo v profilu
  const base = useRef(0);
  const { ref, panHandlers } = useDrag('y', {
    start: () => {
      base.current = pull.stop();
    },
    move: (d) => pull.set(base.current + d),
    end: (v) => {
      if (Math.abs(pull.value + project(v, 0.995)) > AWAY) close();
      else pull.to(0, { response: 0.3, velocity: v });
    },
    cancel: () => pull.to(0, { response: 0.3 }),
  });

  // vyletí z místa, kde je malá fotka v profilu
  const grow: Track = {
    input: [0, 0.3, 1],
    opacity: [0, 1, 1],
    ...(!reduced && {
      translateX: along(origin.x - width / 2, 0),
      translateY: along(origin.y - height / 2, 0),
      scale: along(origin.size / d, 1),
    }),
  };
  return (
    <Modal visible transparent animationType="none" onRequestClose={close} statusBarTranslucent>
      <GlideView glide={pull} track={CLEAR} style={StyleSheet.absoluteFill}>
        <GlideView glide={open} track={FADE} style={[StyleSheet.absoluteFill, styles.backdrop]} />
      </GlideView>
      <View ref={ref} {...panHandlers} style={{ flex: 1 }}>
        <Pressable accessibilityRole="button" style={styles.center} onPress={close} accessibilityLabel={t('common.close')}>
          <GlideView glide={pull} track={MOVE_Y}>
            <GlideView glide={open} track={grow} style={{ width: d, height: d, borderRadius: d / 2, overflow: 'hidden' }}>
              <Image
                source={{ uri }}
                style={{ width: d, height: d }}
                contentFit="cover"
                accessibilityLabel={name}
                onLoad={() => setLoaded(true)}
                onError={() => setLoaded(true)}
              />
            </GlideView>
          </GlideView>
        </Pressable>
      </View>
      <GlideView glide={open} track={FADE} style={[styles.close, { top: top + 8 }]}>
        <Pressable
          onPress={close}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
          style={styles.closeBtn}
        >
          <HitArea slop={10} />
          <Ionicons name="close" size={24} color={FLAG.white} />
        </Pressable>
      </GlideView>
    </Modal>
  );
}

/** body rovnoměrně mezi začátkem a koncem pro vstupy 0, 0.3 a 1 */
const along = (from: number, to: number) => [from, from + (to - from) * 0.3, to];

const styles = StyleSheet.create({
  backdrop: { backgroundColor: 'rgba(0,0,0,0.88)' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  close: { position: 'absolute', right: 16 },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
