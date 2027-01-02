import React, { useMemo, useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { parseISODate, toISODate, todayISO, weekdayMon0 } from '../lib/date';
import type { TKey } from '../lib/i18n';
import { FLAG, FONTS, radius } from '../lib/theme';
import { useSettings } from '../providers/SettingsProvider';
import { IconButton, Row, T } from './ui';

/** První den měsíce, ve kterém datum leží. */
export const monthOf = (iso: string) => {
  const d = parseISODate(iso);
  return new Date(d.getFullYear(), d.getMonth(), 1);
};

/** Dny měsíce od pondělí, prázdná místa jsou null; vždy šest týdnů, aby kalendář neměnil výšku. */
function monthCells(month: Date): (string | null)[] {
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const out: (string | null)[] = Array(weekdayMon0(month)).fill(null);
  for (let d = 1; d <= days; d++) out.push(toISODate(new Date(month.getFullYear(), month.getMonth(), d)));
  while (out.length < 42) out.push(null);
  return out;
}

/** Jeden měsíc se šipkami (týden začíná pondělím), dny si kreslí volající. */
export function MonthView({
  month,
  onMonth,
  day,
}: {
  month: Date;
  onMonth: (month: Date) => void;
  day: (iso: string) => React.ReactNode;
}) {
  const { locale, t } = useSettings();
  const cells = useMemo(() => monthCells(month), [month]);

  const title = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(month);
  const shift = (n: number) => onMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));

  return (
    <View style={{ gap: 8 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <IconButton name="chevron-back" label={t('common.prevMonth')} onPress={() => shift(-1)} />
        <T v="h3" style={{ textTransform: 'capitalize' }}>
          {title}
        </T>
        <IconButton name="chevron-forward" label={t('common.nextMonth')} onPress={() => shift(1)} />
      </Row>
      <Row gap={0}>
        {[0, 1, 2, 3, 4, 5, 6].map((w) => (
          <View key={w} style={{ flex: 1, alignItems: 'center' }}>
            <T v="caption" muted style={{ fontFamily: FONTS.bold }}>
              {t(`tr.weekday.${w}` as TKey)}
            </T>
          </View>
        ))}
      </Row>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {cells.map((iso, i) => (
          <View key={i} style={{ width: `${100 / 7}%`, aspectRatio: 1, padding: 2 }}>
            {iso ? day(iso) : null}
          </View>
        ))}
      </View>
    </View>
  );
}

/** Celý rok najednou: 12 malých měsíců s vybarvenými dny. Klepnutím na měsíc si ho volající otevře. */
export function YearView({
  year,
  marked,
  onYear,
  onMonth,
  summary,
}: {
  year: number;
  marked: ReadonlySet<string>;
  onYear: (year: number) => void;
  onMonth: (month: Date) => void;
  summary?: string;
}) {
  const { t } = useSettings();
  return (
    <View style={{ gap: 4 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <IconButton name="chevron-back" label={t('common.prevYear')} onPress={() => onYear(year - 1)} />
        <View style={{ alignItems: 'center' }}>
          <T v="h3">{String(year)}</T>
          {summary ? (
            <T v="small" muted>
              {summary}
            </T>
          ) : null}
        </View>
        <IconButton name="chevron-forward" label={t('common.nextYear')} onPress={() => onYear(year + 1)} />
      </Row>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -8, rowGap: 12 }}>
        {Array.from({ length: 12 }, (_, i) => (
          <MiniMonth key={`${year}-${i}`} year={year} index={i} marked={marked} onPress={onMonth} />
        ))}
      </View>
    </View>
  );
}

function MiniMonth({
  year,
  index,
  marked,
  onPress,
}: {
  year: number;
  index: number;
  marked: ReadonlySet<string>;
  onPress: (month: Date) => void;
}) {
  const { colors, locale, tap } = useSettings();
  const month = useMemo(() => new Date(year, index, 1), [year, index]);
  const cells = useMemo(() => monthCells(month), [month]);
  const today = todayISO();
  // na úzkém displeji menší číslice, ať se dvouciferné dny neslijí
  const size = Math.max(7.5, Math.min(9, useWindowDimensions().width / 42));
  const name = new Intl.DateTimeFormat(locale, { month: 'long' }).format(month);
  const days = cells.filter((iso) => iso && marked.has(iso)).map((iso) => Number(iso!.slice(8)));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={days.length ? `${name} ${year}: ${days.join(', ')}` : `${name} ${year}`}
      onPress={() => {
        tap();
        onPress(month);
      }}
      style={{ width: `${100 / 3}%`, paddingHorizontal: 8 }}
    >
      <T
        v="small"
        color={days.length ? colors.title : colors.textMuted}
        style={{ fontFamily: FONTS.bold, textTransform: 'capitalize' }}
      >
        {name}
      </T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {cells.map((iso, i) => {
          const on = !!iso && marked.has(iso);
          return (
            <View
              key={i}
              style={{
                width: `${100 / 7}%`,
                // řádky nižší než sloupce, aby se celý rok vešel i na malý telefon
                aspectRatio: 1.15,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {on || iso === today ? (
                <View
                  style={{
                    position: 'absolute',
                    width: '100%',
                    aspectRatio: 1,
                    borderRadius: radius.pill,
                    backgroundColor: on ? colors.primary : 'transparent',
                    borderWidth: on ? 0 : 1,
                    borderColor: colors.primary,
                  }}
                />
              ) : null}
              {iso ? (
                <T
                  tabular
                  color={on ? FLAG.white : colors.textMuted}
                  style={{ fontSize: size, lineHeight: 11, letterSpacing: 0, fontFamily: on ? FONTS.bold : FONTS.regular }}
                >
                  {Number(iso.slice(8))}
                </T>
              ) : null}
            </View>
          );
        })}
      </View>
    </Pressable>
  );
}

/** Kolečko s číslem dne; bez `onPress` je jen na koukání. */
export function DayCell({
  iso,
  fill,
  onPress,
  label,
}: {
  iso: string;
  /** barva vyplněného kolečka */
  fill?: string;
  onPress?: () => void;
  label?: string;
}) {
  const { colors } = useSettings();
  const isToday = iso === todayISO();
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={label}
      disabled={!onPress}
      onPress={onPress}
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: radius.pill,
        backgroundColor: fill ?? 'transparent',
        borderWidth: isToday && !fill ? 1.5 : 0,
        borderColor: colors.primary,
      }}
    >
      <T style={{ fontFamily: fill || isToday ? FONTS.bold : FONTS.regular }} color={fill ? FLAG.white : undefined}>
        {Number(iso.slice(8))}
      </T>
    </Pressable>
  );
}

/** Celý měsíční kalendář pro výběr data. */
export function CalendarPicker({ value, onChange }: { value: string; onChange: (iso: string) => void }) {
  const { colors } = useSettings();
  const [month, setMonth] = useState(() => monthOf(value));
  return (
    <MonthView
      month={month}
      onMonth={setMonth}
      day={(iso) => <DayCell iso={iso} fill={iso === value ? colors.primary : undefined} onPress={() => onChange(iso)} />}
    />
  );
}
