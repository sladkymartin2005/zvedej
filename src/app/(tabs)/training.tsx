import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import { LogView } from '../../components/training/LogView';
import { TodayView } from '../../components/training/TodayView';
import { ToolsView } from '../../components/training/ToolsView';
import { OfflineBadge } from '../../components/OfflineBadge';
import { MovedNotice } from '../../components/MovedNotice';
import { Button, Header, Screen, Segmented, T } from '../../components/ui';
import { Sections, usePager } from '../../components/Sections';
import { TourTarget } from '../../components/tour/TourTarget';
import { useIsDesktop } from '../../lib/layout';
import { FLAG, radius, rounded } from '../../lib/theme';
import { useTabEnter } from '../../lib/tabReset';
import { useAuth } from '../../providers/AuthProvider';
import { useSettings } from '../../providers/SettingsProvider';

const TABS = ['today', 'log', 'tools'] as const;
type Tab = (typeof TABS)[number];

export default function TrainingScreen() {
  const { t, colors } = useSettings();
  const { profile } = useAuth();
  const coach = !!profile?.isCoach;
  const desktop = useIsDesktop();
  const [tab, setTab] = useState<Tab>('today');
  const pager = usePager(0);
  useTabEnter('training', () => setTab('today'));
  return (
    <Screen wide>
      <Header
        title={t('tab.training')}
        right={
          desktop ? (
            // počítač: Plány jako tlačítko v záhlaví; Svěřenci jsou v navigaci vlevo
            <TourTarget id="tr-plans">
              <Button
                icon="calendar"
                title={coach ? t('tr.myPlans') : t('tr.sheetPlans')}
                onPress={() => router.push('/plans')}
                style={{ backgroundColor: colors.supportFill, minHeight: 44 }}
              />
            </TourTarget>
          ) : undefined
        }
      />
      {/* Plány (a u trenéra Svěřenci) jako samostatná tlačítka mezi nadpisem a přepínačem */}
      {!desktop && (
        <TourTarget id="tr-plans" style={{ flexDirection: 'row', gap: 12, marginHorizontal: 16, marginTop: 12 }}>
          <BigLink
            icon="calendar"
            title={t('tr.sheetPlans')}
            sub={coach ? t('tr.plansSubShort') : t('tr.plansSub')}
            color={colors.supportFill}
            onPress={() => router.push('/plans')}
            compact={coach}
          />
          {coach && (
            <BigLink
              icon="people"
              title={t('coach.team')}
              sub={t('coach.teamSub')}
              color={colors.accent}
              onPress={() => router.push('/team')}
              compact
            />
          )}
        </TourTarget>
      )}
      <View style={{ paddingHorizontal: 16, paddingTop: 12, gap: 8 }}>
        <OfflineBadge />
        <MovedNotice />
        <TourTarget id="tr-seg" style={desktop && { maxWidth: 520 }}>
          <Segmented
            pager={pager}
            value={tab}
            onChange={setTab}
            options={[
              { key: 'today', label: t('tr.today') },
              { key: 'log', label: t('tr.log') },
              { key: 'tools', label: t('tr.tools') },
            ]}
          />
        </TourTarget>
      </View>
      <Sections pager={pager} keys={TABS} value={tab} onChange={setTab}>
        {(k) => (k === 'today' ? <TodayView /> : k === 'log' ? <LogView /> : <ToolsView />)}
      </Sections>
    </Screen>
  );
}

function BigLink({
  icon,
  title,
  sub,
  color,
  onPress,
  compact,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  title: string;
  sub: string;
  color: string;
  onPress: () => void;
  compact?: boolean;
}) {
  // na nejužších displejích menší ikona, ať se „Svěřenci“ vejdou celí
  const narrow = useWindowDimensions().width < 360;
  const iconBox = narrow ? 28 : 36;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        {
          flex: 1,
          flexDirection: 'row',
          alignItems: 'center',
          gap: narrow ? 8 : 12,
          padding: 12,
          ...rounded(radius.lg),
          backgroundColor: color,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <View
        style={{
          width: iconBox,
          height: iconBox,
          borderRadius: iconBox / 2,
          backgroundColor: 'rgba(255,255,255,0.18)',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Ionicons name={icon} size={narrow ? 16 : 20} color={FLAG.white} />
      </View>
      <View style={{ flex: 1 }}>
        <T v="h3" color={FLAG.white} numberOfLines={1}>
          {title}
        </T>
        <T v="caption" color="rgba(255,255,255,0.95)" numberOfLines={2}>
          {sub}
        </T>
      </View>
      {!compact && <Ionicons name="chevron-forward" size={20} color={FLAG.white} />}
    </Pressable>
  );
}
