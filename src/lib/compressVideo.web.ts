import { createFrameClock, MAX_VIDEO_FPS } from './videoTiming';

// Zmenšení videa v prohlížeči (PWA v Safari na iPhonu, Chrome…) před nahráním.
// 1) WebCodecs (knihovna mediabunny): snímek po snímku, rychleji než v reálném čase, plynulé,
//    zvuk se zkopíruje beze ztráty a výsledné MP4 má hlavičku na začátku (rychlý start přehrávání).
// 2) Záloha pro starší prohlížeče: video se přehraje do <canvas> a nahraje přes MediaRecorder;
//    zvuk jde přes WebAudio přímo z přehrávaného videa, jinak se dekóduje ze souboru.
// Při jakékoli chybě, nepodpoře nebo když by výsledek nebyl menší vrátí null → nahraje se původní soubor.
export interface CompressedVideo {
  uri: string;
  mimeType: string;
  size: number;
  thumbnailUri: string | null;
  blob?: Blob;
}

const MAX_W = 1280;
const MAX_H = 720;
const VIDEO_BPS = 2_500_000;
const AUDIO_BPS = 128_000;
const SKIP_BELOW = 8 * 1024 * 1024; // malá videa nemá smysl překódovat

// Proč se poslední zmenšení nepovedlo (null = povedlo se, nebo video bylo dost malé) – ukáže se uživateli.
let lastFailure: string | null = null;
export const lastCompressFailure = () => lastFailure;
const fail = (why: string) => {
  lastFailure = why;
  return null;
};
// Safari na iPhonu neumí číst blob: adresy přes fetch („Load failed“) → k adresám, které tu vzniknou,
// si pamatujeme i samotný soubor a ten se pak nahrává přímo.
const made = new Map<string, Blob>();
export const blobForUrl = (u: string | null | undefined) => (u ? (made.get(u) ?? null) : null);
function toUrl(b: Blob) {
  const u = URL.createObjectURL(b);
  made.set(u, b);
  return u;
}

const mb = (n: number) => (n / 1024 / 1024).toFixed(1) + ' MB';

function pickMime(): string | null {
  const MR = (globalThis as any).MediaRecorder;
  if (!MR?.isTypeSupported) return null;
  for (const m of ['video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm']) {
    if (MR.isTypeSupported(m)) return m;
  }
  return null;
}

export function canCompressVideo() {
  if (typeof document === 'undefined') return false;
  const c = document.createElement('canvas') as any;
  return !!pickMime() && typeof c.captureStream === 'function';
}

function once(el: HTMLElement, ok: string, ms = 15000) {
  return new Promise<void>((res, rej) => {
    const t = setTimeout(() => rej(new Error('timeout ' + ok)), ms);
    el.addEventListener(ok, () => (clearTimeout(t), res()), { once: true });
    el.addEventListener('error', () => (clearTimeout(t), rej(new Error('media error'))), { once: true });
  });
}

/**
 * Počká na první snímek. Safari na iPhonu video bez přehrávání nenačte (preload ignoruje),
 * proto se po načtení metadat krátce ztlumeně spustí a zastaví.
 */
async function ready(v: HTMLVideoElement) {
  if (v.readyState >= 2) return;
  if (v.readyState < 1) await once(v, 'loadedmetadata');
  if (v.readyState >= 2) return;
  const frame = once(v, 'loadeddata');
  try {
    await v.play();
    v.pause();
  } catch {
    // přehrání odmítnuto (např. úsporný režim) – zkusíme jen počkat
  }
  if (v.readyState < 2) await frame;
  else frame.catch(() => {});
}

function fit(w: number, h: number) {
  const s = Math.min(1, MAX_W / Math.max(w, h), MAX_H / Math.min(w, h));
  // kodeky chtějí sudé rozměry
  return { w: Math.max(2, Math.round((w * s) / 2) * 2), h: Math.max(2, Math.round((h * s) / 2) * 2) };
}

