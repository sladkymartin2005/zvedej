import { Ionicons } from '@expo/vector-icons';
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
} from 'react-native';
import { useBottomInset, useTopInset } from '../lib/insets';
import { attachPullToClose } from '../lib/pullToClose';
import { project, rubberband, spring, useReducedMotion } from '../lib/motion';
import { useGutterScroll } from '../lib/gutterScroll';
import { CONTENT_MAX, CONTENT_WIDE_MAX, useColumns, useIsDesktop, useWideWidth } from '../lib/layout';
import { FONTS, radius, rounded, concentric } from '../lib/theme';
import { useSettings } from '../providers/SettingsProvider';
import { HitArea } from './HitArea';
import { pressed } from '../lib/a11y';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];

/* ------------------------------- Text ------------------------------- */

type Variant = 'h1' | 'h2' | 'h3' | 'body' | 'small' | 'caption' | 'label';

const VARIANTS: Record<Variant, TextStyle> = {
  h1: { fontSize: 28, lineHeight: 33, fontFamily: FONTS.black, letterSpacing: -0.6 },
  h2: { fontSize: 22, lineHeight: 27, fontFamily: FONTS.black, letterSpacing: -0.4 },
  h3: { fontSize: 17, lineHeight: 22, fontFamily: FONTS.bold, letterSpacing: -0.1 },
  body: { fontSize: 15, lineHeight: 21 },
  small: { fontSize: 13, lineHeight: 18 },
  caption: { fontSize: 12, lineHeight: 16 },
  label: { fontSize: 12, fontFamily: FONTS.bold, letterSpacing: 0.6, textTransform: 'uppercase' },
};

/** Čísla se stejnou šířkou číslic, aby počítadla, váhy a časy při změně neposkakovala. */
export const TABULAR: TextStyle = { fontVariant: ['tabular-nums'] };

/** Nadpisy se zalamují vyváženě, aby na posledním řádku nezůstalo jedno slovo. Jednořádkové ne: `text-wrap` by zrušil zkrácení. */
const BALANCED: TextStyle = (Platform.OS === 'web' ? { textWrap: 'balance' } : {}) as TextStyle;
const HEADING = new Set<Variant>(['h1', 'h2', 'h3']);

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
            contentContainerStyle={[{ padding: 16, paddingBottom: 40, gap: 14 }, contentStyle]}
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
  gap = 14,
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

