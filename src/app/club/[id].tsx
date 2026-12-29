import { router, useLocalSearchParams } from 'expo-router';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import React, { useCallback, useEffect } from 'react';
import { Platform, ScrollView, View } from 'react-native';
import {
  Avatar,
  Button,
  Card,
  Empty,
  Header,
  IconButton,
  ListGroup,
  ListItem,
  LoadFailed,
  Loading,
  Row,
  Screen,
  T,
} from '../../components/ui';
import { ClubBadge } from '../../components/ClubBadge';
import { isSafeWebUrl } from '../../lib/safePath';
import { api } from '../../lib/api';
import { formatCategory } from '../../lib/categories';
import { getClub } from '../../lib/clubs';
import type { Profile } from '../../lib/types';
import { useSettings } from '../../providers/SettingsProvider';
import { useRemote } from '../../hooks/useRemote';

export default function ClubScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useSettings();
  const club = getClub(Number(id));
  const clubId = club?.id;
  const {
    data: members,
    failed,
    reload,
  } = useRemote<Profile[]>(useCallback(async () => (clubId ? api.searchProfiles('', clubId) : []), [clubId]));
  useEffect(reload, [reload]);

  if (!club) {
    return (
      <Screen>
        <Header left={<IconButton name="chevron-back" onPress={() => router.back()} label={t('common.back')} />} />
        <Empty text={t('csv.noResults')} />
      </Screen>
    );
  }

  const openMap = () => {
    if (club.lat === null || club.lng === null) return;
    const url =
      Platform.OS === 'ios'
        ? `https://maps.apple.com/?ll=${club.lat},${club.lng}&q=${encodeURIComponent(club.name)}`
        : `https://www.google.com/maps/search/?api=1&query=${club.lat},${club.lng}`;
    Linking.openURL(url).catch(() => {});
  };

  return (
    <Screen>
      <Header
        left={<IconButton name="chevron-back" onPress={() => router.back()} label={t('common.back')} />}
        title={t('pr.club')}
      />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 40 }}>
        <Card>
          <Row gap={12}>
            <ClubBadge club={club} size={48} />
            <T v="h2" style={{ flex: 1 }}>
              {club.name}
            </T>
          </Row>
          <T muted>
            {club.city}, {t(club.region === 'cechy' ? 'csv.region.cechy' : 'csv.region.morava')}
          </T>
          {club.address ? <T v="small">{club.address}</T> : null}
          <Row style={{ flexWrap: 'wrap' }}>
            {club.lat !== null && (
              <Button small kind="secondary" icon="navigate-outline" title={t('csv.navigate')} onPress={openMap} />
            )}
            {isSafeWebUrl(club.web) && (
              <Button
                small
                kind="secondary"
                icon="globe-outline"
                title="Web"
                onPress={() => WebBrowser.openBrowserAsync(club.web!)}
              />
            )}
            {isSafeWebUrl(club.facebook) && (
              <Button
                small
                kind="secondary"
                icon="logo-facebook"
                title="Facebook"
                onPress={() => Linking.openURL(club.facebook!)}
              />
            )}
            {isSafeWebUrl(club.instagram) && (
              <Button
                small
                kind="secondary"
                icon="logo-instagram"
                title="Instagram"
                onPress={() => Linking.openURL(club.instagram!)}
              />
            )}
          </Row>
        </Card>

        {members === null ? (
          failed ? (
            <LoadFailed text={failed} onRetry={reload} />
          ) : (
            <View style={{ gap: 8 }}>
              <T v="label" muted style={{ marginLeft: 4 }}>
                {t('csv.members')}
              </T>
              <Loading like="group" inset={false} />
            </View>
          )
        ) : members.length === 0 ? (
          <Empty icon="people-outline" text={t('csv.noMembers')} />
        ) : (
          <ListGroup title={`${t('csv.members')} (${members.length})`}>
            {members.map((m) => (
              <ListItem
                key={m.id}
                title={`${m.firstName} ${m.lastName}`}
                subtitle={m.weightCategory ? formatCategory(m.weightCategory) : undefined}
                left={<Avatar uri={m.avatarUrl} color={m.avatarColor} name={`${m.firstName} ${m.lastName}`} size={36} />}
                onPress={() => router.push(`/user/${m.id}`)}
              />
            ))}
          </ListGroup>
        )}
      </ScrollView>
    </Screen>
  );
}
