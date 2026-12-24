import Ionicons from '@expo/vector-icons/Ionicons';
import { router, usePathname, useSegments, type Href } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SIDEBAR_WIDTH } from '../lib/layout';
import { emitTabEnter } from '../lib/tabReset';
import { FLAG, FONTS, radius, rounded } from '../lib/theme';
import { useAuth } from '../providers/AuthProvider';
import { useInbox } from '../providers/InboxProvider';
import { useSettings } from '../providers/SettingsProvider';
import { CsvBadge } from './ClubBadge';
import { TourTarget } from './tour/TourTarget';
import { Avatar, type IconName } from './ui';

type Section = 'index' | 'challenge' | 'training' | 'team' | 'messages' | 'friends' | 'profile' | 'settings';

/** Do které sekce patří obrazovka otevřená nad záložkami (podle první části adresy). */
const SECTION_OF: Record<string, Section> = {
  '': 'index',
  calendar: 'index',
  news: 'index',
  results: 'index',
  documents: 'index',
  club: 'index',
  challenge: 'challenge',
  upload: 'challenge',
  videos: 'challenge',
  training: 'training',
  plans: 'training',
  plan: 'training',
  'plan-library': 'training',
  routines: 'training',
  workout: 'training',
  log: 'training',
  progress: 'training',
  wellness: 'training',
  'quick-log': 'training',
  team: 'team',
  messages: 'messages',
  chat: 'messages',
  friends: 'friends',
  user: 'friends',
  profile: 'profile',
  meets: 'profile',
  'meet-edit': 'profile',
  'profile-edit': 'profile',
};

/** Obrazovky přes celé okno, bez navigace. */
const NO_SIDEBAR = ['welcome', 'auth'];

/** Navigace vlevo na počítači. Zůstává na místě i na podstránkách, takže se dá kdykoli přejít jinam. */
export function DesktopSidebar() {
  const { colors, t, tap } = useSettings();
  const { profile, session } = useAuth();
  const { unread, requests } = useInbox();
  const inTabs = (useSegments() as string[])[0] === '(tabs)';
  const root = usePathname().split('/')[1] ?? '';
  if (NO_SIDEBAR.includes(root)) return null;
  const current = SECTION_OF[root] ?? 'settings';

  const openTab = (tab: Section, href: Href) => {
    tap();
    // sekce se otevře na výchozí záložce, i když už v ní jsem
    emitTabEnter(tab);
    // jedna akce: rozepsaný formulář se tak nejdřív zeptá, jestli změny zahodit
    if (inTabs) router.navigate(href);
    else router.dismissTo(href);
  };
  const openScreen = (href: Href) => {
    tap();
    if (inTabs) router.push(href);
    else router.dismissTo(href);
  };

  const icon = (section: Section, on: IconName, off: IconName) => (
    <Ionicons name={current === section ? on : off} size={22} color={current === section ? colors.support : colors.textMuted} />
  );
  const item = (section: Section, label: string, node: React.ReactNode, onPress: () => void, badge = 0) => {
    const on = current === section;
    return (
      <Pressable
        key={section}
        accessibilityRole="link"
        accessibilityLabel={badge ? `${label}: ${badge}` : label}
        {...({ 'aria-current': on ? 'page' : undefined } as object)}
        onPress={onPress}
        style={(state) => [
          styles.item,
          // na webu Pressable hlásí i najetí myší
          (state as { hovered?: boolean }).hovered && { backgroundColor: colors.surface },
          on && { backgroundColor: colors.primarySoft },
        ]}
      >
        <TourTarget id={`tab-${section}`} style={styles.row}>
          <View style={styles.icon}>{node}</View>
          <Text
            numberOfLines={1}
            style={[styles.label, { color: on ? colors.support : colors.text, fontFamily: on ? FONTS.bold : FONTS.medium }]}
          >
            {label}
          </Text>
          {badge > 0 && (
            <View style={[styles.badge, { backgroundColor: colors.accent }]}>
              <Text style={styles.badgeText}>{badge > 9 ? '9+' : badge}</Text>
            </View>
          )}
        </TourTarget>
      </Pressable>
    );
  };

  // host (bez účtu) zprávy, přátele ani tým nemá
  const member = !!session && !session.isAnonymous;
  return (
    <View role="navigation" style={[styles.side, { backgroundColor: colors.tabBar, borderRightColor: colors.border }]}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel="Zvedej!"
        onPress={() => openTab('index', '/')}
        style={styles.brandBox}
      >
        <Text style={[styles.brand, { color: colors.title }]}>Zvedej!</Text>
      </Pressable>
      {item(
        'index',
        t('tab.csv'),
        <CsvBadge
          size={26}
          color={current === 'index' ? colors.support : colors.textMuted}
          ink={colors.tabBar}
          outline={current !== 'index'}
        />,
        () => openTab('index', '/'),
      )}
      {item('challenge', t('tab.challenge'), icon('challenge', 'play-circle', 'play-circle-outline'), () =>
        openTab('challenge', '/challenge'),
      )}
      {item('training', t('tab.training'), icon('training', 'barbell', 'barbell-outline'), () =>
        openTab('training', '/training'),
      )}
      {member && profile?.isCoach
        ? item('team', t('coach.team'), icon('team', 'clipboard', 'clipboard-outline'), () => openScreen('/team'))
        : null}
      {member
        ? item(
            'messages',
            t('soc.messages'),
            icon('messages', 'chatbubbles', 'chatbubbles-outline'),
            () => openScreen('/messages'),
            unread,
          )
        : null}
      {member
        ? item('friends', t('soc.friends'), icon('friends', 'people', 'people-outline'), () => openScreen('/friends'), requests)
        : null}
      <View style={{ flex: 1 }} />
      {item('settings', t('tab.settings'), icon('settings', 'settings', 'settings-outline'), () =>
        openTab('settings', '/settings'),
      )}
      {item(
        'profile',
        t('tab.profile'),
        <Avatar uri={profile?.avatarUrl} name={`${profile?.firstName ?? ''} ${profile?.lastName ?? ''}`} size={26} />,
        () => openTab('profile', '/profile'),
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  side: {
    width: SIDEBAR_WIDTH,
    borderRightWidth: StyleSheet.hairlineWidth,
    paddingTop: 24,
    paddingBottom: 16,
    paddingHorizontal: 12,
    gap: 2,
  },
  brandBox: { alignSelf: 'flex-start', paddingHorizontal: 12, marginBottom: 20 },
  brand: { fontSize: 28, fontFamily: FONTS.logo },
  item: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, ...rounded(radius.md) },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 30, alignItems: 'center' },
  label: { flex: 1, fontSize: 15 },
  badge: { minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: FLAG.white, fontFamily: FONTS.bold, fontSize: 12 },
});
