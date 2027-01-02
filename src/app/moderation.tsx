import * as Linking from 'expo-linking';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import React, { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import {
  Banner,
  Button,
  Card,
  Empty,
  Field,
  Header,
  IconButton,
  LoadFailed,
  Loading,
  Row,
  Screen,
  Segmented,
  Sheet,
  T,
} from '../components/ui';
import { AnimatedRows } from '../components/AnimatedRows';
import { Sections, usePager } from '../components/Sections';
import { AdminMfa } from '../components/safety/AdminMfa';
import { AdminOverview } from '../components/safety/AdminOverview';
import { api } from '../lib/api';
import { isSafeWebUrl, safeMailto } from '../lib/safePath';
import { confirm, notify, toast } from '../lib/dialog';
import type { TKey } from '../lib/i18n';
import type { ContentReport, ModerationAction, ModerationAppeal } from '../lib/types';
import { useAuth } from '../providers/AuthProvider';
import { useSettings } from '../providers/SettingsProvider';
import { FONTS, radius, rounded } from '../lib/theme';
import { errorText } from '../lib/errors';
import { useRemote } from '../hooks/useRemote';

const KIND_ICON = {
  user: 'person-outline',
  message: 'chatbubble-outline',
  video: 'videocam-outline',
  external: 'globe-outline',
} as const;

const SECTIONS = ['reports', 'appeals', 'ops'] as const;
type Section = (typeof SECTIONS)[number];

/** Přehled nahlášení pro správce: posouzení, odstranění obsahu, zablokování účtu. */
export default function ModerationScreen() {
  const { t, colors, locale } = useSettings();
  const { profile } = useAuth();
  const [filter, setFilter] = useState<'open' | 'all'>('open');
  const [section, setSection] = useState<Section>('reports');
  const pager = usePager(0);
  const [act, setAct] = useState<{ report: ContentReport; action: ModerationAction } | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const { data: list, setData: setList, failed, reload: load } = useRemote(useCallback(() => api.listReports(filter), [filter]));
  const isAdmin = !!profile?.isAdmin;
  useEffect(() => {
    if (isAdmin) load();
  }, [isAdmin, load]);

  const fmt = (iso: string) =>
    new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }).format(
      new Date(iso),
    );

  // odůvodnění rozepsané u jednoho nahlášení se nesmí přenést k jinému člověku
  const start = (report: ContentReport, action: ModerationAction) => {
    setReason('');
    setAct({ report, action });
  };

  const resolve = async () => {
    if (!act) return;
    if (act.action !== 'dismiss' && !reason.trim()) return notify(t('mod.reasonRequired'));
    setBusy(true);
    try {
      await api.resolveReport(act.report.id, act.action, reason.trim());
      setAct(null);
      setReason('');
      toast(t('mod.done'));
      load();
    } catch (e) {
      notify(errorText(e, t));
    } finally {
      setBusy(false);
    }
  };

  if (!isAdmin) {
    return (
      <Screen>
        <Header
          left={<IconButton name="chevron-back" onPress={() => router.back()} label={t('common.back')} />}
          title={t('mod.title')}
        />
        {profile?.adminMfa === 'locked' ? <AdminMfa /> : <Empty icon="lock-closed-outline" text={t('mod.forbidden')} />}
      </Screen>
    );
  }

  return (
    <Screen>
      <Header
        left={<IconButton name="chevron-back" onPress={() => router.back()} label={t('common.back')} />}
        title={t('mod.title')}
        right={<IconButton name="refresh" onPress={load} label={t('mod.refresh')} />}
      />
      <AdminMfa />
      <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>
        <Segmented
          pager={pager}
          value={section}
          onChange={setSection}
          options={[
            { key: 'reports', label: t('mod.title') },
            { key: 'appeals', label: t('appeal.listTitle') },
            { key: 'ops', label: t('ops.title') },
          ]}
        />
      </View>
      <Sections pager={pager} keys={SECTIONS} value={section} onChange={setSection}>
        {(k) =>
          k === 'ops' ? (
            <AdminOverview />
          ) : k === 'appeals' ? (
            <AppealsList />
          ) : (
            <>
              <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>
                <Segmented
                  value={filter}
                  onChange={(f) => {
                    setList(null);
                    setFilter(f);
                  }}
                  options={[
                    { key: 'open', label: t('mod.open') },
                    { key: 'all', label: t('mod.all') },
                  ]}
                />
              </View>
              {list === null ? (
                failed ? (
                  <LoadFailed text={failed} onRetry={load} />
                ) : (
                  <Loading like="news" />
                )
              ) : list.length === 0 ? (
                <Empty icon="shield-checkmark-outline" text={t('mod.empty')} />
              ) : (
                <Screen scroll edges={[]}>
                  <AnimatedRows style={{ gap: 16 }}>
                    <Banner text={t('mod.hint')} />
                    {list.map((r) => (
                      <Card key={r.id} style={{ gap: 12 }}>
                        <Row style={{ justifyContent: 'space-between' }}>
                          <Row gap={8}>
                            <Ionicons name={KIND_ICON[r.kind]} size={18} color={colors.primaryText} />
                            <T style={{ fontFamily: FONTS.bold }}>{t(`mod.kind.${r.kind}` as TKey)}</T>
                            {r.status !== 'open' && (
                              <T v="caption" muted>
                                {t(`mod.status.${r.status}` as TKey)}
                              </T>
                            )}
                          </Row>
                          <T v="caption" muted>
                            {fmt(r.createdAt)}
                          </T>
                        </Row>

                        {r.kind === 'external' ? (
                          <>
                            {r.category ? (
                              <T v="small" color={colors.danger} style={{ fontFamily: FONTS.bold }}>
                                {t(`dsa.cat.${r.category}` as TKey)}
                              </T>
                            ) : null}
                            <T v="small" muted>
                              {t('mod.notifier')}:{' '}
                              {[r.notifierName, r.notifierEmail].filter(Boolean).join(', ') || t('dsa.anonymous')}
                            </T>
                            {safeMailto(r.notifierEmail, t('mod.replySubject')) ? (
                              <Button
                                small
                                kind="ghost"
                                icon="mail-outline"
                                title={t('mod.replyNotifier')}
                                onPress={() => {
                                  const href = safeMailto(r.notifierEmail, t('mod.replySubject'));
                                  if (href) Linking.openURL(href);
                                }}
                                style={{ alignSelf: 'flex-start' }}
                              />
                            ) : null}
                          </>
                        ) : null}
                        {r.kind !== 'external' && (
                          <T v="small">
                            <T v="small" muted>
                              {t('mod.target')}:{' '}
                            </T>
                            <T
                              v="small"
                              color={colors.primaryText}
                              style={{ fontFamily: FONTS.bold }}
                              onPress={r.targetUserId ? () => router.push(`/user/${r.targetUserId}`) : undefined}
                            >
                              {r.targetName || '—'}
                            </T>
                            {r.targetBanned ? <T v="small" color={colors.danger}>{`  ${t('mod.banned')}`}</T> : null}
                          </T>
                        )}
                        {r.kind !== 'external' && (
                          <T v="small" muted>
                            {t('mod.reporter')}: {r.reporterName || '—'}
                          </T>
                        )}
                        {r.reason ? (
                          <T v="small">
                            <T v="small" muted>
                              {t('mod.reasonLabel')}:{' '}
                            </T>
                            {r.reason}
                          </T>
                        ) : null}
                        {r.snapshot ? (
                          <View
                            style={{
                              backgroundColor: colors.bg,
                              ...rounded(radius.sm),
                              padding: 12,
                              borderWidth: 1,
                              borderColor: colors.border,
                            }}
                          >
                            <T v="small" selectable>
                              {r.snapshot}
                            </T>
                          </View>
                        ) : null}
                        {isSafeWebUrl(r.videoUrl) ? (
                          <Button
                            small
                            kind="ghost"
                            icon="play-circle-outline"
                            title={`${t('mod.openVideo')}${r.videoHidden ? ` (${t('mod.hidden')})` : ''}`}
                            onPress={() => WebBrowser.openBrowserAsync(r.videoUrl!)}
                            style={{ alignSelf: 'flex-start' }}
                          />
                        ) : null}
                        {r.sameTargetReports > 1 && r.status === 'open' ? (
                          <T v="caption" color={colors.danger} style={{ fontFamily: FONTS.bold }}>
                            {t('mod.reportsOnUser', { n: r.sameTargetReports })}
                          </T>
                        ) : null}
                        {r.status !== 'open' && r.resolution ? (
                          <T v="caption" muted>
                            {t('mod.resolution')}: {r.resolution}
                          </T>
                        ) : null}

                        {r.status === 'open' ? (
                          <Row gap={8} style={{ flexWrap: 'wrap' }}>
                            <Button
                              small
                              kind="secondary"
                              title={t('mod.dismiss')}
                              style={{ flexGrow: 1 }}
                              onPress={() => start(r, 'dismiss')}
                            />
                            <Button
                              small
                              kind="secondary"
                              title={t('mod.remove')}
                              style={{ flexGrow: 1 }}
                              onPress={() => start(r, 'remove')}
                            />
                            {!r.targetBanned && r.targetUserId ? (
                              <Button
                                small
                                // červená tlačítka na každé kartě by přebila obsah nahlášení, barvu nese jen text
                                kind="secondary"
                                textColor={colors.danger}
                                title={t('mod.ban')}
                                style={{ flexGrow: 1 }}
                                onPress={() => start(r, 'ban')}
                              />
                            ) : null}
                          </Row>
                        ) : r.targetBanned && r.targetUserId ? (
                          <Button
                            small
                            kind="ghost"
                            title={t('mod.unban')}
                            style={{ alignSelf: 'flex-start' }}
                            onPress={async () => {
                              if (
                                !(await confirm(t('mod.unbanQ', { name: r.targetName }), {
                                  ok: t('mod.unban'),
                                  cancel: t('common.cancel'),
                                }))
                              )
                                return;
                              await api.unbanUser(r.targetUserId!).catch((e) => notify(errorText(e, t)));
                              load();
                            }}
                          />
                        ) : null}
                      </Card>
                    ))}
                  </AnimatedRows>
                </Screen>
              )}
            </>
          )
        }
      </Sections>
      <Sheet
        visible={!!act}
        onClose={() => {
          setAct(null);
          setReason('');
        }}
        title={act ? t(`mod.${act.action}` as TKey) : ''}
      >
        <View style={{ gap: 12, paddingHorizontal: 16 }}>
          <T v="small" muted>
            {act ? t(`mod.${act.action}Hint` as TKey) : ''}
          </T>
          <Field
            label={t('mod.reason')}
            value={reason}
            onChangeText={setReason}
            multiline
            maxLength={500}
            placeholder={act?.action === 'dismiss' ? t('mod.reasonOptional') : t('mod.reasonPlaceholder')}
          />
          <Button title={t('mod.confirm')} kind={act?.action === 'ban' ? 'danger' : 'primary'} onPress={resolve} loading={busy} />
        </View>
      </Sheet>
    </Screen>
  );
}

