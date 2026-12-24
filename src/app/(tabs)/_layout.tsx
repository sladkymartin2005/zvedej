import { router, useIsFocused } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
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
 */
function TabScene({ children }: { children: React.ReactNode }) {
  const focused = useIsFocused();
  const { colors } = useSettings();
  const ref = React.useRef<React.ComponentRef<typeof View>>(null);
  const first = React.useRef(true);
  React.useLayoutEffect(() => {
    // úvodní obrazovka po spuštění se neprolíná
    if (first.current && focused && !switched) {
      first.current = false;
      switched = true;
      return;
    }
    first.current = false;
    if (!focused || Platform.OS !== 'web') return;
    const el = ref.current as unknown as HTMLElement | null;
    el?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE_MS, easing: 'ease-out' });
  }, [focused]);
  return (
    <View ref={ref} style={{ flex: 1, backgroundColor: colors.bg }}>
      {children}
    </View>
  );
}
let switched = false;

/** Web: předchozí obrazovka zůstane pod novou, dokud se nová neprolne. Samotné prolnutí dělá `TabScene`. */
const KEEP_PREVIOUS = {
  transitionSpec: { animation: 'timing' as const, config: { duration: FADE_MS + 50 } },
  sceneStyleInterpolator: () => ({ sceneStyle: {} }),
};

export default function TabsLayout() {
  // na počítači (široké okno v prohlížeči) je navigace vlevo (DesktopSidebar), na telefonu dole
  const desktop = useIsDesktop();
  // nejčastěji otevíranou záložku Tréninky připravíme dopředu, aby se po klepnutí ukázala hned
  React.useEffect(() => {
    const timer = setTimeout(() => {
      try {
        router.prefetch('/training');
      } catch {}
    }, 1200);
    return () => clearTimeout(timer);
  }, []);
  return (
    <Tabs
      screenLayout={({ children }) => <TabScene>{children}</TabScene>}
      tabBar={(p) => (desktop ? null : <FloatingTabBar {...p} />)}
      screenOptions={{
        headerShown: false,
        tabBarPosition: 'bottom',
        ...(Platform.OS === 'web' ? KEEP_PREVIOUS : { animation: 'fade' as const }),
        // podklad kreslí TabScene, aby se prolínal s obsahem
        sceneStyle: { backgroundColor: 'transparent' },
      }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="challenge" />
      <Tabs.Screen name="training" />
      <Tabs.Screen name="profile" />
      <Tabs.Screen name="settings" />
    </Tabs>
  );
}
