import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import React, { useEffect, useRef, useState } from 'react';
import { Platform, ScrollView, View } from 'react-native';
import { Banner, Button, Card, Field, Header, IconButton, Row, Screen, T } from '../components/ui';
import { api } from '../lib/api';
import { ABORTED } from '../lib/api/r2';
import { toast } from '../lib/dialog';
import { errorText } from '../lib/errors';
import { useUnsavedGuard } from '../hooks/useUnsavedGuard';
import { VIDEO_MAX_MB, VIDEO_MAX_SECONDS } from '../lib/config';
import { canCompressVideo, compressVideo, lastCompressFailure, webThumbnail } from '../lib/compressVideo';
import { currentMonthKey, formatMonth } from '../lib/date';
import type { ChallengeTheme } from '../lib/types';
import { useAuth } from '../providers/AuthProvider';
import { useSettings } from '../providers/SettingsProvider';
import { GuestGate } from '../components/GuestGate';
import { NIGHT, radius, rounded } from '../lib/theme';

/** Největší video, které se na webu smí nahrát bez zmenšení (větší má moc vysoký datový tok). */
const RAW_MAX_MB = 20;

interface Picked {
  uri: string;
  mimeType: string;
  durationMs: number | null;
  size: number | null;
  file: Blob | null;
}

async function makeThumbnail(uri: string, file?: Blob | null) {
  if (Platform.OS === 'web') return webThumbnail(uri, file);
  try {
    const VT = await import('expo-video-thumbnails');
    const r = await VT.getThumbnailAsync(uri, { time: 1000, quality: 0.6 });
    return r.uri;
  } catch {
    return null;
  }
}

const aborted = (signal: AbortSignal) =>
  new Promise<never>((_, reject) => signal.addEventListener('abort', () => reject(new Error(ABORTED)), { once: true }));

export default function UploadScreen() {
  const { session: guestSession } = useAuth();
  if (guestSession?.isAnonymous) return <GuestGate />;
  return <UploadScreenInner />;
}

