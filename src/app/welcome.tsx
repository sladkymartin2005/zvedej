import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { welcomeKey } from '../components/WelcomeGate';
import { createPlanFromTemplate } from '../components/training/planActions';
import { Button, Field, Row, T } from '../components/ui';
import { TEMPLATES } from '../data/templates';
import type { TKey } from '../lib/i18n';
import { useBottomInset, useTopInset } from '../lib/insets';
import { recommendTemplate, type Experience, type Goal, type PerWeek } from '../lib/recommend';
import { BRAND, FONTS, radius, rounded } from '../lib/theme';
import { startTour } from '../lib/tour';
import { confirm } from '../lib/dialog';
import { activePlan } from '../lib/training';
import { useAuth } from '../providers/AuthProvider';
import { useSettings } from '../providers/SettingsProvider';
import { useTraining } from '../providers/TrainingProvider';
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
    wordmark: isDark ? WORDMARK_WHITE : WORDMARK,
  };
}
const WORDMARK_RATIO = 1433 / 381;

type Step = 'hello' | 'exp' | 'week' | 'goal' | 'coach' | 'maxes' | 'plan' | 'done';
const ORDER: Step[] = ['hello', 'exp', 'week', 'goal', 'coach', 'maxes', 'plan', 'done'];
const MAX_IDS = ['snatch', 'clean_jerk', 'back_squat'] as const;

