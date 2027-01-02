import Ionicons from '@expo/vector-icons/Ionicons';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useDrag } from '../hooks/useDrag';
import { Glide } from '../lib/glide';
import type { TKey } from '../lib/i18n';
import { useBottomInset } from '../lib/insets';
import { afterPaint, isReducedMotion, project, rubberband } from '../lib/motion';
import { emitTabEnter } from '../lib/tabReset';
import { NIGHT, radius } from '../lib/theme';
import { useAuth } from '../providers/AuthProvider';
import { useInbox } from '../providers/InboxProvider';
import { useSettings } from '../providers/SettingsProvider';
import { CsvBadge } from './ClubBadge';
import { FADE, GlideView, MOVE_X, type Track } from './GlideView';
import { CountBadge } from './SocialButtons';
import { TourTarget } from './tour/TourTarget';
import { Avatar, type IconName } from './ui';

const ICONS: Record<string, { on: IconName; off: IconName }> = {
  challenge: { on: 'play-circle', off: 'play-circle-outline' },
  settings: { on: 'settings', off: 'settings-outline' },
};
const LABELS: Record<string, TKey> = {
  svaz: 'tab.csv',
  challenge: 'tab.challengeShort',
  training: 'tab.training',
  profile: 'tab.profile',
  settings: 'tab.settings',
};

const BAR_H = 62;
const BAR_TOP = 8;
/**
 * Lišta se nesmí dotýkat spodního okraje displeje: nad domovskou čárou malá mezera,
 * na telefonech bez spodního odsazení větší.
 */
const barBottom = (inset: number) => (inset > 0 ? inset + 8 : 26);
/** celá výška spodní lišty i s mezerami */
export const tabBarHeight = (inset: number) => BAR_TOP + BAR_H + barBottom(inset);
/** mezera mezi horním/dolním okrajem pilulky a bublinou */
const PAD = 4;
/** vnitřní odsazení lišty po stranách */
const INSET = 4;
/** odsazení bubliny od kraje místa záložky (od okraje pilulky je tak INSET + SIDE) */
const SIDE = 2;
const BUBBLE_H = BAR_H - 2 * StyleSheet.hairlineWidth - 2 * PAD;
/** červené tlačítko Tréninky */
const BOX_W = 52;
const BOX_H = 40;

/** přední okraj bubliny vyrazí, zadní dobíhá – cestou se natáhne jako kapka */
const LEAD = 0.28;
const TRAIL = 0.46;

const FADE_OUT: Track = { input: [0, 1], opacity: [1, 0] };
/** bublina se pod červeným tlačítkem ztratí až ve druhé půlce cesty, kdy už je z větší části za ním */
const DIVE: Track = { input: [0.4, 1], opacity: [1, 0] };
const BOX_SCALE: Track = { input: [0, 1], scale: [1, 1.06] };
const PRESS: Track = { input: [0, 1], scale: [1, 0.88] };

interface Look {
  bg: string;
  pill: string;
  line: string;
  bubble: string;
  bubbleAlpha: number;
  on: string;
  off: string;
  shadow: string;
}

/** Všechno, co se v liště hýbe. Existuje jednou a kreslí se do světlé i tmavé podoby lišty zároveň. */
class BarMotion {
  readonly left = new Glide(0);
  readonly right = new Glide(0);
  /** 1 = bublina je u Tréninků, místo ní má tlačítko okraj */
  readonly dive = new Glide(0, 0.005);
  /** 1 = lišta je tmavá (Výzva) */
  readonly night: Glide;
  /** krátké objevení bubliny při omezení pohybu */
  readonly appear = new Glide(1, 0.005);
  readonly glow: Glide[];
  readonly press: Glide[];

  constructor(count: number, index: number, night: boolean) {
    this.night = new Glide(night ? 1 : 0, 0.005);
    this.glow = Array.from({ length: count }, (_, i) => new Glide(i === index ? 1 : 0, 0.005));
    this.press = Array.from({ length: count }, () => new Glide(0, 0.005));
  }

  light(index: number) {
    this.glow.forEach((g, i) => {
      const to = i === index ? 1 : 0;
      if (g.target !== to) g.to(to, { response: 0.25, fade: true });
    });
  }
}

/**
 * Plovoucí spodní lišta (telefon): Svaz, Videa, Tréninky, Profil, Nastavení.
 * Výběr se při přepnutí přelije jako kapka. Bublinu jde prstem chytit a táhnout přes záložky,
 * otevře se až ta, na které skončí.
 */
