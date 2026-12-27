import React, { useState } from 'react';
import { View } from 'react-native';
import { formatDate, todayISO } from '../../lib/date';
import type { TKey } from '../../lib/i18n';
import type { WorkoutLog } from '../../lib/types';
import { formatBodyweight, formatNumber } from '../../lib/units';
import { useSettings } from '../../providers/SettingsProvider';
import { CalendarPicker } from '../CalendarPicker';
import { Button, Chip, ListGroup, ListItem, Row, Sheet, T } from '../ui';
import { range, Wheel } from '../WheelPicker';
import { WeightSheet } from './ToolsView';

export const RPE_VALUES = range(1, 10, 0.5);
const FEELINGS = ['easy', 'ok', 'hard', 'bad'] as const;
const MINUTES = range(5, 300, 5);

export function FeelingChips({
  value,
  onChange,
}: {
  value: WorkoutLog['feeling'];
  onChange: (f: WorkoutLog['feeling']) => void;
}) {
  const { t } = useSettings();
  return (
    <Row style={{ flexWrap: 'wrap' }} gap={8}>
      {FEELINGS.map((f) => (
        <Chip key={f} label={t(`tr.feeling.${f}` as TKey)} on={value === f} onPress={() => onChange(value === f ? null : f)} />
      ))}
    </Row>
  );
}

/** Údaje o uloženém tréninku, které jdou opravit i zpětně: datum, délka, náročnost, hmotnost a pocit. */
export function LogDetails({ log, onChange }: { log: WorkoutLog; onChange: (p: Partial<WorkoutLog>) => void }) {
  const { t, settings, locale } = useSettings();
  const [open, setOpen] = useState<'date' | 'duration' | 'rpe' | 'weight' | null>(null);
  const close = () => setOpen(null);
  const none = t('common.none');

  return (
    <>
      <ListGroup>
        <ListItem
          icon="calendar-outline"
          title={t('log.date')}
          value={formatDate(log.date, locale)}
          onPress={() => setOpen('date')}
        />
        <ListItem
          icon="time-outline"
          title={t('log.duration')}
          value={log.durationMin ? `${log.durationMin} min` : none}
          onPress={() => setOpen('duration')}
        />
        <ListItem
          icon="speedometer-outline"
          title={t('log.rpe')}
          value={log.rpe ? formatNumber(log.rpe) : none}
          onPress={() => setOpen('rpe')}
        />
        <ListItem
          icon="scale-outline"
          title={t('tr.bodyweight')}
          value={log.bodyweight ? formatBodyweight(log.bodyweight, settings.unit) : none}
          onPress={() => setOpen('weight')}
        />
      </ListGroup>
      <T v="label" muted>
        {t('tr.feelingTitle')}
      </T>
      <FeelingChips value={log.feeling} onChange={(feeling) => onChange({ feeling })} />

      <Sheet visible={open === 'date'} onClose={close} title={t('log.date')}>
        <View style={{ paddingHorizontal: 16 }}>
          <CalendarPicker
            value={log.date}
            onChange={(d) => {
              // trénink z budoucnosti by rozhodil přehledy i sérii týdnů
              onChange({ date: d > todayISO() ? todayISO() : d });
              close();
            }}
          />
        </View>
      </Sheet>
      <NumberSheet
        visible={open === 'duration'}
        title={t('tr.duration')}
        values={
          log.durationMin && !MINUTES.includes(log.durationMin) ? [...MINUTES, log.durationMin].sort((a, b) => a - b) : MINUTES
        }
        value={log.durationMin ?? 60}
        onClose={close}
        onSave={(durationMin) => onChange({ durationMin })}
        onClear={log.durationMin ? () => onChange({ durationMin: null }) : undefined}
      />
      <NumberSheet
        visible={open === 'rpe'}
        title={t('log.rpe')}
        values={RPE_VALUES}
        value={log.rpe ?? 7}
        onClose={close}
        onSave={(rpe) => onChange({ rpe })}
        onClear={log.rpe ? () => onChange({ rpe: null }) : undefined}
      />
      <WeightSheet
        visible={open === 'weight'}
        title={t('tr.bodyweight')}
        kg={log.bodyweight ?? 80}
        min={30}
        decimals
        onClose={close}
        onSave={(bodyweight) => onChange({ bodyweight })}
        onClear={log.bodyweight ? () => onChange({ bodyweight: null }) : undefined}
      />
    </>
  );
}

type NumberSheetProps = {
  visible: boolean;
  title: string;
  values: number[];
  value: number;
  onClose: () => void;
  onSave: (v: number) => void;
  onClear?: () => void;
};

function NumberSheet(props: NumberSheetProps) {
  return (
    <Sheet visible={props.visible} onClose={props.onClose} title={props.title}>
      {props.visible && <NumberBody {...props} />}
    </Sheet>
  );
}

function NumberBody({ title, values, value, onClose, onSave, onClear }: NumberSheetProps) {
  const { t } = useSettings();
  const [v, setV] = useState(value);
  return (
    <View style={{ paddingHorizontal: 16, gap: 16, alignItems: 'center' }}>
      <Wheel label={title} values={values} value={v} onChange={setV} width={130} format={(n) => formatNumber(n)} />
      <Row style={{ alignSelf: 'stretch' }}>
        {onClear && (
          <Button
            kind="ghost"
            title={t('common.delete')}
            onPress={() => {
              onClear();
              onClose();
            }}
          />
        )}
        <Button
          style={{ flex: 1 }}
          title={t('common.done')}
          onPress={() => {
            onSave(v);
            onClose();
          }}
        />
      </Row>
    </View>
  );
}
