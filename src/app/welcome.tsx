import AsyncStorage from '@react-native-async-storage/async-storage';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { welcomeKey } from '../components/WelcomeGate';
import { TailorWizard } from '../components/training/TailorWizard';
import { Button, ProgressBar, Row, T } from '../components/ui';
import { useBottomInset, useTopInset } from '../lib/insets';
import { FONTS, radius, rounded } from '../lib/theme';
import { startTour } from '../lib/tour';
import { useAuth } from '../providers/AuthProvider';
import { useSettings } from '../providers/SettingsProvider';
import { HitArea } from '../components/HitArea';

const WORDMARK = require('../../assets/images/wordmark.png');
const WORDMARK_WHITE = require('../../assets/images/wordmark-white.png');

/** Barvy průvodce: ve světlém režimu tmavě modrá jako logo a ikona aplikace, v tmavém barvy tématu. */
function useWelcomeColors() {
  const { colors, isDark } = useSettings();
  return {
    bg: colors.bg,
    ink: isDark ? colors.text : colors.title,
    muted: colors.textMuted,
    soft: colors.surface,
    line: colors.border,
    selected: colors.primarySoft,
    selectedBorder: isDark ? colors.primaryText : colors.outline,
    off: colors.textMuted,
    okBg: colors.primarySoft,
    ok: colors.success,
    action: colors.primary,
    wordmark: isDark ? WORDMARK_WHITE : WORDMARK,
  };
}
const WORDMARK_RATIO = 1433 / 381;

type Step = 'hello' | 'coach' | 'tailor' | 'done';
const ORDER: Step[] = ['hello', 'coach', 'tailor', 'done'];

