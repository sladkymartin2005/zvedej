import Constants from 'expo-constants';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import React, { useState } from 'react';
import { Platform, View } from 'react-native';
import { AccountSheets, type AccountSheet } from '../../components/AccountSheets';
import { AppIcon } from '../../components/Logo';
import { NotificationSettings } from '../../components/NotificationSettings';
import { Banner, Button, Columns, Header, ListGroup, ListItem, Row, Screen, Segmented, Sheet, T } from '../../components/ui';
import { TourTarget } from '../../components/tour/TourTarget';
import { range, Wheel } from '../../components/WheelPicker';
import { api } from '../../lib/api';
import { forgetDevice } from '../../lib/push';
import { clearFeedCache } from '../../lib/api/feeds';
import { exportTrainingPdf } from '../../lib/exportPdf';
import { shareJson } from '../../lib/exportJson';
import { todayISO } from '../../lib/date';
import { CSV_BASE, FEEDBACK_EMAIL, WEB_URL } from '../../lib/config';
import { confirm, notify } from '../../lib/dialog';
import { LANG_LABELS, type Lang } from '../../lib/i18n';
import { useAuth } from '../../providers/AuthProvider';
import { useSettings, type ThemeMode } from '../../providers/SettingsProvider';
import { useTraining } from '../../providers/TrainingProvider';
import { useRequireAccount } from '../../hooks/useRequireAccount';
import { BRAND, FLAG, radius, rounded } from '../../lib/theme';
import { errorText } from '../../lib/errors';
import { useIsDesktop } from '../../lib/layout';
import { useAttempt } from '../../hooks/useRemote';

const REST = [0, ...range(30, 600, 15)];
const mmss = (s: number) => (s === 0 ? '—' : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);

