import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  TextInput,
  View,
  type ViewStyle,
} from 'react-native';
import { ActivityText } from '../../components/ActivityText';
import { ChatPanes } from '../../components/chat/ChatPanes';
import { ConversationList } from '../../components/chat/ConversationList';
import { MessageRow, type Quote } from '../../components/chat/MessageRow';
import { ReportSheet, type ReportTarget } from '../../components/safety/ReportSheet';
import { HitArea } from '../../components/HitArea';
import { UserSafetyMenu } from '../../components/safety/UserSafetyMenu';
import {
  Avatar,
  Banner,
  Button,
  Header,
  IconButton,
  ListGroup,
  ListItem,
  LoadFailed,
  Row,
  Screen,
  Sheet,
  T,
  WEB_ONE_ROW,
  webNoOutline,
} from '../../components/ui';
import { useKeyboardArea } from '../../hooks/useKeyboardArea';
import { useSession } from '../../hooks/useSession';
import { api } from '../../lib/api';
import {
  confirmMessage,
  isPending,
  mergeMessages,
  MESSAGES_PAGE,
  PENDING,
  showsTime,
  startsDay,
  withOlder,
  type ChatMessage,
} from '../../lib/chatMessages';
import { capital, chatDay } from '../../lib/date';
import { confirm, notify } from '../../lib/dialog';
import { uuid } from '../../lib/id';
import { GlideView, type Track } from '../../components/GlideView';
import { useBottomInset } from '../../lib/insets';
import { useColumns } from '../../lib/layout';
import { Glide } from '../../lib/glide';
import { FLAG, FONTS, radius, rounded } from '../../lib/theme';
import type { FriendStatus, Message, Profile } from '../../lib/types';
import { isOnline } from '../../lib/presence';
import { usePresence } from '../../hooks/usePresence';
import { useSettings } from '../../providers/SettingsProvider';
import { useAuth } from '../../providers/AuthProvider';
import { errorText } from '../../lib/errors';

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // jiný chat = nová obrazovka, zprávy se nesmí smíchat a začíná se zase dole
  return (
    <ChatPanes
      // na počítači se přepíná konverzace vedle seznamu, obrazovka zůstává stejná
      list={<ConversationList activeId={id} onOpen={(next) => router.setParams({ id: next })} />}
      chat={<ChatScreenInner key={id} />}
      narrow="chat"
    />
  );
}

/** šipka v tlačítku odletí doprava a vrátí se zleva */
const PLANE: Track = {
  input: [0, 0.45, 0.499, 0.5, 0.55, 1],
  opacity: [1, 0, 0, 0, 0, 1],
  translateX: [0, 23.4, 26, -26, -23.4, 0],
};
const CONTAIN = (Platform.OS === 'web' ? { overscrollBehavior: 'contain', overflowAnchor: 'none' } : {}) as ViewStyle;

/** do této vzdálenosti od poslední zprávy (px) je chat „dole“ a drží se u ní */
const NEAR_BOTTOM = 60;
/** mezera mezi zprávami */
const ROW_GAP = 8;

const rowKey = (m: ChatMessage) => m.localKey ?? m.id;

