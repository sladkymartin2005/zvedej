// Nativní aplikace video zmenšuje už výběrem (videoExportPreset) a náhled dělá expo-video-thumbnails.
// Webová verze (PWA) má vlastní implementaci v compressVideo.web.ts.
export interface CompressedVideo {
  uri: string;
  mimeType: string;
  size: number;
  thumbnailUri: string | null;
  blob?: Blob;
}

export function canCompressVideo() {
  return false;
}

export async function compressVideo(
  _uri: string,
  _opts?: { onProgress?: (p: number) => void; originalSize?: number | null; requireAudio?: boolean; file?: Blob | null },
): Promise<CompressedVideo | null> {
  return null;
}

export async function webThumbnail(_uri: string, _file?: Blob | null): Promise<string | null> {
  return null;
}

export function lastCompressFailure(): string | null {
  return null;
}

export function blobForUrl(_u: string | null | undefined): Blob | null {
  return null;
}
