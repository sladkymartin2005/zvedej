import { router } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { api } from '../../lib/api';
import { confirm } from '../../lib/dialog';
import { useSession } from '../../hooks/useSession';
import { useRequireAccount } from '../../hooks/useRequireAccount';
import type { FriendStatus } from '../../lib/types';
import { useSettings } from '../../providers/SettingsProvider';
import { Button, Row } from '../ui';
import { ProfileRow } from './ProfileRow';
import { useAttempt } from '../../hooks/useRemote';

/** Tlačítka „Přidat do přátel“ a „Napsat zprávu“ na cizím profilu, u přítele i jeho historie závodů. */
export function SocialActions({ userId }: { userId: string }) {
  // vlastní profil otevřený přes klub nebo video: sebe si do přátel přidat nejde
  return useSession() === userId ? null : <Actions userId={userId} />;
}

function Actions({ userId }: { userId: string }) {
  const { t } = useSettings();
  const [status, setStatus] = useState<FriendStatus | null>(null);
  const needAccount = useRequireAccount();
  const attempt = useAttempt();

  const load = useCallback(() => {
    api
      .friendStatus(userId)
      .then(setStatus)
      // stav neznáme → tlačítka se neukážou, aby nenabízela nesmysl (přidat přítele, který jím už je)
      .catch(() => {});
  }, [userId]);
  useEffect(load, [load]);

  // místo pro tlačítka a řádek s historií, ať videa pod nimi po načtení neposkočí
  if (status === null) return <View style={{ height: 92 }} />;
  const run = (p: Promise<unknown>) => attempt(p).then(load);

  return (
    <View style={{ gap: 12 }}>
      <Row gap={8} style={{ flexWrap: 'wrap' }}>
        {status === 'none' && (
          <Button
            small
            icon="person-add-outline"
            title={t('soc.addFriend')}
            style={{ flex: 1 }}
            onPress={async () => (await needAccount()) && run(api.sendFriendRequest(userId))}
          />
        )}
        {status === 'outgoing' && (
          <Button
            small
            kind="secondary"
            icon="time-outline"
            title={t('soc.requestSent')}
            style={{ flex: 1 }}
            onPress={() => run(api.removeFriend(userId))}
          />
        )}
        {status === 'incoming' && (
          <>
            <Button
              small
              icon="checkmark"
              title={t('soc.accept')}
              style={{ flex: 1 }}
              onPress={() => run(api.respondFriendRequest(userId, true))}
            />
            <Button
              small
              kind="secondary"
              title={t('soc.decline')}
              style={{ flex: 1 }}
              onPress={() => run(api.respondFriendRequest(userId, false))}
            />
          </>
        )}
        {status === 'friends' && (
          <Button
            small
            kind="secondary"
            icon="people"
            title={t('soc.isFriend')}
            style={{ flex: 1 }}
            onPress={async () => {
              if (
                await confirm(t('soc.removeFriendQ'), {
                  ok: t('soc.removeFriend'),
                  cancel: t('common.cancel'),
                  destructive: true,
                })
              )
                run(api.removeFriend(userId));
            }}
          />
        )}
        <Button
          small
          kind="secondary"
          icon="chatbubble-ellipses-outline"
          title={t('soc.message')}
          // vedle Přijmout a Odmítnout by se text nevešel na řádek
          style={status === 'incoming' ? { flexBasis: '100%' } : { flex: 1 }}
          onPress={async () => (await needAccount()) && router.push(`/chat/${userId}`)}
        />
      </Row>
      {status === 'friends' ? (
        <FriendMeets userId={userId} />
      ) : (
        <ProfileRow title={t('meet.title')} value={t('meet.onlyFriends')} />
      )}
    </View>
  );
}

function FriendMeets({ userId }: { userId: string }) {
  const { t } = useSettings();
  const [count, setCount] = useState<number | null>();
  useEffect(() => {
    let alive = true;
    api
      .friendMeets(userId)
      .then((m) => alive && setCount(m ? m.length : null))
      .catch(() => alive && setCount(null));
    return () => {
      alive = false;
    };
  }, [userId]);
  if (count === null) return <ProfileRow title={t('meet.title')} value={t('meet.unavailable')} />;
  return (
    <ProfileRow
      title={t('meet.title')}
      value={count === undefined ? undefined : String(count)}
      onPress={() => router.push({ pathname: '/meets', params: { user: userId } })}
    />
  );
}