export function Header({
  title,
  left,
  right,
  center,
  alignLeft,
}: {
  title?: string;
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
        </View>
        {right}
      </View>
    );
  return (
    <View style={[styles.header, { borderBottomColor: colors.border, backgroundColor: colors.bg }]}>
      <View style={[styles.headerSide, alignLeft && { width: 'auto' }]}>{left}</View>
      <View style={[styles.headerCenter, alignLeft && { alignItems: 'flex-start', paddingHorizontal: 8 }]}>
        {center ?? (
          <T v="h3" numberOfLines={1}>
            {title}
          </T>
        )}
      </View>
      <View style={[styles.headerSide, { justifyContent: 'flex-end' }, alignLeft && { width: 'auto' }]}>{right}</View>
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

/**
 * Pressable, který se při stisku pružně zmáčkne (hmatová odezva jako u nativních aplikací).
 * Na webu i v telefonu běží animace v nativním vlákně, kde to jde.
 */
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
  const [scale] = React.useState(() => new Animated.Value(1));
  // odezva hned při dotyku; pružina bez překmitu, kterou jde kdykoli otočit
  const to = (v: number) => spring(scale, v, { response: v === 1 ? 0.3 : 0.15 }).start();
  return (
    <AnimatedPressable
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      aria-disabled={!!disabled}
      aria-busy={busy}
      disabled={disabled}
      onPress={onPress}
      onPressIn={() => to(scaleTo)}
      onPressOut={() => to(1)}
      style={[style, { transform: [{ scale }] }]}
    >
      {children}
    </AnimatedPressable>
  );
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * Ikona, která se při změně (☐ → ☑, ♡ → ♥) nepřepne skokem, ale prolne:
 * stará se zmenší a rozmaže, nová naskočí z rozmazání. Na webu s rozostřením, v telefonu bez něj.
 */
export function SwapIcon({ name, size = 24, color }: { name: IconName; size?: number; color?: string }) {
  const { colors } = useSettings();
  const reduce = useReducedMotion();
  const c = color ?? colors.text;
  const [prev, setPrev] = React.useState<{ name: IconName; color: string } | null>(null);
  const last = React.useRef({ name, color: c });
  const [p] = React.useState(() => new Animated.Value(1));
  React.useEffect(() => {
    const was = last.current;
    last.current = { name, color: c };
    if (was.name === name) return;
    setPrev(was);
    p.setValue(0);
    const anim = reduce
      ? Animated.timing(p, { toValue: 1, duration: 120, useNativeDriver: Platform.OS !== 'web' })
      : spring(p, 1, { response: 0.28 });
    anim.start(({ finished }) => finished && setPrev(null));
    return () => anim.stop();
  }, [name, c, p, reduce]);
  const blur = (from: number, to: number) =>
    Platform.OS === 'web' && !reduce
      ? { filter: p.interpolate({ inputRange: [0, 1], outputRange: [`blur(${from}px)`, `blur(${to}px)`] }) }
      : null;
  const sc = (from: number, to: number) => (reduce ? 1 : p.interpolate({ inputRange: [0, 1], outputRange: [from, to] }));
  return (
    <View style={{ width: size, height: size }}>
      {prev && (
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {
              opacity: p.interpolate({ inputRange: [0, 0.6], outputRange: [1, 0], extrapolate: 'clamp' }),
              transform: [{ scale: sc(1, 0.5) }],
            },
            blur(0, 4) as object,
          ]}
        >
          <Ionicons name={prev.name} size={size} color={prev.color} />
        </Animated.View>
      )}
      <Animated.View
        style={[
          {
            opacity: prev ? p.interpolate({ inputRange: [0.2, 1], outputRange: [0, 1], extrapolate: 'clamp' }) : 1,
            transform: [{ scale: prev ? sc(0.5, 1) : 1 }],
          },
          prev ? (blur(4, 0) as object) : null,
        ]}
      >
        <Ionicons name={name} size={size} color={c} />
      </Animated.View>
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
  role?: 'tablist';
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
      style={[styles.btn, small && styles.btnSmall, { backgroundColor: bg, opacity: disabled ? 0.45 : 1 }, style]}
    >
      {showSpinner ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon && <Ionicons name={icon} size={small ? 16 : 19} color={fg} />}
          <RNText
            numberOfLines={1}
            style={{ color: fg, fontFamily: FONTS.bold, fontSize: small ? 13.5 : 15.5, letterSpacing: 0, flexShrink: 1 }}
          >
            {title}
          </RNText>
        </>
      )}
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
  ...props
}: TextInputProps & { label?: string; hint?: string; style?: StyleProp<ViewStyle>; inputStyle?: StyleProp<TextStyle> }) {
  const { colors } = useSettings();
  // aktivní pole má modrý rámeček (místo výchozího černého obrysu prohlížeče)
  const [focused, setFocused] = React.useState(false);
  return (
    <View style={[{ gap: 6 }, style]}>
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
        ]}
      />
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
}: {
  value: string;
  onChangeText: (s: string) => void;
  placeholder: string;
  onFocus?: () => void;
  /** otevřené hledání: křížek je vidět pořád, smaže text a hledání zavře */
  onClose?: () => void;
  autoFocus?: boolean;
}) {
  const { colors, t } = useSettings();
  return (
    <View style={[styles.search, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Ionicons name="search" size={18} color={colors.textMuted} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        accessibilityLabel={placeholder}
        placeholderTextColor={colors.textMuted}
        onFocus={onFocus}
        autoFocus={autoFocus}
        autoCorrect={false}
        returnKeyType="search"
        style={[{ flex: 1, color: colors.text, fontSize: 16, paddingVertical: 0, minHeight: 22 }, webNoOutline]}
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

export function Segmented<K extends string>({
  options,
  value,
  onChange,
  style,
}: {
  options: { key: K; label: string; icon?: IconName }[];
  value: K;
  onChange: (k: K) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors, tap } = useSettings();
  const reduce = useReducedMotion();
  const desktop = useIsDesktop();
  const index = Math.max(
    0,
    options.findIndex((o) => o.key === value),
  );
  const [w, setW] = React.useState(0);
  const [x] = React.useState(() => new Animated.Value(0));
  const itemW = w > 0 ? (w - 6) / options.length : 0;
  const placed = React.useRef(false);
  // výběr doklouže na nové místo; rychlé přepínání plynule navazuje z aktuální polohy
  React.useEffect(() => {
    if (!itemW) return;
    if (!placed.current || reduce) {
      x.setValue(index * itemW);
      placed.current = true;
      return;
    }
    spring(x, index * itemW, { response: 0.3 }).start();
  }, [index, itemW, reduce, x]);
  return (
    <View
      accessibilityRole="tablist"
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      style={[styles.segment, { backgroundColor: colors.segmentTrack }, desktop && styles.segmentDesktop, style]}
    >
      {itemW > 0 && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.segmentThumb,
            { width: itemW, backgroundColor: colors.segmentThumb, transform: [{ translateX: x }] },
            SEGMENT_SHADOW,
          ]}
        />
      )}
      {options.map((o, i) => {
        const on = i === index;
        // bez změřené šířky (první snímek) se výběr vykreslí přímo pod položkou
        const fallback = on && !itemW ? { backgroundColor: colors.segmentThumb } : null;
        return (
          <Pressable
            key={o.key}
            accessibilityRole="tab"
            aria-selected={on}
            onPress={() => {
              tap();
              onChange(o.key);
            }}
            style={[styles.segmentItem, fallback]}
          >
            {o.icon && <Ionicons name={o.icon} size={15} color={on ? colors.segmentOn : colors.textMuted} />}
            <RNText
              numberOfLines={1}
              style={{ color: on ? colors.segmentOn : colors.textMuted, fontFamily: FONTS.bold, fontSize: 13 }}
            >
              {o.label}
            </RNText>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Chip({ label, on, onPress, icon }: { label: string; on?: boolean; onPress?: () => void; icon?: IconName }) {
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
        { borderColor: on ? colors.supportFill : colors.border, backgroundColor: on ? colors.supportFill : colors.surface },
      ]}
    >
      <HitArea slop={6} />
      {icon && <Ionicons name={icon} size={14} color={on ? colors.onPrimary : colors.text} />}
      <RNText style={{ color: on ? colors.onPrimary : colors.text, fontWeight: '600', fontSize: 13 }}>{label}</RNText>
    </Pressable>
  );
}

/* ------------------------------ Display ----------------------------- */

function AvatarImage({ uri, name, size = 44, ring }: { uri?: string | null; name?: string; size?: number; ring?: boolean }) {
  const { colors } = useSettings();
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
        backgroundColor: colors.supportFill,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <RNText style={{ color: '#FFFFFF', fontWeight: '800', fontSize: size * 0.38 }}>{initials || '?'}</RNText>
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
  name?: string;
  size?: number;
  ring?: boolean;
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
        backgroundColor: '#31C55E',
        borderWidth: Math.max(2, size * 0.18),
        borderColor: colors.bg,
      }}
    />
  );
}

export function Stat({ value, label }: { value: string | number; label: string }) {
  return (
    <View style={{ alignItems: 'center', minWidth: 56, flexShrink: 1 }}>
      <T v="h2">{value}</T>
      <T v="caption" muted>
        {label}
      </T>
    </View>
  );
}

export function SectionTitle({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <Row style={{ justifyContent: 'space-between', marginTop: 6 }}>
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

export function Banner({ text, icon = 'information-circle-outline' }: { text: string; icon?: IconName }) {
  const { colors } = useSettings();
  return (
    <Row style={{ backgroundColor: colors.primarySoft, padding: 10, ...rounded(radius.md) }}>
      <Ionicons name={icon} size={18} color={colors.support} />
      <T v="small" style={{ flex: 1 }} color={colors.support}>
        {text}
      </T>
    </Row>
  );
}

/* ---------------------------- List rows ----------------------------- */

export function ListGroup({ children, title }: { children: React.ReactNode; title?: string }) {
  const { colors } = useSettings();
  const items = React.Children.toArray(children).filter(Boolean);
  return (
    <View style={{ gap: 8 }}>
      {title && (
        <T v="label" muted style={{ marginLeft: 4 }}>
          {title}
        </T>
      )}
      <View style={[styles.group, { backgroundColor: colors.surface, borderColor: colors.outline }]}>
        {items.map((c, i) => (
          <View key={i}>
            {i > 0 && <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginLeft: 14 }} />}
            {c}
          </View>
        ))}
      </View>
    </View>
  );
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
}: {
  icon?: IconName;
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
  const color = danger ? colors.danger : colors.text;
  // u přepínačů jde o vysvětlení nastavení – nezkracuje se
  const full = wrap || toggle !== undefined;
  const content = (
    <Row style={{ paddingVertical: 12, paddingHorizontal: 14, minHeight: 52 }} gap={12}>
      {left}
      {icon && !left && (
        <View style={styles.listIcon}>
          <Ionicons name={icon} size={20} color={danger ? colors.danger : colors.textMuted} />
        </View>
      )}
      <View style={{ flex: 1 }}>
        <T color={color} numberOfLines={full ? undefined : 2} style={{ fontWeight: '600' }}>
          {title}
        </T>
        {subtitle && (
          <T v="caption" muted numberOfLines={full ? undefined : 2}>
            {subtitle}
          </T>
        )}
      </View>
      {value && (
        <T v="small" muted numberOfLines={1} style={{ maxWidth: 160 }}>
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
          trackColor={{ true: colors.supportFill, false: colors.border }}
          thumbColor="#FFFFFF"
          {...(Platform.OS === 'web' ? ({ activeThumbColor: '#FFFFFF' } as object) : {})}
        />
      )}
      {onPress && toggle === undefined && <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />}
    </Row>
  );
  // řádek s přepínačem jde přepnout klepnutím kamkoli na řádek
  const press = onPress ?? (toggle !== undefined && onToggle ? () => onToggle(!toggle) : null);
  if (!press) return content;
  return (
    <Pressable
      accessibilityRole={toggle !== undefined && !onPress ? 'switch' : 'button'}
      aria-checked={toggle}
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
  const screenH = Dimensions.get('window').height;
  const [mounted, setMounted] = React.useState(visible);
  // otevření: panel se připojí hned při vykreslení, animace se spustí v efektu
  if (visible && !mounted) setMounted(true);
  const [y] = React.useState(() => new Animated.Value(fadeOnly ? 0 : screenH));
  const [fade] = React.useState(() => new Animated.Value(0));
  const sheetH = React.useRef(screenH * 0.6);
  const yNow = React.useRef(fadeOnly ? 0 : screenH);
  const closingByDrag = React.useRef(false);

  React.useEffect(() => {
    const id = y.addListener(({ value }) => {
      yNow.current = value;
    });
    return () => y.removeListener(id);
  }, [y]);

  const animateOut = React.useCallback(
    (velocity: number, done: () => void) => {
      if (fadeOnly) {
        Animated.timing(fade, { toValue: 0, duration: 160, useNativeDriver: Platform.OS !== 'web' }).start(done);
        return;
      }
      // odjede stejnou cestou, kudy přijel, a převezme rychlost prstu
      spring(y, sheetH.current + 40, { response: 0.3, velocity }).start(({ finished }) => finished && done());
    },
    [fade, fadeOnly, y],
  );

  React.useEffect(() => {
    if (visible) {
      closingByDrag.current = false;
      if (fadeOnly) {
        y.setValue(0);
        Animated.timing(fade, { toValue: 1, duration: 180, useNativeDriver: Platform.OS !== 'web' }).start();
      } else {
        fade.setValue(1);
        spring(y, 0, { response: 0.35 }).start();
      }
    } else if (!closingByDrag.current) {
      animateOut(0, () => setMounted(false));
    }
  }, [visible, fadeOnly, fade, y, animateOut]);

  // obsluha tažení čte vždy aktuální hodnoty přes ref (PanResponder se vytváří jen jednou)
  const latest = React.useRef({ fadeOnly, animateOut, onClose });
  React.useEffect(() => {
    latest.current = { fadeOnly, animateOut, onClose };
  });
  const release = React.useCallback(
    (v: number) => {
      // rozhoduje, kam by panel setrvačností dojel, ne jen kde je pustí prst
      const landing = yNow.current + project(v);
      if (landing > Math.min(sheetH.current * 0.5, 200)) {
        closingByDrag.current = true;
        latest.current.animateOut(v, () => {
          setMounted(false);
          latest.current.onClose();
        });
      } else {
        spring(y, 0, { response: 0.3, damping: 0.85, velocity: v }).start();
      }
    },
    [y],
  );
  // eslint-disable-next-line react-hooks/refs -- ref se čte jen v obsluze tažení, ne při vykreslení
  const [pan] = React.useState(() =>
    PanResponder.create({
      // úchyt a záhlaví patří jen panelu: dotyk se převezme hned (tlačítko zavřít uvnitř má přednost)
      onStartShouldSetPanResponder: () => !latest.current.fadeOnly,
      onMoveShouldSetPanResponder: (_, g) => !latest.current.fadeOnly && Math.abs(g.dy) > 6 && Math.abs(g.dy) > Math.abs(g.dx),
      // chycení uprostřed pohybu: pokračuje se z místa, kde panel právě je
      onPanResponderGrant: () => y.stopAnimation(),
      onPanResponderMove: (_, g) => {
        // dolů jde panel s prstem 1 : 1, nahoru jen pruží
        y.setValue(g.dy < 0 ? rubberband(g.dy, sheetH.current) : g.dy);
      },
      onPanResponderRelease: (_, g) => release(g.vy * 1000),
      onPanResponderTerminate: () => spring(y, 0, { response: 0.3 }).start(),
    }),
  );

  // web: panel jde stáhnout i za obsah, ne jen za záhlaví
  const [root, setRoot] = React.useState<HTMLElement | null>(null);
  const [handle, setHandle] = React.useState<HTMLElement | null>(null);
  React.useEffect(() => {
    if (Platform.OS !== 'web' || !root || fadeOnly) return;
    return attachPullToClose(root, handle, {
      start: () => y.stopAnimation(),
      move: (dy) => y.setValue(Math.max(0, dy)),
      end: release,
      cancel: () => spring(y, 0, { response: 0.3 }).start(),
    });
  }, [root, handle, fadeOnly, y, release]);

  const dim = Animated.multiply(
    fade,
    y.interpolate({ inputRange: [0, screenH * 0.8], outputRange: [1, 0], extrapolate: 'clamp' }),
  );

  return (
    <Modal visible={mounted} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay, opacity: dim }]}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
          />
        </Animated.View>
        <View
          style={{ flex: 1, justifyContent: desktop ? 'center' : 'flex-end', alignItems: desktop ? 'center' : undefined }}
          pointerEvents="box-none"
        >
          <Animated.View
            ref={setRoot as (n: unknown) => void}
            onLayout={(e) => {
              sheetH.current = e.nativeEvent.layout.height;
            }}
            style={[
              styles.sheet,
              {
                backgroundColor: colors.bg,
                paddingBottom: Math.max(bottomInset, 16),
                maxHeight: '92%',
                opacity: fadeOnly ? fade : 1,
                transform: [{ translateY: y }],
              },
              full && { height: '92%' },
              desktop && { width: 520, maxHeight: '86%', ...rounded(radius.sheet), paddingTop: 16 },
              desktop && full && { height: '86%' },
            ]}
          >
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
                  {right ?? <IconButton name="close" onPress={onClose} />}
                </Row>
              )}
            </View>
            {children}
          </Animated.View>
        </View>
      </KeyboardAvoidingView>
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
    <Animated.View style={[{ width, height, ...rounded(r), backgroundColor: colors.surfaceAlt, opacity: pulse ?? 1 }, style]} />
  );
}

