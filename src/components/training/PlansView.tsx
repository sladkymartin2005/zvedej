import { router } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useToday } from '../../hooks/useToday';
import { formatDate, weeksBetween } from '../../lib/date';
import { undoToast } from '../../lib/dialog';
import { plural } from '../../lib/i18n';
import { useIsDesktop } from '../../lib/layout';
import { isArchivedPlan, planRunning } from '../../lib/training';
import type { TrainingPlan } from '../../lib/types';
import { useSettings } from '../../providers/SettingsProvider';
import { useTraining } from '../../providers/TrainingProvider';
import { Button, IconButton, ListGroup, ListItem, Sheet, useNarrow } from '../ui';
import { NoPlanCard } from './NoPlanCard';
import { PlanHero } from './PlanHero';

/** místo pro koš na konci řádku v Archivu */
const TRASH_W = 48;

const open = (p: TrainingPlan) => router.push(`/plan/${p.id}`);

function PlanRow({ p, onRemove }: { p: TrainingPlan; onRemove?: () => void }) {
  const { t, colors, locale, settings } = useSettings();
  const name = p.name || t('tr.newPlan');
  const weeks = p.endDate ? weeksBetween(p.startDate, p.endDate) : p.weeks;
  const length = weeks ? plural(settings.lang, 'week', weeks) : undefined;
  // na nejužších telefonech je délka za datem, aby zbylo místo na název
  const narrow = useNarrow();
  return (
    <View style={onRemove && { paddingRight: TRASH_W }}>
      <ListItem
        title={name}
        subtitle={[
          p.fromCoach ? t('coach.planFrom', { name: p.fromCoach.coachName }) : '',
          p.endDate
            ? `${formatDate(p.startDate, locale)} – ${formatDate(p.endDate, locale)}`
            : p.status === 'draft'
              ? ''
              : t('tr.since', { date: formatDate(p.startDate, locale) }),
          narrow && length,
        ]
          .filter(Boolean)
          .join(', ')}
        value={narrow ? undefined : length}
        onPress={() => open(p)}
      />
      {/* vedle řádku, ne uvnitř: tlačítko v tlačítku by čtečka nepřečetla */}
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
  const [adding, setAdding] = useState(false);
  const plans = [...training.data.plans].sort((a, b) => b.startDate.localeCompare(a.startDate));
  const live = plans.filter((p) => p.status === 'active' && !isArchivedPlan(p, today));
  const running = live.filter((p) => planRunning(p, today));
  const upcoming = live.filter((p) => !planRunning(p, today));
  const drafts = plans.filter((p) => p.status === 'draft');
  const archived = plans.filter((p) => isArchivedPlan(p, today));
  const create = (href: '/tailored' | '/plan/new') => {
    setAdding(false);
    router.push(href);
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 40 }}>
      {running.map((p) => (
        <PlanHero key={p.id} plan={p} onPress={() => open(p)} />
      ))}
      {plans.length ? (
        <Button
          icon="add"
          title={t('tr.newPlan')}
          onPress={() => setAdding(true)}
          style={desktop && { alignSelf: 'flex-start', minWidth: 260 }}
        />
      ) : (
        <NoPlanCard />
      )}
      {upcoming.length > 0 && (
        <ListGroup title={t('tr.upcoming')}>
          {upcoming.map((p) => (
            <PlanRow key={p.id} p={p} />
          ))}
        </ListGroup>
      )}
      {drafts.length > 0 && (
        <ListGroup title={t('tr.drafts')}>
          {drafts.map((p) => (
            <PlanRow key={p.id} p={p} />
          ))}
        </ListGroup>
      )}
      {archived.length > 0 && (
        <ListGroup title={t('tr.archived')}>
          {archived.map((p) => (
            <PlanRow
              key={p.id}
              p={p}
              onRemove={() => undoToast(t('undo.plan'), t('common.undo'), training.removeWithUndo('plan', p.id))}
            />
          ))}
        </ListGroup>
      )}
      <Sheet visible={adding} onClose={() => setAdding(false)} title={t('tr.newPlan')}>
        <View style={{ paddingHorizontal: 16 }}>
          <ListGroup>
            <ListItem
              icon="options-outline"
              title={t('tm.title')}
              subtitle={t('tm.openSub')}
              onPress={() => create('/tailored')}
            />
            <ListItem
              icon="create-outline"
              title={t('tr.ownPlan')}
              subtitle={t('tr.ownPlanSub')}
              onPress={() => create('/plan/new')}
            />
          </ListGroup>
        </View>
      </Sheet>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  trash: { position: 'absolute', top: 0, right: 0, bottom: 0, width: TRASH_W, alignItems: 'center', justifyContent: 'center' },
});
