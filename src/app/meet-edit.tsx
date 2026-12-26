import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type TextInputProps,
  type TextStyle,
} from 'react-native';
import { CalendarPicker } from '../components/CalendarPicker';
import { ClubBadge } from '../components/ClubBadge';
import { ClubSheet } from '../components/ClubSheet';
import { isMedal, Medal, MEDALS } from '../components/Medal';
import { SlotNumber } from '../components/SlotNumber';
import { Banner, Button, Empty, Header, IconButton, ListItem, Loading, Row, Screen, SearchBar, Sheet, T } from '../components/ui';
import { useFeed } from '../hooks/useFeed';
import { useUnsavedGuard } from '../hooks/useUnsavedGuard';
import { categoriesFor, formatCategory } from '../lib/categories';
import { getClub } from '../lib/clubs';
import { formatDate, todayISO } from '../lib/date';
import { toast, undoToast } from '../lib/dialog';
import { uid } from '../lib/id';
import { formatMetric, givesMedals, MAX_KG, meetSinclair, meetTotal } from '../lib/meets';
import { matchesSearch } from '../lib/search';
import { organizer, shortPlace } from '../lib/place';
import { categorize, isNonCompetition } from '../lib/rss';
import { FONTS } from '../lib/theme';
import type { FeedItem, Meet, Profile } from '../lib/types';
import { formatNumber, formatWeight, fromDisplay, parseNum, toDisplay, toStoredKg } from '../lib/units';
import { useAuth } from '../providers/AuthProvider';
import { useSettings } from '../providers/SettingsProvider';
import { useTraining } from '../providers/TrainingProvider';
import { HitArea } from '../components/HitArea';
import { pressed } from '../lib/a11y';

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
  if (!ready || !profile || saved) return <Loading like="line" />;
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
  const showBw = (kg: number | null | undefined) => (kg ? formatNumber(toDisplay(kg, unit), 2) : '');
  const [bw, setBw] = useState(() => showBw(m.bodyweight));
  const [sheet, setSheet] = useState<'date' | 'club' | 'category' | 'calendar' | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [initial] = useState(() => JSON.stringify({ m, snatch, cj, bw }));
  const allowLeave = useUnsavedGuard(JSON.stringify({ m, snatch, cj, bw }) !== initial);
  const set = (patch: Partial<Meet>) => setM((x) => ({ ...x, ...patch }));

  // nezměněná hodnota se nepřepočítává, aby se v librách nezaokrouhlila
  const kg = (text: string, was: number | null) => {
    if (text === show(was)) return was;
    const n = parseNum(text);
    return n ? toStoredKg(n, unit) : null;
  };
  const lifts = { snatch: kg(snatch, orig?.snatch ?? null), cleanJerk: kg(cj, orig?.cleanJerk ?? null) };
  const total = meetTotal(lifts);
  // vážní lístek má dvě desetinná místa
  const bwNum = parseNum(bw);
  const bodyweight =
    bw === showBw(orig?.bodyweight)
      ? (orig?.bodyweight ?? null)
      : bwNum
        ? Math.round(fromDisplay(bwNum, unit) * 100) / 100
        : null;
  const sinclair = meetSinclair({ ...lifts, bodyweight }, profile.gender);
  // v lize se závodí na body bez hmotnostních kategorií
  const isLeague = categorize(m.name) === 'liga';
  const medals = givesMedals(m.name);
  const cats = profile.gender ? categoriesFor(profile.gender, profile.ageGroup) : [];
  // u staršího závodu mohla platit jiná kategorie, než jsou dnešní
  const catOptions = m.weightCategory && !cats.includes(m.weightCategory) ? [m.weightCategory, ...cats] : cats;

  const save = () => {
    const name = m.name.trim();
    const place = m.place.trim();
    if (!name && !place) return setErr(t('meet.needWhere'));
    if (m.date > todayISO()) return setErr(t('meet.future'));
    if (!lifts.snatch && !lifts.cleanJerk) return setErr(t('meet.needLift'));
    if ((lifts.snatch ?? 0) > MAX_KG.snatch || (lifts.cleanJerk ?? 0) > MAX_KG.cleanJerk) return setErr(t('meet.tooHeavy'));
    if (bodyweight && (bodyweight < 20 || bodyweight > 300)) return setErr(t('meet.badWeight'));
    training.saveMeet({
      ...m,
      ...lifts,
      bodyweight,
      weightCategory: isLeague ? null : m.weightCategory,
      rank: medals || !isMedal(m.rank) ? m.rank : null,
      name,
      place,
      organizer: m.organizer?.trim() ?? '',
      note: m.note?.trim() || undefined,
    });
    allowLeave();
    close();

    // do profilu je zapíše MeetPrBridge, tady o nich jen řekneme
    const prs = [
      lifts.snatch && lifts.snatch > (profile.prSnatch ?? 0) ? `${t('pr.snatch')} ${formatWeight(lifts.snatch, unit)}` : null,
      lifts.cleanJerk && lifts.cleanJerk > (profile.prCleanJerk ?? 0)
        ? `${t('pr.cj')} ${formatWeight(lifts.cleanJerk, unit)}`
        : null,
    ].filter(Boolean);
    toast(prs.length ? t('meet.newPr', { lifts: prs.join(', ') }) : t('meet.saved'));
  };

  const badge = getClub(m.clubId);
  const club = badge?.name ?? m.clubName;

  return (
    <Screen edges={['top', 'bottom']}>
      <Header
        left={<IconButton name="close" onPress={close} label={t('common.close')} />}
        title={t(orig ? 'meet.edit' : 'meet.add')}
        right={<Button small title={t('common.save')} onPress={save} />}
      />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        {err ? (
          <View style={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4 }}>
            <Banner error text={err} />
          </View>
        ) : null}
        <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
          <InputLine
            label={t('pr.snatch')}
            unit={unit}
            value={snatch}
            onChangeText={(v) => setSnatch(digits(v))}
            keyboardType="number-pad"
            maxLength={3}
          />
          <InputLine
            label={t('pr.cj')}
            unit={unit}
            value={cj}
            onChangeText={(v) => setCj(digits(v))}
            keyboardType="number-pad"
            maxLength={3}
          />
          <Line label={t('pr.total')}>
            <SlotNumber text={total ? formatWeight(total, unit) : '–'} height={28} style={styles.total} />
          </Line>
          <InputLine
            label={t('meet.weight')}
            unit={unit}
            value={bw}
            onChangeText={(v) => {
              setBw(v.replace(/[^0-9.,]/g, ''));
              setErr(null);
            }}
            keyboardType="decimal-pad"
            maxLength={6}
          />
          <Line label={t('pr.sinclair')}>
            <SlotNumber text={formatMetric(sinclair, 'sinclair', unit)} height={28} style={styles.total} />
          </Line>
          <T v="caption" muted style={{ marginTop: 8, marginBottom: 28 }}>
            {t(profile.gender ? 'meet.liftHint' : 'meet.genderHint')}
          </T>

          <Line label={t('meet.name')} onPress={() => setSheet('calendar')}>
            <T style={styles.value} muted={!m.name}>
              {m.name || t('meet.pick')}
            </T>
          </Line>
          <InputLine
            label={t('meet.organizer')}
            value={m.organizer ?? ''}
            maxLength={120}
            onChangeText={(organizer) => set({ organizer })}
          />
          <InputLine label={t('meet.place')} value={m.place} maxLength={120} onChangeText={(place) => set({ place })} />
          <Line label={t('meet.date')} onPress={() => setSheet('date')}>
            <T style={styles.value}>{formatDate(m.date, locale)}</T>
          </Line>
          <Pressable
            accessibilityRole="button"
            onPress={() => setSheet('club')}
            style={[styles.line, styles.club, { borderBottomColor: colors.border }]}
          >
            <View style={{ flex: 1, gap: 8 }}>
              <T muted>{t(profile.gender === 'F' ? 'meet.clubF' : 'meet.club')}</T>
              <Row gap={12}>
                {badge ? <ClubBadge club={badge} size={32} /> : null}
                <T style={[styles.value, { flex: 1 }]}>{club ?? t('pr.noClub')}</T>
              </Row>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
          </Pressable>

          {medals ? (
            <Line label={t('meet.rank')}>
              <Row gap={20} style={{ paddingVertical: 8 }}>
                {MEDALS.map((r) => {
                  const on = m.rank === r;
                  return (
                    <Pressable
                      key={r}
                      accessibilityRole="button"
                      {...pressed(on)}
                      accessibilityLabel={`${t('meet.rankValue', { n: r })}, ${t(`meet.medal.${r}`)}`}
                      hitSlop={8}
                      // druhé klepnutí výběr zruší
                      onPress={() => set({ rank: on ? null : r })}
                      style={[styles.medal, { opacity: on || !isMedal(m.rank) ? 1 : 0.3 }]}
                    >
                      <HitArea slop={8} />
                      <Medal rank={r} size={44} />
                      <View style={[styles.mark, { backgroundColor: on ? colors.text : 'transparent' }]} />
                    </Pressable>
                  );
                })}
              </Row>
            </Line>
          ) : null}
          {catOptions.length && !isLeague ? (
            <Line label={t('meet.category')} onPress={() => setSheet('category')}>
              <T style={styles.value}>{m.weightCategory ? formatCategory(m.weightCategory) : '–'}</T>
            </Line>
          ) : null}
          <InputLine label={t('meet.note')} value={m.note ?? ''} maxLength={500} onChangeText={(note) => set({ note })} />

          {orig ? (
            <Button
              kind="ghost"
              icon="trash-outline"
              title={t('common.delete')}
              style={{ marginTop: 16 }}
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

      <Sheet visible={sheet === 'category'} onClose={() => setSheet(null)} title={t('pr.weightCategory')}>
        <ScrollView style={{ maxHeight: 420 }}>
          {[null, ...catOptions].map((c) => (
            <ListItem
              key={c ?? 'none'}
              title={c ? formatCategory(c) : t('common.none')}
              right={m.weightCategory === c ? <T color={colors.primaryText}>✓</T> : undefined}
              onPress={() => {
                set({ weightCategory: c });
                setSheet(null);
              }}
            />
          ))}
        </ScrollView>
      </Sheet>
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
      <Sheet visible={sheet === 'calendar'} onClose={() => setSheet(null)} title={t('meet.pick')} full>
        {sheet === 'calendar' ? (
          <PastEvents
            onCustom={(name) => {
              set({ name });
              setSheet(null);
            }}
            onPick={(e) => {
              set({
                name: e.title,
                date: e.date ?? m.date,
                place: shortPlace(e.place) ?? '',
                organizer: organizer(e.place) ?? '',
              });
              setSheet(null);
            }}
          />
        ) : null}
      </Sheet>
    </Screen>
  );
}

