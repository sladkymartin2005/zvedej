import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { api } from '../../lib/api';
import { notify } from '../../lib/dialog';
import type { TKey } from '../../lib/i18n';
import { FONTS, radius, rounded } from '../../lib/theme';
import { useSettings } from '../../providers/SettingsProvider';
import { Button, Field, ListGroup, ListItem, Sheet, T } from '../ui';
import { errorText } from '../../lib/errors';
import { reportText } from '../../lib/challenge';

// „illegal“ = oznámení nezákonného obsahu podle čl. 16 DSA (vysvětlení a prohlášení o dobré víře povinné)
const REASONS = ['illegal', 'spam', 'abuse', 'sexual', 'fake', 'minor', 'other'] as const;

export type ReportTarget =
  | { kind: 'user'; userId: string }
  | { kind: 'message'; messageId: string; userId: string }
  | { kind: 'video'; videoId: string; userId: string };

const TITLES = { user: 'safety.reportUser', message: 'safety.reportMessage', video: 'ch.report' } as const;

/**
 * Nahlášení uživatele, zprávy nebo videa: důvod, podrobnosti a volitelně rovnou zablokovat.
 * Po odeslání se zavolá onDone(blocked).
 */
export function ReportSheet({
  target,
  onClose,
  onDone,
}: {
  target: ReportTarget | null;
  onClose: () => void;
  onDone?: (blocked: boolean) => void;
}) {
  const { t, colors } = useSettings();
  const [reason, setReason] = useState<(typeof REASONS)[number] | null>(null);
  const [details, setDetails] = useState('');
  // u videa jde o obsah, blokovat autora si člověk zvolí sám
  const [blockChoice, setBlockChoice] = useState<boolean | null>(null);
  const alsoBlock = blockChoice ?? target?.kind !== 'video';
  const [goodFaith, setGoodFaith] = useState(false);
  const illegal = reason === 'illegal';
  const ready = !!reason && (!illegal || (details.trim().length >= 10 && goodFaith));
  const [busy, setBusy] = useState(false);

  const close = () => {
    setReason(null);
    setDetails('');
    setBlockChoice(null);
    setGoodFaith(false);
    onClose();
  };

  const send = async () => {
    if (!target || !reason || !ready) return;
    setBusy(true);
    const text = reportText([t(`safety.reason.${reason}` as TKey), details, illegal ? t('dsa.goodFaithShort') : '']);
    try {
      if (target.kind === 'message') await api.reportMessage(target.messageId, text);
      else if (target.kind === 'video') await api.reportVideo(target.videoId, text);
      else await api.reportUser(target.userId, text);
      if (alsoBlock) await api.blockUser(target.userId);
      close();
      onDone?.(alsoBlock);
      notify(t('safety.reported'));
    } catch (e) {
      notify(errorText(e, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      visible={!!target}
      onClose={close}
      title={target ? t(TITLES[target.kind]) : undefined}
    >
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }} keyboardShouldPersistTaps="handled">
        <T v="small" muted>
          {t('safety.reportTitle')}
        </T>
        <View style={{ gap: 8 }}>
          {REASONS.map((r) => {
            const on = reason === r;
            return (
              <Pressable
                key={r}
                accessibilityRole="radio"
                aria-checked={on}
                onPress={() => setReason(r)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  paddingVertical: 8,
                  paddingHorizontal: 16,
                  ...rounded(radius.md),
                  borderWidth: 1.5,
                  borderColor: on ? colors.primary : colors.border,
                  backgroundColor: on ? colors.primarySoft : colors.surface,
                }}
              >
                <Ionicons
                  name={on ? 'radio-button-on' : 'radio-button-off'}
                  size={20}
                  color={on ? colors.primaryText : colors.textMuted}
                />
                <T style={{ fontFamily: on ? FONTS.bold : FONTS.regular, flex: 1 }}>{t(`safety.reason.${r}` as TKey)}</T>
              </Pressable>
            );
          })}
        </View>
        <Field
          label={illegal ? t('dsa.explanation') : t('safety.details')}
          hint={illegal ? t('dsa.explanationHint') : undefined}
          value={details}
          onChangeText={setDetails}
          maxLength={400}
          multiline={illegal}
        />
        {illegal && (
          <ListGroup>
            <ListItem icon="checkmark-done-outline" title={t('dsa.goodFaith')} toggle={goodFaith} onToggle={setGoodFaith} />
          </ListGroup>
        )}
        <ListGroup>
          <ListItem icon="ban-outline" title={t('safety.alsoBlock')} toggle={alsoBlock} onToggle={setBlockChoice} />
        </ListGroup>
        <Button title={t('safety.send')} kind="danger" icon="flag-outline" onPress={send} loading={busy} disabled={!ready} />
      </ScrollView>
    </Sheet>
  );
}
