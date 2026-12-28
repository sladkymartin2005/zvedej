import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import * as WebBrowser from 'expo-web-browser';
import { isSafeWebUrl } from '../../lib/safePath';
import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { useToday } from '../../hooks/useToday';
import { SNAPSHOT_AT } from '../../data/feedSnapshot';
import { useFeed, useResults } from '../../hooks/useFeed';
import { useGoing, useGoingRefresh } from '../../hooks/useGoing';
import { formatDate } from '../../lib/date';
import { isNonCompetition, resultTitle } from '../../lib/rss';
import type { EventCategory, FeedItem, ResultItem } from '../../lib/types';
import { FLAG, radius, rounded } from '../../lib/theme';
import { useSettings } from '../../providers/SettingsProvider';
import { Banner, Button, Card, Empty, GridCell, Loading, PressScale, Row, Segmented, T, useCardGrid } from '../ui';
import { HitArea } from '../HitArea';
import { Sections, usePager } from '../Sections';

const open = (url: string) => {
  if (isSafeWebUrl(url)) void WebBrowser.openBrowserAsync(url).catch(() => {});
};

function useCategoryStyle() {
  const { colors, t } = useSettings();
  return (c: EventCategory | undefined) => {
    const cat = c ?? 'other';
    // štítek je jemný (světlý podklad a barevný text), sytá barva zůstává jen na čtverci s datem
    const soft =
      cat === 'mcr'
        ? { bg: colors.accentSoft, fg: colors.accentText }
        : cat === 'liga'
          ? { bg: colors.primarySoft, fg: colors.support }
          : { bg: colors.surfaceAlt, fg: colors.textMuted };
    return { color: colors[cat], soft, label: t(`csv.cat.${cat}` as const) };
  };
}

function SnapshotBanner() {
  const { t, locale } = useSettings();
  return <Banner icon="information-circle-outline" text={t('csv.snapshot', { date: formatDate(SNAPSHOT_AT, locale) })} />;
}

const TABS = ['upcoming', 'past'] as const;
type Tab = (typeof TABS)[number];

/** Kalendář závodů: nadcházející (od nejbližšího) a pod nimi proběhlé (od nejnovějšího). */
export function CalendarSections() {
  const { t, colors, locale } = useSettings();
  const feed = useFeed('calendar');
  useGoingRefresh(feed);
  const grid = useCardGrid(12);
  const today = useToday();
  const [tab, setTab] = useState<Tab>('upcoming');
  const pager = usePager(0);
  const { upcoming, past } = useMemo(() => {
    const end = (i: FeedItem) => i.endDate ?? i.date ?? '';
    return {
      upcoming: feed.items.filter((i) => end(i) >= today).sort((a, b) => (a.date ?? '').localeCompare(b.date ?? '')),
      past: feed.items.filter((i) => end(i) < today).sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '')),
    };
  }, [feed.items, today]);

  return (
    <View style={{ flex: 1 }}>
      <Segmented
        style={{ marginHorizontal: 16, marginTop: 12 }}
        pager={pager}
        value={tab}
        onChange={setTab}
        options={[
          { key: 'upcoming', label: `${t('csv.upcoming')} (${upcoming.length})` },
          { key: 'past', label: `${t('csv.past')} (${past.length})` },
        ]}
      />
      <Sections pager={pager} keys={TABS} value={tab} onChange={setTab}>
        {(k) => (
          <FlatList
            {...grid.list}
            key={grid.list.key}
            data={k === 'upcoming' ? upcoming : past}
            keyExtractor={(i) => i.id}
            contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
            refreshControl={<RefreshControl refreshing={feed.refreshing} onRefresh={feed.refresh} tintColor={colors.primary} />}
            ListHeaderComponent={
              feed.stale && !feed.loading ? (
                <View style={{ marginBottom: 12 }}>
                  <SnapshotBanner />
                </View>
              ) : undefined
            }
            ListEmptyComponent={
              feed.loading ? (
                <Loading like="event" inset={false} />
              ) : (
                <Empty
                  icon="calendar-outline"
                  text={t(k === 'upcoming' && !feed.stale ? 'csv.noUpcoming' : 'csv.empty')}
                  action={
                    k === 'upcoming' && past.length ? (
                      <Button small kind="secondary" title={t('csv.showPast')} onPress={() => setTab('past')} />
                    ) : undefined
                  }
                />
              )
            }
            ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
            renderItem={({ item }) => (
              <GridCell>
                <EventCard item={item} locale={locale} past={k === 'past'} />
              </GridCell>
            )}
            ListFooterComponent={
              (k === 'upcoming' ? upcoming : past).length ? (
                <T v="caption" muted style={{ textAlign: 'center', marginTop: 16 }}>
                  {t('csv.source')}
                </T>
              ) : undefined
            }
          />
        )}
      </Sections>
    </View>
  );
}

