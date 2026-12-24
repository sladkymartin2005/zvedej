import React, { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { useRemote } from '../../hooks/useRemote';
import { api } from '../../lib/api';
import { FONTS, radius, rounded } from '../../lib/theme';
import { useSettings } from '../../providers/SettingsProvider';
import { AnimatedRows } from '../AnimatedRows';
import { Banner, Button, Card, Empty, LoadFailed, Loading, Row, Screen, T } from '../ui';

/** Provoz pro správce: kolik lidí cvičí (jen součty), jestli běží úlohy a jaké chyby lidé nahlásili. */
export function AdminOverview() {
  const { t, colors, locale } = useSettings();
  const { data, failed, reload } = useRemote(useCallback(() => api.adminOverview(), []));
  const [open, setOpen] = useState<string | null>(null);
  useEffect(reload, [reload]);

  if (!data) return failed ? <LoadFailed text={failed} onRetry={reload} /> : <Loading like="news" />;
  const people = [
    [t('ops.accounts'), data.accounts],
    [t('ops.new7'), data.newAccounts7],
    [t('ops.guests'), data.guests],
    [t('ops.active7'), data.active7],
    [t('ops.active30'), data.active30],
    [t('ops.videos30'), data.videos30],
  ] as const;
  const when = (iso: string) =>
    new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));

  return (
    <Screen scroll edges={[]}>
      <AnimatedRows style={{ gap: 16 }}>
        {data.failedJobs.length ? (
          <Banner error text={t('ops.jobsFailed', { jobs: data.failedJobs.join(', ') })} />
        ) : (
          <Banner icon="checkmark-circle-outline" text={t('ops.jobsOk')} />
        )}
        <Card style={{ gap: 12 }}>
          <T v="h3">{t('ops.people')}</T>
          {people.map(([label, value]) => (
            <Row key={label} style={{ justifyContent: 'space-between' }}>
              <T muted>{label}</T>
              <T style={{ fontFamily: FONTS.bold }}>{value}</T>
            </Row>
          ))}
          <T v="small" muted>
            {t('ops.db', { n: data.dbMb })}
          </T>
        </Card>
        <T v="h3">{t('ops.errors')}</T>
        {data.errors.length ? (
          data.errors.map((e) => (
            <Card key={e.message} style={{ gap: 8 }}>
              <T style={{ fontFamily: FONTS.bold }} selectable>
                {e.message}
              </T>
              <T v="caption" muted>
                {[t('ops.times', { n: e.count, date: when(e.last) }), e.screen, e.app].filter(Boolean).join(', ')}
              </T>
              {e.stack && open === e.message ? (
                <View style={{ backgroundColor: colors.bg, ...rounded(radius.sm), padding: 12 }}>
                  <T v="caption" selectable>
                    {e.stack}
                  </T>
                </View>
              ) : null}
              {e.stack ? (
                <Button
                  small
                  kind="ghost"
                  icon={open === e.message ? 'chevron-up' : 'chevron-down'}
                  title={t('ops.details')}
                  onPress={() => setOpen(open === e.message ? null : e.message)}
                  style={{ alignSelf: 'flex-start' }}
                />
              ) : null}
            </Card>
          ))
        ) : (
          <Empty icon="checkmark-done-outline" text={t('ops.noErrors')} />
        )}
      </AnimatedRows>
    </Screen>
  );
}
