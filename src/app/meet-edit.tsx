import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { CalendarPicker } from '../components/CalendarPicker';
import { ClubSheet } from '../components/ClubSheet';
import {
  Banner,
  Button,
  Chip,
  Empty,
  Field,
  Header,
  IconButton,
  ListItem,
  Loading,
  Row,
  Screen,
  SearchBar,
  Sheet,
  T,
} from '../components/ui';
import { useFeed } from '../hooks/useFeed';
import { useUnsavedGuard } from '../hooks/useUnsavedGuard';
import { categoriesFor, formatCategory } from '../lib/categories';
import { getClub } from '../lib/clubs';
import { formatDate, todayISO } from '../lib/date';
import { confirm, notify, toast, undoToast } from '../lib/dialog';
import { uid } from '../lib/id';
import { meetTotal } from '../lib/meets';
import { shortPlace } from '../lib/place';
import { FONTS } from '../lib/theme';
import type { FeedItem, Meet, Profile } from '../lib/types';
import { formatWeight, parseNum, toDisplay, toStoredKg } from '../lib/units';
import { useAuth } from '../providers/AuthProvider';
import { useSettings } from '../providers/SettingsProvider';
import { useTraining } from '../providers/TrainingProvider';

const digits = (s: string) => s.replace(/[^0-9]/g, '');
// otevřeno přímým odkazem (nebo po obnovení stránky) není kam se vrátit
const close = () => (router.canGoBack() ? router.back() : router.replace('/meets'));

/** Přidání nebo úprava vlastního závodu. */
export default function MeetEdit() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { ready, data } = useTraining();
  const { t } = useSettings();
  const { profile } = useAuth();
  // koncept vznikne až po načtení dat z telefonu, jinak by úprava otevřela prázdný formulář
  const [orig, setOrig] = useState<Meet | null>(null);
  const saved = ready && id && !orig ? data.meets?.find((m) => m.id === id) : undefined;
  if (saved) setOrig(saved);
  if (!ready || !profile || saved) return <Loading />;
  if (id && !orig)
    return (
      <Screen>
        <Header left={<IconButton name="close" onPress={close} label={t('common.close')} />} />
        <Empty icon="trophy-outline" text={t('meet.empty')} />
      </Screen>
    );
  return <MeetForm orig={orig} profile={profile} />;
}

