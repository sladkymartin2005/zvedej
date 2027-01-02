import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { AppState, Pressable, ScrollView, View } from 'react-native';
import { ActivityText } from '../ActivityText';
import { AnimatedRows } from '../AnimatedRows';
import { PushPrompt } from '../PushPrompt';
import { Avatar, Button, Card, Empty, Header, IconButton, ListGroup, LoadFailed, Loading, Row, T } from '../ui';
import { api } from '../../lib/api';
import { useSession } from '../../hooks/useSession';
import type { Conversation, FriendsOverview, Profile } from '../../lib/types';
import { useIsDesktop } from '../../lib/layout';
import { FLAG, FONTS } from '../../lib/theme';
import { isOnline } from '../../lib/presence';
import { usePresence } from '../../hooks/usePresence';
import { useAttempt } from '../../hooks/useRemote';
import { useAuth } from '../../providers/AuthProvider';
import { useInbox } from '../../providers/InboxProvider';
import { useSettings } from '../../providers/SettingsProvider';
import { errorText } from '../../lib/errors';

type People = { chats: Conversation[]; friends: FriendsOverview };

/** poslední načtený seznam, aby při přechodu mezi konverzacemi na počítači neproblikl */
let cached: { me: string | null; people: People } | null = null;

const fullName = (p: Profile) => `${p.firstName} ${p.lastName}`.trim();

/**
 * Přátelé a zprávy v jednom seznamu: nahoře žádosti (jen když nějaké jsou), pod nimi konverzace od nejnovější
 * a přátelé, se kterými si člověk ještě nepsal. Na telefonu celá obrazovka, na počítači levý sloupec i vedle otevřeného chatu.
 */
export function ConversationList({ activeId, onOpen }: { activeId?: string; onOpen: (userId: string) => void }) {
  const desktop = useIsDesktop();
  const { t, colors, locale } = useSettings();
  const me = useSession();
  const attempt = useAttempt();
  const { requests: waiting, refresh: refreshInbox } = useInbox();
  const [people, setPeople] = useState<People | null>(() => (cached && cached.me === me ? cached.people : null));
  const [failed, setFailed] = useState<string | null>(null);

  const load = useCallback(
    () =>
      Promise.all([api.listConversations(), api.friendsOverview()])
        .then(([chats, friends]) => {
          cached = { me, people: { chats, friends } };
          setPeople(cached.people);
          setFailed(null);
        })
        .catch((e) => {
          // po výpadku zůstane poslední známý seznam
          if (!(cached && cached.me === me)) setFailed(errorText(e, t, 'common.netError'));
        }),
    [me, t],
  );
  // `waiting`: nová žádost o přátelství se ukáže hned, jak o ní ví odznáček
  useFocusEffect(
    useCallback(() => {
      void load();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [load, waiting]),
  );
  useEffect(() => {
    // na pozadí se neptáme (baterie, data)
    const id = setInterval(() => AppState.currentState !== 'background' && load(), 8000);
    return () => clearInterval(id);
  }, [load]);

  const chats = (people?.chats ?? []).filter((c) => !c.isRequest);
  const chatRequests = (people?.chats ?? []).filter((c) => c.isRequest);
  const written = new Set((people?.chats ?? []).map((c) => c.user.id));
  const silent = (people?.friends.friends ?? [])
    .filter((p) => !written.has(p.id))
    .sort((a, b) => fullName(a).localeCompare(fullName(b), locale));
  const incoming = people?.friends.incoming ?? [];
  const outgoing = people?.friends.outgoing ?? [];

  const { profile } = useAuth();
  const presence = usePresence([...chats.map((c) => c.user.id), ...silent.map((p) => p.id)], profile?.showActivity !== false);

  const act = async (action: Promise<unknown>) => {
    await attempt(action);
    await load();
    refreshInbox();
  };
  const findPeople = () => router.dismissTo('/svaz?search=1');

  const time = (iso: string) => {
    const d = new Date(iso);
    const sameDay = d.toDateString() === new Date().toDateString();
    return new Intl.DateTimeFormat(
      locale,
      sameDay ? { hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'numeric' },
    ).format(d);
  };

  const chatRow = (c: Conversation) => (
    <PersonRow
      key={c.user.id}
      person={c.user}
      online={isOnline(presence[c.user.id])}
      text={`${c.last.senderId === me ? t('soc.you') : ''}${c.last.body}`}
      unread={c.unread}
      active={c.user.id === activeId}
      onPress={() => onOpen(c.user.id)}
      side={
        <T v="caption" muted>
          {time(c.last.createdAt)}
        </T>
      }
    />
  );

  return (
    <View style={{ flex: 1 }}>
      <Header
        left={desktop ? undefined : <IconButton name="chevron-back" onPress={() => router.back()} label={t('common.back')} />}
        title={t('soc.friends')}
        right={<IconButton name="person-add-outline" onPress={findPeople} label={t('soc.findPeople')} />}
      />
      <PushPrompt />
      {people === null ? (
        failed ? (
          <LoadFailed text={failed} onRetry={load} />
        ) : (
          <Loading like="group" rows={5} />
        )
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
          <AnimatedRows style={{ gap: 16 }}>
            {incoming.map((p) => (
              // tlačítka pod jménem, ať se vejde celé jméno
              <Card key={`in-${p.id}`} style={{ gap: 12, padding: 14, borderColor: colors.accent }}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push(`/user/${p.id}`)}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}
                >
                  <Avatar uri={p.avatarUrl} color={p.avatarColor} name={fullName(p)} size={46} />
                  <View style={{ flex: 1 }}>
                    <T style={{ fontFamily: FONTS.bold }} numberOfLines={1}>
                      {fullName(p)}
                    </T>
                    <T v="small" muted>
                      {t('soc.wantsYou')}
                    </T>
                  </View>
                </Pressable>
                <Row gap={8}>
                  <Button
                    small
                    title={t('soc.accept')}
                    onPress={() => act(api.respondFriendRequest(p.id, true))}
                    style={{ flex: 1 }}
                  />
                  <Button
                    small
                    kind="secondary"
                    title={t('soc.decline')}
                    onPress={() => act(api.respondFriendRequest(p.id, false))}
                    style={{ flex: 1 }}
                  />
                </Row>
              </Card>
            ))}
            {chatRequests.length > 0 && (
              <ListGroup key="chat-requests" title={t('soc.messageRequests')}>
                {chatRequests.map(chatRow)}
              </ListGroup>
            )}
            {chats.length + silent.length > 0 ? (
              <ListGroup key="people">
                {chats.map(chatRow)}
                {silent.map((p) => (
                  <PersonRow
                    key={p.id}
                    person={p}
                    online={isOnline(presence[p.id])}
                    text={t('soc.firstMessage')}
                    active={p.id === activeId}
                    onPress={() => onOpen(p.id)}
                    side={<ActivityText seen={presence[p.id]} />}
                  />
                ))}
              </ListGroup>
            ) : incoming.length + chatRequests.length === 0 ? (
              <Empty
                key="empty"
                icon="people-outline"
                text={t('soc.noFriends')}
                action={<Button kind="secondary" icon="search" title={t('soc.findPeople')} onPress={findPeople} />}
              />
            ) : null}
            {outgoing.length > 0 && (
              <ListGroup key="outgoing" title={t('soc.outgoing')}>
                {outgoing.map((p) => (
                  <PersonRow
                    key={p.id}
                    person={p}
                    onPress={() => router.push(`/user/${p.id}`)}
                    side={<Button small kind="ghost" title={t('common.cancel')} onPress={() => act(api.removeFriend(p.id))} />}
                  />
                ))}
              </ListGroup>
            )}
          </AnimatedRows>
        </ScrollView>
      )}
    </View>
  );
}