function UploadScreenInner() {
  const { t, settings, locale } = useSettings();
  const { session } = useAuth();
  const month = currentMonthKey();
  const [theme, setTheme] = useState<ChallengeTheme | null>(null);
  const [already, setAlready] = useState(false);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [caption, setCaption] = useState('');
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [compressing, setCompressing] = useState(false);
  const cancel = useRef<AbortController | null>(null);
  const uploading = progress !== null;
  // odchod uprostřed nahrávání = zrušení (jinak by se video zveřejnilo bez vědomí autora)
  const allowLeave = useUnsavedGuard(uploading, 'ch.leaveUpload');
  useEffect(() => () => cancel.current?.abort(), []);

  useEffect(() => {
    api
      .getTheme(month)
      .then(setTheme)
      .catch(() => {});
    if (session)
      api
        .listUserVideos(session.userId, 'deferred')
        .then((vs) => setAlready(vs.some((v) => v.month === month)))
        .catch(() => {});
  }, [month, session]);

  const choose = async (camera: boolean) => {
    setError(null);
    const opts: ImagePicker.ImagePickerOptions = {
      mediaTypes: ['videos'],
      videoMaxDuration: VIDEO_MAX_SECONDS,
      allowsEditing: Platform.OS === 'ios', // iOS umožní video rovnou zkrátit
      videoExportPreset: ImagePicker.VideoExportPreset.H264_1280x720,
      videoQuality: ImagePicker.UIImagePickerControllerQualityType.High,
    };
    if (camera) {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return setError(t('ch.cameraDenied'));
    }
    const r = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (r.canceled || !r.assets?.[0]) return;
    const a = r.assets[0];
    const p: Picked = {
      uri: a.uri,
      mimeType: a.mimeType ?? 'video/mp4',
      durationMs: a.duration ?? null,
      size: a.fileSize ?? null,
      file: a.file ?? null,
    };
    if (p.durationMs && p.durationMs / 1000 > VIDEO_MAX_SECONDS + 1) return setError(t('ch.tooLong', { s: VIDEO_MAX_SECONDS }));
    // na webu se větší video před nahráním zmenší, limit se proto ověří až po zmenšení
    const pickLimit = Platform.OS === 'web' && canCompressVideo() ? 4 * VIDEO_MAX_MB : VIDEO_MAX_MB;
    if (p.size && p.size > pickLimit * 1024 * 1024) return setError(t('ch.tooBig', { mb: VIDEO_MAX_MB }));
    setPicked(p);
  };

  const upload = async () => {
    if (!picked || !session || cancel.current) return;
    const ctl = new AbortController();
    cancel.current = ctl;
    setProgress(0);
    setError(null);
    try {
      let file: { uri: string; mimeType: string; size: number | null; blob?: Blob | null } = {
        uri: picked.uri,
        mimeType: picked.mimeType,
        size: picked.size,
        blob: picked.file,
      };
      let thumb: string | null = null;
      if (Platform.OS === 'web') {
        // volat hned (bez předchozího await), aby iOS povolil zvuk při zmenšování
        setCompressing(true);
        const work = compressVideo(picked.uri, { originalSize: picked.size, onProgress: setProgress, file: picked.file });
        // zrušení neskončí samotné zmenšování, ale obrazovka na něj už nečeká
        const small = await Promise.race([work, aborted(ctl.signal)]).finally(() => setCompressing(false));
        if (small) {
          file = small;
          thumb = small.thumbnailUri;
        } else {
          // nezmenšené velké video (typicky 4K z iPhonu) by se ostatním na mobilu nepřehrálo
          const why = lastCompressFailure();
          if (why && (file.size ?? file.blob?.size ?? 0) > RAW_MAX_MB * 1024 * 1024) return setError(t('ch.compressFailed', { why }));
        }
        setProgress(0);
      }
      if (file.size && file.size > VIDEO_MAX_MB * 1024 * 1024) return setError(t('ch.tooBig', { mb: VIDEO_MAX_MB }));
      thumb ??= await makeThumbnail(picked.uri, picked.file);
      await api.uploadVideo(session.userId, {
        uri: file.uri,
        mimeType: file.mimeType,
        caption,
        thumbnailUri: thumb,
        file: file.blob,
        onProgress: setProgress,
        signal: ctl.signal,
      });
      if (ctl.signal.aborted) return; // obrazovka už je pryč
      toast(t('ch.uploaded'));
      allowLeave();
      router.back();
    } catch (e) {
      const msg = String((e as Error)?.message ?? '');
      if (msg.includes(ABORTED)) toast(t('ch.uploadCancelled'));
      else if (/ONE_PER_MONTH|duplicate|23505/.test(msg)) setError(t('ch.onePerMonth'));
      else if (msg === 'too_large') setError(t('ch.tooBig', { mb: VIDEO_MAX_MB }));
      else if (msg === 'quota') setError(t('ch.quota'));
      else setError(errorText(e, t));
    } finally {
      cancel.current = null;
      setProgress(null);
    }
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <Header left={<IconButton name="close" onPress={() => router.back()} label={t('common.close')} />} title={t('ch.upload')} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }} keyboardShouldPersistTaps="handled">
        {theme && (
          <Card>
            <T v="label" muted>
              {t('ch.theme')} ({formatMonth(month, locale)})
            </T>
            <T v="h2">{theme.title[settings.lang]}</T>
            {theme.description && <T muted>{theme.description[settings.lang]}</T>}
          </Card>
        )}
        <Banner text={`${t('ch.onePerMonth')} ${t('ch.maxLength', { s: VIDEO_MAX_SECONDS, mb: VIDEO_MAX_MB })}`} />

        {already ? (
          <Banner icon="checkmark-circle-outline" text={t('ch.uploaded')} />
        ) : (
          <>
            {picked ? (
              <Preview uri={picked.uri} playing={!uploading} />
            ) : (
              <Row>
                <Button
                  kind="secondary"
                  icon="images-outline"
                  title={t('ch.pick')}
                  onPress={() => choose(false)}
                  style={{ flex: 1 }}
                />
                {Platform.OS !== 'web' && (
                  <Button
                    kind="secondary"
                    icon="videocam-outline"
                    title={t('ch.record')}
                    onPress={() => choose(true)}
                    style={{ flex: 1 }}
                  />
                )}
              </Row>
            )}
            {picked && !uploading && (
              <Button kind="ghost" icon="swap-horizontal" title={t('ch.pick')} onPress={() => choose(false)} />
            )}
            <Field
              label={t('ch.caption')}
              placeholder={t('ch.captionPh')}
              value={caption}
              onChangeText={(s) => setCaption(s.slice(0, 300))}
              multiline
              maxLength={300}
              editable={!uploading}
            />
            <T v="small" muted>
              {t('ch.rightsHint')}
            </T>
            {error && <Banner icon="alert-circle-outline" text={error} />}
            {uploading && (
              <View style={{ gap: 8 }}>
                <T v="small" muted>
                  {compressing ? t('ch.compressing') : t('ch.uploading')} {Math.round(progress * 100)} %
                </T>
                <ProgressBar value={progress} />
              </View>
            )}
            {uploading ? (
              <Button kind="secondary" icon="close" title={t('ch.cancelUpload')} onPress={() => cancel.current?.abort()} />
            ) : (
              <Button icon="cloud-upload-outline" title={t('ch.upload')} disabled={!picked} onPress={() => void upload()} />
            )}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

function Preview({ uri, playing }: { uri: string; playing: boolean }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
    p.muted = true;
  });
  // při zmenšování a nahrávání náhled stojí, ať telefon nemá dvojí práci
  useEffect(() => {
    if (playing) player.play();
    else player.pause();
  }, [playing, player]);
  return (
    <View style={{ height: 380, ...rounded(radius.lg), overflow: 'hidden', backgroundColor: NIGHT.bg }}>
      <VideoView player={player} style={{ flex: 1 }} contentFit="contain" nativeControls playsInline />
    </View>
  );
}

function ProgressBar({ value }: { value: number }) {
  const { colors } = useSettings();
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}
      style={{ height: 8, borderRadius: radius.pill, backgroundColor: colors.primarySoft, overflow: 'hidden' }}
    >
      <View style={{ width: `${Math.round(value * 100)}%`, height: 8, backgroundColor: colors.primary }} />
    </View>
  );
}
