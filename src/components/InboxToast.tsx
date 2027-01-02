import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useDrag } from '../hooks/useDrag';
import { Glide } from '../lib/glide';
import { useTopInset } from '../lib/insets';
import { project, rubberband } from '../lib/motion';
import { FONTS, radius, rounded } from '../lib/theme';
import { useInbox } from '../providers/InboxProvider';
import { useSettings } from '../providers/SettingsProvider';
import { FADE, GlideView, MOVE_Y } from './GlideView';
import { HitArea } from './HitArea';
import { T } from './ui';

const SHOW_MS = 5000;
/** schované nad horním okrajem displeje */
const AWAY = -160;

/** Krátké upozornění nahoře: nová zpráva / žádost o přátelství. Klepnutím otevře konverzaci nebo seznam přátel, prstem jde vyhodit nahoru. */
export function InboxToast() {
  const { notice, dismissNotice } = useInbox();
  const { t, colors } = useSettings();
  const top = useTopInset();
  const [y] = useState(() => new Glide(AWAY));
  const [fade] = useState(() => new Glide(0, 0.005));

  useEffect(() => {
    if (!notice) return;
    if (y.target !== 0) y.set(AWAY);
    y.to(0, { response: 0.35 });
    fade.to(1, { response: 0.2, fade: true });
    const timer = setTimeout(hide, SHOW_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notice?.key]);

  function hide(velocity?: number) {
    fade.to(0, { response: 0.35, fade: true, onEnd: dismissNotice });
    y.to(AWAY, { response: 0.35, velocity });
  }

  const base = React.useRef(0);
  const { ref, panHandlers } = useDrag('y', {
    start: () => {
      base.current = y.stop();
    },
    move: (dy) => {
      const to = base.current + dy;
      // nahoru jede s prstem, dolů jen pruží
      y.set(to > 0 ? rubberband(to, 60) : to);
    },
    end: (v) => {
      if (y.value + project(v) < -40) hide(v);
      else y.to(0, { response: 0.3, velocity: v });
    },
    cancel: () => y.to(0, { response: 0.3 }),
  });

  const shown = notice;
  if (!shown) return null;
  const who = shown.fromName || t('soc.someone');
  const open = () => {
    hide();
    if (shown.kind === 'message') router.push(`/chat/${shown.fromId}`);
    else router.push('/messages');
  };

  return (
    <GlideView glide={fade} track={FADE} pointerEvents="box-none" style={[styles.wrap, { top: top + 8 }]}>
      <GlideView glide={y} track={MOVE_Y} pointerEvents="box-none" style={styles.slide}>
        <View ref={ref} {...panHandlers} style={styles.width}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${shown.kind === 'message' ? t('soc.newMessage') : t('soc.newRequest')}: ${who}`}
            onPress={open}
            style={({ pressed }) => [
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.85 : 1 },
            ]}
          >
            <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name={shown.kind === 'message' ? 'chatbubble-ellipses' : 'person-add'} size={20} color={colors.support} />
            </View>
            <View style={{ flex: 1 }}>
              <T v="caption" muted numberOfLines={1}>
                {shown.kind === 'message' ? t('soc.newMessage') : t('soc.newRequest')}
              </T>
              <T style={{ fontFamily: FONTS.bold }} numberOfLines={1}>
                {shown.kind === 'message' ? who : t('soc.wantsFriend', { who })}
              </T>
              {shown.kind === 'message' && !!shown.body && (
                <T v="small" muted numberOfLines={1}>
                  {shown.body}
                </T>
              )}
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={t('common.close')} onPress={() => hide()} hitSlop={12}>
              <HitArea slop={12} />
              <Ionicons name="close" size={20} color={colors.textMuted} />
            </Pressable>
          </Pressable>
        </View>
      </GlideView>
    </GlideView>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, zIndex: 1000 },
  slide: { alignItems: 'center' },
  width: { width: '100%', maxWidth: 480, paddingHorizontal: 16 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    ...rounded(radius.lg),
    borderWidth: 1,
    boxShadow: '0 10px 30px rgba(11,27,51,0.18)',
  },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
