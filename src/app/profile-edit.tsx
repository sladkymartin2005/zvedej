import { router } from 'expo-router';
import { useUnsavedGuard } from '../hooks/useUnsavedGuard';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { ClubSheet } from '../components/ClubSheet';
import { SlotNumber } from '../components/SlotNumber';
import { WeightSheet } from '../components/training/ToolsView';
import {
  Avatar,
  Banner,
  Button,
  Card,
  Chip,
  Field,
  Header,
  IconButton,
  ListItem,
  Row,
  Screen,
  Sheet,
  T,
  TABULAR,
} from '../components/ui';
import { range, Wheel } from '../components/WheelPicker';
import { api } from '../lib/api';
import {
  ageGroupLabel,
  categoriesFor,
  categoryForBodyweight,
  eligibleAgeGroups,
  formatCategory,
  suggestAgeGroup,
} from '../lib/categories';
import { getClub } from '../lib/clubs';
import { pickAvatar } from '../lib/pickAvatar';
import { FONTS } from '../lib/theme';
import type { AgeGroupId, Gender, Profile } from '../lib/types';
import { formatBodyweight, formatNumber, parseNum, toDisplay, toStoredKg } from '../lib/units';
import { useAuth } from '../providers/AuthProvider';
import { useSettings } from '../providers/SettingsProvider';
import { errorText } from '../lib/errors';

const THIS_YEAR = new Date().getFullYear();
const YEARS = range(1930, THIS_YEAR - 15).reverse();

