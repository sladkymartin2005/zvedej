import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useToday } from '../../hooks/useToday';
import { teamToday, type TeamTodayRow } from '../../lib/coach';
import { formatDate, parseISODate, weekdayMon0 } from '../../lib/date';
import { daysAgo, plural, type TKey } from '../../lib/i18n';
import { FLAG, FONTS, GOLD, radius, rounded } from '../../lib/theme';
import { logSetCount, logTonnage } from '../../lib/training';
import type { TeamMember } from '../../lib/types';
import { formatNumber } from '../../lib/units';
import { useSettings } from '../../providers/SettingsProvider';
import { formatTonnage } from '../training/format';
import { Avatar, PressScale, Row, T, type IconName } from '../ui';

/** Trenér: celý tým na jedné obrazovce – bolest, nízká připravenost, vynechané tréninky, dnešní tréninky. */
export function TeamOverview({ team }: { team: TeamMember[] }) {
  const { t, colors, settings, locale, isDark } = useSettings();
  const today = useToday();
  const o = teamToday(team);
  const name = (r: TeamTodayRow) => `${r.member.profile.firstName} ${r.member.profile.lastName}`.trim();
  const dayText = (iso: string) => {
    const diff = Math.round((parseISODate(today).getTime() - parseISODate(iso).getTime()) / 86400000);
    return diff === 1 ? t('team.yesterday') : t(`tr.weekdayFull.${weekdayMon0(parseISODate(iso))}` as TKey);
  };

  const all = o.pain.length + o.lowReadiness.length + o.missed.length + o.inactive.length;
  const attention = new Set([...o.pain, ...o.lowReadiness].map((r) => r.member.profile.id)).size;

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 48 }}>
      {/* souhrn dne */}
      <View
        style={{ backgroundColor: isDark ? colors.primarySoft : colors.supportFill, ...rounded(radius.lg), padding: 16, gap: 12 }}
      >
        <T v="caption" color="rgba(255,255,255,0.95)" style={{ fontFamily: FONTS.bold, letterSpacing: 0.6 }}>
          {formatDate(today, locale, { weekday: 'long', day: 'numeric', month: 'long' }).toUpperCase()}
        </T>
        <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <Big value={`${o.trainedToday.length}/${o.total}`} label={t('team.trainedToday')} />
          <Big value={String(o.plannedToday.length)} label={t('team.stillPlanned')} />
          <Big value={String(attention)} label={t('team.needAttention')} warn={attention > 0} />
        </Row>
      </View>

      {o.total === 0 && (
        <T muted style={{ textAlign: 'center' }}>
          {t('coach.emptyTeam')}
        </T>
      )}

      <Section icon="bandage" color={colors.dangerText} title={t('team.pain')} rows={o.pain}>
        {(r) => (
          <Item key={r.member.profile.id} r={r} name={name(r)} color={colors.dangerText}>
            {r.pain?.area
              ? t('well.painOf', { area: t(`well.area.${r.pain.area}` as TKey), level: r.pain.level ?? 0 })
              : t('team.feltBad')}
            {r.pain?.note ? ` „${r.pain.note}“` : ''}
          </Item>
        )}
      </Section>

      <Section icon="battery-dead" color={colors.warning} title={t('team.lowReadiness')} rows={o.lowReadiness}>
        {(r) => (
          <Item key={r.member.profile.id} r={r} name={name(r)} color={colors.warning} badge={String(r.readiness)}>
            {r.wellness
              ? `${t('well.sleep')} ${r.wellness.sleepHours === null ? '—' : formatNumber(r.wellness.sleepHours, 1)} h, ${t('well.energy')}\u00a0${r.wellness.energy}/5`
              : ''}
          </Item>
        )}
      </Section>

      <Section icon="calendar-clear" color={colors.dangerText} title={t('team.missed')} rows={o.missed}>
        {(r) => (
          <Item key={r.member.profile.id} r={r} name={name(r)} color={colors.dangerText}>
            {r.missed.map(dayText).join(', ')}
          </Item>
        )}
      </Section>

      <Section icon="checkmark-circle" color={colors.success} title={t('team.trained')} rows={o.trainedToday}>
        {(r) => (
          <Item key={r.member.profile.id} r={r} name={name(r)} color={colors.success}>
            {r.today
              .map(
                (l) =>
                  `${l.title}, ${plural(settings.lang, 'set', logSetCount(l))}, ${formatTonnage(logTonnage(l), settings.unit)}${l.rpe ? `, RPE\u00a0${formatNumber(l.rpe)}` : ''}`,
              )
              .join('\n')}
          </Item>
        )}
      </Section>

      <Section icon="time" color={colors.primaryText} title={t('team.planned')} rows={o.plannedToday}>
        {(r) => (
          <Item key={r.member.profile.id} r={r} name={name(r)} color={colors.primaryText}>
            {t('team.notYet')}
          </Item>
        )}
      </Section>

      <Section icon="moon" color={colors.textMuted} title={t('team.inactive')} rows={o.inactive}>
        {(r) => (
          <Item key={r.member.profile.id} r={r} name={name(r)} color={colors.textMuted}>
            {r.days === null ? t('team.noRecent') : daysAgo(settings.lang, r.days)}
          </Item>
        )}
      </Section>

      {o.total > 0 && all === 0 && (
        <Row gap={8} style={{ justifyContent: 'center' }}>
          <Ionicons name="happy-outline" size={20} color={colors.success} />
          <T muted>{t('team.allGood')}</T>
        </Row>
      )}
      <T v="caption" muted style={{ textAlign: 'center' }}>
        {t('team.hint')}
      </T>
    </ScrollView>
  );
}