export default function SettingsScreen() {
  const { t, settings, update, colors } = useSettings();
  const { session, profile, saveProfile } = useAuth();
  const attempt = useAttempt();
  const desktop = useIsDesktop();
  const { data, saveEverything } = useTraining();
  const needAccount = useRequireAccount();
  const [restSheet, setRestSheet] = useState(false);
  const [accountSheet, setAccountSheet] = useState<AccountSheet | null>(null);
  // bez hesla není čím změnu účtu potvrdit; nastavuje se tlačítkem nahoře
  const hasPassword = !!session?.email && !session.isAnonymous && !session.needsPassword;
  const [rest, setRest] = useState(settings.restSec);

  const exportData = async () => {
    try {
      const owner = profile ? `${profile.firstName} ${profile.lastName}`.trim() : '';
      await exportTrainingPdf(data, settings.lang, settings.unit, owner || 'Zvedej');
    } catch (e) {
      notify(errorText(e, t));
    }
  };

  const exportAll = async () => {
    try {
      const all = await api.exportMyData();
      await shareJson(all, `zvedej-data-${todayISO()}.json`);
    } catch (e) {
      notify(errorText(e, t));
    }
  };

  return (
    <Screen wide>
      <Header title={t('tab.settings')} />
      <View style={{ flex: 1 }}>
        <Screen wide scroll edges={[]}>
          <Columns
            equal
            main={
              <>
                {session?.isAnonymous && (
                  <View style={{ backgroundColor: colors.primary, ...rounded(radius.lg), padding: 16, gap: 12 }}>
                    <T v="h3" color={FLAG.white}>
                      {t('guest.youAreGuest')}
                    </T>
                    <T v="small" color="rgba(255,255,255,0.85)">
                      {t('guest.youAreGuestHint')}
                    </T>
                    <Button
                      icon="person-add-outline"
                      title={t('guest.createAccount')}
                      onPress={() => router.push('/account')}
                      style={{ backgroundColor: FLAG.white }}
                      textColor={BRAND}
                    />
                  </View>
                )}
                {session?.needsPassword && (
                  <ListGroup>
                    <ListItem
                      icon="lock-closed-outline"
                      title={t('guest.setPassword')}
                      subtitle={t('guest.setPasswordHint')}
                      onPress={() => router.push('/set-password')}
                    />
                  </ListGroup>
                )}

                <TourTarget id="st-help">
                  <ListGroup>
                    <ListItem
                      icon="help-buoy-outline"
                      title={t('help.entry')}
                      subtitle={t('help.entrySub')}
                      onPress={() => router.push('/help')}
                    />
                  </ListGroup>
                </TourTarget>

                <ListGroup title={t('st.appearance')}>
                  <View style={{ paddingHorizontal: 16, paddingVertical: 12, gap: 8 }}>
                    <T v="small" muted>
                      {t('st.theme')}
                    </T>
                    <Segmented<ThemeMode>
                      value={settings.theme}
                      onChange={(theme) => update({ theme })}
                      options={[
                        { key: 'light', label: t('st.theme.light'), icon: 'sunny-outline' },
                        { key: 'dark', label: t('st.theme.dark'), icon: 'moon-outline' },
                      ]}
                    />
                  </View>
                  <View style={{ paddingHorizontal: 16, paddingVertical: 12, gap: 8 }}>
                    <T v="small" muted>
                      {t('st.language')}
                    </T>
                    <Segmented<Lang>
                      value={settings.lang}
                      onChange={(lang) => update({ lang })}
                      options={(Object.keys(LANG_LABELS) as Lang[]).map((l) => ({ key: l, label: LANG_LABELS[l] }))}
                    />
                  </View>
                  <View style={{ paddingHorizontal: 16, paddingVertical: 12, gap: 8 }}>
                    <T v="small" muted>
                      {t('st.units')}
                    </T>
                    <Segmented
                      value={settings.unit}
                      onChange={(unit) => update({ unit, barKg: 20 })}
                      options={[
                        { key: 'kg', label: t('st.kg') },
                        { key: 'lb', label: t('st.lb') },
                      ]}
                    />
                  </View>
                  {Platform.OS === 'web' && !desktop && (
                    <ListItem
                      icon="search-outline"
                      title={t('st.zoom')}
                      subtitle={t('st.zoomHint')}
                      toggle={settings.zoom}
                      onToggle={(zoom) => update({ zoom })}
                    />
                  )}
                </ListGroup>

                <ListGroup title={t('st.training')}>
                  {settings.unit === 'kg' && (
                    <View style={{ paddingHorizontal: 16, paddingVertical: 12, gap: 8 }}>
                      <T v="small" muted>
                        {t('st.barWeight')}
                      </T>
                      <Segmented
                        value={String(settings.barKg)}
                        onChange={(v) => update({ barKg: Number(v) })}
                        options={['20', '15', '10'].map((v) => ({ key: v, label: `${v} kg` }))}
                      />
                    </View>
                  )}
                  <ListItem
                    icon="timer-outline"
                    title={t('st.restTimer')}
                    value={mmss(settings.restSec)}
                    onPress={() => {
                      setRest(settings.restSec);
                      setRestSheet(true);
                    }}
                  />
                  {Platform.OS !== 'web' && (
                    <ListItem
                      icon="notifications-outline"
                      title={t('st.notifyRest')}
                      subtitle={t('st.watchHint')}
                      toggle={settings.restNotify}
                      onToggle={(restNotify) => update({ restNotify })}
                    />
                  )}
                  {Platform.OS !== 'web' && (
                    <ListItem
                      icon="pulse-outline"
                      title={t('st.haptics')}
                      toggle={settings.haptics}
                      onToggle={(haptics) => update({ haptics })}
                    />
                  )}
                </ListGroup>

                <NotificationSettings />

                <ListGroup title={t('st.challenge')}>
                  <ListItem
                    icon="play-outline"
                    title={t('st.autoplay')}
                    toggle={settings.autoplay}
                    onToggle={(autoplay) => update({ autoplay })}
                  />
                  <ListItem
                    icon="volume-mute-outline"
                    title={t('st.muted')}
                    toggle={settings.muted}
                    onToggle={(muted) => update({ muted })}
                  />
                </ListGroup>
              </>
            }
            side={
              <>
                <ListGroup title={t('st.privacy')}>
                  <ListItem
                    icon="eye-outline"
                    title={t('st.publicProfile')}
                    toggle={profile?.isPublic ?? true}
                    onToggle={(isPublic) => attempt(saveProfile({ isPublic }))}
                  />
                  <ListItem
                    icon="radio-button-on-outline"
                    title={t('soc.showActivity')}
                    subtitle={t('soc.showActivityHint')}
                    toggle={profile?.showActivity ?? true}
                    onToggle={(showActivity) => attempt(saveProfile({ showActivity }))}
                  />
                  <ListItem icon="ban-outline" title={t('safety.blockedUsers')} onPress={() => router.push('/blocked')} />
                  <ListItem
                    icon="shield-checkmark-outline"
                    title={t('notice.listTitle')}
                    onPress={() => router.push('/decisions')}
                  />
                </ListGroup>

                <ListGroup title={t('coach.section')}>
                  <ListItem icon="people-outline" title={t('coach.myCoaches')} onPress={() => router.push('/coaches')} />
                  <ListItem
                    icon="clipboard-outline"
                    title={t('coach.iAmCoach')}
                    subtitle={t('coach.iAmCoachHint')}
                    toggle={profile?.isCoach ?? false}
                    onToggle={async (isCoach) => (await needAccount()) && attempt(saveProfile({ isCoach }))}
                  />
                </ListGroup>

                {(profile?.isAdmin || profile?.adminMfa === 'locked') && (
                  <ListGroup title={t('mod.section')}>
                    <ListItem icon="shield-checkmark-outline" title={t('mod.title')} onPress={() => router.push('/moderation')} />
                  </ListGroup>
                )}

                <ListGroup title={t('st.data')}>
                  <ListItem icon="document-text-outline" title={t('st.exportPdf')} onPress={exportData} />
                  <ListItem
                    icon="download-outline"
                    title={t('st.exportAll')}
                    subtitle={t('st.exportAllHint')}
                    onPress={exportAll}
                  />
                  <ListItem
                    icon="refresh-outline"
                    title={t('st.clearCache')}
                    onPress={async () => {
                      await clearFeedCache();
                      notify(t('st.cacheCleared'));
                    }}
                  />
                </ListGroup>

                <ListGroup title={t('st.account')}>
                  {session?.email ? <ListItem icon="mail-outline" title={t('st.signedInAs')} value={session.email} /> : null}
                  {hasPassword && (
                    <ListItem icon="at-outline" title={t('st.changeEmail')} onPress={() => setAccountSheet('email')} />
                  )}
                  {hasPassword && (
                    <ListItem
                      icon="lock-closed-outline"
                      title={t('st.changePassword')}
                      onPress={() => setAccountSheet('password')}
                    />
                  )}
                  <ListItem
                    icon="log-out-outline"
                    title={t('st.logout')}
                    onPress={async () => {
                      // host o data přijde vždy; přihlášený jen když se něco nestihlo odeslat
                      const guest = !!session?.isAnonymous;
                      const saved = guest || (await saveEverything());
                      const q = guest ? t('guest.logoutWarning') : saved ? `${t('st.logout')}?` : t('st.logoutUnsaved');
                      if (
                        await confirm(q, {
                          ok: saved ? t('st.logout') : t('st.logoutAnyway'),
                          cancel: t('common.cancel'),
                          destructive: guest || !saved,
                        })
                      ) {
                        await forgetDevice();
                        await api.signOut();
                      }
                    }}
                  />
                  <ListItem
                    icon="trash-outline"
                    danger
                    title={t('st.deleteAccount')}
                    onPress={async () => {
                      if (!session?.isAnonymous) return setAccountSheet('delete');
                      if (
                        !(await confirm(t('st.deleteAccountQ'), {
                          ok: t('common.delete'),
                          cancel: t('common.cancel'),
                          destructive: true,
                        }))
                      )
                        return;
                      try {
                        await api.deleteAccount();
                        await forgetDevice();
                      } catch (e) {
                        notify(errorText(e, t));
                      }
                    }}
                  />
                </ListGroup>

                <ListGroup title={t('st.about')}>
                  <ListItem
                    icon="document-lock-outline"
                    title={t('legal.privacy')}
                    onPress={() => router.push('/legal/privacy')}
                  />
                  <ListItem icon="reader-outline" title={t('legal.terms')} onPress={() => router.push('/legal/terms')} />
                  <ListItem icon="people-circle-outline" title={t('legal.rules')} onPress={() => router.push('/legal/rules')} />
                  <ListItem icon="business-outline" title={t('legal.contact')} onPress={() => router.push('/legal/contact')} />
                  <ListItem icon="flag-outline" title={t('dsa.open')} onPress={() => router.push('/report-content')} />
                  <ListItem
                    icon="code-slash-outline"
                    title={t('st.licences')}
                    onPress={() => WebBrowser.openBrowserAsync(`${WEB_URL}licence.txt`)}
                  />
                  <ListItem icon="globe-outline" title={t('st.csvWeb')} onPress={() => WebBrowser.openBrowserAsync(CSV_BASE)} />
                  {FEEDBACK_EMAIL ? (
                    <ListItem
                      icon="chatbubble-ellipses-outline"
                      title={t('st.feedback')}
                      onPress={() => Linking.openURL(`mailto:${FEEDBACK_EMAIL}?subject=Zvedej`)}
                    />
                  ) : null}
                </ListGroup>
              </>
            }
          />
          {api.mode === 'demo' && <Banner text={t('common.demo')} />}

          <View style={{ alignItems: 'center', gap: 8, marginTop: 8 }}>
            <AppIcon size={64} />
            <T v="h3">Zvedej!</T>
            <T v="small" muted>
              {t('st.version')} {Constants.expoConfig?.version ?? '1.0.0'}
            </T>
            <T v="small" muted>
              {t('app.by')}
            </T>
            <T v="caption" muted style={{ textAlign: 'center', paddingHorizontal: 24 }}>
              {t('app.unofficial')}
            </T>
          </View>
        </Screen>
      </View>

      <AccountSheets open={accountSheet} onClose={() => setAccountSheet(null)} />

      <Sheet visible={restSheet} onClose={() => setRestSheet(false)} title={t('st.restTimer')}>
        <View style={{ alignItems: 'center', gap: 12, paddingHorizontal: 16 }}>
          <Wheel values={REST} value={rest} onChange={setRest} format={mmss} width={140} />
          <Row style={{ alignSelf: 'stretch' }}>
            <Button
              title={t('common.done')}
              style={{ flex: 1 }}
              onPress={() => {
                update({ restSec: rest });
                setRestSheet(false);
              }}
            />
          </Row>
        </View>
      </Sheet>
    </Screen>
  );
}