function loadVideo(uri: string) {
  const v = document.createElement('video');
  v.muted = true;
  v.playsInline = true;
  v.setAttribute('playsinline', '');
  v.setAttribute('muted', '');
  v.preload = 'auto';
  v.crossOrigin = 'anonymous';
  // Safari video mimo stránku nebo neviditelné nepřehrává / nevykresluje → malé, téměř průhledné v rohu
  Object.assign(v.style, {
    position: 'fixed',
    left: '0',
    top: '0',
    width: '2px',
    height: '2px',
    opacity: '0.01',
    pointerEvents: 'none',
    zIndex: '-1',
  });
  document.body.appendChild(v);
  v.src = uri;
  v.load();
  return v;
}

function dispose(v: HTMLVideoElement) {
  v.pause();
  v.removeAttribute('src');
  v.load();
  v.remove();
}

// V Safari může seeked přijít dřív, než je nový snímek k dispozici pro drawImage.
async function seekToFrame(v: HTMLVideoElement, time: number) {
  const seeked = once(v, 'seeked');
  v.currentTime = time;
  if (typeof v.requestVideoFrameCallback !== 'function') return seeked;

  const frame = new Promise<void>((resolve) => {
    const id = v.requestVideoFrameCallback(() => {
      clearTimeout(timer);
      resolve();
    });
    // Pozastavené video nemusí callback dostat. Na samotný seeked čekáme vždy.
    const timer = setTimeout(() => {
      v.cancelVideoFrameCallback(id);
      resolve();
    }, 250);
  });
  await Promise.all([seeked, frame]);
}

async function snapshot(source: HTMLVideoElement | HTMLCanvasElement, w: number, h: number): Promise<string | null> {
  try {
    const c = document.createElement('canvas');
    c.width = Math.min(w, 540);
    c.height = Math.round((h * c.width) / w);
    c.getContext('2d')!.drawImage(source, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.7));
    return blob ? toUrl(blob) : null;
  } catch {
    return null;
  }
}

/** Náhled (JPEG) z ~1. sekundy videa; null pokud to prohlížeč nezvládne. */
export async function webThumbnail(uri: string, file?: Blob | null): Promise<string | null> {
  if (typeof document === 'undefined') return null;
  const src = file ? URL.createObjectURL(file) : uri;
  const v = loadVideo(src);
  try {
    await ready(v);
    await seekToFrame(v, Math.min(1, (v.duration || 2) / 2));
    const { w, h } = fit(v.videoWidth, v.videoHeight);
    return await snapshot(v, w, h);
  } catch {
    return null;
  } finally {
    dispose(v);
    if (src !== uri) URL.revokeObjectURL(src);
  }
}

type Opts = {
  onProgress?: (p: number) => void;
  originalSize?: number | null;
  requireAudio?: boolean;
  /** vybraný soubor – v Safari ho nejde přečíst přes fetch(blob:) */
  file?: Blob | null;
};

const hasWebCodecs = () =>
  typeof (globalThis as any).VideoEncoder === 'function' && typeof (globalThis as any).VideoDecoder === 'function';

/**
 * Přes WebCodecs. undefined = nejde (zkusí se záloha), null = není potřeba zmenšovat.
 *
 * Snímky kreslíme do plátna sami, a to vždy celým snímkem (drawImage se 4 čísly). Hotový převod
 * v mediabunny kreslí s výřezem zdroje (drawImage s 8 čísly) a Safari na iPhonu pak u videa z fotoaparátu
 * vzal jen levý horní roh snímku → výsledek byl přiblížený asi dvakrát.
 */