/** Řádek formuláře: popisek vlevo, hodnota vpravo od něj, pod tím tenká linka. */
function Line({
  label,
  children,
  onPress,
  active,
}: {
  label: string;
  children: React.ReactNode;
  onPress?: () => void;
  active?: boolean;
}) {
  const { colors } = useSettings();
  const style = [styles.line, { borderBottomColor: active ? colors.primary : colors.border }];
  const body = (
    <>
      <T muted style={styles.label}>
        {label}
      </T>
      <View style={{ flex: 1 }}>{children}</View>
    </>
  );
  return onPress ? (
    <Pressable accessibilityRole="button" onPress={onPress} style={style}>
      {body}
      <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
    </Pressable>
  ) : (
    <View style={style}>{body}</View>
  );
}

function InputLine({ label, unit, ...props }: TextInputProps & { label: string; unit?: string }) {
  const { colors } = useSettings();
  const [focused, setFocused] = useState(false);
  return (
    <Line label={unit ? `${label} (${unit})` : label} active={focused}>
      <TextInput
        accessibilityLabel={label}
        {...props}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[styles.input, { color: colors.text }, NO_OUTLINE]}
      />
    </Line>
  );
}

/**
 * Proběhlé závody z kalendáře svazu od nejbližšího k dnešku – výběr vyplní název, datum a místo.
 * Závod, který v kalendáři není (zahraniční, starší), jde napsat do hledání a použít.
 */
