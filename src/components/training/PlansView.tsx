import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useToday } from '../../hooks/useToday';
import { formatDate, weeksBetween } from '../../lib/date';
import { undoToast } from '../../lib/dialog';
import { plural } from '../../lib/i18n';
import { useIsDesktop } from '../../lib/layout';
import { isArchivedPlan } from '../../lib/training';
import type { TrainingPlan } from '../../lib/types';
import { FONTS } from '../../lib/theme';
import { useSettings } from '../../providers/SettingsProvider';
import { useTraining } from '../../providers/TrainingProvider';
import { AnimatedRows } from '../AnimatedRows';
import { Button, Card, IconButton, Row, SectionTitle, T } from '../ui';
import { LibraryLink } from './LibraryLink';

/** pravý sloupec karty v Archivu s košem */
const TRASH_W = 56;

function PlanCard({ p, today, onRemove }: { p: TrainingPlan; today: string; onRemove?: () => void }) {
  const { t, colors, locale, settings } = useSettings();
  const isRunning = p.status === 'active' && p.startDate <= today && (!p.endDate || p.endDate >= today);
  const exCount = p.days.reduce((a, d) => a + d.exercises.length, 0);
  const weeks = (n: number) => plural(settings.lang, 'week', n);
  const name = p.name || t('tr.newPlan');
  return (
    <View style={onRemove && { opacity: 0.8 }}>
      <Card onPress={() => router.push(`/plan/${p.id}`)} style={onRemove && { paddingRight: TRASH_W }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <T v="h3" style={{ flex: 1 }} numberOfLines={1}>
            {name}
          </T>
          {isRunning && (
            <Row gap={4}>
              <Ionicons name="radio-button-on" size={16} color={colors.success} />
              <T v="small" color={colors.successText} style={{ fontFamily: FONTS.bold }}>
                {t('tr.activeLabel')}
              </T>
            </Row>
          )}
        </Row>
        {p.fromCoach ? (
          <Row gap={4}>
            <Ionicons name="person-circle-outline" size={15} color={colors.support} />
            <T v="small" color={colors.primaryText} style={{ fontWeight: '700' }}>
              {t('coach.planFrom', { name: p.fromCoach.coachName })}
            </T>
          </Row>
        ) : null}
        <T v="small" muted>
          {p.endDate
            ? `${formatDate(p.startDate, locale)} – ${formatDate(p.endDate, locale)}, ${t('tr.ranWeeks', { weeks: weeks(weeksBetween(p.startDate, p.endDate)) })}`
            : `${t('tr.since', { date: formatDate(p.startDate, locale) })}${p.weeks ? `, ${weeks(p.weeks)}` : ''}`}
        </T>
        <T v="small" muted>
          {plural(settings.lang, 'trainingDay', p.days.length)}, {plural(settings.lang, 'exercise', exCount)}
        </T>
      </Card>
      {/* vedle karty, ne uvnitř: tlačítko v tlačítku by čtečka nepřečetla */}
      {onRemove && (
        <View style={styles.trash}>
          <IconButton
            name="trash-outline"
            size={20}
            color={colors.textMuted}
            label={`${t('common.delete')}: ${name}`}
            onPress={onRemove}
          />
        </View>
      )}
    </View>
  );
}

export function PlansView() {
  const { t } = useSettings();
  const training = useTraining();
  const desktop = useIsDesktop();
  const today = useToday();
  const plans = [...training.data.plans].sort((a, b) => b.startDate.localeCompare(a.startDate));
  const running = plans.filter((p) => p.status === 'active' && !isArchivedPlan(p, today));
  const drafts = plans.filter((p) => p.status === 'draft');
  const archived = plans.filter((p) => isArchivedPlan(p, today));

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <AnimatedRows style={{ gap: 12 }}>
        <Button
          icon="add"
          title={t('tr.createPlan')}
          onPress={() => router.push('/plan/new')}
          style={desktop && { alignSelf: 'flex-start', minWidth: 260 }}
        />
        <LibraryLink />
        {running.length > 0 && <SectionTitle>{t('tr.active')}</SectionTitle>}
        {running.map((p) => (
          <PlanCard key={p.id} p={p} today={today} />
        ))}
        {drafts.length > 0 && <SectionTitle>{t('tr.drafts')}</SectionTitle>}
        {drafts.map((p) => (
          <PlanCard key={p.id} p={p} today={today} />
        ))}
        {archived.length > 0 && <SectionTitle>{t('tr.archived')}</SectionTitle>}
        {archived.map((p) => (
          <PlanCard
            key={p.id}
            p={p}
            today={today}
            onRemove={() => undoToast(t('undo.plan'), t('common.undo'), training.removeWithUndo('plan', p.id))}
          />
        ))}
      </AnimatedRows>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  trash: { position: 'absolute', top: 0, right: 0, bottom: 0, width: TRASH_W, alignItems: 'center', justifyContent: 'center' },
});
