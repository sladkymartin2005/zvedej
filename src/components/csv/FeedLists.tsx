import Ionicons from '@expo/vector-icons/Ionicons';
import * as WebBrowser from 'expo-web-browser';
import { isSafeWebUrl } from '../../lib/safePath';
import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useToday } from '../../hooks/useToday';
import { SNAPSHOT_AT } from '../../data/feedSnapshot';
import { useFeed, useResults } from '../../hooks/useFeed';
import { useGoing, useGoingRefresh } from '../../hooks/useGoing';
import { formatDate } from '../../lib/date';
import { categorize, groupResults, isNonCompetition, resultTitle } from '../../lib/rss';
import type { EventCategory, FeedItem } from '../../lib/types';
import { FLAG, FONTS, radius, rounded } from '../../lib/theme';
import { useSettings } from '../../providers/SettingsProvider';
import {
  Banner,
  Button,
  Card,
  Empty,
  GridCell,
  ListGroup,
  ListItem,
  Loading,
  PressScale,
  Row,
  Segmented,
  T,
  useCardGrid,
} from '../ui';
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

/** Výsledkové listiny závodů (odkazy na web svazu) v krátkých seznamech podle skupin. */
export function ResultsList() {
  const { t, colors, locale } = useSettings();
  const results = useResults();
  const year = new Date().getFullYear();
  return (
    <ScrollView
      contentContainerStyle={{ padding: 16, gap: 20, paddingBottom: 32 }}
      refreshControl={<RefreshControl refreshing={results.refreshing} onRefresh={results.refresh} tintColor={colors.primary} />}
    >
      {results.stale && !results.loading && <SnapshotBanner />}
      {results.items.length === 0 ? (
        results.loading ? (
          <Loading like="group" rows={6} inset={false} />
        ) : (
          <Empty icon="trophy-outline" text={t('csv.empty')} />
        )
      ) : (
        groupResults(results.items).map((g) => (
          <ListGroup key={g.key} title={g.key === 'mcr' ? undefined : t(`csv.group.${g.key}`)}>
            {g.items.map((r) => (
              <ListItem
                key={r.id}
                left={
                  // mistrovství červeně, ostatní modře
                  <View style={[styles.tile, { backgroundColor: g.key === 'mcr' ? colors.mcr : colors.liga }]}>
                    <Ionicons name="trophy" size={18} color={FLAG.white} />
                  </View>
                }
                title={resultTitle(r, year).replace(/^MČR(?=$| \d)/, 'Mistrovství ČR')}
                value={r.updated ? formatDate(r.updated, locale, { day: 'numeric', month: 'numeric' }) : undefined}
                onPress={() => open(r.link)}
              />
            ))}
          </ListGroup>
        ))
      )}
      {results.items.length > 0 && (
        <T v="caption" muted style={{ textAlign: 'center' }}>
          {t('csv.source')}
        </T>
      )}
    </ScrollView>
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
          <T v="caption" color="rgba(255,255,255,0.92)" style={{ fontFamily: FONTS.bold, textTransform: 'uppercase' }}>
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
              <T v="caption" color={catStyle.soft.fg} style={{ fontFamily: FONTS.bold }}>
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

/** Novinky ze svazu: datum a nadpis, článek se otevře na webu svazu. */
export function NewsList() {
  const { t, colors, locale } = useSettings();
  const feed = useFeed('news');
  const year = String(new Date().getFullYear());
  return (
    <ScrollView
      contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 32 }}
      refreshControl={<RefreshControl refreshing={feed.refreshing} onRefresh={feed.refresh} tintColor={colors.primary} />}
    >
      {feed.stale && !feed.loading && <SnapshotBanner />}
      {feed.items.length === 0 ? (
        feed.loading ? (
          <Loading like="group" rows={7} inset={false} />
        ) : (
          <Empty icon="newspaper-outline" text={t('csv.empty')} />
        )
      ) : (
        <>
          <ListGroup>
            {feed.items.map((n) => (
              <ListItem
                key={n.id}
                left={
                  n.date ? (
                    <View
                      style={[styles.tile, { backgroundColor: categorize(n.title) === 'mcr' ? colors.mcr : colors.liga }]}
                      accessibilityLabel={formatDate(n.date, locale, { day: 'numeric', month: 'long', year: 'numeric' })}
                    >
                      <T color={FLAG.white} style={{ fontFamily: FONTS.bold, fontSize: 16, lineHeight: 18 }}>
                        {formatDate(n.date, locale, { day: 'numeric' }).replace('.', '')}
                      </T>
                      <T color={FLAG.white} style={{ fontFamily: FONTS.bold, fontSize: 11, lineHeight: 13 }}>
                        {formatDate(n.date, locale, { month: 'short' }).replace('.', '')}
                      </T>
                    </View>
                  ) : undefined
                }
                title={n.title}
                subtitle={n.date && !n.date.startsWith(year) ? n.date.slice(0, 4) : undefined}
                wrap
                onPress={() => open(n.link)}
              />
            ))}
          </ListGroup>
          <T v="caption" muted style={{ textAlign: 'center' }}>
            {t('csv.source')}
          </T>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  going: { position: 'absolute', right: 16, bottom: 14 },
  dateBox: { width: 56, height: 60, ...rounded(radius.md), alignItems: 'center', justifyContent: 'center' },
  tile: { width: 40, height: 40, ...rounded(radius.sm), alignItems: 'center', justifyContent: 'center' },
  tag: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.pill },
});