function MeetForm({ orig, profile }: { orig: Meet | null; profile: Profile }) {
  const { t, settings, locale, colors } = useSettings();
  const { saveProfile } = useAuth();
  const training = useTraining();
  const unit = settings.unit;
  const [m, setM] = useState<Meet>(
    () =>
      orig ?? {
        id: uid('mt'),
        date: todayISO(),
        name: '',
        place: '',
        clubId: profile.clubId,
        clubName: getClub(profile.clubId)?.name ?? null,
        snatch: null,
        cleanJerk: null,
        weightCategory: profile.weightCategory,
        rank: null,
        updatedAt: '',
      },
  );
  const show = (kg: number | null) => (kg ? String(Math.round(toDisplay(kg, unit))) : '');
  const [snatch, setSnatch] = useState(() => show(m.snatch));
  const [cj, setCj] = useState(() => show(m.cleanJerk));
  const [sheet, setSheet] = useState<'date' | 'club' | 'calendar' | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [initial] = useState(() => JSON.stringify({ m, snatch, cj }));
  const allowLeave = useUnsavedGuard(JSON.stringify({ m, snatch, cj }) !== initial);
  const set = (patch: Partial<Meet>) => setM((x) => ({ ...x, ...patch }));

  // nezměněná hodnota se nepřepočítává, aby se v librách nezaokrouhlila
  const kg = (text: string, was: number | null) => {
    if (text === show(was)) return was;
    const n = parseNum(text);
    return n ? toStoredKg(n, unit) : null;
  };
  const lifts = { snatch: kg(snatch, orig?.snatch ?? null), cleanJerk: kg(cj, orig?.cleanJerk ?? null) };
  const total = meetTotal(lifts);
  const cats = profile.gender ? categoriesFor(profile.gender, profile.ageGroup) : [];
  // u staršího závodu mohla platit jiná kategorie, než jsou dnešní
  const catOptions = m.weightCategory && !cats.includes(m.weightCategory) ? [m.weightCategory, ...cats] : cats;

  const save = async () => {
    const name = m.name.trim();
    const place = m.place.trim();
    if (!name && !place) return setErr(t('meet.needWhere'));
    if (m.date > todayISO()) return setErr(t('meet.future'));
    if (!lifts.snatch && !lifts.cleanJerk) return setErr(t('meet.needLift'));
    training.saveMeet({ ...m, ...lifts, name, place, note: m.note?.trim() || undefined });
    allowLeave();
    close();

    // osobáky v profilu se samy nepřepíšou, jen je nabídneme
    const patch: Partial<Profile> = {};
    if (lifts.snatch && lifts.snatch > (profile.prSnatch ?? 0)) patch.prSnatch = lifts.snatch;
    if (lifts.cleanJerk && lifts.cleanJerk > (profile.prCleanJerk ?? 0)) patch.prCleanJerk = lifts.cleanJerk;
    const text = [
      patch.prSnatch ? `${t('pr.snatch')} ${formatWeight(patch.prSnatch, unit)}` : null,
      patch.prCleanJerk ? `${t('pr.cj')} ${formatWeight(patch.prCleanJerk, unit)}` : null,
    ]
      .filter(Boolean)
      .join(', ');
    if (!text) return toast(t('meet.saved'));
    const ok = await confirm(t('meet.prQ', { lifts: text }), {
      title: t('meet.prTitle'),
      ok: t('common.save'),
      cancel: t('meet.prKeep'),
    });
    if (!ok) return;
    try {
      await saveProfile(patch);
      toast(t('meet.saved'));
    } catch {
      notify(t('common.netError'));
    }
  };

  const club = getClub(m.clubId)?.name ?? m.clubName;

  return (
    <Screen edges={['top', 'bottom']}>
      <Header
        left={<IconButton name="close" onPress={close} label={t('common.close')} />}
        title={t(orig ? 'meet.edit' : 'meet.add')}
        right={<Button small title={t('common.save')} onPress={save} />}
      />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
          <Row gap={12} style={{ alignItems: 'flex-start' }}>
            <Field
              label={`${t('pr.snatch')} (${unit})`}
              accessibilityLabel={`${t('pr.snatch')} (${unit})`}
              value={snatch}
              onChangeText={(v) => setSnatch(digits(v))}
              keyboardType="number-pad"
              maxLength={3}
              placeholder="0"
              style={{ flex: 1 }}
            />
            <Field
              label={`${t('pr.cj')} (${unit})`}
              accessibilityLabel={`${t('pr.cj')} (${unit})`}
              value={cj}
              onChangeText={(v) => setCj(digits(v))}
              keyboardType="number-pad"
              maxLength={3}
              placeholder="0"
              style={{ flex: 1 }}
            />
            <View style={{ flex: 1, gap: 6 }}>
              <T v="label" muted>
                {t('pr.total')}
              </T>
              <T style={styles.total}>{total ? formatWeight(total, unit, { suffix: false }) : '–'}</T>
            </View>
          </Row>
          <T v="small" muted>
            {t('meet.liftHint')}
          </T>

          <Button kind="secondary" icon="calendar-outline" title={t('meet.fromCalendar')} onPress={() => setSheet('calendar')} />
          <Field
            label={t('meet.name')}
            placeholder={t('meet.namePh')}
            value={m.name}
            maxLength={120}
            onChangeText={(name) => set({ name })}
          />
          <Field
            label={t('meet.place')}
            placeholder={t('meet.placePh')}
            value={m.place}
            maxLength={120}
            onChangeText={(place) => set({ place })}
          />
          <View style={[styles.lines, { borderColor: colors.border }]}>
            <ListItem title={t('meet.date')} value={formatDate(m.date, locale)} onPress={() => setSheet('date')} />
            <ListItem title={t('meet.club')} subtitle={club ?? t('pr.noClub')} onPress={() => setSheet('club')} />
          </View>

          <Field
            label={`${t('meet.rank')} (${t('common.optional')})`}
            value={m.rank ? String(m.rank) : ''}
            onChangeText={(v) => set({ rank: Number(digits(v)) || null })}
            keyboardType="number-pad"
            maxLength={3}
            placeholder="1"
          />
          {catOptions.length ? (
            <>
              <T v="label" muted>
                {`${t('pr.weightCategory')} (${t('common.optional')})`}
              </T>
              <Row style={{ flexWrap: 'wrap' }} gap={6}>
                {catOptions.map((c) => (
                  <Chip
                    key={c}
                    label={formatCategory(c)}
                    on={m.weightCategory === c}
                    onPress={() => set({ weightCategory: m.weightCategory === c ? null : c })}
                  />
                ))}
              </Row>
            </>
          ) : null}
          <Field
            label={`${t('meet.note')} (${t('common.optional')})`}
            value={m.note ?? ''}
            maxLength={500}
            onChangeText={(note) => set({ note })}
            multiline
          />

          {err && <Banner icon="alert-circle-outline" text={err} />}
          <Button title={t('common.save')} onPress={save} />
          {orig ? (
            <Button
              kind="ghost"
              icon="trash-outline"
              title={t('common.delete')}
              onPress={() => {
                const undo = training.removeWithUndo('meet', orig.id);
                allowLeave();
                close();
                undoToast(t('undo.meet'), t('common.undo'), undo);
              }}
            />
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>

      <Sheet visible={sheet === 'date'} onClose={() => setSheet(null)} title={t('meet.date')}>
        <View style={{ paddingHorizontal: 16 }}>
          <CalendarPicker
            key={m.date}
            value={m.date}
            onChange={(date) => {
              set({ date });
              setSheet(null);
            }}
          />
        </View>
      </Sheet>
      <ClubSheet
        visible={sheet === 'club'}
        value={m.clubId}
        onClose={() => setSheet(null)}
        onPick={(clubId) => {
          set({ clubId, clubName: getClub(clubId)?.name ?? null });
          setSheet(null);
        }}
        onCustom={(clubName) => {
          set({ clubId: null, clubName });
          setSheet(null);
        }}
      />
      <Sheet visible={sheet === 'calendar'} onClose={() => setSheet(null)} title={t('meet.fromCalendar')} full>
        {sheet === 'calendar' ? (
          <PastEvents
            onPick={(e) => {
              set({ name: e.title, date: e.date ?? m.date, place: shortPlace(e.place) ?? '' });
              setSheet(null);
            }}
          />
        ) : null}
      </Sheet>
    </Screen>
  );
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

/** Proběhlé závody z kalendáře svazu – předvyplní název, datum a místo. */
function PastEvents({ onPick }: { onPick: (e: FeedItem) => void }) {
  const { t, locale, colors } = useSettings();
  const feed = useFeed('calendar');
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const today = todayISO();
    const nq = norm(q.trim());
    return feed.items
      .filter((e) => e.date && e.date <= today && norm(`${e.title} ${e.place ?? ''}`).includes(nq))
      .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
  }, [feed.items, q]);
  return (
    <View style={{ flex: 1, paddingHorizontal: 16, gap: 8 }}>
      <SearchBar value={q} onChangeText={setQ} placeholder={t('common.search')} />
      <FlatList
        data={list}
        keyExtractor={(e) => e.id}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={feed.loading ? <Loading /> : <Empty icon="calendar-outline" text={t('meet.noPast')} />}
        renderItem={({ item }) => (
          <View style={{ borderBottomWidth: 0.5, borderBottomColor: colors.border }}>
            <ListItem
              title={item.title}
              subtitle={[formatDate(item.date, locale), shortPlace(item.place)].filter(Boolean).join(' · ')}
              onPress={() => onPick(item)}
            />
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  // stejná výška jako pole vedle, aby čísla seděla na jedné lince
  total: {
    fontFamily: FONTS.black,
    fontSize: 30,
    lineHeight: 48,
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
    transform: [{ skewX: '-9deg' }],
  },
  lines: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginHorizontal: -16,
    paddingHorizontal: 2,
  },
});