/** Výsledkové listiny lig a mistrovství (odkazy na web svazu). */
export function ResultsList() {
  const { t, colors, locale } = useSettings();
  const results = useResults();
  const grid = useCardGrid(12);
  return (
    <FlatList
      {...grid.list}
      key={grid.list.key}
      data={results.items}
      keyExtractor={(i) => i.id}
      contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}
      refreshControl={<RefreshControl refreshing={results.refreshing} onRefresh={results.refresh} tintColor={colors.primary} />}
      ListHeaderComponent={
        <View style={{ gap: 12 }}>
          <T v="small" muted>
            {t('csv.resultsHint')}
          </T>
          {results.stale && !results.loading && <SnapshotBanner />}
        </View>
      }
      ListEmptyComponent={
        results.loading ? <Loading like="result" inset={false} /> : <Empty icon="trophy-outline" text={t('csv.empty')} />
      }
      renderItem={({ item }) => (
        <GridCell>
          <ResultCard item={item} locale={locale} />
        </GridCell>
      )}
    />
  );
}

export function EventCard({ item, locale, past }: { item: FeedItem; locale: string; past: boolean }) {
  const { colors, t } = useSettings();
  const catStyle = useCategoryStyle()(item.category);
  const canGo = !past && !!item.date && !isNonCompetition(item.title);
  const d = item.date ? new Date(`${item.date}T12:00:00`) : null;
  const month = d ? new Intl.DateTimeFormat(locale, { month: 'short' }).format(d).replace('.', '') : '';
  return (
    <Card style={{ flexDirection: 'row', gap: 12, alignItems: 'center', opacity: past ? 0.92 : 1 }}>
      <PressScale
        onPress={() => open(item.link)}
        scaleTo={0.98}
        style={{ flex: 1, flexDirection: 'row', gap: 16, alignItems: 'center' }}
      >
        <View style={[styles.dateBox, { backgroundColor: catStyle.color }]}>
          <T v="h2" color={FLAG.white} style={{ lineHeight: 26 }}>
            {d ? d.getDate() : '?'}
          </T>
          <T v="caption" color="rgba(255,255,255,0.92)" style={{ fontWeight: '700', textTransform: 'uppercase' }}>
            {month}
          </T>
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <T v="h3" numberOfLines={3}>
            {item.title}
          </T>
          {item.endDate && item.endDate !== item.date && (
            <T v="small" muted>
              {formatDate(item.date, locale)} – {formatDate(item.endDate, locale)}
            </T>
          )}
          {item.place && (
            <Row gap={4}>
              <Ionicons name="location-outline" size={14} color={colors.textMuted} />
              <T v="small" muted numberOfLines={1} style={{ flex: 1 }}>
                {item.place}
              </T>
            </Row>
          )}
          <Row gap={8}>
            <View style={[styles.tag, { backgroundColor: catStyle.soft.bg }]}>
              <T v="caption" color={catStyle.soft.fg} style={{ fontWeight: '700' }}>
                {catStyle.label}
              </T>
            </View>
            {!!item.attachments?.length && (
              <Row gap={4}>
                <Ionicons name="document-attach-outline" size={14} color={colors.primaryText} />
                <T v="caption" color={colors.primaryText}>
                  {t('csv.attachments')}: {item.attachments.length}
                </T>
              </Row>
            )}
          </Row>
        </View>
      </PressScale>
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} aria-hidden />
      {canGo && <GoingMark item={item} />}
    </Card>
  );
}

