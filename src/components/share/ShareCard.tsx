import Ionicons from '@expo/vector-icons/Ionicons';
import { Asset } from 'expo-asset';
import React, { forwardRef } from 'react';
import { Image, Platform, Text, View, type TextStyle } from 'react-native';
import { maxName } from '../../data/exercises';
import type { Lang } from '../../lib/i18n';
import { formatDate } from '../../lib/date';
import { BLUE, BRAND, FONTS, lightPalette } from '../../lib/theme';
import { logAttempts, logTonnage, successRate } from '../../lib/training';
import type { WorkoutLog } from '../../lib/types';
import { formatNumber } from '../../lib/units';
import { AttemptRing } from '../training/AttemptRing';
import { formatTonnage } from '../training/format';

/** na webu by se `collapsable` propsal do HTML jako neplatný atribut (varování Reactu) */
const NOT_COLLAPSABLE = Platform.OS === 'web' ? undefined : false;

export type CardRef = React.ComponentRef<typeof View>;

/** Poměr karty 9 : 16 – přesně na Instagram story (1080 × 1920). */
export const CARD_RATIO = 16 / 9;
const GOLD = '#F1B100';
const MUTED = lightPalette.textMuted;
/** bílý nápis Zvedej (Kanit skloněný), generuje scripts/make-wordmark.mjs */
const LOGO = require('../../../assets/images/wordmark-white.png');
const LOGO_BLUE = require('../../../assets/images/wordmark.png');
const LOGO_RATIO = 1433 / 381;

export interface ShareRecord {
  exerciseId: string;
  customName?: string;
  kg: number;
  prev: number;
}

export type ShareCardProps = {
  width: number;
  lang: Lang;
  locale: string;
  labels: {
    workoutDone: string;
    success: string;
    record: string;
    tonnage: string;
    minutes: string;
    tagline: string;
  };
  name?: string | null;
  customExercises?: { id: string; name: string }[];
  log: WorkoutLog;
  /** zobrazit kartu rekordu místo souhrnu tréninku */
  record?: ShareRecord | null;
};

const kgText = (kg: number) => `${formatNumber(kg, Number.isInteger(kg) ? 0 : 1)} kg`;

/** Sdílecí karta tréninku nebo osobního rekordu v barvách aplikace. Rozměry se počítají z `width`. */
export const ShareCard = forwardRef<CardRef, ShareCardProps>(function ShareCard(props, ref) {
  const { width, locale, labels, name, log, record } = props;
  const u = width / 360;
  const height = width * CARD_RATIO;
  const txt = (size: number, font: string, color = '#FFFFFF', extra?: TextStyle): TextStyle => ({
    fontSize: size * u,
    lineHeight: size * u * 1.2,
    fontFamily: font,
    color,
    ...extra,
  });
  const date = formatDate(log.date, locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  if (!record)
    return (
      <View ref={ref} collapsable={NOT_COLLAPSABLE} style={{ width, height, overflow: 'hidden', backgroundColor: '#FFFFFF' }}>
        <WorkoutBody u={u} txt={txt} date={date} log={log} labels={labels} name={name} />
      </View>
    );

  return (
    <View ref={ref} collapsable={NOT_COLLAPSABLE} style={{ width, height, overflow: 'hidden' }}>
      <View style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, backgroundColor: BLUE[600] }} />
      {/* jemné kruhy v pozadí – „kotouče“ */}
      <View
        style={{
          position: 'absolute',
          width: 300 * u,
          height: 300 * u,
          borderRadius: 150 * u,
          borderWidth: 26 * u,
          borderColor: 'rgba(255,255,255,0.05)',
          right: -120 * u,
          top: -70 * u,
        }}
      />
      <View
        style={{
          position: 'absolute',
          width: 220 * u,
          height: 220 * u,
          borderRadius: 110 * u,
          borderWidth: 20 * u,
          borderColor: 'rgba(212,6,13,0.16)',
          left: -110 * u,
          bottom: 40 * u,
        }}
      />

      <View style={{ flex: 1, padding: 26 * u, paddingTop: 30 * u }}>
        <View style={{ flex: 1, justifyContent: 'center', paddingBottom: 20 * u }}>
          <RecordBody {...props} u={u} txt={txt} date={date} record={record} />
        </View>
        {/* podpis */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 * u }}>
          <View style={{ flex: 1 }}>
            {name ? <Text style={txt(15, FONTS.bold)}>{name}</Text> : null}
            <Text style={txt(11, FONTS.medium, 'rgba(255,255,255,0.65)')}>{labels.tagline}</Text>
          </View>
          <View style={{ width: 36 * u, height: 6 * u, borderRadius: 3 * u, backgroundColor: BRAND }} />
        </View>
      </View>
    </View>
  );
});

