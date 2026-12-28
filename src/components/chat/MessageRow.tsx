import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useDrag } from '../../hooks/useDrag';
import { isPending, type ChatMessage } from '../../lib/chatMessages';
import { Glide } from '../../lib/glide';
import { rubberband } from '../../lib/motion';
import { FLAG, FONTS, radius, rounded } from '../../lib/theme';
import { useSettings } from '../../providers/SettingsProvider';
import { GlideView, MOVE_X, type Track } from '../GlideView';
import { T } from '../ui';

/** odkud už se puštěním odpoví a jak velký je odpor za touhle hranicí (px) */
const REPLY_AT = 52;
const STIFF = 60;
/** okraj displeje, kde má přednost systémové gesto zpět */
const EDGE = 24;

const ENTER: Track = { input: [0, 0.5, 1], opacity: [0, 1, 1], translateY: [44, 22, 0], scale: [0.8, 0.9, 1] };
const ICON: Track = { input: [0, 14, REPLY_AT], opacity: [0, 0, 1], scale: [0, 0, 1] };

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
  /** přesun na původní zprávu; chybí, když už není v načtené historii */
  onQuotePress?: () => void;
  /** zvýrazněná zpráva: právě na ni odpovídám, nebo jsem na ni přišel z citace */
  marked: boolean;
  rowRef: (view: React.ComponentRef<typeof View> | null) => void;
}) {
  const { colors, tap, t } = useSettings();
  const pending = isPending(item);
  // animuje se jen právě odeslaná zpráva, ne starší při posouvání chatu
  const [enter] = useState(() => new Glide(pending ? 0 : 1, 0.005));
  useEffect(() => enter.to(1, { response: 0.32 }), [enter]);

  const [x] = useState(() => new Glide(0));
  const armed = useRef(false);
  const back = (velocity = 0) => {
    armed.current = false;
    x.to(0, { response: 0.3, velocity });
  };
  const base = useRef(0);
  const { ref: dragRef, panHandlers } = useDrag(
    'x',
    {
      accept: (at) => at > EDGE,
      claim: (d) => d > 0,
      start: () => {
        base.current = x.stop();
      },
      move: (d) => {
        const to = Math.max(0, base.current + d);
        // za hranicí odpovědi jde tah ztuha
        x.set(to < REPLY_AT ? to : REPLY_AT + rubberband(to - REPLY_AT, STIFF));
        if (to >= REPLY_AT && !armed.current) tap();
        armed.current = to >= REPLY_AT;
      },
      end: (v) => {
        if (armed.current) onReply?.();
        back(v);
      },
      cancel: back,
    },
    !!onReply,
  );

  return (
    <View ref={rowRef}>
      {marked && (
        <View
          pointerEvents="none"
          style={[styles.mark, { backgroundColor: colors.primarySoft, borderLeftColor: colors.support }]}
        />
      )}
      {onReply && (
        <GlideView
          glide={x}
          track={ICON}
          aria-hidden
          pointerEvents="none"
          style={[styles.icon, { backgroundColor: colors.supportFill }]}
        >
          <Ionicons name="arrow-undo" size={16} color={FLAG.white} />
        </GlideView>
      )}
      <View ref={dragRef} {...panHandlers}>
        <GlideView glide={x} track={MOVE_X}>
          <GlideView
            glide={enter}
            track={ENTER}
            style={{ alignItems: mine ? 'flex-end' : 'flex-start', transformOrigin: 'bottom right' }}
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
                paddingHorizontal: 16,
                paddingVertical: 8,
                ...rounded(radius.lg),
                // roh, kterým zpráva ukazuje na odesílatele
                ...(mine ? { borderBottomRightRadius: 4 } : { borderBottomLeftRadius: 4 }),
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
                      ? { backgroundColor: 'rgba(255,255,255,0.16)', borderLeftColor: FLAG.white }
                      : { backgroundColor: colors.surfaceAlt, borderLeftColor: colors.support },
                  ]}
                >
                  {quote.name ? (
                    <T
                      v="caption"
                      numberOfLines={1}
                      color={mine ? FLAG.white : colors.support}
                      style={{ fontFamily: FONTS.bold }}
                    >
                      {quote.name}
                    </T>
                  ) : null}
                  <T v="small" numberOfLines={2} color={mine ? 'rgba(255,255,255,0.88)' : colors.textMuted}>
                    {quote.body}
                  </T>
                </Pressable>
              )}
              <T color={mine ? FLAG.white : undefined} selectable>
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
          </GlideView>
        </GlideView>
      </View>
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
  quote: { borderLeftWidth: 3, borderRadius: radius.xs, paddingHorizontal: 8, paddingVertical: 4, marginBottom: 8 },
  caption: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4, marginHorizontal: 8 },
});
