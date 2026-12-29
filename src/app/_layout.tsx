import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import React, { useCallback, useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { useFonts } from 'expo-font';
import { PlusJakartaSans_200ExtraLight } from '@expo-google-fonts/plus-jakarta-sans/200ExtraLight';
import { PlusJakartaSans_500Medium } from '@expo-google-fonts/plus-jakarta-sans/500Medium';
import { PlusJakartaSans_600SemiBold } from '@expo-google-fonts/plus-jakarta-sans/600SemiBold';
import { PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans/700Bold';
import { PlusJakartaSans_800ExtraBold } from '@expo-google-fonts/plus-jakarta-sans/800ExtraBold';
import { Kanit_800ExtraBold_Italic } from '@expo-google-fonts/kanit/800ExtraBold_Italic';
import { Saira_700Bold } from '@expo-google-fonts/saira/700Bold';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AnimatedSplash, SPLASH_BG } from '../components/AnimatedSplash';
import { DesktopSidebar } from '../components/DesktopSidebar';
import { DialogHost } from '../components/DialogHost';
import { ModerationNotices } from '../components/safety/ModerationNotices';
import { TermsGate } from '../components/safety/TermsGate';
import { RestNotificationBridge } from '../components/RestNotificationBridge';
import { PushBridge } from '../components/PushBridge';
import { TourOverlay } from '../components/tour/TourOverlay';
import { MeetPrBridge } from '../components/MeetPrBridge';
import { InviteGate } from '../components/InviteGate';
import { WelcomeGate } from '../components/WelcomeGate';
import { EmailLinkGate } from '../components/EmailLinkGate';
import { MovedGate } from '../components/MovedNotice';
import { HomeWidgetBridge } from '../components/HomeWidgetBridge';
import { useIsDesktop } from '../lib/layout';
import { AuthProvider, useAuth } from '../providers/AuthProvider';
import { InboxProvider } from '../providers/InboxProvider';
import { InboxToast } from '../components/InboxToast';
import { CLOSED } from '../lib/config';
import { SettingsProvider, useSettings } from '../providers/SettingsProvider';
import { TrainingProvider } from '../providers/TrainingProvider';

SplashScreen.preventAutoHideAsync().catch(() => {});

// neočekávaná chyba kdekoli v aplikaci: srozumitelná obrazovka s tlačítkem Zkusit znovu
export { ErrorScreen as ErrorBoundary } from '../components/ErrorScreen';

// Po znovunačtení (např. po nasazení nové verze) se otevře rovnou poslední obrazovka. Díky tomuto
// nastavení má pod sebou vždy záložky, takže šipka zpět má kam vést.
export const unstable_settings = { anchor: '(tabs)' };

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <SettingsProvider>
        <AuthProvider>
          <TrainingProvider>
            <App />
          </TrainingProvider>
        </AuthProvider>
      </SettingsProvider>
    </SafeAreaProvider>
  );
}

