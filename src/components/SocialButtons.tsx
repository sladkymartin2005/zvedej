import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { useAuth } from '../providers/AuthProvider';
import { useInbox } from '../providers/InboxProvider';
import { useSettings } from '../providers/SettingsProvider';
import { IconButton, T } from './ui';
import { FLAG } from '../lib/theme';

/** Odznáček s počtem v rohu ikony. */
export function CountBadge({ n, top = -2, right = -4, fill }: { n: number; top?: number; right?: number; fill?: string }) {
  const { colors } = useSettings();
  if (n <= 0) return null;
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top,
        right,
        minWidth: 18,
        height: 18,
        borderRadius: 9,
        backgroundColor: fill ? FLAG.white : colors.accent,
        borderWidth: 1.5,
        borderColor: fill ?? colors.bg,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 4,
      }}
    >
      <T v="caption" color={fill ?? FLAG.white} style={{ fontWeight: '800', fontSize: 12, lineHeight: 14 }}>
        {n > 9 ? '9+' : n}
      </T>
    </View>
  );
}

/** Přátelé a zprávy s počtem nového – v záhlaví, ať jsou vždy po ruce. */
export function SocialButtons({ fill }: { /** barva záhlaví, na kterém ikona leží */ fill?: string }) {
  const { t } = useSettings();
  const { session } = useAuth();
  const { unread, requests } = useInbox();
  if (!session) return null;
  return (
    <View style={{ alignSelf: 'flex-start' }}>
      <IconButton
        name="chatbubbles-outline"
        color={fill && FLAG.white}
        label={t('soc.people')}
        onPress={() => router.push('/messages')}
      />
      <CountBadge n={unread + requests} fill={fill} />
    </View>
  );
}