/** Malé přesýpací hodiny (odpočet a upozornění na závod) v pravém dolním rohu karty; leží vedle odkazu na závod, ne v něm. */
function GoingMark({ item }: { item: FeedItem }) {
  const { t, colors, tap } = useSettings();
  const going = useGoing();
  const on = going.isGoing(item.id);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t('going.mark')}: ${item.title}`}
      aria-pressed={on}
      hitSlop={14}
      onPress={() => {
        tap();
        going.toggle(item);
      }}
      style={styles.going}
    >
      <HitArea slop={14} />
      <Ionicons name={on ? 'hourglass' : 'hourglass-outline'} size={18} color={on ? colors.primaryText : colors.textMuted} />
    </Pressable>
  );
}

export function ResultCard({ item, locale }: { item: ResultItem; locale: string }) {
  const { colors, t } = useSettings();
  const lower = item.title.toLowerCase();
  const cat: EventCategory = lower.includes('mčr') ? 'mcr' : 'liga';
  const color = colors[cat];
  return (
    <Card onPress={() => open(item.link)} style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}>
      <View style={[styles.dateBox, { backgroundColor: color }]}>
        <Ionicons name="trophy" size={26} color={FLAG.white} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <T v="h3" numberOfLines={2}>
          {resultTitle(item, new Date().getFullYear())}
        </T>
        {item.updated ? (
          <T v="small" muted>
            {t('csv.updated', { date: formatDate(item.updated, locale) })}
          </T>
        ) : null}
      </View>
      <Ionicons name="open-outline" size={18} color={colors.textMuted} />
    </Card>
  );
}

export function NewsList() {
  const { t, colors, locale } = useSettings();
  const feed = useFeed('news');
  const grid = useCardGrid(12);
  return (
    <View style={{ flex: 1 }}>
      <FlatList
        {...grid.list}
        key={grid.list.key}
        data={feed.items}
        keyExtractor={(i) => i.id}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={feed.refreshing} onRefresh={feed.refresh} tintColor={colors.primary} />}
        ListHeaderComponent={feed.stale && !feed.loading ? <SnapshotBanner /> : undefined}
        ListEmptyComponent={
          feed.loading ? <Loading like="news" inset={false} /> : <Empty icon="newspaper-outline" text={t('csv.empty')} />
        }
        ListFooterComponent={
          feed.items.length > 0 ? (
            <T v="caption" muted style={{ textAlign: 'center', marginTop: 8 }}>
              {t('csv.source')}
            </T>
          ) : undefined
        }
        renderItem={({ item }) => (
          <GridCell>
            <Card onPress={() => open(item.link)} style={{ padding: 0, overflow: 'hidden', gap: 0, flexGrow: 1 }}>
              {isSafeWebUrl(item.image) && (
                <Image
                  source={{ uri: item.image }}
                  style={{ width: '100%', height: 170, backgroundColor: colors.surfaceAlt }}
                  contentFit="cover"
                  transition={200}
                />
              )}
              <View style={{ padding: 16, gap: 8 }}>
                <T v="caption" color={colors.primaryText} style={{ fontWeight: '700' }}>
                  {formatDate(item.date, locale, { day: 'numeric', month: 'long', year: 'numeric' })}
                </T>
                <T v="h3">{item.title}</T>
                {item.excerpt && (
                  <T v="small" muted numberOfLines={4}>
                    {tidyExcerpt(item.excerpt)}
                  </T>
                )}
                <Row gap={4}>
                  <T v="small" color={colors.primaryText} style={{ fontWeight: '700' }}>
                    {t('csv.readMore')}
                  </T>
                  <Ionicons name="arrow-forward" size={14} color={colors.primaryText} />
                </Row>
              </View>
            </Card>
          </GridCell>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  going: { position: 'absolute', right: 16, bottom: 14 },
  dateBox: { width: 56, height: 60, ...rounded(radius.md), alignItems: 'center', justifyContent: 'center' },
  tag: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.pill },
});

/** Úryvek z webu svazu: bez mezer na začátku a konci řádků a bez prázdných řádků. */
function tidyExcerpt(text: string) {
  return text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .join('\n');
}
