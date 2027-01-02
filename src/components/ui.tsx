import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import React from 'react';
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  PanResponder,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text as RNText,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
  useWindowDimensions,
} from 'react-native';
import { useBottomInset, useTopInset } from '../lib/insets';
import { useDrag } from '../hooks/useDrag';
import { attachPullToClose } from '../lib/pullToClose';
import { Glide } from '../lib/glide';
import { afterPaint, project, rubberband, useReducedMotion } from '../lib/motion';
import { PAGE_SPRING, Pager, settle } from '../lib/pager';
import { useGutterScroll } from '../lib/gutterScroll';
import { CONTENT_MAX, CONTENT_WIDE_MAX, useColumns, useIsDesktop, useWideWidth } from '../lib/layout';
import { AVATAR_COLORS, FLAG, FONTS, concentric, radius, rounded } from '../lib/theme';
import type { AvatarColor } from '../lib/types';
import { useSettings } from '../providers/SettingsProvider';
import { FADE, GlideView, MOVE_Y, glideStyle, useGlideRef, type Track } from './GlideView';
import { HitArea } from './HitArea';
import { Hold } from './Hold';
import { pressed } from '../lib/a11y';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];

/* ------------------------------- Text ------------------------------- */

type Variant = 'display' | 'h1' | 'h2' | 'h3' | 'body' | 'small' | 'caption' | 'label';

const VARIANTS: Record<Variant, TextStyle> = {
  // velké nadpisy mají písmo loga (bez zúžení mezer, kurzíva je už tak hustá)
  /** jen celoobrazovkové hlášky (konec pauzy, hotový trénink) */
  display: { fontSize: 34, lineHeight: 42, fontFamily: FONTS.logo },
  h1: { fontSize: 28, lineHeight: 35, fontFamily: FONTS.logo },
  h2: { fontSize: 22, lineHeight: 29, fontFamily: FONTS.logo },
  h3: { fontSize: 17, lineHeight: 22, fontFamily: FONTS.bold, letterSpacing: -0.1 },
  body: { fontFamily: FONTS.regular, fontSize: 15, lineHeight: 21 },
  small: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 18 },
  caption: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 16 },
  label: { fontSize: 12, lineHeight: 16, fontFamily: FONTS.bold, letterSpacing: 0.6, textTransform: 'uppercase' },
};

/** Čísla se stejnou šířkou číslic, aby počítadla, váhy a časy při změně neposkakovala. */
export const TABULAR: TextStyle = { fontVariant: ['tabular-nums'] };

/** Nadpisy se zalamují vyváženě, aby na posledním řádku nezůstalo jedno slovo. Jednořádkové ne: `text-wrap` by zrušil zkrácení. */
const BALANCED: TextStyle = (Platform.OS === 'web' ? { textWrap: 'balance' } : {}) as TextStyle;
const HEADING = new Set<Variant>(['display', 'h1', 'h2', 'h3']);

export function T({
  v = 'body',
  muted,
  color,
  tabular,
  style,
  children,
  ...rest
}: {
  v?: Variant;
  muted?: boolean;
  color?: string;
  /** číslice stejné šířky (u nadpisů zapnuto vždy) */
  tabular?: boolean;
  style?: StyleProp<TextStyle>;
  children?: React.ReactNode;
  numberOfLines?: number;
  selectable?: boolean;
  /** vložený odkaz v textu */
  onPress?: () => void;
}) {
  const { colors } = useSettings();
  const heading = HEADING.has(v);
  return (
    <RNText
      accessibilityRole={rest.onPress ? 'link' : undefined}
      lineBreakStrategyIOS={heading ? 'push-out' : undefined}
      textBreakStrategy={heading ? 'balanced' : undefined}
      style={[
        VARIANTS[v],
        heading && rest.numberOfLines !== 1 && BALANCED,
        (heading || tabular) && TABULAR,
        { color: color ?? (muted ? colors.textMuted : heading ? colors.title : colors.text) },
        style,
      ]}
      {...rest}
    >
      {children}
    </RNText>
  );
}

/* ------------------------------ Layout ------------------------------ */

export function Screen({
  children,
  scroll,
  edges = ['top'],
  style,
  contentStyle,
  refreshControl,
  wide,
  start,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  /** na počítači širší obsah do dvou sloupců (v užším okně zůstane jeden) */
  wide?: boolean;
  /** na počítači běžná šířka, ale zarovnaná vlevo jako `wide` – sekce z navigace tak mají nadpis na stejném místě */
  start?: boolean;
  edges?: ('top' | 'bottom' | 'left' | 'right')[];
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  refreshControl?: React.ReactElement<any>;
}) {
  const { colors } = useSettings();
  const top = useTopInset();
  const bottom = useBottomInset();
  const desktop = useIsDesktop();
  const columns = useColumns();
  const frame = useWideWidth();
  const gutter = useGutterScroll(desktop);
  return (
    <View ref={gutter} style={{ flex: 1, backgroundColor: colors.bg }}>
      <View
        style={[
          {
            flex: 1,
            backgroundColor: colors.bg,
            paddingTop: edges.includes('top') ? top : 0,
            paddingBottom: edges.includes('bottom') ? bottom : 0,
          },
          // na počítači je obsah ve sloupci uprostřed, aby řádky nebyly přes celou obrazovku
          desktop && {
            width: '100%',
            maxWidth: (wide || start) && columns ? CONTENT_WIDE_MAX : CONTENT_MAX,
            alignSelf: 'center',
          },
          start && columns && { paddingRight: Math.max(0, frame - CONTENT_MAX) },
          style,
        ]}
      >
        {scroll ? (
          <ScrollView
            contentContainerStyle={[{ padding: 16, paddingBottom: 40, gap: 16 }, contentStyle]}
            keyboardShouldPersistTaps="handled"
            refreshControl={refreshControl}
          >
            {children}
          </ScrollView>
        ) : (
          children
        )}
      </View>
    </View>
  );
}

/**
 * Na počítači dva sloupce: hlavní obsah a užší vedlejší. `equal` = oba stejně široké.
 * V užším okně a na telefonu jsou části pod sebou.
 */
export function Columns({
  main,
  side,
  equal,
  enabled = true,
  gap = 16,
}: {
  main: React.ReactNode;
  side: React.ReactNode;
  equal?: boolean;
  enabled?: boolean;
  gap?: number;
}) {
  const columns = useColumns() && enabled;
  return (
    <View style={columns ? { flexDirection: 'row', alignItems: 'flex-start', gap: 24 } : { gap }}>
      <View style={[{ gap }, columns && { flex: 1, minWidth: 0 }]}>{main}</View>
      <View style={[{ gap }, columns && (equal ? { flex: 1, minWidth: 0 } : { width: 352 })]}>{side}</View>
    </View>
  );
}

