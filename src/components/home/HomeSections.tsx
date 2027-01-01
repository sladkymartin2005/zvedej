import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { isSafeWebUrl } from '../../lib/safePath';
import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { useToday } from '../../hooks/useToday';
import { useFeed } from '../../hooks/useFeed';
import { useGoingRefresh } from '../../hooks/useGoing';
import { FLAG, FONTS, radius, rounded, type Palette } from '../../lib/theme';
import { useColumns, useIsDesktop } from '../../lib/layout';
import { shortPlace } from '../../lib/place';
import type { FeedItem } from '../../lib/types';
import { useSettings } from '../../providers/SettingsProvider';
import { PressScale, Skeleton, SkeletonGroup, T, type IconName } from '../ui';
import { HitArea } from '../HitArea';
import { CountdownLine } from './CountdownLine';

const open = (url: string) => {
  if (isSafeWebUrl(url)) void WebBrowser.openBrowserAsync(url).catch(() => {});
};

/** okraj stránky, stejný jako u vyhledávání */
const EDGE = 16;
/** nejmenší šířka karty závodu, od které se jich vedle sebe vejde víc než dvě */
const COMP_MIN = 160;

/**
 * Šířka karty závodu na telefonu: celé karty vyplní přesně šířku vyhledávání (na mobilu dvě).
 * Mezera je stejná jako okraj stránky, takže další karta začíná až za okrajem displeje a žádná nekouká useknutá.
 */
function useCompWidth(count?: number) {
  const { width } = useWindowDimensions();
  const fit = Math.max(2, Math.floor((width - EDGE) / (COMP_MIN + EDGE)));
  const shown = count ? Math.min(fit, count) : fit;
  return (width - EDGE) / shown - EDGE;
}

