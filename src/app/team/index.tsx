import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { formatTonnage } from '../../components/training/format';
import { Sections, usePager } from '../../components/Sections';
import { TeamOverview } from '../../components/coach/TeamOverview';
import { ChipScroller } from '../../components/ChipScroller';
import {
  Avatar,
  Banner,
  Button,
  Card,
  Empty,
  Header,
  IconButton,
  ListGroup,
  LoadFailed,
  Loading,
  Row,
  Screen,
  Segmented,
  Skeleton,
  SkeletonGroup,
  T,
} from '../../components/ui';
import { sinclairTotal } from '../../lib/categories';
import { api } from '../../lib/api';
import { memberSummary, monthStats } from '../../lib/coach';
import { addDays, toISODate } from '../../lib/date';
import { confirm } from '../../lib/dialog';
import { daysAgo, type TKey } from '../../lib/i18n';
import { FLAG, FONTS, GOLD, radius, rounded } from '../../lib/theme';
import type { CoachGroup, TeamMember } from '../../lib/types';
import { formatSinclair } from '../../lib/units';
import { useAuth } from '../../providers/AuthProvider';
import { useIsDesktop } from '../../lib/layout';
import { useSettings } from '../../providers/SettingsProvider';
import { useAttempt, useRemote } from '../../hooks/useRemote';

const TABS = ['today', 'athletes', 'ranking'] as const;
type Tab = (typeof TABS)[number];

/** Trenér: dnešní přehled, svěřenci (se skupinami jako filtrem) a žebříček. */
export default function TeamScreen() {
  const { t } = useSettings();
  const desktop = useIsDesktop();
  const [tab, setTab] = useState<Tab>('today');
  const pager = usePager(0);
  const { data: team, failed, reload: loadTeam } = useRemote(api.coachTeam);
  const groups = useRemote(api.listGroups);
  const loadGroups = groups.reload;
  const [unread, setUnread] = useState<Record<string, number>>({});

  const load = useCallback(() => {
    loadTeam();
    loadGroups();
    api
      .unreadComments()
      .then(setUnread)
      .catch(() => {});
  }, [loadTeam, loadGroups]);
  useFocusEffect(load);

  return (
    <Screen start>
      <Header
        // na počítači je obrazovka přímo v navigaci vlevo, šipka zpět tam nemá smysl
        left={desktop ? undefined : <IconButton name="chevron-back" onPress={() => router.back()} label={t('common.back')} />}
        title={t('coach.team')}
        right={<IconButton name="person-add-outline" onPress={() => router.push('/team/invite')} label={t('coach.invite')} />}
      />
      <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>
        <Segmented
          pager={pager}
          value={tab}
          onChange={setTab}
          options={[
            { key: 'today', label: t('team.overview') },
            { key: 'athletes', label: t('coach.athletes') },
            { key: 'ranking', label: t('coach.ranking') },
          ]}
        />
      </View>
      {team === null ? (
        failed ? (
          <LoadFailed text={failed} onRetry={load} />
        ) : (
          <>
            <View style={{ padding: 16, paddingBottom: 0 }}>
              <SkeletonGroup>
                <Skeleton height={126} r={radius.lg} />
              </SkeletonGroup>
            </View>
            <Loading />
          </>
        )
      ) : (
        <Sections pager={pager} keys={TABS} value={tab} onChange={setTab}>
          {(k) =>
            k === 'today' ? (
              <TeamOverview team={team} />
            ) : k === 'athletes' ? (
              <Athletes
                team={team}
                groups={groups.data}
                groupsFailed={groups.failed}
                onReloadGroups={loadGroups}
                unread={unread}
                onChange={load}
              />
            ) : (
              <Ranking team={team} groups={groups.data ?? []} />
            )
          }
        </Sections>
      )}
    </Screen>
  );
}

/* ----------------------------- Svěřenci ----------------------------- */

const NEW_GROUP = 'new';

