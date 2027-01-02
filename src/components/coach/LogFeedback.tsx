import Ionicons from '@expo/vector-icons/Ionicons';
import * as ImagePicker from 'expo-image-picker';
import { useVideoPlayer, VideoView } from 'expo-video';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, TextInput, View } from 'react-native';
import { api } from '../../lib/api';
import { VIDEO_MAX_MB as MAX_MB, VIDEO_MAX_SECONDS } from '../../lib/config';
import { canCompressVideo, compressVideo, lastCompressFailure } from '../../lib/compressVideo';
import { confirm, notify } from '../../lib/dialog';
import { FLAG, FONTS, NIGHT, radius, rounded } from '../../lib/theme';
import type { TrainingVideo, WorkoutComment } from '../../lib/types';
import { useAuth } from '../../providers/AuthProvider';
import { useSettings } from '../../providers/SettingsProvider';
import { Avatar, Button, Card, LoadFailed, Row, T, WEB_ONE_ROW, webNoOutline } from '../ui';
import { errorText } from '../../lib/errors';
import { AnimatedRows } from '../AnimatedRows';
import { HitArea } from '../HitArea';
import { useAttempt } from '../../hooks/useRemote';

/**
 * Zpětná vazba k tréninku: komentáře svěřence a trenéra a videa nástupů.
 * Svěřenec může videa nahrávat, trenér je jen přehrává a komentuje.
 */
