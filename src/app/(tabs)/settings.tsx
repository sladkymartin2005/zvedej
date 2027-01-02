import Constants from 'expo-constants';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import React, { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { AccountSheets, type AccountSheet } from '../../components/AccountSheets';
import { NotificationSettings, useNotificationsLabel } from '../../components/NotificationSettings';
import {
  Banner,
  Button,
  Columns,
  Header,
  ListGroup,
  ListItem,
  Row,
  Rows,
  Screen,
  Segmented,
  Sheet,
  T,
  type IconName,
} from '../../components/ui';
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
import { errorText } from '../../lib/errors';
import { useIsDesktop } from '../../lib/layout';
import { useTabEnter } from '../../lib/tabReset';
import { useRevealOpen } from '../../hooks/useRevealOpen';
import { useAttempt } from '../../hooks/useRemote';
import { FONTS } from '../../lib/theme';

const REST = [0, ...range(30, 600, 15)];
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export default function SettingsScreen() {
  const { t, settings, update, colors } = useSettings();
  const notifications = useNotificationsLabel();
  /** rozbalená je vždy nejvýš jedna skupina */
  const [open, setOpen] = useState<string | null>(null);
  useTabEnter('settings', () => setOpen(null));
  const { session, profile, saveProfile } = useAuth();
  const attempt = useAttempt();
  const restLabel = (s: number) => (s === 0 ? t('st.off') : mmss(s));
  const desktop = useIsDesktop();
  const { data, saveEverything } = useTraining();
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

  const logout = async () => {
    // když se něco nestihlo odeslat, odhlášením by se to ztratilo
    const saved = await saveEverything();
    if (
      await confirm(saved ? `${t('st.logout')}?` : t('st.logoutUnsaved'), {
        ok: saved ? t('st.logout') : t('st.logoutAnyway'),
        cancel: t('common.cancel'),
        destructive: !saved,
      })
    ) {
      await forgetDevice();
      await api.signOut();
    }
  };

  const fold = (key: string) => ({ open: open === key, onToggle: () => setOpen(open === key ? null : key) });
  const restValue = settings.restSec === 0 ? null : t('st.restShort', { time: mmss(settings.restSec) });

  return (
    <Screen wide>
      <Header title={t('tab.settings')} />
      <View style={{ flex: 1 }}>
        <Screen wide scroll edges={[]}>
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
          <Columns
            equal
            main={
              <ListGroup>
                <Fold
                  icon="contrast-outline"
                  title={t('st.appearance')}
                  value={`${t(settings.theme === 'dark' ? 'st.theme.dark' : 'st.theme.light')}, ${LANG_LABELS[settings.lang].toLowerCase()}`}
                  {...fold('look')}
                >
                  <Choice label={t('st.theme')}>
                    <Segmented<ThemeMode>
                      value={settings.theme}
                      onChange={(theme) => update({ theme })}
                      options={[
                        { key: 'light', label: t('st.theme.light'), icon: 'sunny-outline' },
                        { key: 'dark', label: t('st.theme.dark'), icon: 'moon-outline' },
                      ]}
                    />
                  </Choice>
                  <Choice label={t('st.language')}>
                    <Segmented<Lang>
                      value={settings.lang}
                      onChange={(lang) => update({ lang })}
                      options={(Object.keys(LANG_LABELS) as Lang[]).map((l) => ({ key: l, label: LANG_LABELS[l] }))}
                    />
                  </Choice>
                  <Choice label={t('st.units')}>
                    <Segmented
                      value={settings.unit}
                      onChange={(unit) => unit !== settings.unit && update({ unit, barKg: 20 })}
                      options={[
                        { key: 'kg', label: t('st.kg') },
                        { key: 'lb', label: t('st.lb') },
                      ]}
                    />
                  </Choice>
                  {Platform.OS === 'web' && !desktop && (
                    <ListItem
                      title={t('st.zoom')}
                      subtitle={t('st.zoomHint')}
                      toggle={settings.zoom}
                      onToggle={(zoom) => update({ zoom })}
                    />
                  )}
                </Fold>

                <Fold
                  icon="barbell-outline"
                  title={t('st.training')}
                  value={[settings.unit === 'kg' ? `${settings.barKg} kg` : null, restValue].filter(Boolean).join(', ')}
                  {...fold('training')}
                >
                  {settings.unit === 'kg' && (
                    <Choice label={t('st.barWeight')}>
                      <Segmented
                        value={String(settings.barKg)}
                        onChange={(v) => update({ barKg: Number(v) })}
                        options={['20', '15', '10'].map((v) => ({ key: v, label: `${v} kg` }))}
                      />
                    </Choice>
                  )}
                  <ListItem
                    title={t('st.restTimer')}
                    value={restLabel(settings.restSec)}
                    onPress={() => {
                      setRest(settings.restSec);
                      setRestSheet(true);
                    }}
                  />
                  {Platform.OS !== 'web' && (
                    <ListItem
                      title={t('st.notifyRest')}
                      subtitle={t('st.watchHint')}
                      toggle={settings.restNotify}
                      onToggle={(restNotify) => update({ restNotify })}
                    />
                  )}
                  {Platform.OS !== 'web' && (
                    <ListItem title={t('st.haptics')} toggle={settings.haptics} onToggle={(haptics) => update({ haptics })} />
                  )}
                </Fold>

                <Fold icon="notifications-outline" title={t('push.section')} value={notifications} {...fold('push')}>
                  <NotificationSettings />
                </Fold>

                <Fold
                  icon="play-circle-outline"
                  title={t('st.videos')}
                  value={t(settings.autoplay ? 'st.videosAuto' : 'st.videosTap')}
                  {...fold('videos')}
                >
                  <ListItem title={t('st.autoplay')} toggle={settings.autoplay} onToggle={(autoplay) => update({ autoplay })} />
                  <ListItem title={t('st.muted')} toggle={settings.muted} onToggle={(muted) => update({ muted })} />
                </Fold>

                <Fold icon="eye-outline" title={t('st.privacy')} {...fold('privacy')}>
                  <ListItem
                    title={t('st.publicProfile')}
                    toggle={profile?.isPublic ?? true}
                    onToggle={(isPublic) => attempt(saveProfile({ isPublic }))}
                  />
                  <ListItem
                    title={t('soc.showActivity')}
                    subtitle={t('soc.showActivityHint')}
                    toggle={profile?.showActivity ?? true}
                    onToggle={(showActivity) => attempt(saveProfile({ showActivity }))}
                  />
                  <ListItem title={t('safety.blockedUsers')} onPress={() => router.push('/blocked')} />
                  <ListItem title={t('notice.listTitle')} onPress={() => router.push('/decisions')} />
                </Fold>

                <Fold icon="people-outline" title={t('coach.section')} {...fold('coach')}>
                  <ListItem title={t('coach.myCoaches')} onPress={() => router.push('/coaches')} />
                  <ListItem
                    title={t('coach.iAmCoach')}
                    subtitle={t('coach.iAmCoachHint')}
                    toggle={profile?.isCoach ?? false}
                    onToggle={(isCoach) => attempt(saveProfile({ isCoach }))}
                  />
                </Fold>
              </ListGroup>
            }
            side={
              <>
                <ListGroup>
                  <Fold icon="person-circle-outline" title={t('st.account')} {...fold('account')}>
                    {session?.email ? <ListItem title={t('st.signedInAs')} value={session.email} /> : null}
                    {hasPassword && <ListItem title={t('st.changeEmail')} onPress={() => setAccountSheet('email')} />}
                    {hasPassword && <ListItem title={t('st.changePassword')} onPress={() => setAccountSheet('password')} />}
                    <ListItem title={t('st.exportPdf')} onPress={exportData} />
                    <ListItem title={t('st.exportAll')} subtitle={t('st.exportAllHint')} onPress={exportAll} />
                    <ListItem danger title={t('st.deleteAccount')} onPress={() => setAccountSheet('delete')} />
                  </Fold>
                  <TourTarget id="st-help">
                    <ListItem icon="help-buoy-outline" title={t('help.title')} onPress={() => router.push('/help')} />
                  </TourTarget>
                  <Fold icon="information-circle-outline" title={t('st.about')} {...fold('about')}>
                    {FEEDBACK_EMAIL ? (
                      <ListItem
                        title={t('st.feedback')}
                        onPress={() => Linking.openURL(`mailto:${FEEDBACK_EMAIL}?subject=Zvedej`)}
                      />
                    ) : null}
                    <ListItem title={t('st.csvWeb')} onPress={() => WebBrowser.openBrowserAsync(CSV_BASE)} />
                    <ListItem title={t('st.licences')} onPress={() => WebBrowser.openBrowserAsync(`${WEB_URL}licence.txt`)} />
                    <ListItem
                      title={t('st.clearCache')}
                      onPress={async () => {
                        await clearFeedCache();
                        notify(t('st.cacheCleared'));
                      }}
                    />
                  </Fold>
                  {(profile?.isAdmin || profile?.adminMfa === 'locked') && (
                    <ListItem
                      icon="shield-checkmark-outline"
                      title={t('mod.section')}
                      onPress={() => router.push('/moderation')}
                    />
                  )}
                </ListGroup>
                <Button kind="secondary" icon="log-out-outline" title={t('st.logout')} onPress={logout} />
              </>
            }
          />

          {/*
            Zásady, podmínky, kontakt a nahlášení obsahu musí být po ruce bez rozbalování (GDPR čl. 12, DSA čl. 12 a 16;
            podmínky na ně odkazují přímo do Nastavení). Do sbaleného řádku je neschovávat.
          */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 20, marginTop: 4 }}>
            {(
              [
                ['legal.privacy', '/legal/privacy'],
                ['legal.terms', '/legal/terms'],
                ['legal.rules', '/legal/rules'],
                ['legal.contact', '/legal/contact'],
                ['dsa.open', '/report-content'],
              ] as const
            ).map(([label, href]) => (
              <Pressable key={href} accessibilityRole="link" onPress={() => router.push(href)} style={{ paddingVertical: 10 }}>
                <T v="small" color={colors.support} style={{ fontFamily: FONTS.semi }}>
                  {t(label)}
                </T>
              </Pressable>
            ))}
          </View>
          {api.mode === 'demo' && <Banner text={t('common.demo')} />}

          <View style={{ alignItems: 'center', gap: 4 }}>
            <T v="caption" muted>
              Zvedej! {Constants.expoConfig?.version ?? '1.0.0'}, {t('app.by')}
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
          <Wheel values={REST} value={rest} onChange={setRest} format={restLabel} width={140} />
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

/** Řádek, který svůj obsah rozbalí přímo pod sebou. */
function Fold({
  icon,
  title,
  value,
  open,
  onToggle,
  children,
}: {
  icon: IconName;
  title: string;
  /** co je teď nastavené; po rozbalení je to vidět v obsahu */
  value?: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  const box = useRevealOpen(open);
  return (
    <View ref={box}>
      <ListItem icon={icon} title={title} value={open ? undefined : value} expanded={open} onPress={onToggle} />
      {open && (
        // obsah začíná pod názvem, ne pod ikonou
        <View style={{ paddingLeft: 32, paddingBottom: 8 }}>
          <Rows top>{children}</Rows>
        </View>
      )}
    </View>
  );
}

function Choice({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={{ paddingHorizontal: 16, paddingVertical: 12, gap: 8 }}>
      <T v="small" muted>
        {label}
      </T>
      {children}
    </View>
  );
}
