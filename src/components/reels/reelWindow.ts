import { isR2 } from '../../lib/api/r2';
import type { ChallengeVideo } from '../../lib/types';

// Předem získáme jen adresy, nikoli videosoubory. Přesah pokryje swipe přes hranici skupiny.
export const GROUP_SIZE = 8;
const OVERLAP = 2;

export function reelRefs(videos: Pick<ChallengeVideo, 'videoUrl' | 'thumbnailUrl'>[], group: number) {
  const start = group * GROUP_SIZE;
  const items = videos.slice(Math.max(0, start - OVERLAP), start + GROUP_SIZE + OVERLAP);
  return [...new Set(items.flatMap((v) => [v.videoUrl, v.thumbnailUrl]).filter(isR2))];
}

export function reelUrl(ref: string | null, signed: Record<string, string>): string | undefined {
  return isR2(ref) ? signed[ref] : ref ?? '';
}

export function reelMode(index: number, active: number, focused: boolean) {
  if (!focused || Math.abs(index - active) > 1) return 'empty';
  return index === active ? 'play' : 'preview';
}

type Size = { width: number; height: number };

// Video vyplní celou plochu jako na TikToku (bez pruhů po stranách); co přesahuje, ořízne obal.
// Plocha přehrávače má přesně poměr videa, takže se video samo nikdy nedeformuje.
export function coverSize(box: Size, video: Size | null) {
  if (!video || video.width <= 0 || video.height <= 0) return box;
  const scale = Math.max(box.width / video.width, box.height / video.height);
  return { width: video.width * scale, height: video.height * scale };
}
