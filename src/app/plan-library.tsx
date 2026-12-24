import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { schemeLabel } from '../components/training/format';
import { createPlanFromTemplate } from '../components/training/planActions';
import { Banner, Button, Chip, Header, IconButton, PressScale, Row, Screen, Sheet, T } from '../components/ui';
import { exerciseName } from '../data/exercises';
import { TEMPLATES, type PlanTemplate, type TemplateGoal, type TemplateLevel } from '../data/templates';
import { confirm, toast } from '../lib/dialog';
import { useColumns, useIsDesktop } from '../lib/layout';
import type { TKey } from '../lib/i18n';
import { BRAND, FLAG, FONTS, lightPalette, radius, rounded } from '../lib/theme';
import { activePlan, dayLabel } from '../lib/training';
import { formatNumber } from '../lib/units';
import { useSettings } from '../providers/SettingsProvider';
import { useTraining } from '../providers/TrainingProvider';

/** úrovně v knihovně; pokročilé šablony nabízí jen úvodní průvodce */
const LEVELS: TemplateLevel[] = ['beginner', 'intermediate'];

// tmavší odstíny z palety, aby byl bílý text na štítku čitelný v obou režimech (kontrast ≥ 4,5 : 1)
const LEVEL_COLOR: Record<TemplateLevel, string> = {
  beginner: lightPalette.successText,
  intermediate: lightPalette.warning,
  advanced: BRAND,
};
const GOAL_ICON: Record<TemplateGoal, React.ComponentProps<typeof Ionicons>['name']> = {
  technique: 'school',
  general: 'barbell',
  strength: 'trending-up',
  competition: 'trophy',
};