/** Úvodní průvodce pro nového uživatele: pár otázek → doporučený plán z knihovny → nabídka prohlídky. */
export default function Welcome() {
  const { t, settings } = useSettings();
  const c = useWelcomeColors();
  const training = useTraining();
  const { session } = useAuth();
  const topInset = useTopInset();
  const bottom = useBottomInset();
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState<Step>('hello');
  const [exp, setExp] = useState<Experience | null>(null);
  const [perWeek, setPerWeek] = useState<PerWeek | null>(null);
  const [goal, setGoal] = useState<Goal | null>(null);
  const [coach, setCoach] = useState<boolean | null>(null);
  const [maxes, setMaxes] = useState<Record<string, string>>({});
  const [noMaxes, setNoMaxes] = useState(false);

  const idx = ORDER.indexOf(step);
  const next = () => setStep(ORDER[idx + 1]);
  const back = () => setStep(ORDER[Math.max(0, idx - 1)]);
  const finish = async (tour: boolean) => {
    if (session) await AsyncStorage.setItem(welcomeKey(session.userId), '1').catch(() => {});
    router.dismissTo('/training');
    if (tour) setTimeout(() => startTour(1), 600);
  };
  const skip = () => finish(false);

  const knowsMaxes = !noMaxes && MAX_IDS.some((id) => Number((maxes[id] ?? '').replace(',', '.')) > 0);
  const recId = recommendTemplate({ exp: exp ?? 'mid', perWeek: perWeek ?? 3, goal: goal ?? 'general', knowsMaxes });
  const rec = TEMPLATES.find((x) => x.id === recId) ?? TEMPLATES[0];
  const recBuilt = rec.build(settings.lang);

  const saveMaxes = () => {
    for (const id of MAX_IDS) {
      const v = Number((maxes[id] ?? '').replace(',', '.'));
      if (v > 0 && v < 500) training.setMax(id, v);
    }
  };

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
            <View style={{ flex: 1, height: 6, borderRadius: radius.pill, backgroundColor: c.line, overflow: 'hidden' }}>
              <View style={{ width: `${(idx / (ORDER.length - 1)) * 100}%`, height: 6, backgroundColor: BRAND }} />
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

            {step === 'exp' && (
              <>
                <Q title={t('wel.expQ')} />
                {(['new', 'mid', 'pro'] as Experience[]).map((k) => (
                  <Choice
                    key={k}
                    on={exp === k}
                    title={t(`wel.exp.${k}` as TKey)}
                    sub={t(`wel.exp.${k}.sub` as TKey)}
                    onPress={() => {
                      // začátečník má jiné možnosti počtu tréninků, starou volbu proto zrušíme
                      if (k !== exp) setPerWeek(null);
                      setExp(k);
                    }}
                  />
                ))}
              </>
            )}

            {step === 'week' && (
              <>
                <Q title={t('wel.weekQ')} />
                {((exp === 'new' ? [2, 3, 4] : [3, 4, 5]) as PerWeek[]).map((k) => (
                  <Choice
                    key={k}
                    on={perWeek === k}
                    title={exp === 'new' ? t('lib.perWeek', { n: k }) : t(`wel.week.${k}` as TKey)}
                    onPress={() => setPerWeek(k)}
                  />
                ))}
              </>
            )}

            {step === 'goal' && (
              <>
                <Q title={t('wel.goalQ')} />
                {(['general', 'technique', 'strength', 'competition'] as Goal[]).map((k) => (
                  <Choice
                    key={k}
                    on={goal === k}
                    title={t(`wel.goal.${k}` as TKey)}
                    sub={t(`wel.goal.${k}.sub` as TKey)}
                    onPress={() => setGoal(k)}
                  />
                ))}
              </>
            )}

            {step === 'coach' && (
              <>
                <Q title={t('wel.coachQ')} />
                <Choice on={coach === true} title={t('wel.coachYes')} sub={t('wel.coachYesSub')} onPress={() => setCoach(true)} />
                <Choice on={coach === false} title={t('wel.coachNo')} sub={t('wel.coachNoSub')} onPress={() => setCoach(false)} />
              </>
            )}

            {step === 'maxes' && (
              <>
                <Q title={t('wel.maxQ')} sub={t('wel.maxSub')} />
                {!noMaxes &&
                  MAX_IDS.map((id) => (
                    <Row
                      key={id}
                      gap={12}
                      style={{ backgroundColor: c.soft, ...rounded(radius.lg), paddingVertical: 12, paddingHorizontal: 16 }}
                    >
                      <T color={c.ink} style={{ flex: 1, fontFamily: FONTS.bold, fontSize: 17 }}>
                        {t(`wel.max.${id}` as TKey)}
                      </T>
                      <Field
                        style={{ width: 110 }}
                        inputStyle={{ textAlign: 'center', fontSize: 17, fontFamily: FONTS.bold }}
                        keyboardType="decimal-pad"
                        placeholder="kg"
                        value={maxes[id] ?? ''}
                        onChangeText={(v) => setMaxes({ ...maxes, [id]: v.replace(/[^0-9.,]/g, '') })}
                      />
                    </Row>
                  ))}
                <Choice on={noMaxes} title={t('wel.noMax')} sub={t('wel.noMaxSub')} onPress={() => setNoMaxes(!noMaxes)} />
              </>
            )}

            {step === 'plan' && (
              <>
                <Q title={coach ? t('wel.planCoachQ') : t('wel.planQ')} sub={coach ? t('wel.planCoachSub') : undefined} />
                <View
                  style={{
                    backgroundColor: c.soft,
                    borderWidth: 1,
                    borderColor: c.line,
                    ...rounded(radius.lg),
                    padding: 16,
                    gap: 8,
                  }}
                >
                  <Row gap={8}>
                    <Ionicons name="checkmark-circle" size={18} color={BRAND} />
                    <T v="caption" color={BRAND} style={{ fontFamily: FONTS.black, letterSpacing: 0.6 }}>
                      {t('wel.recommended').toUpperCase()}
                    </T>
                  </Row>
                  <T v="h2" color={c.ink}>
                    {recBuilt.name}
                  </T>
                  <T v="small" color={c.muted}>
                    {rec.desc(settings.lang)}
                  </T>
                  <T v="small" color={c.muted} style={{ fontFamily: FONTS.bold }}>
                    {t('lib.perWeek', { n: recBuilt.days.length })}
                  </T>
                </View>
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
            {step === 'exp' && <Big title={t('tour.next')} onPress={next} disabled={!exp} />}
            {step === 'week' && <Big title={t('tour.next')} onPress={next} disabled={!perWeek} />}
            {step === 'goal' && <Big title={t('tour.next')} onPress={next} disabled={!goal} />}
            {step === 'coach' && <Big title={t('tour.next')} onPress={next} disabled={coach === null} />}
            {step === 'maxes' && (
              <Big
                title={t('tour.next')}
                onPress={() => {
                  saveMaxes();
                  next();
                }}
              />
            )}
            {step === 'plan' && (
              <>
                <Big
                  title={t('wel.usePlan')}
                  onPress={async () => {
                    // spuštěno znovu z Návodu: aktivní plán nahradíme jen po potvrzení
                    const current = activePlan(training.data);
                    if (
                      current &&
                      !(await confirm(t('lib.replaceQ', { name: current.name }), {
                        ok: t('common.yes'),
                        cancel: t('common.cancel'),
                      }))
                    )
                      return;
                    createPlanFromTemplate(training, rec.id, settings.lang, true);
                    next();
                  }}
                />
                <Button
                  kind="ghost"
                  textColor={c.ink}
                  title={t('wel.otherPlan')}
                  onPress={async () => {
                    if (session) await AsyncStorage.setItem(welcomeKey(session.userId), '1').catch(() => {});
                    router.replace('/plan-library');
                  }}
                />
                <Button kind="ghost" textColor={c.muted} title={t('wel.noPlan')} onPress={next} />
              </>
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
      <Ionicons name={on ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={on ? BRAND : c.off} />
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
  return (
    <Button
      title={title}
      icon={icon}
      onPress={onPress}
      disabled={disabled}
      style={{ minHeight: 56, ...rounded(radius.md), backgroundColor: BRAND }}
    />
  );
}