type Txt = (size: number, font: string, color?: string, extra?: TextStyle) => TextStyle;

function Pill({
  center,
  u,
  txt,
  icon,
  text,
  bg,
  color,
}: {
  center?: boolean;
  u: number;
  txt: Txt;
  icon: keyof typeof Ionicons.glyphMap;
  text: string;
  bg: string;
  color: string;
}) {
  return (
    <View
      style={{
        alignSelf: center ? 'center' : 'flex-start',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6 * u,
        backgroundColor: bg,
        borderRadius: 999,
        paddingHorizontal: 12 * u,
        paddingVertical: 6 * u,
      }}
    >
      <Ionicons name={icon} size={14 * u} color={color} />
      <Text style={txt(12, FONTS.black, color, { letterSpacing: 0.8 * u })}>{text.toUpperCase()}</Text>
    </View>
  );
}

/** Trénink: bílá karta, velké modré logo a kotouč s úspěšností. Nic navíc, ať zaujme i při rychlém prohlížení. */
function WorkoutBody({
  u,
  txt,
  date,
  log,
  labels,
  name,
}: {
  u: number;
  txt: Txt;
  date: string;
  log: WorkoutLog;
  labels: ShareCardProps['labels'];
  name?: string | null;
}) {
  const attempts = logAttempts(log);
  const rate = successRate(attempts);
  return (
    <View
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 52 * u,
        paddingHorizontal: 26 * u,
      }}
    >
      <Logo height={62 * u} blue />
      {rate !== null ? <AttemptRing attempts={attempts} rate={rate} label={labels.success} size={264 * u} /> : null}
      <View style={{ alignItems: 'center', gap: 4 * u }}>
        <Text style={[txt(28, FONTS.black, BLUE[600]), { textAlign: 'center' }]}>{labels.workoutDone}</Text>
        <Text style={txt(14, FONTS.medium, MUTED)}>{date}</Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 40 * u }}>
        <Stat u={u} txt={txt} value={formatTonnage(logTonnage(log), 'kg')} label={labels.tonnage} />
        {log.durationMin ? <Stat u={u} txt={txt} value={String(log.durationMin)} label={labels.minutes} /> : null}
      </View>
      <View style={{ alignItems: 'center' }}>
        {name ? <Text style={txt(15, FONTS.bold, BLUE[600])}>{name}</Text> : null}
        <Text style={txt(12, FONTS.medium, MUTED)}>{labels.tagline}</Text>
      </View>
    </View>
  );
}

function Stat({ u, txt, value, label }: { u: number; txt: Txt; value: string; label: string }) {
  return (
    <View style={{ alignItems: 'center', minWidth: 90 * u }}>
      <Text style={txt(30, FONTS.black, BLUE[600])}>{value}</Text>
      <Text style={txt(13, FONTS.medium, MUTED)}>{label}</Text>
    </View>
  );
}

function RecordBody({
  u,
  txt,
  date,
  record,
  lang,
  labels,
  customExercises,
}: ShareCardProps & { u: number; txt: Txt; date: string; record: ShareRecord }) {
  const diff = record.kg - record.prev;
  return (
    <View style={{ gap: 16 * u, alignItems: 'center' }}>
      <Logo height={58 * u} />
      <Pill center u={u} txt={txt} icon="star" text={labels.record} bg={GOLD} color={BLUE[800]} />
      <Text style={[txt(26, FONTS.black), { textAlign: 'center' }]} numberOfLines={2}>
        {maxName(record.exerciseId, lang, customExercises, record.customName)}
      </Text>
      <Text style={txt(84, FONTS.black, GOLD, { lineHeight: 92 * u })}>
        {formatNumber(record.kg, Number.isInteger(record.kg) ? 0 : 1)}
        <Text style={txt(30, FONTS.black, GOLD)}> kg</Text>
      </Text>
      <View style={{ backgroundColor: '#2E9E4F', borderRadius: 999, paddingHorizontal: 14 * u, paddingVertical: 5 * u }}>
        <Text style={txt(16, FONTS.black)}>+{kgText(diff)}</Text>
      </View>
      <Text style={txt(14, FONTS.medium, 'rgba(255,255,255,0.75)')}>{date}</Text>
    </View>
  );
}

/** Nápis Zvedej bez pozadí, bílý nebo modrý. */
function Logo({ height, blue }: { height: number; blue?: boolean }) {
  const source = blue ? LOGO_BLUE : LOGO;
  const width = height * LOGO_RATIO;
  if (Platform.OS === 'web') {
    // na webu obyčejný <img> – html2canvas ho vykreslí ostře
    return React.createElement('img', {
      src: Asset.fromModule(source).uri,
      alt: 'Zvedej',
      style: { width, height, display: 'block' },
    });
  }
  return <Image source={source} style={{ width, height }} accessibilityLabel="Zvedej" />;
}
