import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Platform, ScrollView, Share, View } from 'react-native';
import { QrCode } from '../../components/coach/QrCode';
import {
  Avatar,
  Banner,
  Button,
  Card,
  Empty,
  Header,
  IconButton,
  Row,
  Screen,
  SearchBar,
  T,
  useNarrow,
} from '../../components/ui';
import { api } from '../../lib/api';
import { joinLink } from '../../lib/coach';
import { notify, toast } from '../../lib/dialog';
import type { Profile } from '../../lib/types';
import { useAuth } from '../../providers/AuthProvider';
import { useSettings } from '../../providers/SettingsProvider';
import { FLAG, FONTS, radius, rounded } from '../../lib/theme';
import { errorText } from '../../lib/errors';

/** Pozvání svěřenců: odkaz, QR kód do posilovny a vyhledání podle jména. */
export default function InviteScreen() {
  const { t } = useSettings();
  const { session } = useAuth();
  const narrow = useNarrow();
  const me = session?.userId ?? '';
  const link = joinLink(me);
  const [q, setQ] = useState('');
  /** null = ještě se nehledalo */
  const [results, setResults] = useState<Profile[] | null>(null);
  const [linked, setLinked] = useState<Set<string>>(new Set());

  useEffect(() => {
    api
      .coachTeam()
      .then((team) => setLinked(new Set(team.map((m) => m.profile.id))))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (q.trim().length < 2) return;
    let alive = true;
    const timer = setTimeout(() => {
      api
        .searchProfiles(q.trim())
        .then((r) => alive && setResults(r.filter((p) => p.id !== me)))
        .catch(() => {});
    }, 250);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [q, me]);

  const share = async () => {
    const message = t('coach.shareText', { link });
    try {
      if (Platform.OS === 'web' && !(navigator as Navigator & { share?: unknown }).share) {
        await Clipboard.setStringAsync(link);
        toast(t('coach.linkCopied'));
      } else await Share.share({ message, url: link });
    } catch {}
  };

  return (
    <Screen>
      <Header
        left={<IconButton name="chevron-back" onPress={() => router.back()} label={t('common.back')} />}
        title={t('coach.invite')}
      />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <Card style={{ alignItems: 'center', gap: 12 }}>
          <T v="h3" style={{ textAlign: 'center' }}>
            {t('coach.qrTitle')}
          </T>
          <T v="small" muted style={{ textAlign: 'center' }}>
            {t('coach.qrHint')}
          </T>
          <View style={{ padding: 12, backgroundColor: FLAG.white, ...rounded(radius.lg) }}>
            <QrCode value={link} size={210} />
          </View>
          <Row style={{ alignSelf: 'stretch', flexWrap: 'wrap' }}>
            <Button icon="share-outline" title={t('coach.shareLink')} onPress={share} style={{ flexGrow: 1 }} />
            <Button
              style={{ flexGrow: narrow ? 1 : 0 }}
              kind="secondary"
              icon="copy-outline"
              title={t('coach.copy')}
              onPress={async () => {
                await Clipboard.setStringAsync(link);
                toast(t('coach.linkCopied'));
              }}
            />
          </Row>
        </Card>

        <View style={{ gap: 12 }}>
          <T v="h3">{t('coach.findAthlete')}</T>
          <SearchBar value={q} onChangeText={setQ} placeholder={t('coach.searchPh')} />
          {q.trim().length >= 2 && results?.length === 0 ? <Empty icon="search-outline" text={t('csv.noResults')} /> : null}
          {q.trim().length >= 2 &&
            results?.map((p) => {
              const name = `${p.firstName} ${p.lastName}`.trim();
              const done = linked.has(p.id);
              return (
                <Card key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <Avatar uri={p.avatarUrl} color={p.avatarColor} name={name} size={38} />
                  <T style={{ flex: 1, fontFamily: FONTS.bold }} numberOfLines={1}>
                    {name}
                  </T>
                  <Button
                    small
                    kind={done ? 'secondary' : 'primary'}
                    icon={done ? 'checkmark' : 'person-add-outline'}
                    title={done ? t('coach.invited') : t('coach.inviteOne')}
                    disabled={done}
                    onPress={async () => {
                      try {
                        await api.inviteAthlete(p.id);
                        setLinked((s) => new Set([...s, p.id]));
                        toast(t('coach.inviteSent'));
                      } catch (e) {
                        notify(errorText(e, t));
                      }
                    }}
                  />
                </Card>
              );
            })}
        </View>
        <Banner icon="shield-checkmark-outline" text={t('coach.consentInfo')} />
      </ScrollView>
    </Screen>
  );
}