/** Úvodní průvodce pro nového uživatele: trenér → bez něj trénink na míru → nabídka prohlídky. */
export default function Welcome() {
  const { t } = useSettings();
  const c = useWelcomeColors();
  const { session } = useAuth();
  const topInset = useTopInset();
  const bottom = useBottomInset();
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState<Step>('hello');
  const [coach, setCoach] = useState<boolean | null>(null);

  const idx = ORDER.indexOf(step);
  const next = () => setStep(ORDER[idx + 1]);
  const back = () => setStep(ORDER[Math.max(0, idx - 1)]);
  const finish = async (tour: boolean) => {
    if (session) await AsyncStorage.setItem(welcomeKey(session.userId), '1').catch(() => {});
    router.dismissTo('/training');
    if (tour) setTimeout(() => startTour(1), 600);
  };
  const skip = () => finish(false);

  if (step === 'tailor')
    return (
      <TailorWizard
        closeLabel={t('common.back')}
        onClose={() => setStep('coach')}
        onDone={async (id, started) => {
          if (started) return setStep('done');
          if (session) await AsyncStorage.setItem(welcomeKey(session.userId), '1').catch(() => {});
          router.replace(`/plan/${id}`);
        }}
      />
    );

  return (
    <View style={{ flex: 1 }}>
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: c.bg }} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View
          style={{
            flex: 1,
            paddingTop: Math.max(topInset, insets.top) + 12,
            // tlačítka nesmí sedět až u spodního okraje
            paddingBottom: Math.max(bottom, 0) + 36,
            width: '100%',
            maxWidth: 560,
            alignSelf: 'center',
          }}
        >
          {/* horní lišta: zpět, průběh, přeskočit */}
          <Row style={{ paddingHorizontal: 16, height: 40 }} gap={12}>
            {idx > 0 && step !== 'done' ? (
              <Pressable accessibilityRole="button" accessibilityLabel={t('common.back')} onPress={back} hitSlop={10}>
                <HitArea slop={10} />
                <Ionicons name="chevron-back" size={26} color={c.ink} />
              </Pressable>
            ) : (
              <View style={{ width: 26 }} />
            )}
            <View style={{ flex: 1 }}>
              <ProgressBar value={idx / (ORDER.length - 1)} color={c.action} track={c.line} />
            </View>
            {step !== 'done' ? (
              <Pressable accessibilityRole="button" onPress={skip} hitSlop={10}>
                <HitArea slop={10} />
                <T color={c.muted} style={{ fontFamily: FONTS.bold }}>
                  {t('wel.skip')}
                </T>
              </Pressable>
            ) : (
              <View style={{ width: 26 }} />
            )}
          </Row>

          <ScrollView contentContainerStyle={{ padding: 16, gap: 12, flexGrow: 1 }} keyboardShouldPersistTaps="handled">
            {step === 'hello' && (
              <View style={{ flex: 1, justifyContent: 'center', gap: 16, paddingBottom: 12 }}>
                {/* stejný nápis jako na přihlášení: Zvedej, Kanit skloněný */}
                <Image
                  source={c.wordmark}
                  accessibilityLabel="Zvedej!"
                  style={{ width: 240, height: 240 / WORDMARK_RATIO, alignSelf: 'center', marginBottom: 4 }}
                />
                <T color={c.ink} style={{ fontSize: 28, lineHeight: 34, fontFamily: FONTS.black, textAlign: 'center' }}>
                  {t('wel.hello')}
                </T>
                <T color={c.muted} style={{ textAlign: 'center' }}>
                  {t('wel.helloSub')}
                </T>
                <View style={{ gap: 12, marginTop: 8 }}>
                  <Feature icon="calendar" text={t('wel.f1')} />
                  <Feature icon="stats-chart" text={t('wel.f2')} />
                  <Feature icon="people" text={t('wel.f3')} />
                </View>
              </View>
            )}

            {step === 'coach' && (
              <>
                <Q title={t('wel.coachQ')} />
                <Choice on={coach === true} title={t('wel.coachYes')} sub={t('wel.coachYesSub')} onPress={() => setCoach(true)} />
                <Choice on={coach === false} title={t('wel.coachNo')} sub={t('wel.coachNoSub')} onPress={() => setCoach(false)} />
              </>
            )}

            {step === 'done' && (
              <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 16 }}>
                <View
                  style={{
                    width: 96,
                    height: 96,
                    borderRadius: 48,
                    backgroundColor: c.okBg,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Ionicons name="checkmark" size={54} color={c.ok} />
                </View>
                <T color={c.ink} style={{ fontSize: 28, lineHeight: 34, fontFamily: FONTS.black, textAlign: 'center' }}>
                  {t('wel.doneTitle')}
                </T>
                <T color={c.muted} style={{ textAlign: 'center' }}>
                  {t('wel.doneSub')}
                </T>
              </View>
            )}
          </ScrollView>

          {/* tlačítka dole */}
          <View style={{ paddingHorizontal: 16, paddingTop: 12, gap: 12 }}>
            {step === 'hello' && <Big title={t('wel.start')} onPress={next} />}
            {step === 'coach' && (
              // s trenérem pošle plán on, bez něj si ho člověk nechá sestavit
              <Big title={t('tour.next')} onPress={() => setStep(coach ? 'done' : 'tailor')} disabled={coach === null} />
            )}
            {step === 'done' && (
              <>
                <Big title={t('wel.tour')} icon="compass" onPress={() => finish(true)} />
                <Button kind="ghost" textColor={c.ink} title={t('wel.noTour')} onPress={() => finish(false)} />
              </>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

function Q({ title, sub }: { title: string; sub?: string }) {
  const c = useWelcomeColors();
  return (
    <View style={{ gap: 8, marginBottom: 8 }}>
      <T color={c.ink} style={{ fontSize: 28, lineHeight: 34, fontFamily: FONTS.black }}>
        {title}
      </T>
      {sub ? <T color={c.muted}>{sub}</T> : null}
    </View>
  );
}

function Feature({ icon, text }: { icon: React.ComponentProps<typeof Ionicons>['name']; text: string }) {
  const c = useWelcomeColors();
  return (
    <Row gap={12} style={{ backgroundColor: c.soft, ...rounded(radius.lg), padding: 16 }}>
      <Ionicons name={icon} size={22} color={c.ink} />
      <T color={c.ink} style={{ flex: 1 }}>
        {text}
      </T>
    </Row>
  );
}

function Choice({ on, title, sub, onPress }: { on: boolean; title: string; sub?: string; onPress: () => void }) {
  const c = useWelcomeColors();
  return (
    <Pressable
      accessibilityRole="radio"
      aria-checked={on}
      onPress={onPress}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        ...rounded(radius.lg),
        padding: 16,
        backgroundColor: on ? c.selected : c.soft,
        borderWidth: 2,
        borderColor: on ? c.selectedBorder : c.soft,
      }}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <T color={c.ink} style={{ fontFamily: FONTS.bold, fontSize: 17 }}>
          {title}
        </T>
        {sub ? (
          <T v="small" color={c.muted}>
            {sub}
          </T>
        ) : null}
      </View>
      <Ionicons name={on ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={on ? c.action : c.off} />
    </Pressable>
  );
}

function Big({
  title,
  onPress,
  disabled,
  icon,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  icon?: React.ComponentProps<typeof Ionicons>['name'];
}) {
  const { colors } = useSettings();
  return (
    <Button
      title={title}
      icon={icon}
      onPress={onPress}
      disabled={disabled}
      style={{ minHeight: 56, ...rounded(radius.md), backgroundColor: colors.primary }}
    />
  );
}
