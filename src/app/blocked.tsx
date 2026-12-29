import { router } from 'expo-router';
import React, { useEffect } from 'react';
import { Avatar, Button, Empty, Header, IconButton, ListGroup, ListItem, LoadFailed, Loading, Screen } from '../components/ui';
import { api } from '../lib/api';
import { toast } from '../lib/dialog';
import { useSettings } from '../providers/SettingsProvider';
import { useAttempt, useRemote } from '../hooks/useRemote';

/** Seznam zablokovaných uživatelů s možností odblokovat. */
export default function BlockedScreen() {
  const { t } = useSettings();
  const { data: list, failed, reload: load } = useRemote(api.listBlocked);
  const attempt = useAttempt();
  useEffect(load, [load]);

  return (
    <Screen>
      <Header
        left={<IconButton name="chevron-back" onPress={() => router.back()} label={t('common.back')} />}
        title={t('safety.blockedUsers')}
      />
      {list === null ? (
        failed ? (
          <LoadFailed text={failed} onRetry={load} />
        ) : (
          <Loading like="group" />
        )
      ) : list.length === 0 ? (
        <Empty icon="shield-checkmark-outline" text={t('safety.blockedEmpty')} />
      ) : (
        <Screen scroll edges={[]}>
          <ListGroup>
            {list.map((u) => {
              const name = `${u.firstName} ${u.lastName}`.trim();
              return (
                <ListItem
                  key={u.id}
                  left={<Avatar uri={u.avatarUrl} color={u.avatarColor} name={name} size={36} />}
                  title={name}
                  right={
                    <Button
                      small
                      kind="secondary"
                      title={t('safety.unblock')}
                      onPress={async () => {
                        if (await attempt(api.unblockUser(u.id))) toast(t('safety.unblocked'));
                        load();
                      }}
                    />
                  }
                />
              );
            })}
          </ListGroup>
        </Screen>
      )}
    </Screen>
  );
}