/** Knihovna plánů začátečníků: výběr podle úrovně (bez výběru všechny), náhled a převzetí jedním klepnutím. */
export default function PlanLibrary() {
  const { t, settings, colors } = useSettings();
  const training = useTraining();
  const desktop = useIsDesktop();
  const columns = useColumns();
  const [filter, setFilter] = useState<TemplateLevel | null>(null);
  const [open, setOpen] = useState<PlanTemplate | null>(null);
  const list = TEMPLATES.filter((tp) => (filter ? tp.level === filter : LEVELS.includes(tp.level)));

  const perWeek = (tp: PlanTemplate) => tp.build(settings.lang).days.length;

  return (
    <Screen wide>
      <Header
        left={<IconButton name="chevron-back" onPress={() => router.back()} label={t('common.back')} />}
        title={desktop ? t('lib.title') : undefined}
        // dlouhý nadpis: menší písmo, aby se vešel na jeden řádek i na iPhonu
        center={
          <T v="h3" style={{ fontSize: 15, lineHeight: 20, textAlign: 'center' }}>
            {t('lib.title')}
          </T>
        }
      />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 48 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {LEVELS.map((f) => (
            <Chip
              key={f}
              label={t(`lib.level.${f}` as TKey)}
              on={filter === f}
              onPress={() => setFilter(filter === f ? null : f)}
            />
          ))}
        </ScrollView>
        <View style={columns ? { flexDirection: 'row', flexWrap: 'wrap', margin: -8 } : { gap: 12 }}>
          {list.map((tp) => {
            const built = tp.build(settings.lang);
            return (
              <LibraryCell key={tp.id}>
                <PressScale
                  onPress={() => setOpen(tp)}
                  scaleTo={0.98}
                  style={{
                    backgroundColor: colors.surface,
                    ...rounded(radius.lg),
                    borderWidth: 1,
                    borderColor: colors.outline,
                    padding: 16,
                    gap: 8,
                    flexGrow: 1,
                  }}
                >
                  <Row gap={12}>
                    <View
                      style={{
                        width: 44,
                        height: 44,
                        ...rounded(radius.md),
                        backgroundColor: colors.supportFill,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Ionicons name={GOAL_ICON[tp.goal]} size={22} color={FLAG.white} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <T v="h3">{built.name}</T>
                      <Row gap={8} style={{ marginTop: 4 }}>
                        <Tag color={LEVEL_COLOR[tp.level]} text={t(`lib.level.${tp.level}` as TKey)} />
                        <T v="small" muted style={{ fontWeight: '700' }}>
                          {t('lib.perWeek', { n: perWeek(tp) })}
                        </T>
                      </Row>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
                  </Row>
                  <T v="small" muted numberOfLines={3}>
                    {tp.desc(settings.lang)}
                  </T>
                </PressScale>
              </LibraryCell>
            );
          })}
        </View>
      </ScrollView>
      <Preview tp={open} onClose={() => setOpen(null)} training={training} />
    </Screen>
  );
}

/** na počítači dvě karty vedle sebe, stejně vysoké */
function LibraryCell({ children }: { children: React.ReactNode }) {
  const columns = useColumns();
  return <View style={columns ? { width: '50%', padding: 8 } : undefined}>{children}</View>;
}

function Tag({ color, text }: { color: string; text: string }) {
  return (
    <View style={{ borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 4, backgroundColor: color }}>
      <T v="caption" color={FLAG.white} style={{ fontFamily: FONTS.bold }}>
        {text}
      </T>
    </View>
  );
}

function Preview({
  tp,
  onClose,
  training,
}: {
  tp: PlanTemplate | null;
  onClose: () => void;
  training: ReturnType<typeof useTraining>;
}) {
  const { t, settings, colors } = useSettings();
  // náhled se sestaví jednou pro otevřenou šablonu (ve stavu, aby se id nesestavovala při každém překreslení)
  const built = useMemo(() => (tp ? tp.build(settings.lang) : null), [tp, settings.lang]);
  if (!tp || !built) return null;
  const wdName = (w: number) => t(`tr.weekdayFull.${w}` as TKey);
  const current = activePlan(training.data);
  const hasNotes = built.days.some((d) => d.exercises.some((e) => e.note));
  // upozornění na maxima jen u plánů, které s procenty opravdu počítají
  const needsMaxes =
    !Object.values(training.data.maxes).some((v) => v > 0) &&
    built.days.some((d) => d.exercises.some((e) => e.schemes.some((s) => s.load.type === 'percent')));

  const use = async (activate: boolean) => {
    if (activate && current) {
      if (!(await confirm(t('lib.replaceQ', { name: current.name }), { ok: t('common.yes'), cancel: t('common.cancel') })))
        return;
    }
    const id = createPlanFromTemplate(training, tp.id, settings.lang, activate);
    onClose();
    if (activate) {
      toast(t('lib.started'));
      router.dismissTo('/training');
    } else {
      router.replace(`/plan/${id}`);
    }
  };

  return (
    <Sheet visible onClose={onClose} title={built.name} full>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, gap: 12, paddingBottom: 12 }}>
        <T muted>{tp.desc(settings.lang)}</T>
        {needsMaxes && <Banner text={t('lib.noMaxHint')} />}
        {built.weeklyIncrementPct ? (
          <T v="small" muted>
            {t('tr.progression')}: +{formatNumber(built.weeklyIncrementPct)} % / {t('common.week').toLowerCase()}
          </T>
        ) : null}
        {built.note ? (
          <Row gap={8} style={{ alignItems: 'flex-start' }}>
            <Ionicons name="information-circle" size={18} color={colors.primaryText} />
            <T v="small" style={{ flex: 1 }}>
              {built.note}
            </T>
          </Row>
        ) : null}
        {built.days.map((d) => (
          <View key={d.id} style={{ backgroundColor: colors.surface, ...rounded(radius.lg), padding: 16, gap: 8 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T v="h3">{dayLabel(d, wdName)}</T>
              <T v="caption" muted>
                {d.weekdays.map((w) => t(`tr.weekday.${w}` as TKey)).join(', ')}
              </T>
            </Row>
            {d.exercises.map((e) => (
              <Row key={e.id} style={{ justifyContent: 'space-between', gap: 12 }}>
                <T v="small" style={{ flex: 1, fontFamily: FONTS.semi }}>
                  {exerciseName(e.exerciseId, settings.lang)}
                </T>
                <T v="small" muted={!hasNotes} style={{ textAlign: 'right', ...(hasNotes && { fontFamily: FONTS.bold }) }}>
                  {e.schemes.map((s) => schemeLabel(s, training.data, null, 1, settings.unit, 2.5)).join('\n')}
                </T>
                {/* pokyn k váze má vlastní sloupec, aby byly počty i popisy zarovnané pod sebou */}
                {hasNotes && (
                  <T v="small" muted style={{ width: 96 }}>
                    {e.note ?? ''}
                  </T>
                )}
              </Row>
            ))}
          </View>
        ))}
      </ScrollView>
      <View style={{ paddingHorizontal: 16, gap: 8, paddingTop: 8 }}>
        <Button icon="play" title={t('lib.startNow')} onPress={() => use(true)} />
        <Button kind="secondary" icon="create-outline" title={t('lib.customize')} onPress={() => use(false)} />
      </View>
    </Sheet>
  );
}
