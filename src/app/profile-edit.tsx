import { router, useLocalSearchParams } from 'expo-router';
import { useUnsavedGuard } from '../hooks/useUnsavedGuard';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { ClubSheet } from '../components/ClubSheet';
import { WeightSheet } from '../components/training/ToolsView';
import {
  Avatar,
  Banner,
  Button,
  Chip,
  Field,
  Header,
  IconButton,
  ListGroup,
  ListItem,
  Row,
  Screen,
  Sheet,
  T,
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
import { AVATAR_COLORS } from '../lib/theme';
import type { AgeGroupId, AvatarColor, Gender, Profile } from '../lib/types';
import { formatBodyweight, formatWeight } from '../lib/units';
import { useAuth } from '../providers/AuthProvider';
import { useSettings } from '../providers/SettingsProvider';
import { errorText } from '../lib/errors';

const THIS_YEAR = new Date().getFullYear();
const YEARS = range(1930, THIS_YEAR - 15).reverse();

export default function ProfileEdit() {
  const { t, settings, colors } = useSettings();
  const { profile, session, saveProfile } = useAuth();
  const unit = settings.unit;
  const [p, setP] = useState<Profile | null>(profile);
  // z profilu jde otevřít rovnou políčko, které v něm chybí
  const { open } = useLocalSearchParams<{ open?: string }>();
  const [sheet, setSheet] = useState<'name' | 'motto' | 'club' | 'year' | 'bw' | 'category' | 'snatch' | 'cj' | null>(
    open === 'club' || open === 'category' || open === 'snatch' || open === 'cj' ? open : null,
  );
  const closeSheet = () => setSheet(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [newAvatar, setNewAvatar] = useState<{ uri: string; mime: string; blob?: Blob } | null>(null);
  const [year, setYear] = useState(profile?.birthYear ?? 2000);
  const [initial] = useState(() => JSON.stringify(p));
  const allowLeave = useUnsavedGuard(!busy && (!!newAvatar || JSON.stringify(p) !== initial));

  if (!p || !session) return null;
  const set = (patch: Partial<Profile>) => setP({ ...p, ...patch });
  // po změně ročníku, hmotnosti nebo pohlaví se kategorie vyplní sama (např. 84 kg → 85 kg); ručně jde přepnout
  const setAuto = (patch: Partial<Profile>) => {
    const next = { ...p, ...patch };
    next.ageGroup ??= suggestAgeGroup(next.birthYear);
    if (next.gender && next.bodyweight) next.weightCategory = categoryForBodyweight(next.gender, next.ageGroup, next.bodyweight);
    setP(next);
  };
  const groups = eligibleAgeGroups(p.birthYear);
  const cats = p.gender ? categoriesFor(p.gender, p.ageGroup) : [];
  const category = !p.gender
    ? t('pr.pickGender')
    : [
        p.ageGroup ? ageGroupLabel(p.ageGroup, p.gender, settings.lang) : null,
        p.weightCategory ? weightLabel(p.weightCategory) : null,
      ]
        .filter(Boolean)
        .join(' ') || '—';

  function weightLabel(c: string) {
    return c.startsWith('+') ? formatCategory(c) : t('pr.upTo', { w: formatCategory(c) });
  }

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
      await saveProfile({
        firstName: p.firstName.trim(),
        lastName: p.lastName.trim(),
        motto: p.motto?.trim() || null,
        avatarUrl,
        avatarColor: p.avatarColor,
        clubId: p.clubId,
        gender: p.gender,
        birthYear: p.birthYear,
        ageGroup: p.ageGroup,
        weightCategory: p.weightCategory,
        bodyweight: p.bodyweight,
        showBodyweight: p.showBodyweight,
        showCategory: p.showCategory !== false,
        showTrainingPrs: !!p.showTrainingPrs,
        prSnatch: p.prSnatch,
        prCleanJerk: p.prCleanJerk,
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
              <Avatar
                uri={newAvatar?.uri ?? p.avatarUrl}
                color={p.avatarColor}
                name={`${p.firstName} ${p.lastName}`}
                size={96}
                ring
              />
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
            {/* bez fotky si jde vybrat barvu kolečka s iniciálami */}
            {!p.avatarUrl && !newAvatar && (
              <View
                accessibilityRole="radiogroup"
                accessibilityLabel={t('pr.avatarColor')}
                style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' }}
              >
                {(Object.keys(AVATAR_COLORS) as AvatarColor[]).map((c) => {
                  const on = (p.avatarColor ?? 'blue') === c;
                  return (
                    <Pressable
                      key={c}
                      accessibilityRole="radio"
                      aria-checked={on}
                      accessibilityLabel={t(`color.${c}`)}
                      onPress={() => set({ avatarColor: c })}
                      style={{ width: 42, height: 44, alignItems: 'center', justifyContent: 'center' }}
                    >
                      <View
                        style={{
                          padding: 3,
                          borderRadius: 18,
                          borderWidth: 2,
                          borderColor: on ? colors.text : 'transparent',
                        }}
                      >
                        <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: AVATAR_COLORS[c] }} />
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>

          <ListGroup>
            <ListItem
              title={t('pr.fullName')}
              value={`${p.firstName} ${p.lastName}`.trim() || '—'}
              onPress={() => setSheet('name')}
            />
            <ListItem title={t('pr.motto')} value={p.motto?.trim() || '—'} onPress={() => setSheet('motto')} />
            <ListItem title={t('pr.club')} value={club?.name ?? t('pr.noClub')} onPress={() => setSheet('club')} />
          </ListGroup>

          {/* ročník a hmotnost první, kategorie se z nich vyplní sama */}
          <ListGroup>
            <ListItem
              title={t('pr.birthYear')}
              value={p.birthYear ? String(p.birthYear) : '—'}
              onPress={() => setSheet('year')}
            />
            <ListItem
              title={t('pr.bodyweight')}
              value={p.bodyweight ? formatBodyweight(p.bodyweight, unit) : '—'}
              onPress={() => setSheet('bw')}
            />
            <ListItem title={t('pr.category')} value={category} onPress={() => setSheet('category')} />
          </ListGroup>

          <ListGroup title={t('pr.prs')}>
            <ListItem
              title={t('pr.snatch')}
              value={p.prSnatch ? formatWeight(p.prSnatch, unit) : '—'}
              onPress={() => setSheet('snatch')}
            />
            <ListItem
              title={t('pr.cj')}
              value={p.prCleanJerk ? formatWeight(p.prCleanJerk, unit) : '—'}
              onPress={() => setSheet('cj')}
            />
          </ListGroup>

          <ListGroup>
            <ListItem
              title={t('pr.showCategory')}
              subtitle={p.gender && category !== '—' ? category : undefined}
              toggle={p.showCategory !== false}
              onToggle={(showCategory) => set({ showCategory })}
            />
            <ListItem
              title={t('pr.showBodyweight')}
              toggle={p.showBodyweight}
              onToggle={(showBodyweight) => set({ showBodyweight })}
            />
            <ListItem
              title={t('pr.showTrainingPrs')}
              toggle={!!p.showTrainingPrs}
              onToggle={(showTrainingPrs) => set({ showTrainingPrs })}
            />
          </ListGroup>
        </ScrollView>
      </KeyboardAvoidingView>

      <Sheet visible={sheet === 'name'} onClose={closeSheet} title={t('pr.fullName')}>
        <View style={{ gap: 12, paddingHorizontal: 16 }}>
          <Field label={t('auth.firstName')} value={p.firstName} onChangeText={(firstName) => set({ firstName })} />
          <Field label={t('auth.lastName')} value={p.lastName} onChangeText={(lastName) => set({ lastName })} />
          <Button title={t('common.done')} onPress={closeSheet} />
        </View>
      </Sheet>

      <Sheet visible={sheet === 'motto'} onClose={closeSheet} title={t('pr.motto')}>
        <View style={{ gap: 12, paddingHorizontal: 16 }}>
          <Field
            accessibilityLabel={t('pr.motto')}
            placeholder={t('pr.mottoPh')}
            value={p.motto ?? ''}
            maxLength={160}
            onChangeText={(motto) => set({ motto })}
          />
          <Button title={t('common.done')} onPress={closeSheet} />
        </View>
      </Sheet>

      <Sheet visible={sheet === 'category'} onClose={closeSheet} title={t('pr.category')}>
        <View style={{ gap: 12, paddingHorizontal: 16 }}>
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
          <Button title={t('common.done')} onPress={closeSheet} />
        </View>
      </Sheet>

      <ClubSheet
        visible={sheet === 'club'}
        value={p.clubId}
        onClose={closeSheet}
        onPick={(clubId) => {
          set({ clubId });
          closeSheet();
        }}
      />

      <Sheet visible={sheet === 'year'} onClose={closeSheet} title={t('pr.birthYear')}>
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
              closeSheet();
            }}
          />
        </View>
      </Sheet>

      <WeightSheet
        visible={sheet === 'bw'}
        title={t('pr.bodyweight')}
        kg={p.bodyweight ?? 80}
        min={30}
        decimals
        onClose={closeSheet}
        onSave={(bodyweight) => setAuto({ bodyweight })}
        onClear={p.bodyweight ? () => set({ bodyweight: null }) : undefined}
      />
      <WeightSheet
        visible={sheet === 'snatch'}
        title={t('pr.snatch')}
        kg={p.prSnatch ?? 60}
        onClose={closeSheet}
        onSave={(kg) => set({ prSnatch: kg || null })}
        onClear={p.prSnatch ? () => set({ prSnatch: null }) : undefined}
      />
      <WeightSheet
        visible={sheet === 'cj'}
        title={t('pr.cj')}
        kg={p.prCleanJerk ?? 80}
        onClose={closeSheet}
        onSave={(kg) => set({ prCleanJerk: kg || null })}
        onClear={p.prCleanJerk ? () => set({ prCleanJerk: null }) : undefined}
      />
    </Screen>
  );
}