function Big({ value, label, warn }: { value: string; label: string; warn?: boolean }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 2 }}>
      <T tabular style={{ fontSize: 28, lineHeight: 34, fontFamily: FONTS.black, color: warn ? GOLD : FLAG.white }}>
        {value}
      </T>
      <T v="caption" color="rgba(255,255,255,0.95)" style={{ textAlign: 'center' }}>
        {label}
      </T>
    </View>
  );
}

function Section({
  icon,
  color,
  title,
  rows,
  children,
}: {
  icon: IconName;
  color: string;
  title: string;
  rows: TeamTodayRow[];
  children: (r: TeamTodayRow) => React.ReactNode;
}) {
  if (!rows.length) return null;
  return (
    <View style={{ gap: 8 }}>
      <Row gap={8}>
        <Ionicons name={icon} size={18} color={color} />
        <T v="h3" style={{ flex: 1 }}>
          {title}
        </T>
        <T v="small" muted style={{ fontFamily: FONTS.bold }}>
          {rows.length}
        </T>
      </Row>
      {rows.map(children)}
    </View>
  );
}

function Item({
  r,
  name,
  color,
  badge,
  children,
}: {
  r: TeamTodayRow;
  name: string;
  color: string;
  badge?: string;
  children: React.ReactNode;
}) {
  const { colors } = useSettings();
  return (
    <PressScale
      onPress={() => router.push(`/team/${r.member.profile.id}`)}
      scaleTo={0.98}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        backgroundColor: colors.surface,
        ...rounded(radius.lg),
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: colors.outline,
        padding: 12,
      }}
    >
      <Avatar uri={r.member.profile.avatarUrl} color={r.member.profile.avatarColor} name={name} size={40} />
      <View style={{ flex: 1, gap: 2 }}>
        <T style={{ fontFamily: FONTS.bold }} numberOfLines={1}>
          {name}
        </T>
        <T v="small" muted numberOfLines={3}>
          {children}
        </T>
      </View>
      {badge ? (
        <View
          style={{ minWidth: 36, paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: color }}
        >
          <T v="small" color={FLAG.white} style={{ fontFamily: FONTS.black, textAlign: 'center' }}>
            {badge}
          </T>
        </View>
      ) : null}
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </PressScale>
  );
}