export default function ProfileEdit() {
  const { t, settings } = useSettings();
  const { profile, session, saveProfile } = useAuth();
  const unit = settings.unit;
  const [p, setP] = useState<Profile | null>(profile);
  const [snatch, setSnatch] = useState(profile?.prSnatch ? String(Math.round(toDisplay(profile.prSnatch, unit))) : '');
  const [cj, setCj] = useState(profile?.prCleanJerk ? String(Math.round(toDisplay(profile.prCleanJerk, unit))) : '');
  const [clubSheet, setClubSheet] = useState(false);
  const [yearSheet, setYearSheet] = useState(false);
  const [bwSheet, setBwSheet] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [newAvatar, setNewAvatar] = useState<{ uri: string; mime: string; blob?: Blob } | null>(null);
  const [year, setYear] = useState(profile?.birthYear ?? 2000);
  const [initial] = useState(() => JSON.stringify({ p, snatch, cj }));
  const allowLeave = useUnsavedGuard(!busy && (!!newAvatar || JSON.stringify({ p, snatch, cj }) !== initial));

  if (!p || !session) return null;
  const set = (patch: Partial<Profile>) => setP({ ...p, ...patch });
  // po změně hmotnosti, pohlaví nebo věkové skupiny se váhovka vybere sama (např. 84 kg → 85 kg); ručně jde přepnout
  const setAuto = (patch: Partial<Profile>) => {
    const next = { ...p, ...patch };
    if (next.gender && next.bodyweight) next.weightCategory = categoryForBodyweight(next.gender, next.ageGroup, next.bodyweight);
    setP(next);
  };
  const groups = eligibleAgeGroups(p.birthYear);
  const cats = p.gender ? categoriesFor(p.gender, p.ageGroup) : [];

  // otevřeno přímým odkazem (nebo po obnovení stránky) není kam se vrátit
  const close = () => (router.canGoBack() ? router.back() : router.replace('/profile'));

  const pickPhoto = async () => {
    const picked = await pickAvatar();
    if (picked) setNewAvatar(picked);
  };

  const save = async () => {
    if (!p.firstName.trim() || !p.lastName.trim()) return setErr(t('auth.nameRequired'));
    setBusy(true);
    setErr(null);
    try {
      let avatarUrl = p.avatarUrl;
      if (newAvatar) avatarUrl = await api.uploadAvatar(session.userId, newAvatar.uri, newAvatar.mime, newAvatar.blob);
      const s = parseNum(snatch);
      const c = parseNum(cj);
      await saveProfile({
        firstName: p.firstName.trim(),
        lastName: p.lastName.trim(),
        motto: p.motto?.trim() || null,
        avatarUrl,
        clubId: p.clubId,
        gender: p.gender,
        birthYear: p.birthYear,
        ageGroup: p.ageGroup,
        weightCategory: p.weightCategory,
        bodyweight: p.bodyweight,
        showBodyweight: p.showBodyweight,
        prSnatch: s ? toStoredKg(s, unit) : null,
        prCleanJerk: c ? toStoredKg(c, unit) : null,
      });
      allowLeave();
      close();
    } catch (e) {
      setErr(errorText(e, t));
    } finally {
      setBusy(false);
    }
  };

  const club = getClub(p.clubId);

  return (
    <Screen edges={['top', 'bottom']}>
      <Header
        left={<IconButton name="close" onPress={close} label={t('common.close')} />}
        title={t('pr.edit')}
        right={<Button small title={t('common.save')} onPress={save} loading={busy} />}
      />
      {/* chyba hned pod tlačítkem Uložit, ať je vidět i bez posouvání */}
      {err && (
        <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>
          <Banner error text={err} />
        </View>
      )}
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
          <View style={{ alignItems: 'center', gap: 8 }}>
            <Pressable accessibilityRole="button" accessibilityLabel={t('pr.changePhoto')} onPress={pickPhoto}>
              <Avatar uri={newAvatar?.uri ?? p.avatarUrl} name={`${p.firstName} ${p.lastName}`} size={96} ring />
            </Pressable>
            <Row>
              <Button small kind="ghost" icon="camera-outline" title={t('pr.changePhoto')} onPress={pickPhoto} />
              {(p.avatarUrl || newAvatar) && (
                <Button
                  small
                  kind="ghost"
                  title={t('pr.removePhoto')}
                  onPress={() => {
                    setNewAvatar(null);
                    set({ avatarUrl: null });
                  }}
                />
              )}
            </Row>
            <T v="caption" muted>
              {t('pr.photo')} ({t('common.optional')})
            </T>
          </View>

          <Row gap={12}>
            <Field
              label={t('auth.firstName')}
              value={p.firstName}
              onChangeText={(firstName) => set({ firstName })}
              style={{ flex: 1 }}
            />
            <Field
              label={t('auth.lastName')}
              value={p.lastName}
              onChangeText={(lastName) => set({ lastName })}
              style={{ flex: 1 }}
            />
          </Row>
          <Field
            label={`${t('pr.motto')} (${t('common.optional')})`}
            placeholder={t('pr.mottoPh')}
            value={p.motto ?? ''}
            maxLength={160}
            onChangeText={(motto) => set({ motto })}
          />

          <Card style={{ padding: 0, gap: 0 }}>
            <ListItem
              icon="barbell-outline"
              title={t('pr.club')}
              value={club?.name ?? t('pr.noClub')}
              onPress={() => setClubSheet(true)}
            />
            <ListItem
              icon="calendar-outline"
              title={t('pr.birthYear')}
              value={p.birthYear ? String(p.birthYear) : '—'}
              onPress={() => setYearSheet(true)}
            />
            <ListItem
              icon="scale-outline"
              title={t('pr.bodyweight')}
              value={p.bodyweight ? formatBodyweight(p.bodyweight, unit) : '—'}
              onPress={() => setBwSheet(true)}
            />
            <ListItem
              icon="eye-outline"
              title={t('pr.showBodyweight')}
              subtitle={t('pr.showBodyweightHint')}
              wrap
              toggle={p.showBodyweight}
              onToggle={(showBodyweight) => set({ showBodyweight })}
            />
          </Card>

          <T v="label" muted>
            {t('pr.gender')}
          </T>
          <Row>
            {(['M', 'F'] as Gender[]).map((g) => (
              <Chip
                key={g}
                label={g === 'M' ? t('pr.male') : t('pr.female')}
                on={p.gender === g}
                onPress={() => setAuto({ gender: g, weightCategory: null })}
              />
            ))}
          </Row>

          {/* jediná možná kategorie, která už je vybraná, se nenabízí */}
          {(groups.length > 1 || p.ageGroup !== groups[0]) && (
            <>
              <T v="label" muted>
                {t('pr.ageGroup')}
              </T>
              <Row style={{ flexWrap: 'wrap' }} gap={8}>
                {groups.map((g) => (
                  <Chip
                    key={g}
                    label={ageGroupLabel(g, p.gender, settings.lang)}
                    on={p.ageGroup === g}
                    onPress={() =>
                      setAuto({
                        ageGroup: g as AgeGroupId,
                        // dorost má jiné kategorie – nevalidní kategorii zrušíme
                        weightCategory:
                          p.gender && p.weightCategory && categoriesFor(p.gender, g).includes(p.weightCategory)
                            ? p.weightCategory
                            : null,
                      })
                    }
                  />
                ))}
              </Row>
            </>
          )}

          <T v="label" muted>
            {t('pr.weightCategory')}
          </T>
          {p.gender ? (
            <Row style={{ flexWrap: 'wrap' }} gap={8}>
              {cats.map((c) => (
                <Chip key={c} label={formatCategory(c)} on={p.weightCategory === c} onPress={() => set({ weightCategory: c })} />
              ))}
            </Row>
          ) : (
            <T v="small" muted>
              {t('pr.genderFirst')}
            </T>
          )}

          <T v="label" muted style={{ marginTop: 8 }}>
            {t('pr.prs')}
          </T>
          <Row gap={12}>
            <Field
              label={`${t('pr.snatch')} (${unit})`}
              value={snatch}
              onChangeText={(v) => setSnatch(v.replace(/[^0-9]/g, ''))}
              keyboardType="number-pad"
              style={{ flex: 1 }}
              placeholder="0"
            />
            <Field
              label={`${t('pr.cj')} (${unit})`}
              value={cj}
              onChangeText={(v) => setCj(v.replace(/[^0-9]/g, ''))}
              keyboardType="number-pad"
              style={{ flex: 1 }}
              placeholder="0"
            />
          </Row>
          {parseNum(snatch) && parseNum(cj) ? (
            <Row gap={8}>
              <T muted>{t('pr.total')}</T>
              <SlotNumber
                text={`${formatNumber((parseNum(snatch) ?? 0) + (parseNum(cj) ?? 0))} ${unit}`}
                height={28}
                style={{ fontSize: 22, fontFamily: FONTS.black, ...TABULAR }}
              />
            </Row>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>

      <ClubSheet
        visible={clubSheet}
        value={p.clubId}
        onClose={() => setClubSheet(false)}
        onPick={(clubId) => {
          set({ clubId });
          setClubSheet(false);
        }}
      />

      <Sheet visible={yearSheet} onClose={() => setYearSheet(false)} title={t('pr.birthYear')}>
        <View style={{ alignItems: 'center', gap: 12, paddingHorizontal: 16 }}>
          <Wheel values={YEARS} value={year} onChange={setYear} width={140} />
          <Button
            title={t('common.done')}
            style={{ alignSelf: 'stretch' }}
            onPress={() => {
              const eligible = eligibleAgeGroups(year);
              setAuto({
                birthYear: year,
                ageGroup: p.ageGroup && eligible.includes(p.ageGroup) ? p.ageGroup : suggestAgeGroup(year),
              });
              setYearSheet(false);
            }}
          />
        </View>
      </Sheet>

      <WeightSheet
        visible={bwSheet}
        title={t('pr.bodyweight')}
        kg={p.bodyweight ?? 80}
        min={30}
        decimals
        onClose={() => setBwSheet(false)}
        onSave={(bodyweight) => setAuto({ bodyweight })}
        onClear={p.bodyweight ? () => set({ bodyweight: null }) : undefined}
      />
    </Screen>
  );
}
