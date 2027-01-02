import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useLayoutEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';
import { usePinch } from '../hooks/usePinch';
import { formatDate } from '../lib/date';
import {
  chartLabels,
  chartValue,
  formatMetric,
  LIFT_LABEL,
  MEET_METRICS,
  meetSinclair,
  meetTotal,
  meetValue,
  sortMeets,
  type MeetMetric,
} from '../lib/meets';
import { BLUE, BRAND, FONTS, darkPalette, lightPalette } from '../lib/theme';
import type { Gender, Meet } from '../lib/types';
import { useSettings } from '../providers/SettingsProvider';
import { Crossfade } from './Crossfade';
import { Reveal } from './Reveal';
import { T } from './ui';
import { pressed } from '../lib/a11y';

/** nejmenší výška pruhu jedné křivky; graf jinak vyplní zbytek obrazovky */
const LANE_H = 92;
/** výchozí nejmenší vzdálenost závodů, aby se čísla a data vešla; víc závodů se posouvá do strany */
const STEP = 60;
/** kolikrát jde graf proti výchozímu rozestupu přiblížit; oddálit jde, dokud nejsou vidět všechny závody */
const ZOOM = 4;
const EDGE = 36;
/** místo nad křivkou na název pruhu a na číslo u nejvyššího bodu */
const TOP = 48;
const BOTTOM = 10;

/** Nejmenší rozsah pruhu, aby rozdíl pár desetin nevypadal jako skok. */
const MIN_SPAN: Record<MeetMetric, number> = { snatch: 10, cleanJerk: 10, total: 10, sinclair: 10, weight: 2 };

/** Barvy křivek, světlý a tmavý režim zvlášť: nadhoz červeně, Sinclair stejně jako v seznamu závodů. */
const LINE: Record<'light' | 'dark', Record<MeetMetric, string>> = {
  light: { snatch: '#1FA39A', cleanJerk: BRAND, total: BLUE[500], sinclair: lightPalette.sinclair, weight: '#A65BD0' },
  dark: { snatch: '#23B0A0', cleanJerk: darkPalette.danger, total: '#3F86E0', sinclair: darkPalette.sinclair, weight: '#E58BD0' },
};

/**
 * Vývoj ze všech závodů v jednom grafu. Každá zaškrtnutá hodnota má vlastní pruh a měřítko a u každého závodu je číslo:
 * na společné ose by změna hmotnosti o kilo vedle trojciferného dvojboje nebyla vidět.
 * Dvěma prsty se mění rozestup závodů, čísla zůstávají stejně velká.
 */