async function compressWebCodecs(original: Blob, opts: Opts): Promise<CompressedVideo | null | undefined> {
  const mb = await import('mediabunny');
  const input = new mb.Input({ source: new mb.BlobSource(original), formats: mb.ALL_FORMATS });
  try {
    const video = await input.getPrimaryVideoTrack();
    if (!video) return void fail('soubor nemá video');
    if (!(await video.canDecode())) return void fail(`neumím přečíst kodek ${await video.getCodec()}`);
    const dw = await video.getDisplayWidth();
    const dh = await video.getDisplayHeight();
    const rotation = await video.getRotation();
    const audio = await input.getPrimaryAudioTrack();
    const codec = await video.getCodec();
    // malé video v H.264 do 720p nemá smysl překódovat
    if ((opts.originalSize ?? original.size) < SKIP_BELOW && codec === 'avc' && Math.max(dw, dh) <= MAX_W) return null;
    const { w, h } = fit(dw, dh);
    const stats = await video.computePacketStats(90);
    const frameTime = stats.averagePacketRate > MAX_VIDEO_FPS + 1 ? createFrameClock() : null;
    const duration = (await video.computeDuration()) || 1;

    // zvuk: AAC z iPhonu se jen zkopíruje, jiný se převede, pokud to prohlížeč umí
    const audioCodec = audio ? await audio.getCodec() : null;
    const copyAudio = audioCodec === 'aac';
    const encodeAudio = !!audio && !copyAudio && (await audio.canDecode()) && (await mb.canEncodeAudio('aac'));
    if (audio && !copyAudio && !encodeAudio && opts.requireAudio !== false) return void fail('zvuk nejde převést');

    const canvas: HTMLCanvasElement | OffscreenCanvas =
      typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
    const ctx = canvas.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
    if (!ctx) return void fail('plátno nejde vytvořit');
    // nenatočený snímek: na výšku natočené video je v souboru uložené naležato
    const [fw, fh] = rotation % 180 === 0 ? [w, h] : [h, w];

    const target = new mb.BufferTarget();
    const output = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: 'in-memory' }), target });
    const videoSource = new mb.CanvasSource(canvas, { codec: 'avc', bitrate: VIDEO_BPS });
    output.addVideoTrack(videoSource, frameTime ? { frameRate: MAX_VIDEO_FPS } : {});
    const audioCopy = copyAudio ? new mb.EncodedAudioPacketSource('aac') : null;
    const audioEnc = encodeAudio ? new mb.AudioSampleSource({ codec: 'aac', bitrate: AUDIO_BPS }) : null;
    if (audioCopy) output.addAudioTrack(audioCopy);
    if (audioEnc) output.addAudioTrack(audioEnc);
    await output.start();

    const doVideo = async () => {
      for await (const sample of new mb.VideoSampleSink(video).samples()) {
        try {
          const timestamp = frameTime ? frameTime(sample.timestamp) : sample.timestamp;
          if (timestamp === null) continue;
          ctx.fillStyle = '#000';
          ctx.fillRect(0, 0, w, h);
          ctx.save();
          ctx.translate(w / 2, h / 2);
          ctx.rotate((rotation * Math.PI) / 180);
          ctx.drawImage(sample.toCanvasImageSource(), -fw / 2, -fh / 2, fw, fh);
          ctx.restore();
          await videoSource.add(timestamp, frameTime ? 1 / MAX_VIDEO_FPS : sample.duration);
          opts.onProgress?.(Math.min(0.99, (sample.timestamp + sample.duration) / duration));
        } finally {
          sample.close();
        }
      }
      videoSource.close();
    };
    const doAudio = async () => {
      if (audio && audioCopy) {
        const decoderConfig = (await audio.getDecoderConfig()) ?? undefined;
        let first = true;
        for await (const packet of new mb.EncodedPacketSink(audio).packets()) {
          await audioCopy.add(packet, first ? { decoderConfig } : undefined);
          first = false;
        }
        audioCopy.close();
      } else if (audio && audioEnc) {
        for await (const s of new mb.AudioSampleSink(audio).samples()) {
          try {
            await audioEnc.add(s);
          } finally {
            s.close();
          }
        }
        audioEnc.close();
      }
    };
    try {
      await Promise.all([doVideo(), doAudio()]);
      await output.finalize();
    } catch (e) {
      await output.cancel().catch(() => {});
      throw e;
    }
    if (!target.buffer) return void fail('prázdný výsledek');
    const out = new Blob([target.buffer], { type: 'video/mp4' });
    opts.onProgress?.(1);
    return { uri: toUrl(out), mimeType: 'video/mp4', size: out.size, thumbnailUri: await webThumbnail('', out), blob: out };
  } finally {
    input.dispose();
  }
}

