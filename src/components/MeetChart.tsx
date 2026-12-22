import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';
import { formatDate, parseISODate } from '../lib/date';
import { LIFT_LABEL, MEET_METRICS, meetValue, metricText, sortMeets, type MeetMetric } from '../lib/meets';
import { FONTS } from '../lib/theme';
import type { Gender, Meet } from '../lib/types';
import { formatNumber, toDisplay } from '../lib/units';
import { useSettings } from '../providers/SettingsProvider';
import { Row, T } from './ui';

const H = 150;
const PAD = 14;
const AXIS = 34;

/** Dva až čtyři kulaté kroky osy, mezi kterými leží všechny hodnoty. */
function ticks(lo: number, hi: number) {
  const step = [2, 5, 10, 20, 25, 50, 100, 200].find((s) => Math.ceil(hi / s) - Math.floor(lo / s) <= 3) ?? 250;
  const from = Math.floor(lo / step);
  const to = Math.max(Math.ceil(hi / step), from + 1);
  return Array.from({ length: to - from + 1 }, (_, i) => (from + i) * step);
}

/** Vývoj výkonů ze všech závodů. Vždy jedna veličina, kila a body Sinclairu nemají společné měřítko. */
export function MeetChart({ meets, gender }: { meets: Meet[]; gender: Gender | null }) {
  const { t, settings, colors, locale, tap } = useSettings();
  const [metric, setMetric] = useState<MeetMetric>('total');
  const [sel, setSel] = useState<string | null>(null);
  const [w, setW] = useState(0);
  const pts = sortMeets(meets)
    .reverse()
    .flatMap((meet) => {
      const v = meetValue(meet, metric, gender);
      return v ? [{ meet, v: metric === 'sinclair' ? v : toDisplay(v, settings.unit) }] : [];
    });
  const cur = pts.find((p) => p.meet.id === sel) ?? pts[pts.length - 1];

  const vals = pts.map((p) => p.v);
  const axis = pts.length ? ticks(Math.min(...vals), Math.max(...vals)) : [0, 1];
  const lo = axis[0];
  const hi = axis[axis.length - 1];
  const times = pts.map((p) => parseISODate(p.meet.date).getTime());
  const t0 = times[0];
  const span = times[times.length - 1] - t0;
  // závody ze stejného dne se rozloží rovnoměrně
  const xs = times.map((v, i) => AXIS + PAD + (span ? (v - t0) / span : i / Math.max(1, pts.length - 1)) * (w - AXIS - PAD * 2));
  const y = (v: number) => PAD + (1 - (v - lo) / (hi - lo)) * (H - PAD * 2);

  return (
    <View style={{ marginTop: 28, gap: 8 }}>
      <T v="h3">{t('meet.chart')}</T>
      <Row gap={0} style={{ justifyContent: 'space-between' }}>
        {MEET_METRICS.map((k) => {
          const on = k === metric;
          return (
            <Pressable
              key={k}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              hitSlop={{ left: 8, right: 8 }}
              onPress={() => {
                tap();
                setMetric(k);
              }}
              style={[styles.tab, { borderBottomColor: on ? colors.text : 'transparent' }]}
            >
              <T muted={!on} style={{ fontFamily: FONTS.bold }}>
                {t(LIFT_LABEL[k])}
              </T>
            </Pressable>
          );
        })}
      </Row>
      {pts.length < 2 ? (
        <T muted style={{ paddingVertical: 12 }}>
          {t(metric === 'sinclair' ? 'meet.chartNoSinclair' : 'meet.chartFew')}
        </T>
      ) : (
        <>
          <View style={{ minHeight: 48 }}>
            <T tabular style={{ fontFamily: FONTS.bold }}>
              {metricText(cur.meet, metric, gender, settings.unit)}
            </T>
            <T v="small" muted numberOfLines={1}>
              {formatDate(cur.meet.date, locale)} {cur.meet.name || cur.meet.place}
            </T>
          </View>
          <View style={{ height: H }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
            {axis.map((v) => (
              <T key={v} v="caption" muted tabular style={[styles.tick, { top: y(v) - 8 }]}>
                {formatNumber(v, 0)}
              </T>
            ))}
            {w > 0 ? (
              <Svg width={w} height={H} style={StyleSheet.absoluteFill}>
                {axis.map((v) => (
                  <Line key={v} x1={AXIS} x2={w} y1={y(v)} y2={y(v)} stroke={colors.border} strokeWidth={1} />
                ))}
                <Polyline
                  points={pts.map((p, i) => `${xs[i]},${y(p.v)}`).join(' ')}
                  fill="none"
                  stroke={colors.primaryText}
                  strokeWidth={2}
                  strokeLinejoin="round"
                />
                {pts.map((p, i) => (
                  <Circle
                    key={p.meet.id}
                    cx={xs[i]}
                    cy={y(p.v)}
                    r={p === cur ? 7 : 4}
                    fill={colors.primaryText}
                    stroke={colors.bg}
                    strokeWidth={2}
                  />
                ))}
              </Svg>
            ) : null}
            {/* dotyková plocha každého závodu sahá do půlky cesty k sousedům */}
            {w > 0
              ? pts.map((p, i) => {
                  const left = i ? (xs[i - 1] + xs[i]) / 2 : 0;
                  const right = i < pts.length - 1 ? (xs[i] + xs[i + 1]) / 2 : w;
                  return (
                    <Pressable
                      key={p.meet.id}
                      accessibilityRole="button"
                      accessibilityLabel={`${formatDate(p.meet.date, locale)} ${metricText(p.meet, metric, gender, settings.unit)}`}
                      onPress={() => setSel(p.meet.id)}
                      style={{ position: 'absolute', top: 0, bottom: 0, left, width: right - left }}
                    />
                  );
                })
              : null}
          </View>
          <Row style={{ justifyContent: 'space-between', paddingLeft: AXIS }}>
            {[pts[0], pts[pts.length - 1]].map((p, i) => (
              <T key={i} v="caption" muted>
                {formatDate(p.meet.date, locale, { month: 'numeric', year: 'numeric' })}
              </T>
            ))}
          </Row>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tab: { minHeight: 44, justifyContent: 'center', borderBottomWidth: 2 },
  tick: { position: 'absolute', left: 0, width: AXIS - 8, textAlign: 'right' },
});
