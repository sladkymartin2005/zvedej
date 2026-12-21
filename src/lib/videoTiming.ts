export const MAX_VIDEO_FPS = 30;

/** První snímek každého intervalu dostane čas podle začátku stopy, ne podle předchozího snímku. */
export function createFrameClock() {
  let start: number | undefined;
  let lastFrame = -1;
  return (timestamp: number): number | null => {
    start ??= timestamp;
    // Některé kamery zaokrouhlují čas snímku na milisekundy.
    const frame = Math.floor((timestamp - start + 0.001) * MAX_VIDEO_FPS);
    if (frame <= lastFrame) return null;
    lastFrame = frame;
    return start + frame / MAX_VIDEO_FPS;
  };
}
