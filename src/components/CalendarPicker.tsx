import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { parseISODate, toISODate, todayISO, weekdayMon0 } from '../lib/date';
import type { TKey } from '../lib/i18n';
import { FLAG, radius } from '../lib/theme';
import { useSettings } from '../providers/SettingsProvider';
import { IconButton, Row, T } from './ui';

/** První den měsíce, ve kterém datum leží. */
export const monthOf = (iso: string) => {
  const d = parseISODate(iso);
  return new Date(d.getFullYear(), d.getMonth(), 1);
};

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
  const cells = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const offset = weekdayMon0(first);
    const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const out: (string | null)[] = Array(offset).fill(null);
    for (let d = 1; d <= days; d++) out.push(toISODate(new Date(month.getFullYear(), month.getMonth(), d)));
    // vždy šest týdnů, aby kalendář při listování měsíci neměnil výšku a šipky zůstaly na místě
    while (out.length < 42) out.push(null);
    return out;
  }, [month]);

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
            <T v="caption" muted style={{ fontWeight: '700' }}>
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
      <T style={{ fontWeight: fill || isToday ? '800' : '500' }} color={fill ? FLAG.white : undefined}>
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
