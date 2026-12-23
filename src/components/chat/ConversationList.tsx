import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { AppState, FlatList, Pressable, View } from 'react-native';
import { PushPrompt } from '../PushPrompt';
import { Avatar, Empty, Header, IconButton, LoadFailed, Loading, Row, Segmented, T } from '../ui';
import { api } from '../../lib/api';
import { useSession } from '../../hooks/useSession';
import type { Conversation } from '../../lib/types';
import { useIsDesktop } from '../../lib/layout';
import { radius, rounded } from '../../lib/theme';
import { isOnline } from '../../lib/presence';
import { usePresence } from '../../hooks/usePresence';
import { useAuth } from '../../providers/AuthProvider';
import { useSettings } from '../../providers/SettingsProvider';
import { errorText } from '../../lib/errors';

/** poslední načtený seznam, aby při přechodu mezi konverzacemi na počítači neproblikl */
let cached: { me: string | null; list: Conversation[] } | null = null;

/** Seznam konverzací: na telefonu celá obrazovka Zprávy, na počítači levý sloupec i vedle otevřeného chatu. */
export function ConversationList({ activeId, onOpen }: { activeId?: string; onOpen: (userId: string) => void }) {
  const desktop = useIsDesktop();
  const { t, colors, locale } = useSettings();
  const me = useSession();
  const [tab, setTab] = useState<'inbox' | 'requests'>('inbox');
  const [list, setList] = useState<Conversation[] | null>(() => (cached && cached.me === me ? cached.list : null));

  const [failed, setFailed] = useState<string | null>(null);

  const load = useCallback(() => {
    api
      .listConversations()
      .then((l) => {
        cached = { me, list: l };
        setList(l);
        setFailed(null);
      })
      .catch((e) => {
        // po výpadku zůstane poslední známý seznam
        if (!(cached && cached.me === me)) setFailed(errorText(e, t, 'common.netError'));
      });
  }, [me, t]);
  useFocusEffect(load);
  useEffect(() => {
    // na pozadí se neptáme (baterie, data)
    const id = setInterval(() => AppState.currentState !== 'background' && load(), 8000);
    return () => clearInterval(id);
  }, [load]);

  const { profile } = useAuth();
  const presence = usePresence(
    (list ?? []).map((c) => c.user.id),
    profile?.showActivity !== false,
  );
  const inbox = (list ?? []).filter((c) => !c.isRequest);
  const requests = (list ?? []).filter((c) => c.isRequest);
  const shown = tab === 'inbox' ? inbox : requests;
  const reqUnread = requests.reduce((a, c) => a + c.unread, 0);

  const time = (iso: string) => {
    const d = new Date(iso);
    const sameDay = d.toDateString() === new Date().toDateString();
    return new Intl.DateTimeFormat(
      locale,
      sameDay ? { hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'numeric' },
    ).format(d);
  };

  return (
    <View style={{ flex: 1 }}>
      <Header
        left={desktop ? undefined : <IconButton name="chevron-back" onPress={() => router.back()} label={t('common.back')} />}
        title={t('soc.messages')}
        right={
          desktop ? undefined : (
            <IconButton name="people-outline" onPress={() => router.push('/friends')} label={t('soc.friends')} />
          )
        }
      />
      <View style={{ padding: 16, paddingBottom: 6 }}>
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { key: 'inbox', label: t('soc.messages') },
            { key: 'requests', label: `${t('soc.messageRequests')}${reqUnread ? ` (${reqUnread})` : ''}` },
          ]}
        />
      </View>
      <PushPrompt />
      {list === null ? (
        failed ? (
          <LoadFailed text={failed} onRetry={load} />
        ) : (
          <Loading />
        )
      ) : (
        <FlatList
          data={shown}
          keyExtractor={(c) => c.user.id}
          contentContainerStyle={{ padding: 16, paddingTop: 4 }}
          ListEmptyComponent={
            <Empty icon="chatbubbles-outline" text={tab === 'inbox' ? t('soc.noMessages') : t('soc.noMessageRequests')} />
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() => onOpen(item.user.id)}
              style={(state) => [
                { paddingVertical: 8 },
                desktop && { paddingHorizontal: 10, marginHorizontal: -10, ...rounded(radius.md) },
                desktop && (state as { hovered?: boolean }).hovered && { backgroundColor: colors.surface },
                item.user.id === activeId && { backgroundColor: colors.primarySoft },
              ]}
            >
              <Row gap={12}>
                <Avatar
                  uri={item.user.avatarUrl}
                  name={`${item.user.firstName} ${item.user.lastName}`}
                  size={52}
                  online={isOnline(presence[item.user.id])}
                />
                <View style={{ flex: 1 }}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <T style={{ fontSize: 16, fontWeight: item.unread ? '800' : '700', flex: 1 }} numberOfLines={1}>
                      {item.user.firstName} {item.user.lastName}
                    </T>
                    <T v="caption" muted>
                      {time(item.last.createdAt)}
                    </T>
                  </Row>
                  <T v="small" muted={!item.unread} numberOfLines={1} style={item.unread ? { fontWeight: '700' } : undefined}>
                    {item.last.senderId === me ? t('soc.you') : ''}
                    {item.last.body}
                  </T>
                </View>
                {item.unread > 0 && (
                  <View
                    style={{
                      minWidth: 22,
                      height: 22,
                      borderRadius: 11,
                      backgroundColor: colors.accent,
                      alignItems: 'center',
                      justifyContent: 'center',
                      paddingHorizontal: 6,
                    }}
                  >
                    <T v="caption" color="#FFF" style={{ fontWeight: '800' }}>
                      {item.unread}
                    </T>
                  </View>
                )}
              </Row>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}