export async function compressVideo(uri: string, opts: Opts = {}): Promise<CompressedVideo | null> {
  lastFailure = null;
  // Překreslování obrazovky nahrávání při každém snímku ubírá čas záznamu přes MediaRecorder.
  const report = opts.onProgress;
  if (report) {
    let last = -Infinity;
    opts = {
      ...opts,
      onProgress: (progress) => {
        const now = performance.now();
        if (progress < 1 && now - last < 100) return;
        last = now;
        report(progress);
      },
    };
  }
  if (hasWebCodecs()) {
    try {
      const original = opts.file ?? blobForUrl(uri) ?? (await (await fetch(uri)).blob());
      const res = await compressWebCodecs(original, opts);
      if (res !== undefined) return res;
    } catch (e) {
      fail(`WebCodecs: ${`${(e as Error)?.message ?? e}`.slice(0, 120)}`);
    }
  }
  const first = lastFailure;
  const res = await compressRealtime(uri, opts);
  if (!res && first && lastFailure) lastFailure = `${first}; ${lastFailure}`;
  return res;
}

async function compressRealtime(
  uri: string,
  opts: {
    onProgress?: (p: number) => void;
    originalSize?: number | null;
    requireAudio?: boolean;
    /** vybraný soubor – v Safari ho nejde přečíst přes fetch(blob:) */
    file?: Blob | null;
  } = {},
): Promise<CompressedVideo | null> {
  lastFailure = null;
  const requireAudio = opts.requireAudio !== false;
  if (!canCompressVideo()) return fail('prohlížeč neumí MediaRecorder/captureStream');
  const mime = pickMime()!;
  // AudioContext vytvořit hned (ještě v obsluze klepnutí), jinak ho iOS nespustí
  const AC = (globalThis as any).AudioContext ?? (globalThis as any).webkitAudioContext;
  let ac: AudioContext | null = null;
  try {
    ac = AC ? new AC() : null;
    void ac?.resume();
  } catch {
    ac = null;
  }
  const src = opts.file ? URL.createObjectURL(opts.file) : uri;
  const v = loadVideo(src);
  // Zvuk z prvku <video>: iPhone ho pustí jen po play() přímo v obsluze klepnutí (tady, před prvním await).
  // Zvuk jde jen do WebAudio (ne do reproduktoru), takže uživatel nic neslyší.
  let elementAudio: MediaElementAudioSourceNode | null = null;
  let unlock: Promise<boolean> = Promise.resolve(false);
  if (ac) {
    try {
      elementAudio = ac.createMediaElementSource(v);
      v.muted = false;
      v.removeAttribute('muted');
      unlock = Promise.race([
        v.play().then(
          () => (v.pause(), true),
          () => false,
        ),
        new Promise<boolean>((r) => setTimeout(() => r(false), 15000)),
      ]).then((ok) => {
        if (!ok) v.muted = true; // bez povolení by Safari video vůbec nespustil
        return ok;
      });
    } catch {
      elementAudio = null;
      v.muted = true;
    }
  }
  let stopDraw = false;
  try {
    if (ac && ac.state !== 'running') {
      await Promise.race([ac.resume(), new Promise((r) => setTimeout(r, 1000))]);
    }
    if (!ac || (ac.state as string) !== 'running') {
      // bez běžícího AudioContextu by video přišlo o zvuk → kde na zvuku záleží, raději nahrát originál
      if (requireAudio) return fail(`zvuk: AudioContext ${ac?.state ?? 'chybí'}`);
      void ac?.close().catch(() => {});
      ac = null;
    }
    const original = opts.file ?? blobForUrl(uri) ?? (await (await fetch(uri)).blob());
    const origSize = opts.originalSize ?? original.size;
    if (origSize < SKIP_BELOW) return null;

    const unlocked = await unlock;
    await ready(v).catch((e: Error) => {
      throw new Error(`načtení videa (${e.message})`);
    });
    if (!v.videoWidth || !v.videoHeight || !isFinite(v.duration) || v.duration <= 0)
      return fail(`rozměry ${v.videoWidth}×${v.videoHeight}, délka ${v.duration}`);
    const { w, h } = fit(v.videoWidth, v.videoHeight);

    // Před záznamem necháme Safari dekódovat snímek a vrátíme se na začátek.
    const thumbnailAt = Math.min(1, v.duration / 2);
    await seekToFrame(v, thumbnailAt);
    await seekToFrame(v, 0);

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(v, 0, 0, w, h);
    const stream = canvas.captureStream(MAX_VIDEO_FPS);

    // zvuk: přednostně přímo z přehrávaného videa (vždy v synchronu, nezabere paměť),
    // jinak dekódovat z původního souboru a pustit souběžně s videem
    let audioSrc: AudioBufferSourceNode | null = null;
    if (ac) {
      const dest = ac.createMediaStreamDestination();
      if (elementAudio && unlocked && !v.muted) {
        elementAudio.connect(dest);
        dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
      } else {
        try {
          const buf = await ac.decodeAudioData(await original.arrayBuffer());
          audioSrc = ac.createBufferSource();
          audioSrc.buffer = buf;
          audioSrc.connect(dest);
          dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
        } catch {
          audioSrc = null; // video bez zvukové stopy nebo nepodporovaný kodek – pokračujeme bez zvuku
        }
      }
    }

    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: VIDEO_BPS, audioBitsPerSecond: AUDIO_BPS });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const done = new Promise<void>((res, rej) => {
      rec.onstop = () => res();
      rec.onerror = () => rej(new Error('recorder'));
    });

    // Safari může po seeked vrátit prázdný snímek. Náhled vezmeme ze stejného
    // plátna jako MediaRecorder a na převod do JPEG počkáme až po nahrávání.
    let thumbnail: Promise<string | null> | undefined;
    const draw = () => {
      if (stopDraw) return;
      ctx.drawImage(v, 0, 0, w, h);
      if (!thumbnail && v.currentTime >= thumbnailAt) thumbnail = snapshot(canvas, w, h);
      opts.onProgress?.(Math.min(1, v.currentTime / v.duration));
      if ('requestVideoFrameCallback' in v) (v as any).requestVideoFrameCallback(draw);
      else requestAnimationFrame(draw);
    };

    // Čekání na spuštění zdroje by se jinak nahrálo jako zamrzlý první snímek.
    await v.play();
    rec.start(1000);
    audioSrc?.start(0, v.currentTime);
    draw();

    const limit = setTimeout(() => rec.state !== 'inactive' && rec.stop(), (v.duration * 2 + 20) * 1000);
    await new Promise<void>((res) => {
      v.addEventListener('ended', () => res(), { once: true });
      v.addEventListener('error', () => res(), { once: true });
      // když Safari přehrávání pozastaví (aplikace na pozadí), skončíme a použijeme originál
      v.addEventListener('pause', () => !v.ended && res(), { once: true });
    });
    const finished = v.ended;
    stopDraw = true;
    try {
      audioSrc?.stop();
    } catch {}
    if (rec.state !== 'inactive') rec.stop();
    await done;
    clearTimeout(limit);
    stream.getTracks().forEach((t) => t.stop());
    if (!finished)
      return fail(
        `přehrávání skončilo v ${v.currentTime.toFixed(1)}/${v.duration.toFixed(1)} s` +
          (v.error ? ` (chyba ${v.error.code})` : v.paused ? ' (pozastaveno)' : ''),
      );

    const type = mime.split(';')[0];
    const out = new Blob(chunks, { type });
    if (!out.size || out.size >= origSize * 0.9) return fail(`výsledek ${mb(out.size)} z ${mb(origSize)}`);
    const thumbnailUri = await (thumbnail ?? snapshot(canvas, w, h));
    opts.onProgress?.(1);
    return { uri: toUrl(out), mimeType: type, size: out.size, thumbnailUri, blob: out };
  } catch (e) {
    return fail(`${(e as Error)?.message ?? e}`.slice(0, 160));
  } finally {
    stopDraw = true;
    dispose(v);
    if (src !== uri) URL.revokeObjectURL(src);
    void ac?.close().catch(() => {});
  }
}
