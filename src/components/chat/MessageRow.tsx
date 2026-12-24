import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Platform, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import { isPending, type ChatMessage } from '../../lib/chatMessages';
import { useReducedMotion } from '../../lib/motion';
import { FONTS, radius, rounded } from '../../lib/theme';
import { useSettings } from '../../providers/SettingsProvider';
import { T } from '../ui';

/** kam až jde zprávu odtáhnout a odkud už se puštěním odpoví (px) */
const MAX_DRAG = 76;
const REPLY_AT = 52;
/** web: vodorovný tah patří zprávě, svislý dál posouvá chat */
const PAN_Y = (Platform.OS === 'web' ? { touchAction: 'pan-y' } : {}) as ViewStyle;
const NATIVE = Platform.OS !== 'web';

export interface Quote {
  /** kdo citovanou zprávu napsal */
  name: string;
  body: string;
}

/** Jedna zpráva v chatu: moje při odeslání vyletí od psacího pole, tahem doprava se na ni odpovídá. */
export function MessageRow({
  item,
  mine,
  quote,
  caption,
  onMenu,
  onReply,
  onHeight,
  onQuotePress,
  marked,
  rowRef,
}: {
  item: ChatMessage;
  mine: boolean;
  /** zpráva, na kterou tahle odpovídá */
  quote: Quote | null;
  /** čas (a stav odeslání); false = čas je až pod další zprávou ze stejné minuty */
  caption: string | false;
  /** nabídka (odpovědět, nahlásit) po podržení nebo klávesou Enter */
  onMenu?: () => void;
  /** chybí = na zprávu se odpovědět nedá */
  onReply?: () => void;
  onHeight: (height: number) => void;
  /** přesun na původní zprávu; chybí, když už není v načtené historii */
  onQuotePress?: () => void;
  /** zvýrazněná zpráva: právě na ni odpovídám, nebo jsem na ni přišel z citace */
  marked: boolean;
  rowRef: (view: React.ComponentRef<typeof View> | null) => void;
}) {
  const { colors, tap, t } = useSettings();
  const reduced = useReducedMotion();
  const pending = isPending(item);
  // animuje se jen právě odeslaná zpráva, ne starší při posouvání chatu
  const [enter] = useState(() => new Animated.Value(pending && !reduced ? 0 : 1));
  const [drag] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(enter, { toValue: 1, duration: 280, easing: Easing.out(Easing.back(1.4)), useNativeDriver: NATIVE }).start();
  }, [enter]);

  // obsluha tažení čte vždy aktuální hodnoty přes ref (PanResponder se vytváří jen jednou)
  const latest = useRef({ onReply, tap, armed: false });
  useEffect(() => {
    latest.current.onReply = onReply;
    latest.current.tap = tap;
  });
  // eslint-disable-next-line react-hooks/refs -- ref se čte jen v obsluze tažení, ne při vykreslení
  const [pan] = useState(() => {
    const back = () => {
      latest.current.armed = false;
      Animated.spring(drag, { toValue: 0, speed: 24, bounciness: 6, useNativeDriver: false }).start();
    };
    return PanResponder.create({
      // jen zřetelně vodorovný tah doprava, jinak se posouvá chat
      onMoveShouldSetPanResponder: (_, g) => !!latest.current.onReply && g.dx > 10 && g.dx > Math.abs(g.dy) * 1.6,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => {
        const x = Math.max(0, g.dx - 10);
        // za hranicí odpovědi jde tah ztuha
        drag.setValue(Math.min(MAX_DRAG, x < REPLY_AT ? x : REPLY_AT + (x - REPLY_AT) * 0.3));
        if (x >= REPLY_AT && !latest.current.armed) latest.current.tap();
        latest.current.armed = x >= REPLY_AT;
      },
      onPanResponderRelease: () => {
        if (latest.current.armed) latest.current.onReply?.();
        back();
      },
      onPanResponderTerminate: back,
    });
  });

  const icon = drag.interpolate({ inputRange: [0, 14, REPLY_AT], outputRange: [0, 0, 1], extrapolate: 'clamp' });
  return (
    <View ref={rowRef} onLayout={(e) => onHeight(e.nativeEvent.layout.height)} style={PAN_Y} {...pan.panHandlers}>
      {marked && <View pointerEvents="none" style={[styles.mark, { backgroundColor: colors.primarySoft, borderLeftColor: colors.support }]} />}
      <Animated.View
        aria-hidden
        pointerEvents="none"
        style={[styles.icon, { backgroundColor: colors.supportFill, opacity: icon, transform: [{ scale: icon }] }]}
      >
        <Ionicons name="arrow-undo" size={16} color="#FFF" />
      </Animated.View>
      <Animated.View style={{ transform: [{ translateX: drag }] }}>
        <Animated.View
          style={{
            alignItems: mine ? 'flex-end' : 'flex-start',
            transformOrigin: 'bottom right',
            opacity: enter.interpolate({ inputRange: [0, 0.5], outputRange: [0, 1], extrapolate: 'clamp' }),
            transform: [
              { translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [44, 0] }) },
              { scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) },
            ],
          }}
        >
          <Pressable
            onLongPress={onMenu}
            // detail 0 = stisk klávesy nebo čtečka, běžné klepnutí nabídku neotvírá
            onPress={(e) => (e.nativeEvent as { detail?: number }).detail === 0 && onMenu?.()}
            accessibilityHint={onMenu ? t('soc.messageMenu') : undefined}
            delayLongPress={450}
            accessibilityActions={onReply ? [{ name: 'reply' }] : undefined}
            onAccessibilityAction={() => onReply?.()}
            style={{
              maxWidth: '82%',
              paddingHorizontal: 14,
              paddingVertical: 9,
              ...rounded(radius.lg),
              borderBottomRightRadius: mine ? 4 : 18,
              borderBottomLeftRadius: mine ? 18 : 4,
              backgroundColor: mine ? colors.primary : colors.surface,
              borderWidth: mine ? 0 : 1,
              borderColor: colors.border,
            }}
          >
            {quote && (
              <Pressable
                onPress={onQuotePress}
                disabled={!onQuotePress}
                style={[
                  styles.quote,
                  mine
                    ? { backgroundColor: 'rgba(255,255,255,0.16)', borderLeftColor: '#FFF' }
                    : { backgroundColor: colors.surfaceAlt, borderLeftColor: colors.support },
                ]}
              >
                {quote.name ? (
                  <T v="caption" numberOfLines={1} color={mine ? '#FFF' : colors.support} style={{ fontFamily: FONTS.bold }}>
                    {quote.name}
                  </T>
                ) : null}
                <T v="small" numberOfLines={2} color={mine ? 'rgba(255,255,255,0.88)' : colors.textMuted}>
                  {quote.body}
                </T>
              </Pressable>
            )}
            <T color={mine ? '#FFF' : undefined} style={{ fontSize: 15.5, lineHeight: 21 }} selectable>
              {item.body}
            </T>
          </Pressable>
          {caption || pending ? (
            <View style={styles.caption}>
              {caption ? (
                <T v="caption" muted>
                  {caption}
                </T>
              ) : null}
              {pending && <Ionicons name="time-outline" size={12} color={colors.textMuted} />}
            </View>
          ) : null}
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  icon: {
    position: 'absolute',
    left: 4,
    top: 4,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // pruh přes celou šířku chatu (okraje seznamu jsou 16)
  mark: { position: 'absolute', left: -16, right: -16, top: -4, bottom: -4, borderLeftWidth: 4 },
  quote: { borderLeftWidth: 3, borderRadius: 8, paddingHorizontal: 9, paddingVertical: 5, marginBottom: 6 },
  caption: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 2, marginHorizontal: 6 },
});