export function FloatingTabBar({
  state,
  emitter,
  navigateToTab,
}: Pick<BottomTabBarProps, 'state' | 'emitter' | 'navigateToTab'>) {
  const bottomInset = useBottomInset();
  const { colors, isDark, t, tap } = useSettings();
  const inbox = useInbox();
  const inboxCount = inbox.unread + inbox.requests;
  const { routes, index } = state;
  const count = routes.length;
  const training = routes.findIndex((r) => r.name === 'training');
  const [m] = React.useState(() => new BarMotion(count, index, routes[index]?.name === 'challenge'));

  const [w, setW] = React.useState(0);
  const slot = (w - 2 * INSET) / count;
  const center = (i: number) => INSET + (i + 0.5) * slot;
  /** Šířka bubliny podle toho, kde je její střed: u červeného tlačítka se stáhne na jeho šířku. */
  const widthAt = (c: number) => {
    const full = slot - 2 * SIDE;
    const near = Math.min(1, Math.abs(c - center(training)) / (slot * 0.7));
    return BOX_W + (full - BOX_W) * near;
  };
  const place = (c: number) => {
    const half = widthAt(c) / 2;
    m.left.set(c - half);
    m.right.set(c + half);
  };

  // kam lišta ukazuje; obrazovka se otevře až snímek potom, aby její vykreslení nezdrželo pohyb
  const at = React.useRef(index);
  /** šířka lišty, pro kterou bublina stojí na svém místě */
  const placedFor = React.useRef(0);
  const cancelOpen = React.useRef<() => void>(undefined);

  const point = (i: number, velocity?: number) => {
    const forward = center(i) > (m.left.value + m.right.value) / 2;
    const half = widthAt(center(i)) / 2;
    at.current = i;
    m.left.to(center(i) - half, { response: forward ? TRAIL : LEAD, velocity });
    m.right.to(center(i) + half, { response: forward ? LEAD : TRAIL, velocity });
    m.dive.to(i === training ? 1 : 0, { response: i === training ? 0.4 : 0.22, fade: true });
    m.light(i);
    m.night.to(routes[i].name === 'challenge' ? 1 : 0, { response: 0.35, fade: true });
    if (isReducedMotion()) {
      m.appear.set(0);
      m.appear.to(1, { fade: true });
    }
  };

  // změna odjinud než z lišty (zpět, odkaz), první rozměření a otočení nebo rozložení telefonu
  React.useLayoutEffect(() => {
    if (!w) return;
    if (placedFor.current !== w) {
      placedFor.current = w;
      at.current = index;
      place(center(index));
      m.light(index);
      m.dive.set(index === training ? 1 : 0);
    } else if (at.current !== index) point(index);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- jen při změně záložky a šířky
  }, [index, w]);

  const open = (i: number) => {
    const route = routes[i];
    cancelOpen.current?.();
    cancelOpen.current = afterPaint(() => {
      const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
      if (event.defaultPrevented) return point(index);
      emitTabEnter(route.name);
      if (i !== index) navigateToTab(route.key);
    });
  };

  const drag = React.useRef({ x0: 0, offset: 0, finger: 0, near: index, frame: 0 });
  const follow = () => {
    const d = drag.current;
    const raw = d.finger + d.offset;
    const min = center(0);
    const max = center(count - 1);
    const c = raw < min ? min + rubberband(raw - min, slot) : raw > max ? max + rubberband(raw - max, slot) : raw;
    place(c);
    const near = Math.min(count - 1, Math.max(0, Math.round((c - center(0)) / slot)));
    if (near === d.near) return;
    d.near = near;
    tap();
    m.light(near);
    m.dive.to(near === training ? 1 : 0, { response: 0.22, fade: true });
  };
  // prst se položil vedle bubliny: bublina ho rychle dožene a dál jede 1 : 1
  const chase = () => {
    const d = drag.current;
    d.offset *= 0.78;
    if (Math.abs(d.offset) < 0.5) d.offset = 0;
    follow();
    if (d.offset) d.frame = requestAnimationFrame(chase);
  };
  const { ref, panHandlers } = useDrag('x', {
    accept: (x, _y, el) => {
      const bar = el?.closest('[role=tablist]')?.getBoundingClientRect();
      drag.current.x0 = bar ? bar.left : 6;
      return w > 0;
    },
    start: (x) => {
      const d = drag.current;
      cancelOpen.current?.();
      const c = (m.left.stop() + m.right.stop()) / 2;
      d.finger = x - d.x0;
      d.offset = c - d.finger;
      d.near = at.current;
      if (Math.abs(d.offset) > slot / 2) d.frame = requestAnimationFrame(chase);
    },
    move: (_, x) => {
      drag.current.finger = x - drag.current.x0;
      follow();
    },
    end: (v) => {
      cancelAnimationFrame(drag.current.frame);
      const c = (m.left.value + m.right.value) / 2;
      const i = Math.min(count - 1, Math.max(0, Math.round((c + project(v, 0.995) - center(0)) / slot)));
      point(i, v);
      if (i !== index) open(i);
    },
    cancel: () => {
      cancelAnimationFrame(drag.current.frame);
      point(index);
    },
  });

  const day: Look = {
    bg: colors.bg,
    pill: isDark ? colors.surface : colors.bg,
    line: colors.border,
    bubble: colors.primarySoft,
    bubbleAlpha: 1,
    on: colors.support,
    off: colors.textMuted,
    shadow: isDark ? SHADOW_DARK : '0 6px 20px rgba(11,27,51,0.10)',
  };
  const names = routes.map((r) => r.name);
  return (
    <View
      style={{
        paddingHorizontal: 6,
        paddingTop: BAR_TOP,
        paddingBottom: barBottom(bottomInset),
      }}
    >
      <Skin look={day} names={names} motion={m} width={w} inboxCount={inboxCount} />
      <GlideView glide={m.night} track={FADE} pointerEvents="none" style={styles.fill}>
        <Skin look={NIGHT_LOOK} names={names} motion={m} width={w} inboxCount={inboxCount} />
      </GlideView>
      <View
        ref={ref}
        {...panHandlers}
        accessibilityRole="tablist"
        onLayout={(e) => setW(e.nativeEvent.layout.width)}
        style={styles.hits}
      >
        {routes.map((route, i) => (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            // název i počet nových říká popisek tlačítka
            accessibilityLabel={
              route.name === 'profile' && inboxCount ? `${t('tab.profile')}: ${inboxCount}` : t(LABELS[route.name])
            }
            aria-selected={i === index}
            onPressIn={() => m.press[i].to(1, { response: 0.15 })}
            onPressOut={() => m.press[i].to(0, { response: 0.3 })}
            onPress={() => {
              tap();
              point(i);
              open(i);
            }}
            style={styles.slot}
          >
            <TourTarget id={`tab-${route.name}`} style={route.name === 'training' ? styles.boxSize : styles.iconSize}>
              {null}
            </TourTarget>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const SHADOW_DARK = '0 6px 20px rgba(0,0,0,0.45)';
const NIGHT_LOOK: Look = {
  bg: NIGHT.bg,
  pill: NIGHT.surface,
  line: NIGHT.line,
  bubble: NIGHT.on,
  bubbleAlpha: 0.16,
  on: NIGHT.on,
  off: NIGHT.off,
  shadow: SHADOW_DARK,
};

/** Jedna podoba lišty: podklad, bublina a ikony. */
const Skin = React.memo(function Skin({
  look,
  names,
  motion: m,
  width,
  inboxCount,
}: {
  look: Look;
  names: string[];
  motion: BarMotion;
  width: number;
  inboxCount: number;
}) {
  return (
    <View aria-hidden pointerEvents="none" style={[styles.fill, { backgroundColor: look.bg }]}>
      <View style={[styles.pill, { backgroundColor: look.pill, borderColor: look.line, boxShadow: look.shadow }]}>
        {width > 0 && <Bubble motion={m} width={width} color={look.bubble} alpha={look.bubbleAlpha} />}
        {names.map((name, i) => (
          <View key={name} style={styles.slot}>
            <GlideView glide={m.press[i]} track={PRESS}>
              <TabIcon name={name} look={look} motion={m} index={i} inboxCount={inboxCount} />
            </GlideView>
          </View>
        ))}
      </View>
    </View>
  );
});

/**
 * Bublina se skládá ze dvou koleček na krajích a pruhu mezi nimi. Hýbou se jen posunem,
 * takže se konce při natažení nezdeformují a prohlížeč nepřepočítává rozložení.
 */
function Bubble({ motion: m, width, color, alpha }: { motion: BarMotion; width: number; color: string; alpha: number }) {
  const fill = { backgroundColor: color };
  const r = BUBBLE_H / 2;
  return (
    <GlideView glide={m.appear} track={FADE} style={styles.fill}>
      <GlideView glide={m.dive} track={DIVE} style={styles.fill}>
        <View style={[styles.fill, { opacity: alpha }]}>
          <GlideView glide={m.left} track={MOVE_X} style={[styles.cap, fill]} />
          <GlideView glide={m.right} track={shift(-BUBBLE_H)} style={[styles.cap, fill]} />
          <GlideView glide={m.left} track={shift(r)} style={[styles.band, { width }]}>
            <GlideView glide={m.left} track={{ input: [0, 1], translateX: [-r, -r - 1], extend: true }} style={styles.fill}>
              <GlideView glide={m.right} track={shift(-r - width)} style={[styles.fill, fill]} />
            </GlideView>
          </GlideView>
        </View>
      </GlideView>
    </GlideView>
  );
}

const shift = (by: number): Track => ({ input: [0, 1], translateX: [by, by + 1], extend: true });

/** Ikona záložky ve dvou vrstvách (vybraná a nevybraná), které se při změně prolnou. */
function TabIcon({
  name,
  look,
  motion: m,
  index,
  inboxCount,
}: {
  name: string;
  look: Look;
  motion: BarMotion;
  index: number;
  inboxCount: number;
}) {
  const { profile } = useAuth();
  const { colors, isDark } = useSettings();
  const glow = m.glow[index];
  // Tréninky: vždy barevný zaoblený čtverec uvnitř lišty (světlý režim červený, tmavý modrý); když jsou vybrané, má okraj
  const box = [styles.fill, styles.box, { backgroundColor: colors.primary }];
  if (name === 'training')
    return (
      <GlideView glide={m.dive} track={BOX_SCALE} style={styles.boxSize}>
        <GlideView glide={m.dive} track={FADE_OUT} style={[box, isDark ? styles.boxShadowDark : styles.boxShadow]} />
        <GlideView glide={m.dive} track={FADE} style={[box, isDark ? styles.boxHaloDark : styles.boxHalo]} />
        <View style={box}>
          <Ionicons name="barbell" size={22} color={NIGHT.on} />
        </View>
      </GlideView>
    );
  if (name === 'profile')
    return (
      <View style={styles.avatar}>
        <GlideView glide={glow} track={FADE} style={[styles.avatarRing, { borderColor: look.on }]} />
        <Avatar
          uri={profile?.avatarUrl}
          color={profile?.avatarColor}
          name={`${profile?.firstName ?? ''} ${profile?.lastName ?? ''}`}
          size={20}
          onDark={look === NIGHT_LOOK}
        />
        <CountBadge n={inboxCount} top={-4} right={-8} />
      </View>
    );
  const icon = (on: boolean) =>
    name === 'svaz' ? (
      <CsvBadge size={28} color={on ? look.on : look.off} ink={look.pill} outline={!on} />
    ) : (
      <Ionicons name={ICONS[name][on ? 'on' : 'off']} size={22} color={on ? look.on : look.off} />
    );
  return (
    <View>
      <GlideView glide={glow} track={FADE_OUT}>
        {icon(false)}
      </GlideView>
      <GlideView glide={glow} track={FADE} style={styles.fill}>
        {icon(true)}
      </GlideView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  pill: {
    position: 'absolute',
    top: 8,
    left: 6,
    right: 6,
    height: BAR_H,
    flexDirection: 'row',
    paddingHorizontal: INSET,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
  },
  hits: {
    height: BAR_H,
    flexDirection: 'row',
    paddingHorizontal: INSET + StyleSheet.hairlineWidth,
  },
  slot: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 44 },
  cap: { position: 'absolute', top: PAD, left: 0, width: BUBBLE_H, height: BUBBLE_H, borderRadius: BUBBLE_H / 2 },
  band: { position: 'absolute', top: PAD, left: 0, height: BUBBLE_H, overflow: 'hidden' },
  iconSize: { width: 28, height: 28 },
  boxSize: { width: BOX_W, height: BOX_H },
  box: {
    borderRadius: radius.md,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxShadow: { boxShadow: '0 4px 10px rgba(165,15,21,0.35)' },
  boxHalo: { boxShadow: '0 0 0 3px rgba(165,15,21,0.22), 0 4px 12px rgba(165,15,21,0.45)' },
  boxShadowDark: { boxShadow: '0 4px 10px rgba(0,0,0,0.35)' },
  boxHaloDark: { boxShadow: '0 0 0 3px rgba(43,116,214,0.28), 0 4px 12px rgba(0,0,0,0.45)' },
  avatar: { padding: 3 },
  avatarRing: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, borderWidth: 2, borderRadius: radius.pill },
});