/** Seznam karet na počítači ve dvou sloupcích: vlastnosti pro FlatList a obal jedné karty. */
export function useCardGrid(gap: number) {
  const columns = useColumns();
  return {
    columns,
    // FlatList neumí změnit počet sloupců za běhu, proto jiný klíč
    list: columns ? { key: 'grid', numColumns: 2, columnWrapperStyle: { gap } } : { key: 'list' },
  };
}

/** Jedna karta v mřížce: lichá poslední se neroztáhne přes celou šířku. */
export function GridCell({ children }: { children: React.ReactNode }) {
  const columns = useColumns();
  if (!columns) return <>{children}</>;
  return <View style={styles.gridCell}>{children}</View>;
}

/** výška záhlaví na telefonu; bez nadpisu a linky stačí výška ikon */
export const HEADER_H = 52;
export const HEADER_PLAIN_H = 44;

export function Header({
  title,
  left,
  right,
  center,
  sub,
  alignLeft,
  plain,
}: {
  title?: string;
  /** na telefonu bez linky pod záhlavím */
  plain?: boolean;
  /** malý řádek pod nadpisem (aktivita přítele) */
  sub?: React.ReactNode;
  left?: React.ReactNode;
  right?: React.ReactNode;
  center?: React.ReactNode;
  /** nadpis hned za šipkou zpět (chat), jinak je uprostřed */
  alignLeft?: boolean;
}) {
  const { colors } = useSettings();
  const desktop = useIsDesktop();
  // počítač: velký nadpis vlevo nad obsahem, bez linky přes celou šířku
  if (desktop && !alignLeft)
    return (
      <View style={styles.headerDesktop}>
        {left}
        <View style={{ flex: 1, alignItems: 'flex-start' }}>
          {title !== undefined ? (
            <T v="h1" numberOfLines={1}>
              {title}
            </T>
          ) : (
            center
          )}
          {sub}
        </View>
        {right}
      </View>
    );
  return (
    <View
      style={[
        styles.header,
        { borderBottomColor: colors.border, backgroundColor: colors.bg },
        plain && { borderBottomWidth: 0, height: HEADER_PLAIN_H },
      ]}
    >
      <View style={[styles.headerSide, alignLeft && styles.headerSideTight]}>{left}</View>
      <View style={[styles.headerCenter, alignLeft && { flexGrow: 1, alignItems: 'flex-start' }]}>
        {center ?? (
          // v chatu je nadpisem jméno člověka, to zůstává běžným písmem
          <T v="h3" numberOfLines={1} style={!alignLeft && { fontFamily: FONTS.logo, fontSize: 20, lineHeight: 28, paddingHorizontal: 3 }}>
            {title}
          </T>
        )}
        {sub}
      </View>
      <View style={[styles.headerSide, { justifyContent: 'flex-end' }, alignLeft && styles.headerSideTight]}>{right}</View>
    </View>
  );
}

export function Card({
  children,
  style,
  onPress,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
}) {
  const { colors } = useSettings();
  const s = [styles.card, { backgroundColor: colors.surface, borderColor: colors.outline }, style];
  if (onPress)
    return (
      <PressScale onPress={onPress} style={s} scaleTo={0.98}>
        {children}
      </PressScale>
    );
  return <View style={s}>{children}</View>;
}

/** Pressable, který se při stisku pružně zmáčkne (hmatová odezva jako u nativních aplikací). */
export function PressScale({
  children,
  onPress,
  style,
  scaleTo = 0.96,
  disabled,
  accessibilityLabel,
  accessibilityRole = 'button',
  busy,
}: {
  children: React.ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
  disabled?: boolean;
  accessibilityLabel?: string;
  accessibilityRole?: 'button' | 'tab' | 'link';
  busy?: boolean;
}) {
  const [scale] = React.useState(() => new Glide(1, 0.001));
  const ref = useGlideRef(scale, SCALE);
  return (
    <AnimatedPressable
      ref={ref}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      aria-disabled={!!disabled}
      aria-busy={busy}
      disabled={disabled}
      onPress={onPress}
      // odezva hned při dotyku; pružina bez překmitu, kterou jde kdykoli otočit
      onPressIn={() => scale.to(scaleTo, { response: 0.15 })}
      onPressOut={() => scale.to(1, { response: 0.3 })}
      style={[style, glideStyle(scale, SCALE)]}
    >
      {children}
    </AnimatedPressable>
  );
}

const SCALE: Track = { input: [0, 1], scale: [0, 1], extend: true };
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const ICON_OUT: Track = { input: [0, 0.6], opacity: [1, 0], scale: [1, 0.5] };
const ICON_IN: Track = { input: [0.2, 1], opacity: [0, 1], scale: [0.5, 1] };

/** Ikona, která se při změně (☐ → ☑, ♡ → ♥) nepřepne skokem: stará se zmenší a zmizí, nová na jejím místě vyroste. */
export function SwapIcon({ name, size = 24, color }: { name: IconName; size?: number; color?: string }) {
  const { colors } = useSettings();
  const c = color ?? colors.text;
  const [icon, setIcon] = React.useState<{
    now: { name: IconName; color: string };
    was: { name: IconName; color: string } | null;
  }>({
    now: { name, color: c },
    was: null,
  });
  if (icon.now.name !== name) setIcon({ now: { name, color: c }, was: icon.now });
  else if (icon.now.color !== c) setIcon({ ...icon, now: { name, color: c } });
  const [p] = React.useState(() => new Glide(1, 0.01));
  const placed = React.useRef(false);
  React.useLayoutEffect(() => {
    // první zobrazení se neanimuje
    if (!placed.current) {
      placed.current = true;
      return;
    }
    p.set(0);
    p.to(1, { response: 0.28, fade: true });
  }, [name, p]);
  return (
    <View style={{ width: size, height: size }}>
      {icon.was && (
        <GlideView glide={p} track={ICON_OUT} style={StyleSheet.absoluteFill}>
          <Ionicons name={icon.was.name} size={size} color={icon.was.color} />
        </GlideView>
      )}
      <GlideView glide={p} track={ICON_IN}>
        <Ionicons name={name} size={size} color={c} />
      </GlideView>
    </View>
  );
}

export function Row({
  children,
  style,
  gap = 8,
  role,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  gap?: number;
  role?: 'tablist' | 'alert';
}) {
  return (
    <View role={role} style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>
      {children}
    </View>
  );
}

export function Spacer({ h = 8 }: { h?: number }) {
  return <View style={{ height: h }} />;
}

/* ------------------------------ Buttons ----------------------------- */

/** nejužší telefony (starý iPhone SE, 320 px): vedle sebe se vejde o dost méně */
export const useNarrow = () => useWindowDimensions().width < 350;