export function MeetChart({ meets, gender, own }: { meets: Meet[]; gender: Gender | null; own: boolean }) {
  const { t, settings, colors, isDark, locale, tap } = useSettings();
  const [shown, setShown] = useState<MeetMetric[]>(MEET_METRICS);
  const [sel, setSel] = useState<string | null>(null);
  const [{ w, h }, setSize] = useState({ w: 0, h: 0 });
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  // rozestup po přiblížení a posun, při kterém zůstane pod prsty stejné místo grafu
  const [zoom, setZoom] = useState<{ step: number; left: number } | null>(null);
  const at = useRef(0);
  const pinch = useRef({ step: 0, u: 0 });
  // kam se graf teprve překreslí: další událost může přijít dřív a musí na to navázat
  const pending = useRef<{ step: number; left: number } | null>(null);
  const line = LINE[isDark ? 'dark' : 'light'];
  // přítel, který hmotnost neukazuje: křivky Sinclairu a hmotnosti by byly vždy prázdné
  const metrics = own ? MEET_METRICS : MEET_METRICS.filter((k) => meets.some((m) => meetValue(m, k, gender)));
  const list = sortMeets(meets).reverse();
  const cur = list.find((m) => m.id === sel) ?? list[list.length - 1];

  const fit = Math.max(1, (w - EDGE * 2) / Math.max(1, list.length - 1));
  const base = Math.max(fit, STEP);
  const step = Math.min(base * ZOOM, Math.max(fit, zoom?.step ?? base));
  const { ref, panHandlers } = usePinch({
    start: (x) => {
      const node = Platform.OS === 'web' ? (scroll.current?.getScrollableNode() as HTMLElement | undefined) : undefined;
      const now = pending.current ?? { step, left: node ? node.scrollLeft : at.current };
      pinch.current = { step: now.step, u: (now.left + x - EDGE) / now.step };
    },
    move: (scale, x) => {
      const next = Math.min(base * ZOOM, Math.max(fit, pinch.current.step * scale));
      const left = Math.min(EDGE * 2 + next * (list.length - 1) - w, Math.max(0, EDGE + pinch.current.u * next - x));
      pending.current = { step: next, left };
      setZoom({ step: next, left });
    },
  });
  useLayoutEffect(() => {
    if (zoom) scroll.current?.scrollTo({ x: zoom.left, animated: false });
    pending.current = null;
  }, [zoom]);

  if (list.length < 2) return <T muted>{t('meet.chartFew')}</T>;

  const lanes = metrics.filter((k) => shown.includes(k));
  const inner = Math.max(w, EDGE * 2 + step * (list.length - 1));
  // stejné rozestupy: závody z jednoho víkendu by se jinak překryly, datum je pod každým
  const xs = list.map((_, i) => EDGE + (i / (list.length - 1)) * (inner - EDGE * 2));
  const labels = chartLabels(list.length, step, list.indexOf(cur));
  const noWeight = own && shown.includes('sinclair') && list.some((m) => meetTotal(m) && !meetSinclair(m, gender));

  return (
    <View style={{ flex: 1, gap: 12 }}>
      <View style={{ minHeight: 44 }}>
        <T numberOfLines={1} style={{ fontFamily: FONTS.bold }}>
          {cur.name || cur.place}
        </T>
        <T v="small" muted>
          {formatDate(cur.date, locale)}
        </T>
      </View>
      <View
        ref={ref}
        {...panHandlers}
        style={[styles.chart, NO_BROWSER_ZOOM, { minHeight: LANE_H * Math.max(1, lanes.length) + DATES_H }]}
        onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height - DATES_H })}
      >
        {w > 0 ? (
          <ScrollView
            ref={scroll}
            horizontal
            showsHorizontalScrollIndicator={false}
            // nejnovější závody jsou vpravo a mají být vidět první
            onContentSizeChange={() => {
              if (!zoom) scroll.current?.scrollToEnd({ animated: false });
            }}
            onScroll={(e) => {
              at.current = e.nativeEvent.contentOffset.x;
            }}
            scrollEventThrottle={16}
            style={StyleSheet.absoluteFill}
            contentContainerStyle={{ width: inner }}
          >
            <Crossfade id={lanes.join()} style={{ width: inner, height: h }} pointerEvents="none">
              {(ids, first) => (
                <Plot
                  first={first}
                  metrics={ids ? (ids.split(',') as MeetMetric[]) : []}
                  list={list}
                  cur={cur}
                  gender={gender}
                  xs={xs}
                  labels={labels}
                  w={inner}
                  h={h}
                  line={line}
                />
              )}
            </Crossfade>
            {list.map((m, i) =>
              labels[i] ? (
                <View key={m.id} pointerEvents="none" style={[styles.date, { left: xs[i] - STEP / 2, top: h }]}>
                  <T v="caption" tabular muted={m !== cur}>
                    {formatDate(m.date, locale, { day: 'numeric', month: 'numeric' })}
                  </T>
                  <T v="caption" tabular muted={m !== cur}>
                    {m.date.slice(0, 4)}
                  </T>
                </View>
              ) : null,
            )}
            {/* dotyková plocha každého závodu sahá do půlky cesty k sousedům */}
            {list.map((m, i) => {
              const left = i ? (xs[i - 1] + xs[i]) / 2 : 0;
              const right = i < list.length - 1 ? (xs[i] + xs[i + 1]) / 2 : inner;
              return (
                <Pressable
                  key={m.id}
                  accessibilityRole="button"
                  {...pressed(m === cur)}
                  accessibilityLabel={[
                    `${formatDate(m.date, locale)} ${m.name || m.place}`,
                    ...lanes.map((k) => `${t(LIFT_LABEL[k])} ${formatMetric(meetValue(m, k, gender), k, settings.unit)}`),
                  ].join(', ')}
                  onPress={() => setSel(m.id)}
                  style={{ position: 'absolute', top: 0, bottom: 0, left, width: right - left }}
                />
              );
            })}
          </ScrollView>
        ) : null}
        {/* názvy pruhů stojí na místě, i když se graf posouvá */}
        {w > 0
          ? lanes.map((k, i) => (
              <T
                key={k}
                aria-hidden
                v="small"
                color={line[k]}
                style={[styles.name, { top: (h / lanes.length) * i + 2, backgroundColor: colors.bg }]}
              >
                {t(LIFT_LABEL[k])}
              </T>
            ))
          : null}
      </View>
      <View style={{ flexDirection: 'row' }}>
        {metrics.map((k) => {
          const on = shown.includes(k);
          return (
            <Pressable
              key={k}
              accessibilityRole="checkbox"
              aria-checked={on}
              accessibilityLabel={t(LIFT_LABEL[k])}
              onPress={() => {
                tap();
                setShown(on ? shown.filter((x) => x !== k) : [...shown, k]);
              }}
              style={styles.check}
            >
              <Ionicons name={on ? 'checkbox' : 'square-outline'} size={24} color={on ? line[k] : colors.textMuted} />
              <T v="small" muted>
                {t(LIFT_LABEL[k])}
              </T>
            </Pressable>
          );
        })}
      </View>
      {noWeight ? (
        <T v="caption" muted>
          {t(gender ? 'meet.chartNoSinclair' : 'meet.genderHint')}
        </T>
      ) : null}
    </View>
  );
}