const allAppeals = () => api.listAppeals('all');

/** Odvolání uživatelů proti rozhodnutí moderátora (DSA čl. 20) */
function AppealsList() {
  const { t, colors, locale } = useSettings();
  const { data: list, failed, reload: load } = useRemote(allAppeals);
  const [decision, setDecision] = useState<{ a: ModerationAppeal; grant: boolean } | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(load, [load]);

  const resolve = async () => {
    if (!decision) return;
    if (!text.trim()) return notify(t('mod.reasonRequired'));
    setBusy(true);
    try {
      await api.resolveAppeal(decision.a.id, decision.grant, text.trim());
      setDecision(null);
      setText('');
      toast(t('mod.done'));
      load();
    } catch (e) {
      notify(errorText(e, t));
    } finally {
      setBusy(false);
    }
  };

  if (list === null) return failed ? <LoadFailed text={failed} onRetry={load} /> : <Loading like="news" />;
  if (!list.length) return <Empty icon="scale-outline" text={t('appeal.none')} />;
  return (
    <Screen scroll edges={[]}>
      <AnimatedRows style={{ gap: 16 }}>
        <Banner text={t('appeal.adminHint')} />
        {list.map((a) => (
          <Card key={a.id} style={{ gap: 8 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T style={{ fontFamily: FONTS.bold }}>{a.userName || '—'}</T>
              <T v="caption" muted>
                {new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }).format(
                  new Date(a.createdAt),
                )}
              </T>
            </Row>
            {a.noticeReason ? (
              <T v="small" muted>
                {t('mod.resolution')}: {a.noticeReason}
              </T>
            ) : null}
            <View
              style={{
                backgroundColor: colors.bg,
                ...rounded(radius.sm),
                padding: 12,
                borderWidth: 1,
                borderColor: colors.border,
              }}
            >
              <T v="small" selectable>
                {a.body}
              </T>
            </View>
            {isSafeWebUrl(a.videoUrl) ? (
              <Button
                small
                kind="ghost"
                icon="play-circle-outline"
                title={t('mod.openVideo')}
                onPress={() => WebBrowser.openBrowserAsync(a.videoUrl!)}
                style={{ alignSelf: 'flex-start' }}
              />
            ) : null}
            {a.status === 'open' ? (
              <Row gap={8}>
                <Button
                  small
                  kind="secondary"
                  title={t('appeal.uphold')}
                  style={{ flexGrow: 1 }}
                  onPress={() => setDecision({ a, grant: false })}
                />
                <Button small title={t('appeal.grant')} style={{ flexGrow: 1 }} onPress={() => setDecision({ a, grant: true })} />
              </Row>
            ) : (
              <T v="caption" muted>
                {a.status === 'granted' ? t('appeal.granted') : t('appeal.upheld')}
                {a.decision ? ` – ${a.decision}` : ''}
              </T>
            )}
          </Card>
        ))}
      </AnimatedRows>
      <Sheet
        visible={!!decision}
        onClose={() => setDecision(null)}
        title={decision?.grant ? t('appeal.grant') : t('appeal.uphold')}
      >
        <View style={{ gap: 12, paddingHorizontal: 16 }}>
          <T v="small" muted>
            {decision?.grant ? t('appeal.grantHint') : t('appeal.upholdHint')}
          </T>
          <Field label={t('mod.reason')} value={text} onChangeText={setText} multiline maxLength={1000} />
          <Button title={t('mod.confirm')} onPress={resolve} loading={busy} />
        </View>
      </Sheet>
    </Screen>
  );
}
