import { useFocusEffect } from 'expo-router';
import React from 'react';
import { Platform, StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import { useDrag } from '../hooks/useDrag';
import { scrollerOf } from '../lib/drag';
import { useIsDesktop } from '../lib/layout';
import { project, rubberband } from '../lib/motion';
import { PAGE_SPRING, Pager, settle } from '../lib/pager';
import { useSettings } from '../providers/SettingsProvider';
import { GlideView, type Track } from './GlideView';
import { Hold } from './Hold';

const WEB = Platform.OS === 'web';
/** okraj displeje, kde má přednost systémové gesto zpět */
const EDGE = 30;
/** prolnutí po klepnutí: stará sekce, nová sekce */
const FADE_OUT_MS = 120;
const FADE_IN_MS = 180;
/** za jak dlouho po otevření se dopředu připraví sousední sekce */
const WARM_MS = 900;

/** Je sekce, ve které komponenta je, zrovna vybraná? Mimo `Sections` vždy ano. */
export const PageActive = React.createContext(true);

/** Společný pohyb pro `<Segmented pager>` a `<Sections pager>`. */
export function usePager(index: number) {
  const [pager] = React.useState(() => new Pager(index));
  return pager;
}

/**
 * Obsah sekcí pod přepínačem. Klepnutím se sekce prolnou, prstem jdou přejíždět do stran a dlaždice přepínače jede s nimi.
 * Sekce zůstávají připravené, takže si drží polohu posunu; sousední se připraví dopředu, aby první přejetí neškublo.
 */
export function Sections<K extends string>({
  pager,
  keys,
  value,
  onChange,
  children,
  style,
}: {
  pager: Pager;
  keys: readonly K[];
  value: K;
  onChange: (k: K) => void;
  children: (k: K) => React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { tap } = useSettings();
  const desktop = useIsDesktop();
  const index = Math.max(0, keys.indexOf(value));
  const count = keys.length;

  const [ready, setReady] = React.useState<readonly K[]>([value]);
  if (!ready.includes(value)) setReady([...ready, value]);
  const [w, setW] = React.useState(0);

  const els = React.useRef(new Map<K, HTMLElement>());
  // sekce, která je právě vidět (při tahu se mění dřív než `value`)
  const at = React.useRef(index);

  // které sekce jsou zrovna vidět: v klidu jedna, při tahu i sousední, při prolnutí stará a nová
  const seen = React.useRef<readonly number[]>([index]);
  const apply = React.useCallback(() => {
    keys.forEach((k, i) => {
      const el = els.current.get(k);
      if (el) el.style.visibility = seen.current.includes(i) ? 'visible' : 'hidden';
    });
  }, [keys]);
  const show = (...which: number[]) => {
    seen.current = which;
    apply();
  };
  const rest = () => show(at.current);

  // změna klepnutím (nebo odjinud): sekce se na místě prolnou
  React.useLayoutEffect(() => {
    // o přejetí prstem už se postaral tah, tady se jen čeká, až si ho obrazovka zapíše
    if (pager.settled(index)) return;
    const from = at.current;
    if (from === index) return;
    at.current = index;
    pager.page.set(index);
    show(index, from);
    const old = els.current.get(keys[from]);
    const next = els.current.get(keys[index]);
    if (!old || !next) return;
    // rychlé klepání: rozdělané prolnutí se zahodí
    for (const el of [old, next]) el.getAnimations().forEach((a) => a.cancel());
    const shift = `translateX(${(index - from) * 100}%)`;
    old.animate(
      [
        { transform: shift, opacity: 1 },
        { transform: shift, opacity: 0 },
      ],
      { duration: FADE_OUT_MS, easing: 'ease-out' },
    ).onfinish = rest;
    next.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE_IN_MS, easing: 'ease-out' });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- jen při změně sekce
  }, [index]);

  // nově připravená sekce je do prvního přejetí schovaná
  React.useLayoutEffect(apply, [ready, apply]);

  // sousední sekce se připraví po jedné, až je obrazovka v klidu
  const next = desktop ? undefined : [index + 1, index - 1].map((i) => keys[i]).find((k) => k && !ready.includes(k));
  useFocusEffect(
    React.useCallback(() => {
      if (!next) return;
      const id = setTimeout(() => React.startTransition(() => setReady((r) => (r.includes(next) ? r : [...r, next]))), WARM_MS);
      return () => clearTimeout(id);
    }, [next]),
  );

  const width = React.useRef(1);
  const drag = React.useRef({ base: 0, from: 0 });
  const go = (target: number, velocity: number) => {
    at.current = target;
    pager.setNear(target);
    pager.page.to(target, { ...PAGE_SPRING, velocity, onEnd: rest });
    pager.thumb.to(target, { ...PAGE_SPRING, velocity });
    if (target !== index) {
      tap();
      pager.ask(target);
      React.startTransition(() => onChange(keys[target]));
    } else {
      pager.ask(null);
      pager.setNear(null);
    }
  };
  const { ref, panHandlers } = useDrag(
    'x',
    {
      accept: (x, _y, el) => {
        if (x < EDGE) return false;
        if (!el) return true;
        const root = el.closest<HTMLElement>('[data-sections]');
        // vodorovné posuvníky, kolečka a psaní mají přednost
        return (
          !!root && !el.closest('[data-nodrag], [data-noswipe]') && !scrollerOf(el, root, 'x') && el !== document.activeElement
        );
      },
      claim: (dx) => {
        // za krajní sekcí nic není: gesto se nechá být
        const to = at.current + (dx < 0 ? 1 : -1);
        return pager.page.moving || (to >= 0 && to < count);
      },
      start: () => {
        drag.current = { base: pager.page.stop(), from: at.current };
        pager.thumb.stop();
        els.current.forEach((el) => el.getAnimations().forEach((a) => a.cancel()));
        const around = keys.filter((_, i) => Math.abs(i - at.current) <= 1);
        if (around.some((k) => !ready.includes(k))) setReady((r) => [...new Set([...r, ...around])]);
        show(at.current - 1, at.current, at.current + 1);
      },
      move: (dx) => {
        const { base, from } = drag.current;
        const min = Math.max(0, from - 1);
        const max = Math.min(count - 1, from + 1);
        const raw = base - dx / width.current;
        const over = raw < min ? raw - min : raw > max ? raw - max : 0;
        const p = raw - over + rubberband(over, 1);
        pager.page.set(p);
        pager.thumb.set(Math.min(max, Math.max(min, p)));
        pager.setNear(settle(p, 0, min, max));
      },
      end: (v) => {
        const { from } = drag.current;
        const momentum = -project(v, 0.995) / width.current;
        go(settle(pager.page.value, momentum, Math.max(0, from - 1), Math.min(count - 1, from + 1)), -v / width.current);
      },
      cancel: () => go(at.current, 0),
    },
    !desktop && count > 1,
  );

  const slots = keys.map((_, i) => i);
  const track: Track = WEB
    ? { input: [0, 1], translateX: [0, -100], percent: true, extend: true }
    : { input: [0, 1], translateX: [0, -w], extend: true };
  return (
    <View
      ref={ref}
      {...panHandlers}
      {...((WEB ? { dataSet: { sections: '1' } } : {}) as object)}
      onLayout={(e: LayoutChangeEvent) => {
        width.current = e.nativeEvent.layout.width || 1;
        if (!WEB) setW(width.current);
      }}
      style={[styles.root, style]}
    >
      <GlideView glide={pager.page} track={track} style={styles.fill}>
        {slots.map((i) => {
          const k = keys[i];
          if (!ready.includes(k)) return null;
          return (
            <View
              key={k}
              ref={(n) => {
                if (!WEB) return;
                if (n) els.current.set(k, n as unknown as HTMLElement);
                else els.current.delete(k);
              }}
              accessibilityElementsHidden={k !== value}
              importantForAccessibility={k === value ? 'auto' : 'no-hide-descendants'}
              style={[styles.fill, { left: `${i * 100}%`, right: `${-i * 100}%` }]}
            >
              <PageActive value={k === value}>
                <Hold active={k === value}>{children(k)}</Hold>
              </PageActive>
            </View>
          );
        })}
      </GlideView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
});
