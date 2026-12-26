import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';
import { formatDate, parseISODate } from '../lib/date';
import {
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
import { formatNumber, toDisplay } from '../lib/units';
import { useSettings } from '../providers/SettingsProvider';
import { Crossfade } from './Crossfade';
import { Reveal } from './Reveal';
import { T } from './ui';
import { pressed } from '../lib/a11y';

/** nejmenší výška grafu, jinak vyplní zbytek obrazovky */
const MIN_H = 240;
const PAD = 12;
const AXIS = 32;

/** Barvy křivek, světlý a tmavý režim zvlášť: nadhoz červeně, Sinclair stejně jako v seznamu závodů. */
const LINE: Record<'light' | 'dark', Record<MeetMetric, string>> = {
  light: { snatch: '#1FA39A', cleanJerk: BRAND, total: BLUE[500], sinclair: lightPalette.sinclair, weight: '#A65BD0' },
  dark: { snatch: '#23B0A0', cleanJerk: darkPalette.danger, total: '#3F86E0', sinclair: darkPalette.sinclair, weight: '#E58BD0' },
};

/** Kulaté kroky osy, nejvýš pět dílků, mezi kterými leží všechny hodnoty. */
function ticks(lo: number, hi: number) {
  const step = [2, 5, 10, 20, 50, 100, 200].find((s) => Math.ceil(hi / s) - Math.floor(lo / s) <= 5) ?? 500;
  const from = Math.floor(lo / step);
  const to = Math.max(Math.ceil(hi / step), from + 1);
  return Array.from({ length: to - from + 1 }, (_, i) => (from + i) * step);
}

/** Vývoj ze všech závodů v jednom grafu, křivky se zaškrtávají pod ním. */
export function MeetChart({ meets, gender, own }: { meets: Meet[]; gender: Gender | null; own: boolean }) {
  const { t, settings, colors, isDark, locale, tap } = useSettings();
  const [shown, setShown] = useState<MeetMetric[]>(MEET_METRICS);
  const [sel, setSel] = useState<string | null>(null);
  const [{ w, h }, setSize] = useState({ w: 0, h: MIN_H });
  const line = LINE[isDark ? 'dark' : 'light'];
  // přítel, který hmotnost neukazuje: křivky Sinclairu a hmotnosti by byly vždy prázdné
  const metrics = own ? MEET_METRICS : MEET_METRICS.filter((k) => meets.some((m) => meetValue(m, k, gender)));
  const list = sortMeets(meets).reverse();
  const cur = list.find((m) => m.id === sel) ?? list[list.length - 1];

  if (list.length < 2) return <T muted>{t('meet.chartFew')}</T>;

  const times = list.map((m) => parseISODate(m.date).getTime());
  const span = times[times.length - 1] - times[0];
  // závody ze stejného dne se rozloží rovnoměrně
  const xs = times.map((v, i) => AXIS + PAD + (span ? (v - times[0]) / span : i / (list.length - 1)) * (w - AXIS - PAD * 2));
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
      <View style={styles.chart}>
        <View
          style={{ flex: 1, minHeight: MIN_H }}
          onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
        >
          {w > 0 ? (
            <Crossfade id={metrics.filter((k) => shown.includes(k)).join()} style={StyleSheet.absoluteFill} pointerEvents="none">
              {(ids, first) => (
                <Plot
                  first={first}
                  metrics={ids ? (ids.split(',') as MeetMetric[]) : []}
                  list={list}
                  cur={cur}
                  gender={gender}
                  xs={xs}
                  w={w}
                  h={h}
                  line={line}
                />
              )}
            </Crossfade>
          ) : null}
          {/* dotyková plocha každého závodu sahá do půlky cesty k sousedům */}
          {w > 0
            ? list.map((m, i) => {
                const left = i ? (xs[i - 1] + xs[i]) / 2 : 0;
                const right = i < list.length - 1 ? (xs[i] + xs[i + 1]) / 2 : w;
                return (
                  <Pressable
                    key={m.id}
                    accessibilityRole="button"
                    {...pressed(m === cur)}
                    accessibilityLabel={`${formatDate(m.date, locale)} ${m.name || m.place}`}
                    onPress={() => setSel(m.id)}
                    style={{ position: 'absolute', top: 0, bottom: 0, left, width: right - left }}
                  />
                );
              })
            : null}
        </View>
        <View style={styles.dates}>
          {[list[0], list[list.length - 1]].map((m) => (
            <T key={m.id} v="caption" muted>
              {formatDate(m.date, locale, { month: 'numeric', year: 'numeric' })}
            </T>
          ))}
        </View>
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
              <T tabular muted={!on} style={{ fontFamily: FONTS.bold }}>
                {formatMetric(meetValue(cur, k, gender), k, settings.unit, { suffix: false })}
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

/** Křivky zaškrtnutých hodnot i s osou, která se podle nich zvětší nebo zmenší. */
function Plot({
  first,
  metrics,
  list,
  cur,
  gender,
  xs,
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
  w: number;
  h: number;
  line: Record<MeetMetric, string>;
}) {
  const { settings, colors } = useSettings();
  const curves = metrics.map((k) => ({
    k,
    pts: list.flatMap((m, i) => {
      const v = meetValue(m, k, gender);
      return v ? [{ id: m.id, x: xs[i], v: k === 'sinclair' ? v : toDisplay(v, settings.unit) }] : [];
    }),
  }));
  const vals = curves.flatMap((c) => c.pts.map((p) => p.v));
  const axis = vals.length ? ticks(Math.min(...vals), Math.max(...vals)) : [];
  const lo = axis[0] ?? 0;
  const hi = axis[axis.length - 1] ?? 1;
  const y = (v: number) => PAD + (1 - (v - lo) / (hi - lo)) * (h - PAD * 2);
  const curX = xs[list.indexOf(cur)];
  return (
    <>
      {axis.map((v) => (
        <T key={v} v="caption" muted tabular style={[styles.tick, { top: y(v) - 8 }]}>
          {formatNumber(v, 0)}
        </T>
      ))}
      <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
        {axis.map((v) => (
          <Line key={v} x1={AXIS} x2={w} y1={y(v)} y2={y(v)} stroke={colors.border} strokeWidth={StyleSheet.hairlineWidth} />
        ))}
        {vals.length ? <Line x1={curX} x2={curX} y1={PAD} y2={h - PAD} stroke={colors.textMuted} strokeWidth={1} /> : null}
      </Svg>
      <Reveal width={w} animate={first}>
        <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
          {curves.map(({ k, pts }) => (
            <React.Fragment key={k}>
              <Polyline
                points={pts.map((p) => `${p.x},${y(p.v)}`).join(' ')}
                fill="none"
                stroke={line[k]}
                strokeWidth={2}
                strokeLinejoin="round"
              />
              {pts.map((p) => (
                <Circle
                  key={p.id}
                  cx={p.x}
                  cy={y(p.v)}
                  r={p.id === cur.id ? 6 : 4}
                  fill={line[k]}
                  stroke={colors.bg}
                  strokeWidth={p.id === cur.id ? 2 : 1}
                />
              ))}
            </React.Fragment>
          ))}
        </Svg>
      </Reveal>
    </>
  );
}

const styles = StyleSheet.create({
  tick: { position: 'absolute', left: 0, width: AXIS - 8, textAlign: 'right' },
  dates: { flexDirection: 'row', justifyContent: 'space-between', paddingLeft: AXIS },
  // o kousek přes okraj textu, ať má graf co nejvíc místa
  chart: { flex: 1, marginHorizontal: -12 },
  // šířka podle obsahu: Sinclair se čtyřmi desetinnými místy je nejdelší
  check: { flexGrow: 1, alignItems: 'center', gap: 2 },
});