function PastEvents({ onPick, onCustom }: { onPick: (e: FeedItem) => void; onCustom: (name: string) => void }) {
  const { t, locale, colors } = useSettings();
  const feed = useFeed('calendar');
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const today = todayISO();
    return feed.items
      .filter((e) => e.date && e.date <= today && !isNonCompetition(e.title) && matchesSearch(`${e.title} ${e.place ?? ''}`, q))
      .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
  }, [feed.items, q]);
  const custom = q.trim().slice(0, 120);
  return (
    <View style={{ flex: 1, paddingHorizontal: 16, gap: 8 }}>
      <SearchBar value={q} onChangeText={setQ} placeholder={t('meet.searchPh')} />
      <FlatList
        data={list}
        keyExtractor={(e) => e.id}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          custom ? <ListItem title={t('meet.useOwn', { name: custom })} onPress={() => onCustom(custom)} /> : undefined
        }
        ListEmptyComponent={
          feed.loading ? (
            <Loading like="line" inset={false} />
          ) : custom ? undefined : (
            <Empty icon="calendar-outline" text={t('meet.noPast')} />
          )
        }
        renderItem={({ item }) => (
          <View style={{ borderBottomWidth: 0.5, borderBottomColor: colors.border }}>
            <ListItem
              title={item.title}
              subtitle={[formatDate(item.date, locale), shortPlace(item.place)].filter(Boolean).join(', ')}
              onPress={() => onPick(item)}
            />
          </View>
        )}
      />
    </View>
  );
}

// aktivní řádek ukazuje modrá linka, ne obrys prohlížeče
const NO_OUTLINE = { outlineStyle: 'none' } as unknown as TextStyle;

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', minHeight: 52, borderBottomWidth: 1 },
  label: { width: 104 },
  // 16 px, aby Safari na iPhonu při psaní stránku nepřiblížilo
  input: { fontSize: 16, fontFamily: FONTS.bold, height: 50, padding: 0 },
  value: { fontSize: 16, fontFamily: FONTS.bold },
  total: { fontSize: 22, fontFamily: FONTS.black, fontVariant: ['tabular-nums'] },
  club: { paddingVertical: 16 },
  medal: { alignItems: 'center', gap: 4 },
  mark: { width: 18, height: 2, borderRadius: 1 },
});
