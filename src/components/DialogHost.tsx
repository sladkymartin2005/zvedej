import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useEffect, useLayoutEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useBottomInset } from '../lib/insets';
import { subscribeDialogs, type DialogRequest } from '../lib/dialog';
import { Glide } from '../lib/glide';
import { isReducedMotion } from '../lib/motion';
import { FONTS, radius, rounded } from '../lib/theme';
import { useSettings } from '../providers/SettingsProvider';
import { Button, Row, T } from './ui';
import { FADE, GlideView, type Track } from './GlideView';
import { HitArea } from './HitArea';

type Dialog = Exclude<DialogRequest, { kind: 'toast' }>;

/** okno se při otevření lehce přiblíží, oznámení vyjede zdola */
const CARD: Track = { input: [0, 1], scale: [0.94, 1] };
const RISE: Track = { input: [0, 1], translateY: [16, 0] };

/** Vykresluje potvrzovací okna, upozornění a toasty v barvách aplikace. */
export function DialogHost() {
  const { colors } = useSettings();
  const bottom = useBottomInset();
  const [queue, setQueue] = useState<Dialog[]>([]);
  const [toastMsg, setToastMsg] = useState<Extract<DialogRequest, { kind: 'toast' }> | null>(null);
  const [toastIn] = useState(() => new Glide(0, 0.005));
  const [toastRise] = useState(() => new Glide(0, 0.005));

  useEffect(
    () =>
      subscribeDialogs((r) => {
        if (r.kind === 'toast') setToastMsg(r);
        else setQueue((q) => [...q, r]);
      }),
    [],
  );

  // nová zpráva naváže z místa, kde je ta předchozí (animace jde kdykoli přerušit)
  useEffect(() => {
    if (!toastMsg) return;
    if (isReducedMotion()) toastRise.set(1);
    toastIn.to(1, { response: 0.3, fade: true });
    toastRise.to(1, { response: 0.35 });
    const timer = setTimeout(hide, toastMsg.action ? 5000 : 2400);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toastMsg]);

  function hide() {
    const id = toastMsg?.id;
    toastIn.to(0, {
      response: 0.25,
      fade: true,
      onEnd: () => {
        toastRise.set(0);
        setToastMsg((m) => (m?.id === id ? null : m));
      },
    });
  }

  // zavřené okno zůstane i s textem na místě, dokud nezmizí
  const [cur, setCur] = useState<Dialog | null>(null);
  if (queue[0] && queue[0] !== cur) setCur(queue[0]);
  const open = queue.length > 0;
  const [shade] = useState(() => new Glide(0, 0.005));
  const [grow] = useState(() => new Glide(0, 0.005));
  useLayoutEffect(() => {
    if (!cur) return;
    if (open) {
      shade.to(1, { response: 0.25, fade: true });
      grow.to(1, { response: 0.3 });
    } else {
      shade.to(0, {
        response: 0.22,
        fade: true,
        onEnd: () => {
          grow.set(0);
          setCur(null);
        },
      });
    }
  }, [open, cur, shade, grow]);
  const close = (value: boolean) => {
    const top = queue[0];
    if (!top) return;
    if (top.kind === 'confirm') top.resolve(value);
    else top.resolve();
    setQueue((q) => q.slice(1));
  };

  return (
    <>
      <Modal visible={!!cur} transparent animationType="none" onRequestClose={() => close(false)} statusBarTranslucent>
        <GlideView glide={shade} track={FADE} style={[styles.backdrop, { backgroundColor: colors.overlay }]}>
          <GlideView glide={grow} track={CARD} style={[styles.card, { backgroundColor: colors.bg, borderColor: colors.border }]}>
            {cur?.kind === 'confirm' && cur.options.title ? <T v="h3">{cur.options.title}</T> : null}
            {cur?.kind === 'notify' && cur.title ? <T v="h3">{cur.title}</T> : null}
            <T>{cur?.message}</T>
            {cur?.kind === 'confirm' ? (
              <Row style={{ marginTop: 8 }}>
                <Button kind="secondary" title={cur.options.cancel} style={{ flex: 1 }} onPress={() => close(false)} />
                <Button
                  kind={cur.options.destructive ? 'danger' : 'primary'}
                  title={cur.options.ok}
                  style={{ flex: 1 }}
                  onPress={() => close(true)}
                />
              </Row>
            ) : (
              <Button title="OK" onPress={() => close(true)} style={{ marginTop: 8 }} />
            )}
          </GlideView>
        </GlideView>
      </Modal>

      {toastMsg && (
        <GlideView glide={toastIn} track={FADE} pointerEvents="box-none" style={[styles.toastWrap, { bottom: bottom + 92 }]}>
          <GlideView glide={toastRise} track={RISE}>
            <View
              accessibilityLiveRegion="polite"
              style={[styles.toast, { backgroundColor: colors.supportFill }, toastMsg.action && { paddingRight: 8 }]}
            >
              {!toastMsg.action && <Ionicons name="checkmark-circle" size={20} color={colors.onPrimary} />}
              <T color={colors.onPrimary} style={{ fontFamily: FONTS.bold, flexShrink: 1 }}>
                {toastMsg.message}
              </T>
              {toastMsg.action && (
                <Pressable
                  accessibilityRole="button"
                  hitSlop={8}
                  onPress={() => {
                    toastMsg.action?.onPress();
                    hide();
                  }}
                  style={({ pressed }) => [styles.toastAction, { opacity: pressed ? 0.6 : 1 }]}
                >
                  <HitArea slop={8} />
                  <T color={colors.onPrimary} style={{ fontFamily: FONTS.bold }}>
                    {toastMsg.action.label}
                  </T>
                </Pressable>
              )}
            </View>
          </GlideView>
        </GlideView>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: {
    width: '100%',
    maxWidth: 420,
    ...rounded(radius.sheet),
    borderWidth: StyleSheet.hairlineWidth,
    padding: 20,
    gap: 12,
    overflow: 'hidden',
  },
  toastWrap: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: radius.pill,
    maxWidth: 420,
    borderCurve: 'continuous',
  },
  toastAction: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
});