export function Button({
  title,
  onPress,
  kind = 'primary',
  icon,
  disabled,
  loading,
  small,
  style,
  textColor,
}: {
  title: string;
  /** když vrátí Promise, tlačítko je do jejího dokončení zamčené (dvojí klepnutí nic neodešle dvakrát) */
  onPress?: () => void | Promise<unknown>;
  kind?: 'primary' | 'secondary' | 'ghost' | 'danger';
  /** barva textu a ikony (např. na tmavém pozadí) */
  textColor?: string;
  icon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors, tap } = useSettings();
  const narrow = useNarrow();
  const busyRef = React.useRef(false);
  const [busy, setBusy] = React.useState(false);
  const press = () => {
    if (busyRef.current) return;
    tap();
    const r = onPress?.();
    if (r && typeof (r as Promise<unknown>).then === 'function') {
      busyRef.current = true;
      setBusy(true);
      (r as Promise<unknown>).finally(() => {
        busyRef.current = false;
        setBusy(false);
      });
    }
  };
  const showSpinner = loading || busy;
  // velké hlavní tlačítko má písmo loga
  const loud = kind === 'primary' && !small;
  const bg =
    kind === 'primary'
      ? colors.primary
      : kind === 'secondary'
        ? colors.primarySoft
        : kind === 'danger'
          ? colors.danger
          : 'transparent';
  const fg =
    textColor ??
    (kind === 'primary' || kind === 'danger' ? colors.onPrimary : kind === 'secondary' ? colors.support : colors.primaryText);
  return (
    <PressScale
      disabled={disabled || showSpinner}
      accessibilityLabel={title}
      busy={showSpinner}
      onPress={press}
      style={[
        styles.btn,
        small && styles.btnSmall,
        narrow && styles.btnNarrow,
        { backgroundColor: bg, opacity: disabled ? 0.45 : 1 },
        style,
      ]}
    >
      {showSpinner ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon && <Ionicons name={icon} size={small ? 16 : 19} color={fg} />}
          {/* na úzkém displeji se text radši zalomí, než aby se usekl */}
          <RNText
            numberOfLines={2}
            style={[{ color: fg, fontFamily: FONTS.bold, fontSize: small ? 13 : 15, flexShrink: 1, textAlign: 'center' }, loud && { fontFamily: FONTS.logo, fontSize: 18 }]}
          >
            {title}
          </RNText>
        </>
      )}
    </PressScale>
  );
}

/** Kulaté − a + u čísla, které se mění po krocích. Dotyková plocha je 44 × 44. */
export function StepButton({ icon, label, onPress }: { icon: 'add' | 'remove'; label?: string; onPress: () => void }) {
  const { colors, tap, t } = useSettings();
  const what = t(icon === 'add' ? 'common.more' : 'common.less');
  return (
    <PressScale
      accessibilityLabel={label ? `${label}: ${what}` : what}
      onPress={() => {
        tap();
        onPress();
      }}
      style={[styles.step, { backgroundColor: colors.primarySoft }]}
    >
      <HitArea slop={6} />
      <Ionicons name={icon} size={18} color={colors.support} />
    </PressScale>
  );
}

export function IconButton({
  name,
  onPress,
  size = 24,
  color,
  label,
  style,
}: {
  name: IconName;
  onPress?: () => void;
  size?: number;
  color?: string;
  label?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors, tap } = useSettings();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      // dotyková plocha aspoň 44 × 44 bodů, i když je ikona menší
      hitSlop={Math.max(6, Math.ceil((44 - size - 8) / 2))}
      onPress={() => {
        tap();
        onPress?.();
      }}
      style={({ pressed }) => [{ padding: 4, opacity: pressed ? 0.5 : 1 }, style]}
    >
      <HitArea slop={Math.max(6, Math.ceil((44 - size - 8) / 2))} />
      <Ionicons name={name} size={size} color={color ?? colors.text} />
    </Pressable>
  );
}

/* ------------------------------ Inputs ------------------------------ */

export function Field({
  label,
  hint,
  style,
  inputStyle,
  face,
  ...props
}: TextInputProps & {
  label?: string;
  hint?: string;
  style?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
  /** dopočítaná hodnota (protáčecí číslo): je vidět místo textu, dokud se do pole nepíše */
  face?: React.ReactNode;
}) {
  const { colors } = useSettings();
  // aktivní pole má modrý rámeček (místo výchozího černého obrysu prohlížeče)
  const [focused, setFocused] = React.useState(false);
  return (
    <View style={[{ gap: 8 }, style]}>
      {label && (
        <T v="label" muted>
          {label}
        </T>
      )}
      <TextInput
        placeholderTextColor={colors.textMuted}
        accessibilityLabel={label}
        {...props}
        onFocus={(e) => {
          setFocused(true);
          props.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          props.onBlur?.(e);
        }}
        style={[
          styles.input,
          webNoOutline,
          { color: colors.text, backgroundColor: colors.surface, borderColor: focused ? colors.primary : colors.border },
          props.multiline && { minHeight: 80, textAlignVertical: 'top', paddingTop: 12 },
          inputStyle,
          !!face && !focused && { color: 'transparent' },
        ]}
      />
      {!!face && !focused && (
        <View pointerEvents="none" aria-hidden style={[styles.input, styles.face]}>
          {face}
        </View>
      )}
      {hint && (
        <T v="caption" muted>
          {hint}
        </T>
      )}
    </View>
  );
}

