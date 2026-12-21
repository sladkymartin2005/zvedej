// U pomalejšího připojení nespouštíme video hned po přijetí prvních pár snímků.
// Safari ale může načítání odložit až do play(), proto je čekání omezené.
const START_BUFFER_SECONDS = 1.5;
const MAX_WAIT_MS = 700;

function hasBuffer(video: HTMLVideoElement) {
  const { buffered, currentTime, duration } = video;
  for (let i = 0; i < buffered.length; i++) {
    if (buffered.start(i) > currentTime) continue;
    const end = buffered.end(i);
    if (end - currentTime >= START_BUFFER_SECONDS || end >= duration) return true;
  }
  return false;
}

/** Volá se jen pro aktivní video. Zrušení zabrání pozdnímu startu po swipu nebo pauze. */
export function playWebReel(video: HTMLVideoElement, mute: () => void) {
  let cancelled = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function detach() {
    clearTimeout(timer);
    video.removeEventListener('progress', checkBuffer);
    video.removeEventListener('canplaythrough', start);
    video.removeEventListener('suspend', start);
  }

  function start() {
    detach();
    if (cancelled || !video.paused) return;
    video.play().catch((e: unknown) => {
      // iOS může vyžadovat ztlumený start. Po klepnutí zvuk zapíná přímo tlačítko.
      if (cancelled || (e as Error)?.name !== 'NotAllowedError' || video.muted) return;
      mute();
      video.play().catch(() => {});
    });
  }

  function checkBuffer() {
    if (hasBuffer(video)) start();
  }

  if (!video.paused || video.currentTime > 0 || video.readyState >= 4 || !/^https?:/.test(video.src) || hasBuffer(video)) {
    start();
  } else {
    video.addEventListener('progress', checkBuffer);
    video.addEventListener('canplaythrough', start);
    video.addEventListener('suspend', start);
    timer = setTimeout(start, MAX_WAIT_MS);
  }

  return () => {
    cancelled = true;
    detach();
  };
}
