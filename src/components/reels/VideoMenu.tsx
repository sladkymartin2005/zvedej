import { router } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { api } from '../../lib/api';
import { confirm, notify, toast } from '../../lib/dialog';
import { errorText } from '../../lib/errors';
import type { ChallengeVideo } from '../../lib/types';
import { useAuth } from '../../providers/AuthProvider';
import { useSettings } from '../../providers/SettingsProvider';
import { useRequireAccount } from '../../hooks/useRequireAccount';
import { ReportSheet, type ReportTarget } from '../safety/ReportSheet';
import { Button, Chip, Field, ListItem, Row, Sheet, T } from '../ui';

const ADMIN_REASONS = ['offtopic', 'offensive', 'dangerous', 'spam'] as const;

/** Nabídka „⋯“ u videa ve výzvě i v profilu: smazat vlastní, nahlásit cizí, správce může odstranit. */
export function VideoMenu({
  video,
  onClose,
  onChanged,
  onCaption,
}: {
  video: ChallengeVideo | null;
  onClose: () => void;
  /** video zmizelo (smazané, odstraněné nebo zablokovaný autor) – obnovit seznam */
  onChanged: (videoId: string) => void;
  onCaption: (videoId: string, caption: string) => void;
}) {
  const { t } = useSettings();
  const { session, profile } = useAuth();
  const needAccount = useRequireAccount();
  const [report, setReport] = useState<ReportTarget | null>(null);
  const [removing, setRemoving] = useState<ChallengeVideo | null>(null);
  const [reason, setReason] = useState('');
  const [editing, setEditing] = useState<ChallengeVideo | null>(null);
  const [caption, setCaption] = useState('');
  const mine = !!video && video.userId === session?.userId;

  const remove = async () => {
    const v = video!;
    onClose();
    const ok = await confirm(t('ch.deleteVideoQ'), { ok: t('common.delete'), cancel: t('common.cancel'), destructive: true });
    if (!ok) return;
    try {
      await api.deleteVideo(v);
      toast(t('ch.deleted'));
      onChanged(v.id);
    } catch (e) {
      notify(errorText(e, t));
    }
  };

  const saveCaption = async () => {
    const v = editing!;
    try {
      await api.setVideoCaption(v.id, caption.trim());
      setEditing(null);
      onCaption(v.id, caption.trim());
    } catch (e) {
      notify(errorText(e, t));
    }
  };

  const adminRemove = async () => {
    const v = removing!;
    try {
      await api.adminRemoveVideo(v.id, reason.trim());
      setRemoving(null);
      onChanged(v.id);
      notify(t('ch.adminRemoved'));
    } catch (e) {
      notify(errorText(e, t));
    }
  };

  return (
    <>
      <Sheet visible={!!video} onClose={onClose}>
        <View style={{ paddingHorizontal: 8 }}>
          {mine ? (
            <>
              <ListItem
                icon="create-outline"
                title={t('ch.editCaption')}
                onPress={() => {
                  setCaption(video.caption ?? '');
                  setEditing(video);
                  onClose();
                }}
              />
              <ListItem icon="trash-outline" danger title={t('ch.deleteVideo')} onPress={remove} />
            </>
          ) : (
            <ListItem
              icon="flag-outline"
              title={t('ch.report')}
              onPress={async () => {
                const v = video!;
                onClose();
                if (await needAccount()) setReport({ kind: 'video', videoId: v.id, userId: v.userId });
              }}
            />
          )}
          {video && !mine && profile?.isAdmin && (
            <ListItem
              icon="trash-outline"
              danger
              title={t('ch.adminRemove')}
              onPress={() => {
                setReason('');
                setRemoving(video);
                onClose();
              }}
            />
          )}
          {video && !mine && (
            <ListItem
              icon="person-outline"
              title={`${video.author.firstName} ${video.author.lastName}`.trim()}
              onPress={() => {
                onClose();
                router.push(`/user/${video.author.id}`);
              }}
            />
          )}
        </View>
      </Sheet>

      <ReportSheet
        target={report}
        onClose={() => setReport(null)}
        onDone={(blocked) => {
          if (blocked && report?.kind === 'video') onChanged(report.videoId);
        }}
      />

      <Sheet visible={!!editing} onClose={() => setEditing(null)} title={t('ch.editCaption')}>
        <View style={{ paddingHorizontal: 16, gap: 12 }}>
          <Field
            label={t('ch.caption')}
            placeholder={t('ch.captionPh')}
            value={caption}
            onChangeText={setCaption}
            maxLength={300}
            multiline
          />
          <Button title={t('common.save')} onPress={saveCaption} />
        </View>
      </Sheet>

      <Sheet visible={!!removing} onClose={() => setRemoving(null)} title={t('ch.adminRemoveTitle')}>
        <View style={{ paddingHorizontal: 16, gap: 12 }}>
          <T v="small" muted>
            {t('ch.adminRemoveHint')}
          </T>
          <Row style={{ flexWrap: 'wrap' }} gap={8}>
            {ADMIN_REASONS.map((k) => {
              const text = t(`ch.adminReason.${k}`);
              return <Chip key={k} label={text} on={reason === text} onPress={() => setReason(text)} />;
            })}
          </Row>
          <Field placeholder={t('ch.adminReasonPh')} value={reason} onChangeText={setReason} maxLength={500} multiline />
          <Button kind="danger" title={t('common.delete')} disabled={!reason.trim()} onPress={adminRemove} />
        </View>
      </Sheet>
    </>
  );
}