export function SearchBar({
  value,
  onChangeText,
  placeholder,
  onFocus,
  onClose,
  autoFocus,
  inputRef,
}: {
  value: string;
  onChangeText: (s: string) => void;
  placeholder: string;
  onFocus?: () => void;
  /** otevřené hledání: křížek je vidět pořád, smaže text a hledání zavře */
  onClose?: () => void;
  autoFocus?: boolean;
  inputRef?: React.Ref<React.ComponentRef<typeof TextInput>>;
}) {
  const { colors, t } = useSettings();
  return (
    <View style={[styles.search, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Ionicons name="search" size={18} color={colors.textMuted} />
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        accessibilityLabel={placeholder}
        placeholderTextColor={colors.textMuted}
        onFocus={onFocus}
        autoFocus={autoFocus}
        autoCorrect={false}
        returnKeyType="search"
        style={[{ flex: 1, minWidth: 0, color: colors.text, fontFamily: FONTS.regular, fontSize: 16, paddingVertical: 0, minHeight: 22 }, webNoOutline]}
      />
      {(onClose || value.length > 0) && (
        <IconButton
          name="close-circle"
          size={18}
          color={colors.textMuted}
          label={onClose ? t('common.close') : t('common.delete')}
          onPress={onClose ?? (() => onChangeText(''))}
        />
      )}
    </View>
  );
}

/** o kolik přesahuje dotyková plocha přepínače jeho okraj, aby měla 44 bodů na výšku */
const SEGMENT_SLOP = { top: 3, bottom: 3 };
/** tah po přepínači nepřepíná sekce pod ním */
const NO_SWIPE = (Platform.OS === 'web' ? { dataSet: { noswipe: '1' } } : {}) as object;

/**
 * Přepínač v iOS stylu. Dlaždice jde chytit a přetáhnout. S `pager` (viz `Sections`) jede zároveň s obsahem sekcí.
 */
export function Segmented<K extends string>({
  options,
  value,
  onChange,
  style,
  pager,
}: {
  options: { key: K; label: string; icon?: IconName }[];
  value: K;
  onChange: (k: K) => void;
  style?: StyleProp<ViewStyle>;
  pager?: Pager;
}) {
  const { colors, tap } = useSettings();
  const desktop = useIsDesktop();
  const count = options.length;
  const index = Math.max(
    0,
    options.findIndex((o) => o.key === value),
  );
  const [own] = React.useState(() => new Pager(index));
  const move = pager ?? own;
  const near = React.useSyncExternalStore(move.subscribe, move.getNear, move.getNear);
  const lit = Math.min(near ?? index, count - 1);

  // výběr se změnil (nebo ho obrazovka nepřijala): dlaždice dojede k němu
  React.useEffect(() => {
    move.setNear(null);
    if (move.thumb.target !== index) move.thumb.to(index, PAGE_SPRING);
  }, [index, move]);
  React.useEffect(() => {
    if (near === null || near === index) return;
    const id = setTimeout(() => {
      if (move.page.moving || move.thumb.moving) return;
      move.setNear(null);
      move.thumb.to(index, PAGE_SPRING);
    }, 1500);
    return () => clearTimeout(id);
  }, [near, index, move]);

  const select = (i: number, velocity?: number) => {
    // dlaždice vyrazí hned, obsah se vykresluje až po prvním snímku pohybu
    move.ask(null);
    move.setNear(i === index ? null : i);
    move.thumb.to(i, { ...PAGE_SPRING, velocity });
    const k = options[i].key;
    if (k !== value) afterPaint(() => (pager ? React.startTransition(() => onChange(k)) : onChange(k)));
  };

  // šířka jedné položky: na webu ji spočítá prohlížeč, v aplikaci se měří
  const [w, setW] = React.useState(0);
  const box = React.useRef({ x: 0, item: 1 });
  const base = React.useRef(0);
  const measure = (el: Element | null) => {
    const r = el?.closest('[role=tablist]')?.getBoundingClientRect();
    if (r) box.current = { x: r.left + 3, item: (r.width - 6) / count };
  };
  const { ref, panHandlers } = useDrag('x', {
    accept: (x, _y, el) => {
      measure(el);
      // chytit jde jen dlaždice, jinde na přepínači se klepe
      return !el || Math.floor((x - box.current.x) / box.current.item) === lit;
    },
    start: () => {
      base.current = move.thumb.stop();
    },
    move: (dx) => {
      const raw = base.current + dx / box.current.item;
      const inside = Math.min(count - 1, Math.max(0, raw));
      // za krajem přepínače dlaždice jen lehce zapruží
      move.thumb.set(inside + rubberband(raw - inside, 0.1));
      const i = Math.round(inside);
      if (i !== lit) tap();
      move.setNear(i);
    },
    end: (v) => {
      const at = move.thumb.value;
      select(settle(at, project(v, 0.99) / box.current.item, 0, count - 1), v / box.current.item);
    },
    cancel: () => select(index),
  });

  const web = Platform.OS === 'web';
  const track: Track = web
    ? { input: [0, 1], translateX: [0, 100], percent: true, extend: true }
    : { input: [0, 1], translateX: [0, w], extend: true };
  return (
    <View
      ref={ref}
      {...panHandlers}
      {...NO_SWIPE}
      accessibilityRole="tablist"
      onLayout={(e) => {
        if (web) return;
        const item = (e.nativeEvent.layout.width - 6) / count;
        box.current.item = item;
        setW(item);
      }}
      style={[styles.segment, { backgroundColor: colors.segmentTrack }, desktop && styles.segmentDesktop, style]}
    >
      <GlideView
        glide={move.thumb}
        track={track}
        pointerEvents="none"
        style={[
          styles.segmentThumb,
          { width: web ? (`calc((100% - 6px) / ${count})` as unknown as number) : w, backgroundColor: colors.segmentThumb },
          SEGMENT_SHADOW,
        ]}
      />
      {options.map((o, i) => {
        const on = i === lit;
        return (
          <Pressable
            key={o.key}
            accessibilityRole="tab"
            aria-selected={on}
            hitSlop={SEGMENT_SLOP}
            onPress={() => {
              tap();
              select(i);
            }}
            style={({ pressed }) => [styles.segmentItem, pressed && !on && { opacity: 0.5 }]}
          >
            <HitArea slop={SEGMENT_SLOP} />
            {o.icon && <Ionicons name={o.icon} size={16} color={on ? colors.segmentOn : colors.textMuted} />}
            <RNText
              numberOfLines={1}
              style={{ color: on ? colors.segmentOn : colors.textMuted, fontFamily: FONTS.bold, fontSize: 13, lineHeight: 18 }}
            >
              {o.label}
            </RNText>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Chip({
  label,
  on,
  onPress,
  icon,
  fill,
}: {
  label: React.ReactNode;
  on?: boolean;
  onPress?: () => void;
  icon?: IconName;
  /** sedm dnů v řádku: všechny stejně široké, ať se vejdou v každém jazyce */
  fill?: boolean;
}) {
  const { colors, tap } = useSettings();
  return (
    <Pressable
      accessibilityRole="button"
      {...pressed(!!on)}
      hitSlop={6}
      onPress={() => {
        tap();
        onPress?.();
      }}
      style={[
        styles.chip,
        fill && { flex: 1, justifyContent: 'center', paddingHorizontal: 0 },
        { borderColor: on ? colors.picked : colors.border, backgroundColor: on ? colors.picked : colors.surface },
      ]}
    >
      <HitArea slop={6} />
      {icon && <Ionicons name={icon} size={14} color={on ? colors.onPrimary : colors.text} />}
      <RNText style={{ color: on ? colors.onPrimary : colors.text, fontFamily: FONTS.semi, fontSize: 13 }}>{label}</RNText>
    </Pressable>
  );
}

/* ------------------------------ Display ----------------------------- */

function AvatarImage({
  uri,
  color,
  name,
  size = 44,
  ring,
  onDark,
}: {
  uri?: string | null;
  color?: AvatarColor | null;
  name?: string;
  size?: number;
  ring?: boolean;
  onDark?: boolean;
}) {
  const { colors, isDark } = useSettings();
  // tmavě modré kolečko by na tmavém pozadí splynulo, tak má tenký světlý okraj
  const edge = (isDark || onDark) && (!color || color === 'blue');
  const initials = (name ?? '?')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join('');
  const inner = uri ? (
    <Image source={{ uri }} style={{ width: size, height: size, borderRadius: size / 2 }} contentFit="cover" transition={150} />
  ) : (
    <View
      // jméno je vždy napsané vedle, iniciály by čtečka četla navíc
      aria-hidden
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color ? AVATAR_COLORS[color] : colors.supportFill,
        borderWidth: edge ? 1 : 0,
        borderColor: 'rgba(255,255,255,0.4)',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <RNText style={{ color: FLAG.white, fontFamily: FONTS.bold, fontSize: size * 0.38 }}>{initials || '?'}</RNText>
    </View>
  );
  if (!ring) return inner;
  return <View style={{ padding: 3, borderRadius: size, borderWidth: 2.5, borderColor: colors.primary }}>{inner}</View>;
}

export function Avatar({
  online,
  ...props
}: {
  uri?: string | null;
  /** barva kolečka, když chybí fotka */
  color?: AvatarColor | null;
  name?: string;
  size?: number;
  ring?: boolean;
  /** kolečko leží na tmavé ploše i ve světlém režimu (videa) */
  onDark?: boolean;
  /** zelená tečka vpravo dole – přítel je teď v aplikaci */
  online?: boolean;
}) {
  if (!online) return <AvatarImage {...props} />;
  const dot = Math.max(10, Math.round((props.size ?? 44) * 0.28));
  return (
    <View>
      <AvatarImage {...props} />
      <OnlineDot size={dot} />
    </View>
  );
}

function OnlineDot({ size }: { size: number }) {
  const { colors } = useSettings();
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        right: 0,
        bottom: 0,
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: colors.success,
        borderWidth: Math.max(2, size * 0.18),
        borderColor: colors.bg,
      }}
    />
  );
}

export function Stat({ value, label }: { value: string | number; label: string }) {
  return (
    <View style={{ alignItems: 'center', minWidth: 44 }}>
      <T v="h2" numberOfLines={1}>
        {value}
      </T>
      <T v="caption" muted>
        {label}
      </T>
    </View>
  );
}

export function SectionTitle({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <Row style={{ justifyContent: 'space-between', marginTop: 8 }}>
      <T v="label" muted>
        {children}
      </T>
      {right}
    </Row>
  );
}

export function Empty({ icon = 'albums-outline', text, action }: { icon?: IconName; text: string; action?: React.ReactNode }) {
  const { colors } = useSettings();
  return (
    <View style={{ alignItems: 'center', padding: 28, gap: 12 }}>
      <View
        style={{
          width: 64,
          height: 64,
          borderRadius: 32,
          backgroundColor: colors.primarySoft,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Ionicons name={icon} size={30} color={colors.support} />
      </View>
      <T muted style={{ textAlign: 'center' }}>
        {text}
      </T>
      {action}
    </View>
  );
}

/** Načtení ze serveru se nepovedlo: proč a tlačítko Zkusit znovu. */
export function LoadFailed({ text, onRetry }: { text: string; onRetry: () => void }) {
  const { t } = useSettings();
  return (
    <Empty
      icon="cloud-offline-outline"
      text={text}
      action={<Button small icon="refresh" title={t('common.retry')} onPress={onRetry} />}
    />
  );
}

export function Banner({
  text,
  error,
  icon = error ? 'alert-circle-outline' : 'information-circle-outline',
  onPress,
}: {
  text: string;
  /** celý pruh jde klepnout a něco otevře */
  onPress?: () => void;
  /** něco se nepovedlo nebo chybí: červeně, čtečka to přečte hned */
  error?: boolean;
  icon?: IconName;
}) {
  const { colors } = useSettings();
  const color = error ? colors.dangerText : colors.support;
  const row = (
    <Row
      role={error ? 'alert' : undefined}
      style={{ backgroundColor: error ? colors.dangerSoft : colors.primarySoft, padding: 12, ...rounded(radius.md) }}
    >
      <Ionicons name={icon} size={18} color={color} />
      <T v="small" style={{ flex: 1 }} color={color}>
        {text}
      </T>
      {onPress && <Ionicons name="chevron-forward" size={18} color={color} />}
    </Row>
  );
  return onPress ? <PressScale onPress={onPress}>{row}</PressScale> : row;
}

/* ---------------------------- List rows ----------------------------- */

export function ListGroup({ children, title }: { children: React.ReactNode; title?: string }) {
  const { colors } = useSettings();
  return (
    <View style={{ gap: 8 }}>
      {title && (
        <T v="label" muted style={{ marginLeft: 4 }}>
          {title}
        </T>
      )}
      <View style={[styles.group, { backgroundColor: colors.surface, borderColor: colors.outline }]}>
        <Rows>{children}</Rows>
      </View>
    </View>
  );
}

/** Řádky oddělené tenkou čarou; `top` ji přidá i nad první (rozbalený obsah pod řádkem). */
export function Rows({ children, top }: { children: React.ReactNode; top?: boolean }) {
  const { colors } = useSettings();
  return React.Children.toArray(children)
    .filter(Boolean)
    .map((c, i) => (
      <View key={i}>
        {(top || i > 0) && <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginLeft: 16 }} />}
        {c}
      </View>
    ));
}

/** web: prvek je jen na dívání (nejde na něj klávesnice, čtečka ho přeskočí, klepnutí dostane řádek) */
const hideFromWebFocus = (node: unknown) => {
  if (Platform.OS === 'web') (node as HTMLElement | null)?.closest('div')?.setAttribute('inert', '');
};

export function ListItem({
  icon,
  title,
  subtitle,
  value,
  onPress,
  toggle,
  onToggle,
  danger,
  right,
  left,
  wrap,
  expanded,
}: {
  icon?: IconName;
  /** řádek rozbaluje obsah pod sebou: šipka míří dolů nebo nahoru */
  expanded?: boolean;
  /** dlouhý název (např. prohlášení) se zobrazí celý, bez zkrácení na dva řádky */
  wrap?: boolean;
  /** vlastní prvek vlevo (např. logo klubu) místo ikony */
  left?: React.ReactNode;
  title: string;
  subtitle?: string;
  value?: string;
  onPress?: () => void;
  toggle?: boolean;
  onToggle?: (v: boolean) => void;
  danger?: boolean;
  right?: React.ReactNode;
}) {
  const { colors, tap } = useSettings();
  const color = danger ? colors.dangerText : colors.text;
  // u přepínačů jde o vysvětlení nastavení – nezkracuje se
  const full = wrap || toggle !== undefined;
  // krátká hodnota (2:00, 84 kg) se ukáže vždy celá; dlouhá (název klubu) dostane všechno, co nepotřebuje název, a zkrátí se
  const long = !!value && value.length > 9;
  // kde by z ní zbylo pár písmen (nejužší telefony, dlouhý název), jde pod název
  const { width } = useWindowDimensions();
  const under = long && !subtitle && width < (title.length > 20 ? 400 : 350);
  const longValue = long && !under;
  const content = (
    <Row style={{ paddingVertical: 12, paddingHorizontal: 16, minHeight: 52 }} gap={12}>
      {left}
      {icon && !left && (
        <View style={styles.listIcon}>
          <Ionicons name={icon} size={20} color={danger ? colors.dangerText : colors.textMuted} />
        </View>
      )}
      <View
        style={
          longValue
            ? { flexGrow: 1, flexShrink: 0, flexBasis: 'auto', maxWidth: '55%' }
            : { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0 }
        }
      >
        <T color={color} numberOfLines={full ? undefined : 2} style={{ fontFamily: FONTS.semi }}>
          {title}
        </T>
        {(subtitle || under) && (
          <T v="caption" muted numberOfLines={full ? undefined : 2}>
            {subtitle || value}
          </T>
        )}
      </View>
      {value && !under && (
        <T
          v="small"
          muted
          numberOfLines={1}
          style={longValue ? { flexGrow: 1, flexShrink: 1, flexBasis: 'auto', textAlign: 'right' } : { flexShrink: 0 }}
        >
          {value}
        </T>
      )}
      {right}
      {toggle !== undefined && (
        <Switch
          // řádek je sám přepínač: vnitřní už jen ukazuje stav, aby nešel vybrat klávesnicí a přečíst dvakrát
          ref={onPress ? undefined : hideFromWebFocus}
          accessible={!!onPress}
          accessibilityLabel={title}
          value={toggle}
          onValueChange={(v) => {
            tap();
            onToggle?.(v);
          }}
          trackColor={{ true: colors.picked, false: colors.border }}
          thumbColor={FLAG.white}
          {...(Platform.OS === 'web' ? ({ activeThumbColor: FLAG.white } as object) : {})}
        />
      )}
      {onPress && toggle === undefined && (
        <Ionicons
          name={expanded === undefined ? 'chevron-forward' : expanded ? 'chevron-up' : 'chevron-down'}
          size={18}
          color={colors.textMuted}
        />
      )}
    </Row>
  );
  // řádek s přepínačem jde přepnout klepnutím kamkoli na řádek
  const press = onPress ?? (toggle !== undefined && onToggle ? () => onToggle(!toggle) : null);
  if (!press) return content;
  return (
    <Pressable
      accessibilityRole={toggle !== undefined && !onPress ? 'switch' : 'button'}
      aria-checked={toggle}
      aria-expanded={expanded}
      onPress={() => {
        tap();
        press();
      }}
      style={({ pressed }) => pressed && { opacity: 0.6 }}
    >
      {content}
    </Pressable>
  );
}

/* ----------------------------- Bottom sheet ------------------------- */

/**
 * Spodní panel. Jde stáhnout prstem za záhlaví i za obsah, chytit uprostřed pohybu a vrátit.
 * Zavření platí hned po puštění prstu; panel si mezitím podrží poslední obsah, takže se při odjezdu nevyprázdní.
 */
export function Sheet({
  visible,
  onClose,
  title,
  children,
  right,
  full,
}: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  right?: React.ReactNode;
  full?: boolean;
}) {
  const bottomInset = useBottomInset();
  const { colors, t } = useSettings();
  // na počítači se panel zobrazí jako dialog uprostřed obrazovky
  const desktop = useIsDesktop();
  const reduce = useReducedMotion();
  const fadeOnly = desktop || reduce;
  const [mounted, setMounted] = React.useState(visible);
  // otevření: panel se připojí hned při vykreslení, animace se spustí v efektu
  if (visible && !mounted) setMounted(true);
  /** výška panelu = jak daleko dolů musí odjet, aby zmizel */
  const [height, setHeight] = React.useState(() => Dimensions.get('window').height);
  const [y] = React.useState(() => new Glide(height));
  const [fade] = React.useState(() => new Glide(0, 0.005));
  const shown = React.useRef(false);
  const leaving = React.useRef(false);
  const sheet = React.useRef<HTMLElement>(null);
  const slide = useGlideRef(y, MOVE_Y, sheet);

  const latest = React.useRef({ fadeOnly, height, visible, onClose });
  React.useLayoutEffect(() => {
    latest.current = { fadeOnly, height, visible, onClose };
  });

  const hide = React.useCallback(
    (velocity?: number) => {
      const done = () => {
        leaving.current = false;
        // obrazovka zavření nepřijala (třeba se ptá na neuložené změny)
        if (latest.current.visible) {
          fade.to(1, { response: 0.25, fade: true });
          y.to(0);
          return;
        }
        shown.current = false;
        setMounted(false);
      };
      if (latest.current.fadeOnly) fade.to(0, { response: 0.25, fade: true, onEnd: done });
      // odjede stejnou cestou, kudy přijel, a převezme rychlost prstu
      else y.to(latest.current.height, { response: 0.3, velocity, onEnd: done });
    },
    [fade, y],
  );

  React.useLayoutEffect(() => {
    if (!visible) {
      if (shown.current && !leaving.current) hide();
      return;
    }
    leaving.current = false;
    if (fadeOnly) {
      y.set(0);
      fade.to(1, { response: 0.25, fade: true });
    } else {
      fade.set(1);
      if (!shown.current) {
        const h = sheet.current?.offsetHeight;
        if (h) setHeight(h);
        y.set(h || latest.current.height);
      }
      y.to(0);
    }
    shown.current = true;
  }, [visible, fadeOnly, fade, y, hide]);

  const base = React.useRef(0);
  const [drag] = React.useState(() => ({
    // chycení uprostřed pohybu: pokračuje se z místa, kde panel právě je
    start: () => {
      base.current = y.stop();
    },
    move: (dy: number) => {
      const to = base.current + dy;
      // dolů jde panel s prstem 1 : 1, nahoru jen pruží
      y.set(to < 0 ? rubberband(to, latest.current.height * 0.25) : to);
    },
    end: (v: number) => {
      // rozhoduje, kam by panel setrvačností dojel, ne jen kde ho pustí prst
      if (y.value + project(v) > Math.min(latest.current.height * 0.5, 200)) {
        leaving.current = true;
        hide(v);
        afterPaint(() => latest.current.onClose());
      } else y.to(0, { response: 0.3, damping: 0.85, velocity: v });
    },
    cancel: () => y.to(0, { response: 0.3 }),
  }));
  // eslint-disable-next-line react-hooks/refs -- ref se čte jen v obsluze tažení, ne při vykreslení
  const [pan] = React.useState(() =>
    PanResponder.create({
      // úchyt a záhlaví patří jen panelu: dotyk se převezme hned (tlačítko zavřít uvnitř má přednost)
      onStartShouldSetPanResponder: () => !latest.current.fadeOnly,
      onMoveShouldSetPanResponder: (_, g) => !latest.current.fadeOnly && Math.abs(g.dy) > 6 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderGrant: drag.start,
      onPanResponderMove: (_, g) => drag.move(g.dy),
      onPanResponderRelease: (_, g) => drag.end(g.vy * 1000),
      onPanResponderTerminate: drag.cancel,
    }),
  );

  // web: panel jde stáhnout i za obsah, ne jen za záhlaví
  const [handle, setHandle] = React.useState<HTMLElement | null>(null);
  React.useEffect(() => {
    const root = sheet.current;
    if (Platform.OS !== 'web' || !root || !handle || fadeOnly) return;
    return attachPullToClose(root, handle, drag);
  }, [handle, fadeOnly, drag]);

  return (
    <Modal visible={mounted} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <GlideView glide={fade} track={FADE} style={{ flex: 1 }}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
          <GlideView
            glide={y}
            track={{ input: [0, height], opacity: [1, 0] }}
            style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]}
          >
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel={t('common.close')}
            />
          </GlideView>
          <View
            style={{ flex: 1, justifyContent: desktop ? 'center' : 'flex-end', alignItems: desktop ? 'center' : undefined }}
            pointerEvents="box-none"
          >
            <Animated.View
              ref={slide}
              onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
              style={[
                styles.sheet,
                { backgroundColor: colors.bg, paddingBottom: Math.max(bottomInset, 16), maxHeight: '92%' },
                full && { height: '92%' },
                desktop && { width: 520, maxHeight: '86%', ...rounded(radius.sheet), paddingTop: 16 },
                desktop && full && { height: '86%' },
                glideStyle(y, MOVE_Y),
              ]}
            >
              <Hold active={visible}>
                {/* panel jde stáhnout dolů za úchyt i za záhlaví */}
                <View ref={setHandle as (n: unknown) => void} {...pan.panHandlers} style={NO_SELECT}>
                  {!desktop && (
                    <View style={styles.grabberArea}>
                      <View style={[styles.grabber, { backgroundColor: colors.border }]} />
                    </View>
                  )}
                  {(title || right) && (
                    <Row style={{ justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 8 }}>
                      <T v="h3" style={{ flex: 1 }}>
                        {title}
                      </T>
                      {right ?? <IconButton name="close" onPress={onClose} label={t('common.close')} />}
                    </Row>
                  )}
                </View>
                {children}
              </Hold>
              {/* při vytažení nad kraj není pod panelem mezera */}
              {!desktop && <View style={[styles.sheetTail, { backgroundColor: colors.bg }]} />}
            </Animated.View>
          </View>
        </KeyboardAvoidingView>
      </GlideView>
    </Modal>
  );
}

/** Kostra obsahu místo točícího se kolečka: ukazuje, jak bude stránka vypadat, než se načte. */
export function Skeleton({
  width = '100%',
  height = 14,
  r = radius.xs,
  style,
}: {
  width?: number | `${number}%`;
  height?: number;
  r?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useSettings();
  const pulse = React.useContext(PulseContext);
  return (
    <Animated.View
      style={[
        // kolečko zůstane kolečkem, spojité rohy má jen obdélník
        { width, height, ...(r * 2 >= height ? { borderRadius: r } : rounded(r)), backgroundColor: colors.primarySoft },
        pulse === 'css' ? pulseStyles.on : pulse && { opacity: pulse },
        style,
      ]}
    />
  );
}

const PulseContext = React.createContext<Animated.AnimatedInterpolation<number> | 'css' | null>(null);

/** web: pulzování řídí prohlížeč, aby běželo i během načítání */
const pulseStyles = StyleSheet.create({
  on: {
    animationKeyframes: [{ '0%': { opacity: 1 }, '50%': { opacity: 0.55 }, '100%': { opacity: 1 } }],
    animationDuration: '1.6s',
    animationIterationCount: 'infinite',
    animationTimingFunction: 'ease-in-out',
  } as object,
});

/** Jemné pulzování kostry (při omezení pohybu stojí). */
export function SkeletonGroup({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion();
  const { t } = useSettings();
  const [v] = React.useState(() => new Animated.Value(0));
  React.useEffect(() => {
    if (reduce || Platform.OS === 'web') return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 800, useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration: 800, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reduce, v]);
  const opacity = React.useMemo(() => v.interpolate({ inputRange: [0, 1], outputRange: [1, 0.55] }), [v]);
  return (
    <PulseContext.Provider value={reduce ? null : Platform.OS === 'web' ? 'css' : opacity}>
      <View accessibilityRole="progressbar" accessibilityLabel={t('common.loading')} aria-busy={true}>
        {children}
      </View>
    </PulseContext.Provider>
  );
}

/** Pruh postupu (0–1). Výplň se posouvá, nemění šířku, takže neběží přepočet rozložení. */
export function ProgressBar({
  value,
  color,
  track,
  height = 6,
}: {
  value: number;
  color?: string;
  track?: string;
  height?: number;
}) {
  const { colors } = useSettings();
  const reduce = useReducedMotion();
  const done = Math.max(0, Math.min(1, value)) * 100;
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(done) }}
      style={{ height, borderRadius: radius.pill, backgroundColor: track ?? colors.primarySoft, overflow: 'hidden' }}
    >
      <View
        style={[
          { height, backgroundColor: color ?? colors.primary, transform: [{ translateX: `${done - 100}%` }] },
          !reduce && webSlide,
        ]}
      />
    </View>
  );
}

const webSlide = (
  Platform.OS === 'web'
    ? { transitionProperty: 'transform', transitionDuration: '250ms', transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)' }
    : {}
) as ViewStyle;

/** Tvar řádku kostry: `media` je obrázek vlevo (šířka, výška, zaoblení), `lines` výšky řádků textu. */
type SkeletonShape = {
  height: number;
  media?: [number, number, number];
  lines: number[];
  box?: 'card' | 'tile' | 'group';
  gap?: number;
  /** odsazení obsahu řádku od kraje */
  pad?: number;
  /** mezera nad prvním řádkem */
  top?: number;
  rows: number;
};

/** Stejné rozměry jako hotový obsah, aby po načtení nic neposkočilo. Změníš-li řádek seznamu, uprav i tady. */
const SKELETONS = {
  /** karta s fotkou a dvěma řádky (svěřenci) */
  card: { height: 81, media: [44, 44, 22], lines: [14, 11], box: 'card', gap: 12, pad: 16, rows: 3 },
  /** nízká karta s jedním řádkem (poslané plány) */
  plan: { height: 71, media: [20, 20, 6], lines: [14], box: 'card', gap: 12, pad: 16, rows: 1 },
  /** karta závodu se čtvercem vlevo */
  event: { height: 103, media: [56, 60, radius.md], lines: [16, 11, 14], box: 'card', gap: 12, pad: 16, rows: 6 },
  /** novinka: datum, nadpis a úryvek */
  news: { height: 211, lines: [11, 16, 16, 11, 11, 11], box: 'card', gap: 12, pad: 16, rows: 3 },
  /** zaškrtávací řádek (skupiny, posílání plánu) */
  check: { height: 63, media: [36, 36, 18], lines: [14], box: 'tile', gap: 16, pad: 12, rows: 4 },
  /** řádky v jednom rámečku (ListGroup) */
  group: { height: 61, media: [36, 36, 18], lines: [14, 11], box: 'group', pad: 16, rows: 3 },
  /** volné řádky bez rámečku */
  chat: { height: 68, media: [52, 52, 26], lines: [14, 11], top: 4, rows: 6 },
  person: { height: 73, media: [48, 48, 24], lines: [14, 11, 11], top: 4, rows: 6 },
  search: { height: 64, media: [40, 40, 20], lines: [14, 11], top: 0, rows: 6 },
  line: { height: 61, lines: [14, 11], pad: 16, rows: 6 },
} satisfies Record<string, SkeletonShape>;

const LINE_WIDTHS = ['70%', '45%', '60%', '55%', '80%', '50%', '65%'] as const;

/**
 * Načítání seznamu: řádky ve tvaru toho, co se načítá (`like`).
 * `inset={false}`, když má okraj už seznam nebo stránka kolem.
 */
export function Loading({
  like = 'card',
  rows,
  inset = true,
}: {
  like?: keyof typeof SKELETONS;
  rows?: number;
  inset?: boolean;
}) {
  const { colors } = useSettings();
  const s: SkeletonShape = SKELETONS[like];
  const box: StyleProp<ViewStyle> =
    s.box === 'card'
      ? [styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]
      : s.box === 'tile'
        ? { ...rounded(radius.md), borderWidth: 1.5, backgroundColor: colors.surface, borderColor: colors.border }
        : undefined;
  const list = Array.from({ length: rows ?? s.rows }, (_, i) => (
    <View
      key={i}
      style={[
        box,
        {
          height: s.height,
          paddingVertical: 0,
          paddingHorizontal: s.pad ?? 0,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
        },
      ]}
    >
      {s.media && <Skeleton width={s.media[0]} height={s.media[1]} r={s.media[2]} />}
      <View style={{ flex: 1, gap: 8 }}>
        {s.lines.map((h, n) => (
          <Skeleton key={n} width={LINE_WIDTHS[(i * 3 + n) % LINE_WIDTHS.length]} height={h} />
        ))}
      </View>
    </View>
  ));
  return (
    <SkeletonGroup>
      <View style={[{ gap: s.gap ?? 0 }, inset && { paddingHorizontal: 16, paddingTop: s.top ?? 16 }]}>
        {s.box === 'group' ? (
          <View style={[styles.group, { backgroundColor: colors.surface, borderColor: colors.border }]}>{list}</View>
        ) : (
          list
        )}
      </View>
    </SkeletonGroup>
  );
}

/** na webu se při tažení úchytu neoznačuje text a Safari tah nevezme jako posun stránky */
const NO_SELECT = (Platform.OS === 'web' ? { userSelect: 'none', cursor: 'grab', touchAction: 'none' } : {}) as ViewStyle;

/** vybraná dlaždice přepínače se jemně zvedá nad podklad (jako systémový přepínač na iPhonu) */
const SEGMENT_SHADOW: ViewStyle = { boxShadow: '0 1px 3px rgba(11,27,51,0.14), 0 1px 1px rgba(11,27,51,0.06)' };

/** na webu skryje výchozí rámeček prohlížeče u vstupních polí */
export const webNoOutline = (Platform.OS === 'web' ? { outlineStyle: 'none' } : {}) as TextStyle;

const styles = StyleSheet.create({
  header: {
    height: HEADER_H,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  gridCell: { flex: 1, maxWidth: '50%' },
  headerDesktop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 60,
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 4,
  },
  // kraje si dělí zbylé místo napůl (nadpis je uprostřed), ale nikdy nejsou užší než jejich tlačítka;
  // dlouhý nadpis tak dostane všechno místo, které zbývá
  headerSide: {
    flexGrow: 1,
    flexShrink: 0,
    flexBasis: 0,
    minWidth: (Platform.OS === 'web' ? 'auto' : 72) as number,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerSideTight: { flexGrow: 0, flexBasis: 'auto', minWidth: 0 },
  headerCenter: { flexShrink: 1, minWidth: 0, alignItems: 'center', paddingHorizontal: 8 },
  card: { ...rounded(radius.lg), borderWidth: 1.5, padding: 16, gap: 8 },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
    minHeight: 48,
    ...rounded(radius.md),
  },
  step: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  btnNarrow: { paddingHorizontal: 8, gap: 6 },
  btnSmall: { minHeight: 36, paddingHorizontal: 12, ...rounded(radius.md) },
  face: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderColor: 'transparent',
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
  },
  input: {
    borderWidth: 1,
    ...rounded(radius.md),
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontFamily: FONTS.regular,
    fontSize: 16,
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    ...rounded(radius.md),
    paddingHorizontal: 12,
    height: 48,
  },
  segment: { flexDirection: 'row', padding: 3, ...rounded(radius.md) },
  /** na počítači se přepínač neroztahuje přes celý obsah */
  segmentDesktop: { width: '100%', maxWidth: 520 },
  segmentThumb: { position: 'absolute', top: 3, bottom: 3, left: 3, ...rounded(concentric(radius.md, 3)) },
  segmentItem: {
    flex: 1,
    flexDirection: 'row',
    gap: 4,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    ...rounded(concentric(radius.md, 3)),
  },
  chip: {
    minHeight: 36,
    flexDirection: 'row',
    gap: 4,
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    borderWidth: 1,
  },
  group: { ...rounded(radius.lg), borderWidth: 1.5, overflow: 'hidden' },
  listIcon: { width: 24, alignItems: 'center', justifyContent: 'center' },
  sheetTail: { position: 'absolute', top: '100%', left: 0, right: 0, height: 160 },
  sheet: {
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    ...(Platform.OS === 'web' ? null : { borderCurve: 'continuous' as const }),
    paddingTop: 8,
  },
  grabberArea: { paddingTop: 2, paddingBottom: 12, alignItems: 'center' },
  grabber: { width: 40, height: 5, borderRadius: radius.pill },
});

/** Víceřádkové pole na webu (textarea) má jinak výchozí výšku dvou řádků; takhle začíná na jednom. */
export const WEB_ONE_ROW = (Platform.OS === 'web' ? { numberOfLines: 1 } : {}) as { numberOfLines?: number };
