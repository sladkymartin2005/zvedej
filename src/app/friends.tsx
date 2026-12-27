import { router, useFocusEffect } from 'expo-router';
import React, { useState } from 'react';
import { FlatList, Pressable, ScrollView, View } from 'react-native';
import { PushPrompt } from '../components/PushPrompt';
import { AnimatedRows } from '../components/AnimatedRows';
import { ClubBadge } from '../components/ClubBadge';
import { Avatar, Button, Empty, Header, IconButton, LoadFailed, Loading, Row, Screen, Segmented, T } from '../components/ui';
import { Sections, usePager } from '../components/Sections';
import { api } from '../lib/api';
import { getClub } from '../lib/clubs';
import { useIsDesktop } from '../lib/layout';
import { confirm } from '../lib/dialog';
import type { Profile } from '../lib/types';
import { activityLabel, isOnline } from '../lib/presence';
import { usePresence } from '../hooks/usePresence';
import { useAuth } from '../providers/AuthProvider';
import { useSettings } from '../providers/SettingsProvider';
import { useAttempt, useRemote } from '../hooks/useRemote';

const TABS = ['friends', 'requests'] as const;
type Tab = (typeof TABS)[number];

export default function FriendsScreen() {
  const { t, colors } = useSettings();
  const desktop = useIsDesktop();
  const [tab, setTab] = useState<Tab>('friends');
  const pager = usePager(0);
  const { data, failed, reload: load } = useRemote(api.friendsOverview);
  useFocusEffect(load);
  const attempt = useAttempt();

  const { profile } = useAuth();
  const presence = usePresence(
    (data?.friends ?? []).map((p) => p.id),
    profile?.showActivity !== false,
  );

  const respond = async (id: string, accept: boolean) => {
    await attempt(api.respondFriendRequest(id, accept));
    load();
  };

  const person = (p: Profile, actions?: React.ReactNode, sub?: string, below?: React.ReactNode) => {
    const club = getClub(p.clubId);
    const seen = presence[p.id];
    const activity = activityLabel(seen, t);
    const row = (
      <Row style={{ paddingVertical: 8 }} gap={12}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push(`/user/${p.id}`)}
          style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 }}
        >
          <Avatar uri={p.avatarUrl} name={`${p.firstName} ${p.lastName}`} size={48} online={isOnline(seen)} />
          <View style={{ flex: 1 }}>
            <T style={{ fontWeight: '700' }} numberOfLines={1}>
              {p.firstName} {p.lastName}
            </T>
            {club && (
              <Row gap={8}>
                <ClubBadge club={club} size={20} />
                <T v="small" muted numberOfLines={1} style={{ flex: 1 }}>
                  {club.name}
                </T>
              </Row>
            )}
            {activity ? (
              <T v="caption" color={isOnline(seen) ? colors.successText : colors.textMuted} style={{ fontWeight: '700' }}>
                {activity}
              </T>
            ) : null}
            {sub ? (
              <T v="caption" color={colors.accentText} style={{ fontWeight: '700' }}>
                {sub}
              </T>
            ) : null}
          </View>
        </Pressable>
        {actions}
      </Row>
    );
    return below ? (
      <View style={{ paddingBottom: 12 }}>
        {row}
        {below}
      </View>
    ) : (
      row
    );
  };

  const incoming = data?.incoming ?? [];
  const requests = data
    ? [...data.incoming.map((p) => ({ p, kind: 'in' as const })), ...data.outgoing.map((p) => ({ p, kind: 'out' as const }))]
    : [];

  return (
    <Screen start>
      <Header
        // na počítači je obrazovka přímo v navigaci vlevo, šipka zpět tam nemá smysl
        left={desktop ? undefined : <IconButton name="chevron-back" onPress={() => router.back()} label={t('common.back')} />}
        title={t('soc.friends')}
        right={
          desktop ? undefined : (
            <IconButton name="chatbubbles-outline" onPress={() => router.push('/messages')} label={t('soc.messages')} />
          )
        }
      />
      <View style={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8 }}>
        <Segmented
          pager={pager}
          value={tab}
          onChange={setTab}
          options={[
            { key: 'friends', label: `${t('soc.friends')}${data ? ` (${data.friends.length})` : ''}` },
            { key: 'requests', label: `${t('soc.requests')}${incoming.length ? ` (${incoming.length})` : ''}` },
          ]}
        />
      </View>
      <PushPrompt />
      {!data ? (
        failed ? (
          <LoadFailed text={failed} onRetry={load} />
        ) : (
          <Loading like="person" />
        )
      ) : (
        <Sections pager={pager} keys={TABS} value={tab} onChange={setTab}>
          {(k) =>
            k === 'friends' ? (
              <FlatList
                data={data.friends}
                keyExtractor={(p) => p.id}
                contentContainerStyle={{ padding: 16, paddingTop: 4 }}
                ListEmptyComponent={<Empty icon="people-outline" text={t('soc.noFriends')} />}
                ListFooterComponent={
                  <Button
                    kind="secondary"
                    icon="search"
                    title={t('soc.findPeople')}
                    style={{ marginTop: 12 }}
                    onPress={() => router.dismissTo('/?search=1')}
                  />
                }
                renderItem={({ item }) =>
                  person(
                    item,
                    <Row gap={2}>
                      <IconButton
                        name="chatbubble-ellipses-outline"
                        onPress={() => router.push(`/chat/${item.id}`)}
                        label={t('soc.message')}
                      />
                      <IconButton
                        name="person-remove-outline"
                        color={colors.textMuted}
                        label={t('soc.removeFriend')}
                        onPress={async () => {
                          if (
                            !(await confirm(t('soc.removeFriendQ'), {
                              ok: t('soc.removeFriend'),
                              cancel: t('common.cancel'),
                              destructive: true,
                            }))
                          )
                            return;
                          await attempt(api.removeFriend(item.id));
                          load();
                        }}
                      />
                    </Row>,
                  )
                }
              />
            ) : (
              <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 4 }}>
                <AnimatedRows>
                  {!requests.length && <Empty icon="mail-open-outline" text={t('soc.noRequests')} />}
                  {requests.map((item) => (
                    <View key={item.kind + item.p.id}>
                      {person(
                        item.p,
                        item.kind === 'in' ? undefined : (
                          <Button
                            small
                            kind="ghost"
                            title={t('common.cancel')}
                            onPress={async () => {
                              await attempt(api.removeFriend(item.p.id));
                              load();
                            }}
                          />
                        ),
                        item.kind === 'in' ? t('soc.incoming') : t('soc.requestSent'),
                        // tlačítka pod jménem, ať se vejde celé jméno i klub
                        item.kind === 'in' ? (
                          <Row gap={8}>
                            <Button small title={t('soc.accept')} onPress={() => respond(item.p.id, true)} style={{ flex: 1 }} />
                            <Button
                              small
                              kind="secondary"
                              title={t('soc.decline')}
                              onPress={() => respond(item.p.id, false)}
                              style={{ flex: 1 }}
                            />
                          </Row>
                        ) : undefined,
                      )}
                    </View>
                  ))}
                </AnimatedRows>
              </ScrollView>
            )
          }
        </Sections>
      )}
    </Screen>
  );
}