function SectionTitle({ title, link, onLink, first }: { title: string; link?: string; onLink?: () => void; first?: boolean }) {
  const { colors } = useSettings();
  return (
    <View style={[styles.secTitle, first && { marginTop: 0 }]}>
      <T v="h2">{title}</T>
      {link ? (
        <Pressable onPress={onLink} hitSlop={12} accessibilityRole="link">
          <HitArea slop={12} />
          <Text style={{ color: colors.primaryText, fontFamily: FONTS.bold, fontSize: 15 }}>{link}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Závody: nejbližší jako karty do strany, mistrovství ČR zvýrazněné červeně. */
export function CompetitionsSection() {
  const { t, colors, locale } = useSettings();
  const desktop = useIsDesktop();
  const feed = useFeed('calendar');
  useGoingRefresh(feed);
  const today = useToday();
  const upcoming = useMemo(
    () =>
      feed.items.filter((i) => (i.endDate ?? i.date ?? '') >= today).sort((a, b) => (a.date ?? '').localeCompare(b.date ?? '')),
    [feed.items, today],
  );
  // mistrovství ČR zůstává v řadě podle data, jen je zvýrazněné; když je dál, přidá se na konec
  const cards = useMemo(() => {
    const first = upcoming.slice(0, 6);
    const mcr = upcoming.find((i) => i.category === 'mcr');
    return mcr && !first.includes(mcr) ? [...first, mcr] : first;
  }, [upcoming]);
  const cardWidth = useCompWidth(cards.length);

  return (
    <View>
      <SectionTitle title={t('home.comps')} link={t('home.calendarLink')} onLink={() => router.push('/calendar')} />
      <CountdownLine today={today} />
      {feed.loading ? (
        <SkeletonGroup>
          {/* stejná výška, šířka a mezery jako hotové karty */}
          <View style={{ flexDirection: 'row', gap: EDGE, paddingTop: 2, paddingBottom: 16, overflow: 'hidden' }}>
            <Skeleton width={desktop ? COMP_MIN : cardWidth} height={157} r={radius.lg} style={{ flexShrink: 0 }} />
            <Skeleton width={desktop ? COMP_MIN : cardWidth} height={157} r={radius.lg} style={{ flexShrink: 0 }} />
            {desktop && <Skeleton width={COMP_MIN} height={157} r={radius.lg} style={{ flexShrink: 0 }} />}
          </View>
        </SkeletonGroup>
      ) : upcoming.length === 0 ? (
        <T muted>{t('home.noComps')}</T>
      ) : desktop ? (
        // myší se do strany posouvá špatně: na počítači jsou karty v mřížce a všechny hned vidět
        <View style={styles.compGrid}>
          {cards.slice(0, 6).map((c) => (
            <CompCard key={c.id} item={c} today={today} locale={locale} colors={colors} style={styles.compCell} />
          ))}
        </View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          // při posouvání karty jedou až k okraji displeje, v klidu jsou zarovnané s vyhledáváním
          style={{ marginHorizontal: -EDGE, marginBottom: -16 }}
          // spodní odsazení je větší kvůli stínu karet (jinak ho posuvník usekne rovnou hranou)
          contentContainerStyle={{ paddingHorizontal: EDGE, paddingTop: 2, paddingBottom: 32, gap: EDGE }}
          decelerationRate="fast"
          snapToInterval={cardWidth + EDGE}
          snapToAlignment="start"
        >
          {cards.map((c) => (
            <CompCard key={c.id} item={c} today={today} locale={locale} colors={colors} style={{ width: cardWidth }} />
          ))}
        </ScrollView>
      )}
    </View>
  );
}

function CompCard({
  item,
  today,
  locale,
  colors,
  style,
}: {
  item: FeedItem;
  today: string;
  locale: string;
  colors: Palette;
  style?: ViewStyle;
}) {
  const { t } = useSettings();
  const d = item.date ? new Date(`${item.date}T12:00:00`) : null;
  const live = !!item.date && item.date <= today;
  const meta = d ? new Intl.DateTimeFormat(locale, { month: 'long', weekday: 'long' }).formatToParts(d) : [];
  const month = meta.find((p) => p.type === 'month')?.value ?? '';
  const weekday = meta.find((p) => p.type === 'weekday')?.value ?? '';
  const place = shortPlace(item.place);
  const light = colors.bg === FLAG.white;
  const mcr = item.category === 'mcr';
  return (
    <PressScale
      onPress={() => open(item.link)}
      accessibilityLabel={item.title}
      scaleTo={0.97}
      style={[
        styles.comp,
        style,
        {
          backgroundColor: light ? FLAG.white : colors.surface,
          borderColor: colors.outline,
          boxShadow: light ? '0 1px 2px rgba(11,27,51,0.06), 0 8px 24px rgba(11,27,51,0.08)' : undefined,
        },
      ]}
    >
      {mcr ? <Ribbon label={t('csv.cat.mcr')} /> : null}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingRight: mcr ? 30 : 0 }}>
        <Text style={[styles.day, { color: colors.title }]}>{d ? d.getDate() : '?'}</Text>
        {live ? (
          <View style={[styles.badge, { backgroundColor: colors.accent }]}>
            <View style={styles.dot} />
            <Text style={styles.badgeText}>{t('home.today')}</Text>
          </View>
        ) : null}
      </View>
      <T v="caption" muted numberOfLines={1} style={{ marginTop: 2, fontWeight: '600' }}>
        {mcr && item.endDate && item.endDate !== item.date
          ? `${month} ${d ? d.getDate() : ''}.–${new Date(`${item.endDate}T12:00:00`).getDate()}.`
          : `${month}, ${weekday}`}
      </T>
      <T v="h3" numberOfLines={2} style={{ marginTop: 12, minHeight: 40, fontSize: 15, lineHeight: 20 }}>
        {item.title}
      </T>
      {place ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
          <Ionicons name="location-outline" size={13} color={colors.textMuted} />
          <T v="small" muted numberOfLines={1} style={{ flex: 1 }}>
            {place}
          </T>
        </View>
      ) : null}
    </PressScale>
  );
}

/** Trikolórová šerpa přes pravý horní roh karty mistrovství ČR. */
function Ribbon({ label }: { label: string }) {
  return (
    <View style={styles.ribbonClip} pointerEvents="none" accessibilityLabel={label}>
      <View style={styles.sash}>
        <View style={{ flex: 1, backgroundColor: FLAG.white }} />
        <View style={{ flex: 1, backgroundColor: FLAG.red }} />
        <View style={{ flex: 1, backgroundColor: FLAG.blue }} />
      </View>
    </View>
  );
}

/** Složky se vším ostatním (2 × 2). */
export function FoldersSection() {
  const { t, colors, isDark } = useSettings();
  const columns = useColumns();
  // na telefonu stejná mezera jako mezi kartami závodů, aby dlaždice ležely přesně pod nimi
  const gap = useIsDesktop() ? 12 : EDGE;
  const light = !isDark;
  const items: { icon: IconName; title: string; sub: string; bg: string; fg: string; go: () => void }[] = [
    {
      icon: 'newspaper-outline',
      title: t('csv.news'),
      sub: t('home.newsSub'),
      bg: light ? colors.surfaceAlt : colors.surface,
      fg: colors.support,
      go: () => router.push('/news'),
    },
    {
      icon: 'podium-outline',
      title: t('csv.results'),
      sub: t('home.resultsSub'),
      bg: light ? colors.surfaceAlt : colors.surface,
      fg: colors.support,
      go: () => router.push('/results'),
    },
  ];
  const wides: { icon: IconName; title: string; sub: string; bg: string; fg: string; go: () => void }[] = [
    {
      icon: 'document-text-outline',
      title: t('docs.title'),
      sub: t('docs.sub'),
      bg: colors.surface,
      fg: colors.textMuted,
      go: () => router.push('/documents'),
    },
  ];
  const tileBg = light ? 'rgba(255,255,255,0.75)' : colors.surfaceAlt;
  return (
    <View>
      {/* na počítači je to pravý sloupec, který začíná nahoře vedle karty tréninku */}
      <SectionTitle title={t('home.more')} first={columns} />
      <View style={[styles.grid, { gap }]}>
        {items.map((f) => (
          <PressScale
            key={f.title}
            onPress={f.go}
            accessibilityLabel={f.title}
            scaleTo={0.97}
            style={[styles.folder, { backgroundColor: f.bg }]}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <View style={[styles.folderIcon, { backgroundColor: tileBg }]}>
                <Ionicons name={f.icon} size={21} color={f.fg} />
              </View>
              <Ionicons name="arrow-forward" size={17} color={f.fg} style={{ opacity: 0.6 }} />
            </View>
            <View style={{ marginTop: 16 }}>
              <T v="h3" numberOfLines={1}>
                {f.title}
              </T>
              <T v="caption" muted numberOfLines={2} style={{ marginTop: 2 }}>
                {f.sub}
              </T>
            </View>
          </PressScale>
        ))}
      </View>
      {wides.map((w) => (
        <PressScale
          key={w.title}
          onPress={w.go}
          accessibilityLabel={w.title}
          scaleTo={0.98}
          style={[styles.wide, { backgroundColor: w.bg, marginTop: gap }]}
        >
          <View style={[styles.folderIcon, { backgroundColor: tileBg }]}>
            <Ionicons name={w.icon} size={21} color={w.fg} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <T v="h3" numberOfLines={2}>
              {w.title}
            </T>
            <T v="caption" muted numberOfLines={2} style={{ marginTop: 2 }}>
              {w.sub}
            </T>
          </View>
          <Ionicons name="arrow-forward" size={17} color={w.fg} style={{ opacity: 0.6 }} />
        </PressScale>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  secTitle: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 36, marginBottom: 16 },
  comp: { ...rounded(radius.lg), padding: 16, borderWidth: 1.5 },
  // jen na webu (počítač): tři stejně široké karty v řadě
  compGrid: { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12 } as unknown as ViewStyle,
  compCell: { width: 'auto' },
  day: { fontFamily: FONTS.black, fontSize: 28, lineHeight: 30, letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  dot: { width: 6, height: 6, borderRadius: radius.pill, backgroundColor: FLAG.white },
  badgeText: { color: FLAG.white, fontFamily: FONTS.bold, fontSize: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  folder: { flexBasis: '45%', flexGrow: 1, ...rounded(radius.lg), padding: 16, minHeight: 132 },
  ribbonClip: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, ...rounded(radius.lg), overflow: 'hidden' },
  // 45° šerpa: střed ~22 px od rohu, přesahy ořízne zaoblení karty
  sash: {
    position: 'absolute',
    width: 120,
    height: 24,
    right: -38,
    top: 11,
    borderTopWidth: 1,
    borderColor: 'rgba(11,27,51,0.12)',
    transform: [{ rotate: '45deg' }],
    boxShadow: '0 1px 3px rgba(11,27,51,0.18)',
  },
  wide: { flexDirection: 'row', alignItems: 'center', gap: 12, ...rounded(radius.lg), padding: 16 },
  folderIcon: { width: 42, height: 42, ...rounded(radius.md), alignItems: 'center', justifyContent: 'center' },
});
