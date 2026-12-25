import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Avatar, Button, Empty, Field, Header, IconButton, LoadFailed, Loading, Screen, T } from '../../../components/ui';
import { api } from '../../../lib/api';
import { confirm, notify } from '../../../lib/dialog';
import type { CoachGroup } from '../../../lib/types';
import { useSettings } from '../../../providers/SettingsProvider';
import { radius, rounded } from '../../../lib/theme';
import { errorText } from '../../../lib/errors';
import { acceptedTeam, useAttempt, useRemote } from '../../../hooks/useRemote';

/** Trenér: vytvoření nebo úprava skupiny svěřenců. */
export default function GroupScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, colors } = useSettings();
  const isNew = id === 'new';
  const [group, setGroup] = useState<CoachGroup>({ id: 'new', name: '', memberIds: [] });
  const { data: team, failed, reload } = useRemote(acceptedTeam);
  const attempt = useAttempt();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    reload();
    if (!isNew)
      api
        .listGroups()
        .then((gs) => {
          const g = gs.find((x) => x.id === id);
          if (g) setGroup(g);
        })
        .catch(() => {});
  }, [id, isNew, reload]);

  const toggle = (aid: string) =>
    setGroup((g) => ({
      ...g,
      memberIds: g.memberIds.includes(aid) ? g.memberIds.filter((x) => x !== aid) : [...g.memberIds, aid],
    }));

  const save = async () => {
    if (!group.name.trim()) return notify(t('coach.groupNameRequired'));
    setBusy(true);
    try {
      await api.saveGroup(group);
      router.back();
    } catch (e) {
      notify(errorText(e, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Header
        left={<IconButton name="chevron-back" onPress={() => router.back()} label={t('common.back')} />}
        title={isNew ? t('coach.newGroup') : t('coach.editGroup')}
        right={<Button small title={t('common.save')} onPress={save} loading={busy} />}
      />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <Field
          label={t('coach.groupName')}
          placeholder={t('coach.groupNamePh')}
          value={group.name}
          onChangeText={(name) => setGroup((g) => ({ ...g, name }))}
          maxLength={60}
        />
        <T v="label" muted>
          {t('coach.members')} ({group.memberIds.length})
        </T>
        {team === null ? (
          failed ? (
            <LoadFailed text={failed} onRetry={reload} />
          ) : (
            <Loading like="check" inset={false} />
          )
        ) : team.length === 0 ? (
          <Empty icon="people-outline" text={t('coach.emptyTeam')} />
        ) : (
          team.map((m) => {
            const on = group.memberIds.includes(m.profile.id);
            const name = `${m.profile.firstName} ${m.profile.lastName}`.trim();
            return (
              <Pressable
                key={m.profile.id}
                accessibilityRole="checkbox"
                aria-checked={on}
                onPress={() => toggle(m.profile.id)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  padding: 12,
                  ...rounded(radius.md),
                  borderWidth: 1.5,
                  borderColor: on ? colors.primary : colors.border,
                  backgroundColor: on ? colors.primarySoft : colors.surface,
                }}
              >
                <Avatar uri={m.profile.avatarUrl} name={name} size={36} />
                <T style={{ flex: 1, fontWeight: '700' }}>{name}</T>
                <Ionicons name={on ? 'checkbox' : 'square-outline'} size={24} color={on ? colors.primaryText : colors.textMuted} />
              </Pressable>
            );
          })
        )}
        {!isNew && (
          <View style={{ marginTop: 12 }}>
            <Button
              kind="ghost"
              icon="trash-outline"
              title={t('coach.deleteGroup')}
              onPress={async () => {
                if (
                  !(await confirm(t('coach.deleteGroupQ'), {
                    ok: t('common.delete'),
                    cancel: t('common.cancel'),
                    destructive: true,
                  }))
                )
                  return;
                if (await attempt(api.deleteGroup(group.id))) router.back();
              }}
            />
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}