function PersonRow({
  person,
  text,
  side,
  unread = 0,
  online,
  active,
  onPress,
}: {
  person: Profile;
  text?: string;
  /** vpravo: čas, aktivita nebo tlačítko */
  side?: React.ReactNode;
  unread?: number;
  online?: boolean;
  active?: boolean;
  onPress: () => void;
}) {
  const { colors } = useSettings();
  return (
    <Row gap={12} style={[{ paddingHorizontal: 14 }, active && { backgroundColor: colors.primarySoft }]}>
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        style={({ pressed }) => [
          { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11 },
          pressed && { opacity: 0.6 },
        ]}
      >
        <Avatar uri={person.avatarUrl} color={person.avatarColor} name={fullName(person)} size={46} online={online} />
        <View style={{ flex: 1, gap: 2 }}>
          <T style={{ fontFamily: FONTS.bold }} numberOfLines={1}>
            {fullName(person)}
          </T>
          {text ? (
            <T v="small" muted={!unread} numberOfLines={1} style={unread ? { fontFamily: FONTS.bold } : undefined}>
              {text}
            </T>
          ) : null}
        </View>
      </Pressable>
      <View style={{ alignItems: 'flex-end', gap: 4 }}>
        {side}
        {unread > 0 && (
          <View
            style={{
              minWidth: 20,
              height: 20,
              borderRadius: 10,
              backgroundColor: colors.accent,
              alignItems: 'center',
              justifyContent: 'center',
              paddingHorizontal: 6,
            }}
          >
            <T v="caption" color={FLAG.white} style={{ fontFamily: FONTS.bold }}>
              {unread}
            </T>
          </View>
        )}
      </View>
    </Row>
  );
}