/** Pruhy zaškrtnutých hodnot pod sebou, každý s vlastním měřítkem. */
function Plot({
  first,
  metrics,
  list,
  cur,
  gender,
  xs,
  labels,
  w,
  h,
  line,
}: {
  first: boolean;
  metrics: MeetMetric[];
  list: Meet[];
  cur: Meet;
  gender: Gender | null;
  xs: number[];
  labels: boolean[];
  w: number;
  h: number;
  line: Record<MeetMetric, string>;
}) {
  const { settings, colors } = useSettings();
  const lane = h / Math.max(1, metrics.length);
  const curves = metrics.map((k, i) => {
    const pts = list.flatMap((m, j) => {
      const v = meetValue(m, k, gender);
      return v ? [{ id: m.id, x: xs[j], v, label: labels[j] }] : [];
    });
    const lo = Math.min(...pts.map((p) => p.v));
    const hi = Math.max(...pts.map((p) => p.v));
    const span = Math.max(hi - lo, MIN_SPAN[k]);
    const from = (lo + hi - span) / 2;
    const y = (v: number) => lane * i + TOP + (1 - (v - from) / span) * (lane - TOP - BOTTOM);
    return { k, pts: pts.map((p) => ({ ...p, y: y(p.v) })) };
  });
  const curX = xs[list.indexOf(cur)];
  return (
    <>
      <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
        {curves.map(({ k }, i) => (
          <Line key={k} x1={0} x2={w} y1={lane * i} y2={lane * i} stroke={colors.border} strokeWidth={StyleSheet.hairlineWidth} />
        ))}
        {curves.length ? <Line x1={curX} x2={curX} y1={0} y2={h} stroke={colors.border} strokeWidth={1} /> : null}
      </Svg>
      <Reveal width={w} animate={first}>
        <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
          {curves.map(({ k, pts }) => (
            <React.Fragment key={k}>
              <Polyline
                points={pts.map((p) => `${p.x},${p.y}`).join(' ')}
                fill="none"
                stroke={line[k]}
                strokeWidth={2}
                strokeLinejoin="round"
              />
              {pts.map((p) => (
                <Circle
                  key={p.id}
                  cx={p.x}
                  cy={p.y}
                  r={p.id === cur.id ? 6 : 4}
                  fill={line[k]}
                  stroke={colors.bg}
                  strokeWidth={p.id === cur.id ? 2 : 1}
                />
              ))}
            </React.Fragment>
          ))}
        </Svg>
        {curves.map(({ k, pts }) =>
          pts
            .filter((p) => p.label)
            .map((p) => (
              <View key={`${k}${p.id}`} style={[styles.value, { left: p.x - STEP / 2, top: p.y - 25 }]}>
                <T
                  v="small"
                  tabular
                  color={line[k]}
                  // podklad, aby vybraným číslem neprocházela svislá čára
                  style={p.id === cur.id ? { fontFamily: FONTS.bold, backgroundColor: colors.bg } : { fontFamily: FONTS.regular }}
                >
                  {chartValue(p.v, k, settings.unit)}
                </T>
              </View>
            )),
        )}
      </Reveal>
    </>
  );
}

const DATES_H = 36;
/** přibližuje se jen graf, ne celá stránka */
const NO_BROWSER_ZOOM = (Platform.OS === 'web' ? { touchAction: 'pan-x pan-y' } : {}) as ViewStyle;

const styles = StyleSheet.create({
  value: { position: 'absolute', width: STEP, alignItems: 'center' },
  date: { position: 'absolute', width: STEP, alignItems: 'center', paddingTop: 2 },
  name: { position: 'absolute', left: 4, paddingRight: 6, fontFamily: FONTS.bold },
  // o kousek přes okraj textu, ať má graf co nejvíc místa
  chart: { flex: 1, marginHorizontal: -12 },
  check: { flex: 1, alignItems: 'center', gap: 2 },
});