function ChatScreenInner() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, colors, locale } = useSettings();
  const me = useSession();
  const bottom = useBottomInset();
  const columns = useColumns();
  const [user, setUser] = useState<Profile | null>(null);
  const [status, setStatus] = useState<FriendStatus | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  // první načtení se nepovedlo: jinak by chat vypadal jako prázdný
  const [failed, setFailed] = useState<string | null>(null);
  // starší zprávy nad načtenou dávkou; null = ještě se neví
  const [older, setOlder] = useState<'more' | 'loading' | 'failed' | 'none' | null>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [report, setReport] = useState<ReportTarget | null>(null);
  const listRef = useRef<FlatList<ChatMessage>>(null);
  const pollRef = useRef<() => void>(() => {});
  // seznam je otočený: posun 0 = poslední zpráva, takže se chat otevírá a drží dole sám, bez posouvání
  const offset = useRef(0);
  // zprávy, které přišly po otevření chatu (novější než první načtená poslední) a už mají změřenou výšku
  const opened = useRef<string | null>(null);
  const measured = useRef(new Set<string>());
  const byId = useMemo(() => new Map(messages.map((m) => [m.id, m])), [messages]);
  // zpráva, na kterou právě odpovídám
  const [replying, setReplying] = useState<ChatMessage | null>(null);
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [plane] = useState(() => new Glide(0, 0.005));
  // zpráva, na kterou jsem přešel z citace (na chvíli se zvýrazní)
  const [jumped, setJumped] = useState<string | null>(null);
  const frameRef = useRef<React.ComponentRef<typeof View>>(null);
  const rowRefs = useRef(new Map<string, React.ComponentRef<typeof View>>());
  /** posune chat, jen když zpráva není celá vidět; vrátí false, když ještě není vykreslená */
  const reveal = useCallback((key: string) => {
    const row = rowRefs.current.get(key);
    if (!row || !frameRef.current) return false;
    frameRef.current.measureInWindow((_x, top, _w, height) =>
      row.measureInWindow((_rx, y, _rw, h) => {
        const above = top + 12 - y;
        const below = y + h - (top + height - 12);
        // otočený seznam: větší posun = starší zprávy; dlouhá zpráva ukáže hlavně svůj začátek
        const move = above > 0 ? above : below > 0 ? -Math.min(below, -above) : 0;
        if (move) listRef.current?.scrollToOffset({ offset: Math.max(0, offset.current + move), animated: true });
      }),
    );
    return true;
  }, []);
  const rows = useMemo(() => [...messages].reverse(), [messages]);
  const onRowLayout = (m: ChatMessage, height: number) => {
    opened.current ??= messages[messages.length - 1].createdAt;
    if (m.createdAt <= opened.current || measured.current.has(rowKey(m))) return;
    measured.current.add(rowKey(m));
    // kdo si čte starší zprávy, zůstane na svém místě, i když dole přibude nová
    if (offset.current > NEAR_BOTTOM) {
      offset.current += height + ROW_GAP;
      listRef.current?.scrollToOffset({ offset: offset.current, animated: false });
    }
  };
  const area = useKeyboardArea();
  // klávesnice chat zmenší shora: zpráva, na kterou odpovídám, musí zůstat vidět
  const replyKey = replying ? rowKey(replying) : null;
  const areaHeight = area?.height;
  useEffect(() => {
    if (!replyKey) return;
    const timer = setTimeout(() => reveal(replyKey), 80);
    return () => clearTimeout(timer);
  }, [replyKey, areaHeight, reveal]);
  useEffect(() => {
    if (!jumped) return;
    const timer = setTimeout(() => setJumped(null), 1800);
    return () => clearTimeout(timer);
  }, [jumped]);
  const jumpTo = (m: ChatMessage) => {
    const key = rowKey(m);
    setJumped(key);
    if (!reveal(key))
      listRef.current?.scrollToIndex({ index: rows.findIndex((x) => x.id === m.id), viewPosition: 0.5, animated: false });
  };
  const onBlockedChange = useCallback((b: boolean) => setBlocked(b), []);
  const { profile } = useAuth();
  const seenAt = usePresence([id], profile?.showActivity !== false)[id];
  // „píše…“ přes živý kanál; bez nového signálu zmizí po 6 s
  const [typing, setTyping] = useState(false);
  const typingChan = useRef<ReturnType<typeof api.typingChannel> | null>(null);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingSent = useRef(0);
  useEffect(() => {
    const ch = api.typingChannel(
      id,
      (on) => {
        if (typingTimer.current) clearTimeout(typingTimer.current);
        setTyping(on);
        if (on) typingTimer.current = setTimeout(() => setTyping(false), 6000);
      },
      () => pollRef.current(),
    );
    typingChan.current = ch;
    return () => {
      ch.send(false);
      ch.close();
      typingChan.current = null;
      if (typingTimer.current) clearTimeout(typingTimer.current);
    };
  }, [id]);
  const onChangeText = (v: string) => {
    setText(v);
    const now = Date.now();
    if (v.trim() && now - lastTypingSent.current > 2500) {
      lastTypingSent.current = now;
      typingChan.current?.send(true);
    } else if (!v.trim() && lastTypingSent.current) {
      lastTypingSent.current = 0;
      typingChan.current?.send(false);
    }
  };

  /** zpráva, u které server nepotvrdil přijetí; text je zpátky v poli */
  const unsent = useRef<{ id: string; body: string } | null>(null);

  // podržení zprávy (nebo Enter na klávesnici) otevře nabídku: totéž co tah prstem, a nahlášení
  const [menu, setMenu] = useState<ChatMessage | null>(null);

  useEffect(() => {
    let alive = true;
    api
      .getProfile(id)
      .then((p) => alive && setUser(p))
      .catch(() => {});
    api
      .friendStatus(id)
      .then((s) => alive && setStatus(s))
      .catch(() => {});
    let started = 0;
    let applied = 0;
    const poll = async () => {
      const n = ++started;
      const askedAt = Date.now();
      try {
        const list = await api.listMessages(id);
        // odpovědi se můžou předběhnout, starší už se nepoužije
        if (!alive || n < applied) return;
        applied = n;
        const more = list.length >= MESSAGES_PAGE;
        setMessages((prev) => mergeMessages(prev, list, { askedAt, more }));
        setOlder((cur) => cur ?? (more ? 'more' : 'none'));
        // nepotvrzená zpráva přece jen dorazila: text v poli by sváděl poslat ji znovu
        const late = unsent.current;
        if (late && list.some((m) => m.id === late.id)) {
          unsent.current = null;
          setText((cur) => (cur.trim() === late.body ? '' : cur));
        }
        setFailed(null);
        if (list.some((m) => m.recipientId === me && !m.readAt))
          api
            .markRead(id)
            .then(() => typingChan.current?.changed())
            .catch(() => {});
      } catch (e) {
        if (alive && !applied) setFailed(errorText(e, t, 'common.netError'));
      }
    };
    pollRef.current = poll;
    poll();
    // nové zprávy hlásí živý kanál hned; pravidelné obnovení je pojistka, kdyby vypadl
    const timer = setInterval(poll, 5000);
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') poll();
    });
    return () => {
      alive = false;
      clearInterval(timer);
      sub.remove();
    };
  }, [id, me, t]);

  const loadOlder = async () => {
    if (older !== 'more' && older !== 'failed') return;
    setOlder('loading');
    try {
      const list = await api.listMessages(id, messages[0].createdAt);
      setMessages((prev) => withOlder(prev, list));
      setOlder(list.length >= MESSAGES_PAGE ? 'more' : 'none');
    } catch {
      setOlder('failed');
    }
  };

  const remove = async (m: ChatMessage) => {
    setMenu(null);
    if (!(await confirm(t('soc.deleteMessageQ'), { ok: t('common.delete'), cancel: t('common.cancel'), destructive: true })))
      return;
    try {
      await api.deleteMessage(m.id);
      setMessages((l) => l.filter((x) => x.id !== m.id));
      setReplying((cur) => (cur?.id === m.id ? null : cur));
      typingChan.current?.changed();
    } catch (e) {
      notify(errorText(e, t));
    }
  };

  const startReply = (m: ChatMessage) => {
    setReplying(m);
    inputRef.current?.focus();
  };

  const send = async () => {
    const body = text.trim();
    if (!body || sending || !me) return;
    setSending(true);
    const replyTo = replying;
    setReplying(null);
    // šipka v tlačítku odletí a vrátí se zpátky
    plane.set(0);
    plane.to(1, { response: 0.42 });
    // zpráva se ukáže hned (průhledněji), server ji potvrdí na pozadí
    const temp: Message = {
      id: `${PENDING}${Date.now()}`,
      senderId: me,
      recipientId: id,
      body,
      createdAt: new Date().toISOString(),
      readAt: null,
      replyTo: replyTo?.id ?? null,
    };
    setMessages((l) => [...l, temp]);
    setText('');
    lastTypingSent.current = 0;
    typingChan.current?.send(false);
    // po odeslání vždy na poslední zprávu
    offset.current = 0;
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
    try {
      // stejný text po nepovedeném odeslání jde pod stejným id, server ho tak neuloží podruhé
      if (unsent.current?.body !== body) unsent.current = { id: uuid(), body };
      const m = await api.sendMessage(id, body, replyTo?.id ?? null, unsent.current.id);
      unsent.current = null;
      setMessages((l) => confirmMessage(l, temp.id, m));
      typingChan.current?.changed();
    } catch (e) {
      setMessages((l) => l.filter((x) => x.id !== temp.id));
      setText((cur) => cur || body);
      setReplying((cur) => cur ?? replyTo);
      notify(errorText(e, t));
    } finally {
      setSending(false);
    }
  };

  const theyWrote = messages.some((m) => m.senderId === id);
  // potvrzení „Zobrazeno“ jen pod mou poslední zprávou, pokud po ní druhý nic nenapsal
  const lastMine = [...messages].reverse().find((m) => m.senderId === me && !isPending(m));
  const lastIsMine = !!lastMine && messages[messages.length - 1]?.senderId === me;
  const name = user ? `${user.firstName} ${user.lastName}` : '';
  const quoteOf = (m?: ChatMessage): Quote =>
    m ? { name: m.senderId === me ? t('soc.replyYou') : name, body: m.body } : { name: '', body: t('soc.replyGone') };

  return (
    <Screen style={area && { maxHeight: area.height, transform: [{ translateY: area.top }] }}>
      <Header
        alignLeft
        // vedle seznamu konverzací není kam se vracet
        left={columns ? undefined : <IconButton name="chevron-back" onPress={() => router.back()} label={t('common.back')} />}
        center={
          <Pressable accessibilityRole="button" onPress={() => router.push(`/user/${id}`)} style={{ maxWidth: '100%' }}>
            <HitArea slop={8} />
            <Row gap={8}>
              <Avatar uri={user?.avatarUrl} color={user?.avatarColor} name={name} size={30} online={isOnline(seenAt)} />
              <View style={{ flexShrink: 1, minWidth: 0 }}>
                <T v="h3" numberOfLines={1}>
                  {name}
                </T>
                {typing ? (
                  <T v="caption" numberOfLines={1} color={colors.primaryText} style={{ fontFamily: FONTS.bold, marginTop: -1 }}>
                    {t('soc.typing')}
                  </T>
                ) : (
                  <ActivityText seen={seenAt} tight />
                )}
              </View>
            </Row>
          </Pressable>
        }
        right={user ? <UserSafetyMenu userId={id} name={name} onBlockedChange={onBlockedChange} /> : undefined}
      />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View ref={frameRef} style={{ flex: 1 }}>
          {failed ? <LoadFailed text={failed} onRetry={() => pollRef.current()} /> : null}
          <FlatList
            ref={listRef}
            inverted
            data={rows}
            keyExtractor={rowKey}
            initialNumToRender={25}
            // po deseti (výchozí) se u dlouhého chatu při rychlém posunu nahoru seznam přetahoval a nedojel na začátek
            maxToRenderPerBatch={40}
            onScroll={(e) => {
              offset.current = e.nativeEvent.contentOffset.y;
            }}
            scrollEventThrottle={16}
            // hodně stará zpráva ještě není změřená: nejdřív se přejde na odhad a pak přesně
            onScrollToIndexFailed={({ index, averageItemLength }) => {
              listRef.current?.scrollToOffset({ offset: index * averageItemLength, animated: false });
              setTimeout(() => listRef.current?.scrollToIndex({ index, viewPosition: 0.5, animated: false }), 120);
            }}
            // tah za konec seznamu neposune celou stránku
            style={CONTAIN}
            contentContainerStyle={{ padding: 16, gap: ROW_GAP }}
            // otočený seznam: „hlavička“ je dole pod poslední zprávou, „patička“ úplně nahoře
            ListHeaderComponent={
              typing ? (
                <View
                  accessibilityLabel={t('soc.typing')}
                  style={{
                    alignSelf: 'flex-start',
                    marginTop: 8,
                    paddingHorizontal: 16,
                    paddingVertical: 8,
                    ...rounded(radius.lg),
                    borderBottomLeftRadius: 4,
                    backgroundColor: colors.surface,
                    borderWidth: 1,
                    borderColor: colors.border,
                  }}
                >
                  <T muted style={{ fontSize: 17, lineHeight: 20, letterSpacing: 2, fontFamily: FONTS.bold }}>
                    •••
                  </T>
                </View>
              ) : undefined
            }
            onEndReached={() => older === 'more' && loadOlder()}
            onEndReachedThreshold={0.5}
            ListFooterComponent={
              <View style={{ gap: 8 }}>
                {older === 'loading' && <ActivityIndicator color={colors.primary} />}
                {older === 'failed' && (
                  <Button small kind="secondary" icon="refresh" title={t('soc.loadOlder')} onPress={loadOlder} />
                )}
                {status !== null && status !== 'friends' && (
                  <Banner text={theyWrote ? t('soc.requestHint') : t('soc.notFriendHint')} />
                )}
                {theyWrote && (
                  <T v="caption" muted style={{ textAlign: 'center' }}>
                    {t('soc.replyHint')} {t('safety.longPressHint')}
                  </T>
                )}
              </View>
            }
            renderItem={({ item, index }) => {
              const mine = item.senderId === me;
              const key = rowKey(item);
              const original = item.replyTo ? byId.get(item.replyTo) : undefined;
              const time = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(
                new Date(item.createdAt),
              );
              // starší zprávy jsou v otočeném seznamu dál, první zpráva dne tak má nad sebou předchozí den
              const older = rows[index + 1];
              const row = (
                <MessageRow
                  item={item}
                  mine={mine}
                  quote={item.replyTo ? quoteOf(original) : null}
                  caption={
                    // seznam je otočený: novější zpráva je o řádek dřív
                    showsTime(item, rows[index - 1]) &&
                    time + (lastIsMine && item.id === lastMine?.id ? `  ${item.readAt ? t('soc.seen') : t('soc.sent')}` : '')
                  }
                  onMenu={isPending(item) ? undefined : () => setMenu(item)}
                  onReply={blocked || isPending(item) ? undefined : () => startReply(item)}
                  onQuotePress={original ? () => jumpTo(original) : undefined}
                  marked={key === replyKey || key === jumped}
                  rowRef={(v) => {
                    if (v) rowRefs.current.set(key, v);
                    else rowRefs.current.delete(key);
                  }}
                />
              );
              return (
                <View onLayout={(e) => onRowLayout(item, e.nativeEvent.layout.height)}>
                  {startsDay(item, older) && (
                    <T v="caption" muted style={{ textAlign: 'center', marginTop: 8, marginBottom: 12 }}>
                      {chatDay(item.createdAt, locale, { today: t('common.today'), yesterday: capital(t('team.yesterday')) })}
                    </T>
                  )}
                  {row}
                </View>
              );
            }}
          />
        </View>
        {blocked ? (
          <View
            style={{
              padding: 16,
              paddingBottom: 16 + (Platform.OS === 'web' ? 0 : bottom),
              borderTopWidth: 1,
              borderTopColor: colors.border,
            }}
          >
            <T muted style={{ textAlign: 'center' }}>
              {t('safety.blockedChat')}
            </T>
          </View>
        ) : (
          <View style={{ borderTopWidth: 1, borderTopColor: colors.border }}>
            {replying && (
              <Row gap={12} style={{ paddingHorizontal: 16, paddingTop: 12 }}>
                <Ionicons name="arrow-undo" size={18} color={colors.support} />
                <View style={{ flex: 1, borderLeftWidth: 3, borderLeftColor: colors.support, paddingLeft: 8 }}>
                  <T v="caption" numberOfLines={1} color={colors.support} style={{ fontFamily: FONTS.bold }}>
                    {t('soc.replyTo', { name: quoteOf(replying).name })}
                  </T>
                  <T v="small" numberOfLines={2}>
                    {replying.body}
                  </T>
                </View>
                <IconButton name="close" onPress={() => setReplying(null)} label={t('common.cancel')} />
              </Row>
            )}
            <Row
              style={{
                padding: 12,
                paddingBottom: 12 + (Platform.OS === 'web' ? 0 : bottom),
              }}
              gap={8}
            >
              <TextInput
                ref={inputRef}
                value={text}
                onChangeText={onChangeText}
                placeholder={t('soc.writeMessage')}
                accessibilityLabel={t('soc.writeMessage')}
                placeholderTextColor={colors.textMuted}
                multiline
                maxLength={1000}
                // na webu má víceřádkové pole jinak výšku dvou řádků
                {...WEB_ONE_ROW}
                style={[
                  {
                    flex: 1,
                    maxHeight: 110,
                    minHeight: 44,
                    borderRadius: radius.pill,
                    borderWidth: 1,
                    borderColor: colors.border,
                    backgroundColor: colors.surface,
                    color: colors.text,
                    paddingHorizontal: 16,
                    paddingTop: 12,
                    paddingBottom: 12,
                    fontFamily: FONTS.regular,
                    fontSize: 16,
                  },
                  webNoOutline,
                ]}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('soc.send')}
                onPress={send}
                disabled={!text.trim() || sending}
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  backgroundColor: text.trim() ? colors.accent : colors.border,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <GlideView glide={plane} track={PLANE}>
                  <Ionicons name="send" size={19} color={FLAG.white} />
                </GlideView>
              </Pressable>
            </Row>
          </View>
        )}
      </KeyboardAvoidingView>
      <Sheet visible={!!menu} onClose={() => setMenu(null)} title={t('mod.kind.message')}>
        <View style={{ paddingHorizontal: 16 }}>
          <ListGroup>
            {!blocked && (
              <ListItem
                icon="arrow-undo-outline"
                title={t('soc.reply')}
                onPress={() => {
                  if (menu) startReply(menu);
                  setMenu(null);
                }}
              />
            )}
            {menu && menu.senderId === me && (
              <ListItem icon="trash-outline" danger title={t('soc.deleteMessage')} onPress={() => remove(menu)} />
            )}
            {menu && menu.senderId !== me && (
              <ListItem
                icon="flag-outline"
                title={t('safety.reportMessage')}
                danger
                onPress={() => {
                  setReport({ kind: 'message', messageId: menu.id, userId: menu.senderId });
                  setMenu(null);
                }}
              />
            )}
          </ListGroup>
        </View>
      </Sheet>
      <ReportSheet target={report} onClose={() => setReport(null)} onDone={(b) => b && setBlocked(true)} />
    </Screen>
  );
}