function App() {
  const { ready, colors, isDark, settings } = useSettings();
  const auth = useAuth();
  const desktop = useIsDesktop();
  const [splashDone, setSplashDone] = useState(false);
  const [splashLeaving, setSplashLeaving] = useState(false);
  // písmo Plus Jakarta Sans, písmo loga (Kanit) a zlaté karty (Saira); když se nenačte (např. offline), aplikace pokračuje se systémovým písmem
  const [fontsLoaded, fontError] = useFonts({
    PlusJakartaSans_200ExtraLight,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
    Kanit_800ExtraBold_Italic,
    Saira_700Bold,
  });
  const allReady = ready && auth.ready && (fontsLoaded || !!fontError);

  useEffect(() => {
    // nativní splash nahradí animovaná úvodní obrazovka
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.bg).catch(() => {});
    // web / aplikace na ploše: stavový řádek nahoře má barvu pozadí aplikace (ne modrou)
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      // dokud běží úvodní obrazovka, zůstává celá stránka i stavový řádek v její bílé
      const pageBg = splashLeaving ? colors.bg : SPLASH_BG;
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', pageBg);
      // systémové prvky prohlížeče (posuvníky, automatické vyplňování) v barvě zvoleného režimu
      document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
      document.documentElement.style.backgroundColor = pageBg;
      document.body.style.backgroundColor = pageBg;
    }
  }, [colors.bg, isDark, splashLeaving]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    // čtečka obrazovky podle jazyka stránky volí výslovnost
    document.documentElement.lang = settings.lang;
    // přibližování je kvůli vzhledu aplikace vypnuté; kdo ho potřebuje, zapne si ho v Nastavení (WCAG 1.4.4)
    document
      .querySelector('meta[name="viewport"]')
      ?.setAttribute(
        'content',
        `width=device-width, initial-scale=1, ${settings.zoom ? '' : 'maximum-scale=1, user-scalable=no, '}viewport-fit=cover`,
      );
    document.documentElement.classList.toggle('zoom', settings.zoom);
  }, [settings.lang, settings.zoom]);

  const leaving = useCallback(() => setSplashLeaving(true), []);
  const done = useCallback(() => setSplashDone(true), []);
  const signedIn = !!auth.session;
  // dřív šlo začít bez registrace: kdo tak začal, dostane jen obrazovku na založení účtu
  const guest = !!auth.session?.isAnonymous;
  const member = signedIn && !guest;

  return (
    <InboxProvider>
      <StatusBar style={splashDone && isDark ? 'light' : 'dark'} />
      {allReady && (
        // na počítači je vlevo stálá navigace, obrazovky se střídají vedle ní
        <View style={{ flex: 1, flexDirection: desktop ? 'row' : 'column', backgroundColor: colors.bg }}>
          {desktop && member ? <DesktopSidebar /> : null}
          <View role="main" style={{ flex: 1 }}>
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
              <Stack.Protected guard={member}>
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="profile-edit" options={{ presentation: 'modal' }} />
                <Stack.Screen name="upload" options={{ presentation: 'modal' }} />
                <Stack.Screen name="plan/[id]" />
                <Stack.Screen name="plans" />
                <Stack.Screen name="tailored" />
                <Stack.Screen name="block" />
                <Stack.Screen name="tool/[id]" />
                <Stack.Screen name="routines" />
                <Stack.Screen name="help" />
                <Stack.Screen name="welcome" options={{ presentation: 'fullScreenModal', gestureEnabled: false }} />
                <Stack.Screen name="friends" />
                <Stack.Screen name="messages" />
                <Stack.Screen name="chat/[id]" />
                <Stack.Screen name="workout" options={{ gestureEnabled: false }} />
                <Stack.Screen name="log/[id]" />
                <Stack.Screen name="user/[id]" />
                <Stack.Screen name="club/[id]" />
                <Stack.Screen name="videos" options={{ animation: 'fade' }} />
                <Stack.Screen name="blocked" />
                <Stack.Screen name="decisions" />
                <Stack.Screen name="moderation" />
                <Stack.Screen name="coaches" />
                <Stack.Screen name="progress" />
                <Stack.Screen name="meets" />
                <Stack.Screen name="meet-edit" options={{ presentation: 'modal' }} />
                <Stack.Screen name="calendar" />
                <Stack.Screen name="news" />
                <Stack.Screen name="results" />
                <Stack.Screen name="documents" />
                <Stack.Screen name="wellness" />
                <Stack.Screen name="quick-log" options={{ presentation: 'modal' }} />
                <Stack.Screen name="appeal" options={{ presentation: 'modal' }} />
                <Stack.Screen name="set-password" options={{ presentation: 'modal' }} />
                <Stack.Screen name="join/[id]" />
                <Stack.Screen name="team/index" />
                <Stack.Screen name="team/invite" />
                <Stack.Screen name="team/[id]" />
                <Stack.Screen name="team/log" />
                <Stack.Screen name="team/group/[id]" />
                <Stack.Screen name="team/assign/[planId]" options={{ presentation: 'modal' }} />
              </Stack.Protected>
              <Stack.Protected guard={guest}>
                <Stack.Screen name="account" />
              </Stack.Protected>
              <Stack.Protected guard={!signedIn}>
                <Stack.Screen name="auth" />
              </Stack.Protected>
              {/* zamčený web je zvenku neukazuje, provozovatel v nich ještě není vyplněný */}
              <Stack.Protected guard={signedIn || !CLOSED}>
                {/* právní texty jsou dostupné i bez přihlášení (odkaz z registrace) */}
                <Stack.Screen name="legal/[doc]" />
                {/* veřejný formulář pro nahlášení nezákonného obsahu (DSA čl. 16) – i bez účtu */}
                <Stack.Screen name="report-content" />
              </Stack.Protected>
            </Stack>
          </View>
        </View>
      )}
      <DialogHost />
      {allReady && splashDone && <ModerationNotices />}
      {allReady && splashDone && <TermsGate />}
      <RestNotificationBridge />
      <HomeWidgetBridge />
      <PushBridge />
      <MeetPrBridge />
      {allReady && splashDone && member && <TourOverlay />}
      {allReady && <InviteGate splashDone={splashDone} />}
      {allReady && splashDone && member && <WelcomeGate />}
      {allReady && splashDone && <EmailLinkGate />}
      {allReady && <MovedGate />}
      {allReady && splashDone && member && <InboxToast />}
      {!splashDone && <AnimatedSplash ready={allReady} fontsReady={fontsLoaded || !!fontError} onLeave={leaving} onDone={done} />}
    </InboxProvider>
  );
}
