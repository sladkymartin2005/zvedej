import { router, useFocusEffect } from 'expo-router';
import React from 'react';
import { Button, Card, Empty, Header, IconButton, LoadFailed, Loading, Screen, T } from '../components/ui';
import { APPEALABLE } from '../components/safety/ModerationNotices';
import { useRemote } from '../hooks/useRemote';
import { api } from '../lib/api';
import { formatDate, toISODate } from '../lib/date';
import type { TKey } from '../lib/i18n';
import { useSettings } from '../providers/SettingsProvider';
import { FONTS } from '../lib/theme';

/** Rozhodnutí správce o mém obsahu a nahlášeních: oznámení po přihlášení zmizí, tady zůstanou i s možností přezkumu. */
export default function DecisionsScreen() {
  const { t, locale } = useSettings();
  const { data: list, failed, reload } = useRemote(api.allNotices);
  useFocusEffect(reload);

  return (
    <Screen>
      <Header
        left={<IconButton name="chevron-back" onPress={() => router.back()} label={t('common.back')} />}
        title={t('notice.listTitle')}
      />
      {list === null ? (
        failed ? (
          <LoadFailed text={failed} onRetry={reload} />
        ) : (
          <Loading like="group" />
        )
      ) : list.length === 0 ? (
        <Empty icon="shield-checkmark-outline" text={t('notice.none')} />
      ) : (
        <Screen scroll edges={[]}>
          {list.map((n) => (
            <Card key={n.id} style={{ gap: 8 }}>
              <T v="caption" muted>
                {formatDate(toISODate(new Date(n.createdAt)), locale)}
              </T>
              <T style={{ fontFamily: FONTS.semi }}>{t(`notice.${n.kind}` as TKey)}</T>
              {n.reason ? (
                <T v="small">
                  {t('notice.reason')}: {n.reason}
                </T>
              ) : null}
              {APPEALABLE.has(n.kind) && (
                <Button
                  small
                  kind="secondary"
                  icon="scale-outline"
                  title={t('appeal.cta')}
                  style={{ alignSelf: 'flex-start' }}
                  onPress={() => router.push({ pathname: '/appeal', params: { notice: n.id, reason: n.reason ?? '' } })}
                />
              )}
            </Card>
          ))}
        </Screen>
      )}
    </Screen>
  );
}