export function LogFeedback({ athleteId, logId }: { athleteId: string; logId: string }) {
  const { t, colors, locale } = useSettings();
  const { session } = useAuth();
  const me = session?.userId ?? '';
  const isAthlete = me === athleteId;
  const [comments, setComments] = useState<WorkoutComment[] | null>(null);
  const [videos, setVideos] = useState<TrainingVideo[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);

  const attempt = useAttempt();
  const [failed, setFailed] = useState<string | null>(null);

  const load = useCallback(() => {
    api
      .listComments(athleteId, logId)
      .then((c) => {
        setComments(c);
        setFailed(null);
      })
      .catch((e) => setFailed(errorText(e, t, 'common.netError')));
    api
      .listTrainingVideos(athleteId, logId)
      .then(setVideos)
      .catch(() => {});
    api.markCommentsRead(athleteId, logId).catch(() => {});
  }, [athleteId, logId, t]);
  useEffect(load, [load]);

  const send = async () => {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    try {
      const c = await api.addComment(athleteId, logId, body);
      setComments((l) => [...(l ?? []), c]);
      setText('');
    } catch (e) {
      notify(errorText(e, t));
    } finally {
      setSending(false);
    }
  };

  const addVideo = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['videos'], videoMaxDuration: VIDEO_MAX_SECONDS });
    if (r.canceled || !r.assets?.[0]) return;
    const a = r.assets[0];
    const pickLimit = canCompressVideo() ? 4 * MAX_MB : MAX_MB; // na webu se větší video nejdřív zmenší
    if (a.fileSize && a.fileSize > pickLimit * 1024 * 1024) return notify(t('ch.tooBig', { mb: MAX_MB }));
    setUploading(true);
    try {
      // výběr videa je až po await → iOS už nespustí zvuk; trenérovi stačí video bez zvuku
      const small = await compressVideo(a.uri, { originalSize: a.fileSize ?? null, requireAudio: false, file: a.file ?? null });
      const size = small?.size ?? a.fileSize;
      // nezmenšené velké video (typicky 4K z iPhonu) by se trenérovi na mobilu nepřehrálo
      const why = small ? null : lastCompressFailure();
      if (why && (size ?? a.file?.size ?? 0) > 20 * 1024 * 1024) return notify(t('ch.compressFailed', { why }));
      if (size && size > MAX_MB * 1024 * 1024) return notify(t('ch.tooBig', { mb: MAX_MB }));
      const v = await api.uploadTrainingVideo(
        athleteId,
        logId,
        small?.uri ?? a.uri,
        small?.mimeType ?? a.mimeType ?? 'video/mp4',
        small ? small.blob : a.file,
      );
      setVideos((l) => [...l, v]);
    } catch (e) {
      notify(errorText(e, t));
    } finally {
      setUploading(false);
    }
  };

  const time = (iso: string) =>
    new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }).format(
      new Date(iso),
    );

  return (
    <View style={{ gap: 12 }}>
      {/* videa nástupů */}
      <Card style={{ gap: 12 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Row gap={8}>
            <Ionicons name="videocam" size={18} color={colors.primaryText} />
            <T v="h3">{t('coach.videos')}</T>
          </Row>
          {isAthlete && (
            <Button small kind="secondary" icon="add" title={t('coach.addVideo')} onPress={addVideo} loading={uploading} />
          )}
        </Row>
        {videos.length === 0 ? (
          <T v="small" muted>
            {isAthlete ? t('coach.videosHintAthlete') : t('coach.videosEmpty')}
          </T>
        ) : (
          videos.map((v) => (
            <View key={v.id} style={{ gap: 8 }}>
              <VideoBox uri={v.url} />
              <Row style={{ justifyContent: 'space-between' }}>
                <T v="caption" muted>
                  {time(v.createdAt)}
                </T>
                {isAthlete && (
                  <Button
                    small
                    kind="ghost"
                    icon="trash-outline"
                    title={t('common.delete')}
                    onPress={async () => {
                      if (
                        !(await confirm(t('common.confirmDelete'), {
                          ok: t('common.delete'),
                          cancel: t('common.cancel'),
                          destructive: true,
                        }))
                      )
                        return;
                      if (!(await attempt(api.deleteTrainingVideo(v)))) return;
                      setVideos((l) => l.filter((x) => x.id !== v.id));
                    }}
                  />
                )}
              </Row>
            </View>
          ))
        )}
      </Card>

      {/* komentáře */}
      <Card style={{ gap: 12 }}>
        <Row gap={8}>
          <Ionicons name="chatbubbles" size={18} color={colors.primaryText} />
          <T v="h3">{t('coach.comments')}</T>
        </Row>
        {comments === null ? (
          failed ? (
            <LoadFailed text={failed} onRetry={load} />
          ) : (
            <ActivityIndicator color={colors.primaryText} />
          )
        ) : comments.length === 0 ? (
          <T v="small" muted>
            {isAthlete ? t('coach.commentsEmptyAthlete') : t('coach.commentsEmptyCoach')}
          </T>
        ) : (
          <AnimatedRows style={{ gap: 12 }}>
            {comments.map((c) => {
              const mine = c.authorId === me;
              return (
                <View key={c.id} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
                  <Avatar uri={c.authorAvatar} color={c.authorColor} name={c.authorName} size={32} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Row gap={8}>
                      <T v="small" style={{ fontFamily: FONTS.bold }}>
                        {c.authorName}
                      </T>
                      {c.authorId !== athleteId && (
                        <View
                          style={{
                            backgroundColor: colors.primarySoft,
                            ...rounded(radius.xs),
                            paddingHorizontal: 8,
                            paddingVertical: 1,
                          }}
                        >
                          <T v="caption" color={colors.primaryText} style={{ fontFamily: FONTS.bold, fontSize: 12 }}>
                            {t('coach.coachBadge')}
                          </T>
                        </View>
                      )}
                      <T v="caption" muted>
                        {time(c.createdAt)}
                      </T>
                    </Row>
                    <T style={{ lineHeight: 21 }} selectable>
                      {c.body}
                    </T>
                    {mine && (
                      <Pressable
                        accessibilityRole="button"
                        hitSlop={14}
                        style={{ alignSelf: 'flex-start' }}
                        onPress={async () => {
                          if (
                            !(await confirm(t('common.confirmDelete'), {
                              ok: t('common.delete'),
                              cancel: t('common.cancel'),
                              destructive: true,
                            }))
                          )
                            return;
                          if (!(await attempt(api.deleteComment(c.id)))) return;
                          setComments((l) => (l ?? []).filter((x) => x.id !== c.id));
                        }}
                      >
                        <HitArea slop={14} />
                        <T v="caption" muted>
                          {t('common.delete')}
                        </T>
                      </Pressable>
                    )}
                  </View>
                </View>
              );
            })}
          </AnimatedRows>
        )}
        <Row gap={8} style={{ alignItems: 'flex-end' }}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={isAthlete ? t('coach.writeAthlete') : t('coach.writeCoach')}
            placeholderTextColor={colors.textMuted}
            multiline
            maxLength={1000}
            // na webu má víceřádkové pole jinak výšku dvou řádků
            {...WEB_ONE_ROW}
            style={[
              {
                flex: 1,
                minHeight: 44,
                maxHeight: 120,
                ...rounded(radius.md),
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.bg,
                color: colors.text,
                paddingHorizontal: 16,
                paddingTop: 12,
                paddingBottom: 12,
                fontFamily: FONTS.regular,
                fontSize: 16,
              },
              webNoOutline,
            ]}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('soc.send')}
            onPress={send}
            disabled={!text.trim() || sending}
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: text.trim() ? colors.accent : colors.border,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="send" size={19} color={FLAG.white} />
          </Pressable>
        </Row>
      </Card>
    </View>
  );
}

function VideoBox({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = false;
  });
  return (
    <View style={{ height: 260, ...rounded(radius.lg), overflow: 'hidden', backgroundColor: NIGHT.bg }}>
      <VideoView player={player} style={{ flex: 1 }} contentFit="contain" nativeControls playsInline />
    </View>
  );
}