function Athletes({
  team,
  groups,
  groupsFailed,
  onReloadGroups,
  unread,
  onChange,
}: {
  team: TeamMember[];
  groups: CoachGroup[] | null;
  groupsFailed: string | null;
  onReloadGroups: () => void;
  unread: Record<string, number>;
  onChange: () => void;
}) {
  const { t, settings } = useSettings();
  const { session } = useAuth();
  const attempt = useAttempt();
  const [groupId, setGroupId] = useState('');
  // smazaná skupina filtr sama zruší
  const group = groups?.find((g) => g.id === groupId) ?? null;
  const pending = team.filter((m) => m.status === 'pending');

  if (!team.length)
    return (
      <Empty
        icon="people-outline"
        text={t('coach.emptyTeam')}
        action={<Button icon="person-add-outline" title={t('coach.invite')} onPress={() => router.push('/team/invite')} />}
      />
    );

  // nejdřív ti, u kterých má trenér na co dávat pozor
  const rows = team
    .filter((m) => m.status === 'accepted' && (!group || group.memberIds.includes(m.profile.id)))
    .map((m) => ({ m, days: memberSummary(m).days, warning: athleteWarning(m) }))
    .sort((a, b) => Number(!!b.warning) - Number(!!a.warning) || a.m.profile.lastName.localeCompare(b.m.profile.lastName, 'cs'));

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 48 }}>
      {groups ? (
        <ChipScroller
          items={[
            { key: '', label: t('coach.all') },
            ...groups.map((g) => ({ key: g.id, label: g.name })),
            { key: NEW_GROUP, label: t('coach.groupShort'), icon: 'add' as const },
          ]}
          value={group?.id ?? ''}
          onChange={(id) => (id === NEW_GROUP ? router.push('/team/group/new') : setGroupId(id))}
        />
      ) : groupsFailed ? (
        // výpadek nesmí vypadat, jako by trenér žádné skupiny neměl
        <View style={{ gap: 8 }}>
          <Banner error text={`${t('coach.groups')}: ${groupsFailed}`} />
          <Button small kind="secondary" icon="refresh" title={t('common.retry')} onPress={onReloadGroups} />
        </View>
      ) : null}

      {rows.length > 0 ? (
        <ListGroup>
          {rows.map(({ m, days, warning }) => (
            <AthleteRow
              key={m.profile.id}
              m={m}
              text={
                days === null
                  ? t('team.noRecent')
                  : t('coach.trained', { when: days === 0 ? t('common.today').toLowerCase() : daysAgo(settings.lang, days) })
              }
              warning={warning}
              comments={Object.entries(unread)
                .filter(([k]) => k.startsWith(`${m.profile.id}:`))
                .reduce((a, [, n]) => a + n, 0)}
              onPress={() => router.push(`/team/${m.profile.id}`)}
            />
          ))}
        </ListGroup>
      ) : group ? (
        <T muted style={{ textAlign: 'center' }}>
          {t('coach.groupEmpty')}
        </T>
      ) : null}
      {group && (
        <Button
          small
          kind="ghost"
          icon="create-outline"
          title={t('coach.editGroup')}
          onPress={() => router.push(`/team/group/${group.id}`)}
        />
      )}

      {pending.length > 0 && !group && (
        <ListGroup title={t('coach.pendingInvites')}>
          {pending.map((m) => {
            const name = `${m.profile.firstName} ${m.profile.lastName}`.trim();
            return (
              <AthleteRow
                key={m.profile.id}
                m={m}
                text={t('coach.waiting')}
                right={
                  <Button
                    small
                    kind="ghost"
                    title={t('common.cancel')}
                    onPress={async () => {
                      if (!(await confirm(t('coach.cancelInviteQ', { name }), { ok: t('common.yes'), cancel: t('common.no') })))
                        return;
                      await attempt(api.removeCoachLink(session?.userId ?? '', m.profile.id));
                      onChange();
                    }}
                  />
                }
              />
            );
          })}
        </ListGroup>
      )}
    </ScrollView>
  );

  /** To nejdůležitější, čeho si má trenér všimnout: bolest, dlouhá pauza, nebo poznámka z tréninku. */
  function athleteWarning(m: TeamMember) {
    const s = memberSummary(m);
    // regenerace jen za poslední 2 dny a jen se souhlasem svěřence
    const twoDays = toISODate(addDays(new Date(), -2));
    const pain = [...m.recentWellness].filter((w) => w.date >= twoDays).sort((a, b) => b.date.localeCompare(a.date))[0]?.pain;
    if (pain) return t('well.painOf', { area: t(`well.area.${pain.area}` as TKey), level: pain.level });
    if (s.days !== null && s.days >= 7) return t('coach.stale');
    if (s.note) return `„${s.note.notes?.trim()}“`;
    return s.days === null ? t('coach.stale') : null;
  }
}