const PulseContext = React.createContext<Animated.Value | Animated.AnimatedInterpolation<number> | null>(null);

/** Jemné pulzování kostry (při omezení pohybu stojí). */
export function SkeletonGroup({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion();
  const { t } = useSettings();
  const [v] = React.useState(() => new Animated.Value(0));
  React.useEffect(() => {
    if (reduce) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 800, useNativeDriver: Platform.OS !== 'web' }),
        Animated.timing(v, { toValue: 0, duration: 800, useNativeDriver: Platform.OS !== 'web' }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reduce, v]);
  const opacity = React.useMemo(() => v.interpolate({ inputRange: [0, 1], outputRange: [1, 0.55] }), [v]);
  return (
    <PulseContext.Provider value={reduce ? null : opacity}>
      <View accessibilityRole="progressbar" accessibilityLabel={t('common.loading')} aria-busy={true}>
        {children}
      </View>
    </PulseContext.Provider>
  );
}

/** Načítání seznamu: několik řádků ve tvaru karet. */
export function Loading({ rows = 3 }: { rows?: number }) {
  const { colors } = useSettings();
  return (
    <SkeletonGroup>
      <View style={{ padding: 16, gap: 10 }}>
        {Array.from({ length: rows }, (_, i) => (
          <View
            key={i}
            style={[
              styles.card,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
              },
            ]}
          >
            <Skeleton width={44} height={44} r={22} />
            <View style={{ flex: 1, gap: 8 }}>
              <Skeleton width={i % 2 ? '55%' : '70%'} height={14} />
              <Skeleton width={i % 2 ? '80%' : '45%'} height={11} />
            </View>
          </View>
        ))}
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
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  gridCell: { flex: 1, maxWidth: '50%' },
  headerDesktop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 60,
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 4,
  },
  headerSide: { width: 72, flexDirection: 'row', alignItems: 'center', gap: 6 },
  headerCenter: { flex: 1, alignItems: 'center' },
  card: { ...rounded(radius.lg), borderWidth: 1.5, padding: 14, gap: 8 },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 18,
    minHeight: 48,
    ...rounded(radius.md),
  },
  btnSmall: { minHeight: 36, paddingHorizontal: 12, ...rounded(radius.md) },
  input: {
    borderWidth: 1,
    ...rounded(radius.md),
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: StyleSheet.hairlineWidth,
    ...rounded(radius.md),
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  segment: { flexDirection: 'row', padding: 3, ...rounded(radius.md) },
  /** na počítači se přepínač neroztahuje přes celý obsah */
  segmentDesktop: { width: '100%', maxWidth: 520 },
  segmentThumb: { position: 'absolute', top: 3, bottom: 3, left: 3, ...rounded(concentric(radius.md, 3)) },
  segmentItem: {
    flex: 1,
    flexDirection: 'row',
    gap: 5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    ...rounded(concentric(radius.md, 3)),
  },
  chip: {
    minHeight: 36,
    flexDirection: 'row',
    gap: 5,
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    borderWidth: 1,
  },
  group: { ...rounded(radius.lg), borderWidth: 1.5, overflow: 'hidden' },
  listIcon: { width: 24, alignItems: 'center', justifyContent: 'center' },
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
