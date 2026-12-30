import { router, useIsFocused, usePathname } from 'expo-router';
import { Tabs, type BottomTabBarProps } from 'expo-router/js-tabs';
import React from 'react';
import { Platform, View } from 'react-native';
import { FloatingTabBar } from '../../components/TabBar';
import { useIsDesktop } from '../../lib/layout';
import { useSettings } from '../../providers/SettingsProvider';

/** prolnutí obrazovek při přepnutí záložky */
const FADE_MS = 150;

/**
 * Obrazovka záložky: při přepnutí se krátce prolne přes předchozí. Animuje ji přímo prohlížeč,
 * takže neškubne, ani když se obrazovka teprve vykresluje. Poloha posunu zůstává.
 *
 * Při prvním otevření se obsah skládá po kouscích (transition) a prolne se, až je hotový;
 * do té doby je vidět předchozí obrazovka. Klepnutí tak nikdy nečeká na sestavení celé obrazovky.
 */
function TabScene({ children }: { children: React.ReactNode }) {
  const focused = useIsFocused();
  const { colors } = useSettings();
  const sceneRef = React.useRef<React.ComponentRef<typeof View>>(null);
  const fadeRef = React.useRef<React.ComponentRef<typeof View>>(null);
  // úvodní obrazovka po spuštění je hned celá a neprolíná se
  const [launch] = React.useState(() => focused && !launched);
  const [ready, setReady] = React.useState(launch || Platform.OS !== 'web');
  /** obrazovka se vystřídala s jinou záložkou a čeká na prolnutí */
  const fadeInRef = React.useRef(false);
  React.useEffect(() => {
    launched = true;
    if (!ready) React.startTransition(() => setReady(true));
  }, [ready]);
  React.useLayoutEffect(() => {
    if (Platform.OS !== 'web') return;
    const opening = !current;
    if (show(sceneRef.current as unknown as HTMLElement | null, focused)) fadeInRef.current = !opening;
    if (!focused || !ready || !fadeInRef.current) return;
    fadeInRef.current = false;
    const el = fadeRef.current as unknown as HTMLElement | null;
    el?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE_MS, easing: 'ease-out' });
  }, [focused, ready]);
  return (
    <View ref={sceneRef} style={{ flex: 1 }}>
      <View ref={fadeRef} style={{ flex: 1, backgroundColor: colors.bg, opacity: ready ? 1 : 0 }}>
        {ready ? children : null}
      </View>
    </View>
  );
}
let launched = false;

let current: HTMLElement | null = null;
let previous: HTMLElement | null = null;
/**
 * Během prolnutí nechává navigace viditelné všechny otevřené záložky najednou.
 * Pod novou má být vidět jen ta, ze které člověk odešel, ostatní se schovají. Přes `opacity`, protože
 * `visibility` mají některé prvky uvnitř vlastní a zůstaly by vidět.
 * Vrací true, když se záložka vyměnila; návrat z podstránky na stejnou záložku se neprolíná.
 */
function show(el: HTMLElement | null, focused: boolean) {
  if (!el || el === current) return false;
  if (!focused) {
    if (el !== previous) el.style.opacity = '0';
    return false;
  }
  if (previous && previous !== el) previous.style.opacity = '0';
  previous = current;
  current = el;
  el.style.opacity = '';
  return true;
}

/** Web: předchozí obrazovka zůstane pod novou, dokud se nová neprolne. Samotné prolnutí dělá `TabScene`. */
const KEEP_PREVIOUS = {
  transitionSpec: { animation: 'timing' as const, config: { duration: FADE_MS + 50 } },
  sceneStyleInterpolator: () => ({ sceneStyle: {} }),
};

/** Rozcestník `/` není záložka, spodní lišta ho nezná. Než přesměruje, ukazuje lišta na Tréninky. */
function visibleTabs(state: BottomTabBarProps['state']): BottomTabBarProps['state'] {
  const routes = state.routes.filter((r) => r.name !== 'index');
  const open = state.routes[state.index]?.name;
  const index = routes.findIndex((r) => r.name === (open === 'index' ? 'training' : open));
  return { ...state, routes, index } as BottomTabBarProps['state'];
}

/**
 * Svaz (nebo Tréninky, když se aplikace otevřela jinde) se vykreslí v klidu chvíli po spuštění, aby se po klepnutí ukázal hned.
 * Když se člověk zrovna něčeho dotýká, příprava počká, ať se nepotká s animací.
 */
function prepareTab(href: '/svaz' | '/training') {
  let timer: ReturnType<typeof setTimeout>;
  const plan = (ms: number) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      stop();
      try {
        router.prefetch(href);
      } catch {}
    }, ms);
  };
  const wait = () => plan(900);
  const stop = () => {
    clearTimeout(timer);
    if (Platform.OS === 'web') window.removeEventListener('pointerdown', wait, { capture: true });
  };
  if (Platform.OS === 'web') window.addEventListener('pointerdown', wait, { capture: true, passive: true });
  plan(1200);
  return stop;
}

export default function TabsLayout() {
  // na počítači (široké okno v prohlížeči) je navigace vlevo (DesktopSidebar), na telefonu dole
  const desktop = useIsDesktop();
  const path = usePathname();
  const [next] = React.useState<'/svaz' | '/training'>(() => (path === '/' || path === '/training' ? '/svaz' : '/training'));
  React.useEffect(() => prepareTab(next), [next]);
  return (
    <Tabs
      screenLayout={({ route, children }) => (route.name === 'index' ? children : <TabScene>{children}</TabScene>)}
      tabBar={(p) => (desktop ? null : <FloatingTabBar {...p} state={visibleTabs(p.state)} />)}
      screenOptions={{
        headerShown: false,
        tabBarPosition: 'bottom',
        ...(Platform.OS === 'web' ? KEEP_PREVIOUS : { animation: 'fade' as const }),
        // podklad kreslí TabScene, aby se prolínal s obsahem
        sceneStyle: { backgroundColor: 'transparent' },
      }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="svaz" />
      <Tabs.Screen name="challenge" />
      <Tabs.Screen name="training" />
      <Tabs.Screen name="profile" />
      <Tabs.Screen name="settings" />
    </Tabs>
  );
}