function AthleteRow({
  m,
  text,
  warning,
  comments = 0,
  right,
  onPress,
}: {
  m: TeamMember;
  text: string;
  warning?: string | null;
  /** nepřečtené komentáře u tréninků */
  comments?: number;
  right?: React.ReactNode;
  onPress?: () => void;
}) {
  const { colors } = useSettings();
  const name = `${m.profile.firstName} ${m.profile.lastName}`.trim();
  const body = (
    <>
      <Avatar uri={m.profile.avatarUrl} color={m.profile.avatarColor} name={name} size={44} />
      <View style={{ flex: 1, gap: 2 }}>
        <T style={{ fontFamily: FONTS.bold }} numberOfLines={1}>
          {name}
        </T>
        <T v="small" muted>
          {text}
        </T>
        {warning ? (
          <T v="small" color={colors.dangerText} style={{ fontFamily: FONTS.semi }} numberOfLines={2}>
            {warning}
          </T>
        ) : null}
      </View>
      {comments > 0 && (
        <Row
          gap={4}
          style={{ backgroundColor: colors.accent, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 4 }}
        >
          <Ionicons name="chatbubble" size={12} color={FLAG.white} />
          <T v="caption" color={FLAG.white} style={{ fontFamily: FONTS.bold }}>
            {comments}
          </T>
        </Row>
      )}
      {right ?? <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />}
    </>
  );
  const box = { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 } as const;
  return onPress ? (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [box, pressed && { opacity: 0.6 }]}>
      {body}
    </Pressable>
  ) : (
    <View style={box}>{body}</View>
  );
}

/* ------------------------------ Žebříček ------------------------------ */

function Ranking({ team, groups }: { team: TeamMember[]; groups: CoachGroup[] }) {
  const { t, colors, settings } = useSettings();
  const [group, setGroup] = useState<string | null>(null);
  const [mode, setMode] = useState<'tonnage' | 'count' | 'sinclair'>('tonnage');
  const members = team
    .filter((m) => m.status === 'accepted')
    .filter((m) => !group || groups.find((g) => g.id === group)?.memberIds.includes(m.profile.id));
  const rows = members
    .map((m) => {
      const ms = monthStats(m.recentLogs);
      const total = (m.profile.prSnatch ?? 0) + (m.profile.prCleanJerk ?? 0);
      const sin =
        total && m.profile.gender && m.profile.bodyweight ? sinclairTotal(m.profile.gender, m.profile.bodyweight, total) : null;
      return { m, value: mode === 'tonnage' ? ms.tonnage : mode === 'count' ? ms.count : (sin ?? -1) };
    })
    .sort((a, b) => b.value - a.value);
  const fmt = (v: number) =>
    v < 0 ? '—' : mode === 'tonnage' ? formatTonnage(v, settings.unit) : mode === 'count' ? String(v) : formatSinclair(v);
  const medal = [GOLD, '#A8B3C2', '#C8814A'];

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 48 }}>
      <Segmented
        value={mode}
        onChange={setMode}
        options={[
          { key: 'tonnage', label: t('coach.rankTonnage') },
          { key: 'count', label: t('coach.rankCount') },
          { key: 'sinclair', label: 'Sinclair' },
        ]}
      />
      {groups.length > 0 && (
        <ChipScroller
          items={[{ key: '', label: t('coach.everyone') }, ...groups.map((g) => ({ key: g.id, label: g.name }))]}
          value={group ?? ''}
          onChange={(id) => setGroup(id || null)}
        />
      )}
      <T v="small" muted>
        {mode === 'sinclair' ? t('coach.rankSinclairHint') : t('coach.rankMonthHint')}
      </T>
      {rows.length === 0 ? (
        <Empty icon="trophy-outline" text={t('coach.rankEmpty')} />
      ) : (
        rows.map(({ m, value }, i) => (
          <Card
            key={m.profile.id}
            onPress={() => router.push(`/team/${m.profile.id}`)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}
          >
            <View
              style={{
                width: 32,
                height: 32,
                ...rounded(radius.sm),
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: i < 3 && value > 0 ? medal[i] : colors.primarySoft,
              }}
            >
              <T style={{ fontFamily: FONTS.bold }} color={i < 3 && value > 0 ? FLAG.white : colors.primaryText}>
                {i + 1}
              </T>
            </View>
            <Avatar
              uri={m.profile.avatarUrl}
              color={m.profile.avatarColor}
              name={`${m.profile.firstName} ${m.profile.lastName}`}
              size={36}
            />
            <T style={{ flex: 1, fontFamily: FONTS.bold }} numberOfLines={1}>
              {m.profile.firstName} {m.profile.lastName}
            </T>
            <T style={{ fontFamily: FONTS.bold, fontSize: 17 }}>{fmt(value)}</T>
          </Card>
        ))
      )}
    </ScrollView>
  );
}
