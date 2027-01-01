import { router } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { api } from '../../lib/api';
import { confirm } from '../../lib/dialog';
import { useSession } from '../../hooks/useSession';
import type { FriendStatus } from '../../lib/types';
import { useSettings } from '../../providers/SettingsProvider';
import { Button, Row, useNarrow } from '../ui';
import { ProfileRow } from './ProfileRow';
import { useAttempt } from '../../hooks/useRemote';

/** Tlačítka „Přidat do přátel“ a „Napsat zprávu“ na cizím profilu, u přítele i jeho historie závodů. `children` = řádky nad ní. */
export function SocialActions({ userId, children }: { userId: string; children?: React.ReactNode }) {
  // vlastní profil otevřený přes klub nebo video: sebe si do přátel přidat nejde
  return useSession() === userId ? <>{children}</> : <Actions userId={userId}>{children}</Actions>;
}

function Actions({ userId, children }: { userId: string; children?: React.ReactNode }) {
  const { t } = useSettings();
  const [status, setStatus] = useState<FriendStatus | null>(null);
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
  const narrow = useNarrow();
  if (status === null) return <View style={{ paddingTop: 48, paddingBottom: 44 }}>{children}</View>;
  // na nejužších telefonech dostane delší text víc místa, aby se nezalomil
  const half = narrow ? { flexGrow: 1 } : { flex: 1 };
  const run = (p: Promise<unknown>) => attempt(p).then(load);

  return (
    <View style={{ gap: 12 }}>
      <Row gap={8} style={{ flexWrap: 'wrap' }}>
        {status === 'none' && (
          <Button
            small
            icon="person-add-outline"
            title={t('soc.addFriend')}
            style={half}
            onPress={() => run(api.sendFriendRequest(userId))}
          />
        )}
        {status === 'outgoing' && (
          <Button
            small
            kind="secondary"
            icon="time-outline"
            title={t('soc.requestSent')}
            style={half}
            onPress={() => run(api.removeFriend(userId))}
          />
        )}
        {status === 'incoming' && (
          <>
            <Button
              small
              icon="checkmark"
              title={t('soc.accept')}
              style={half}
              onPress={() => run(api.respondFriendRequest(userId, true))}
            />
            <Button
              small
              kind="secondary"
              title={t('soc.decline')}
              style={half}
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
            style={half}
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
          style={status === 'incoming' ? { flexBasis: '100%' } : half}
          onPress={() => router.push(`/chat/${userId}`)}
        />
      </Row>
      <View>
        {children}
        {status === 'friends' ? (
          <FriendMeets userId={userId} />
        ) : (
          <ProfileRow title={t('meet.title')} value={t('meet.onlyFriends')} />
        )}
      </View>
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
