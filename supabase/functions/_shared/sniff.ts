// Pozná podle prvních bajtů, jestli nahraný soubor je opravdu video (nebo náhled JPEG).
// Přípona a hlavička Content-Type nic nezaručují, posílá je telefon.

/** Kolik bajtů ze začátku souboru stačí přečíst. */
export const SNIFF_BYTES = 16;

/** První „atom“ souborů MP4 a MOV. Starší nahrávky z QuickTime nezačínají ftyp. */
const MP4_ATOMS = ['ftyp', 'moov', 'mdat', 'wide', 'free', 'skip', 'pnot'];

export function looksLikeUpload(path: string, head: Uint8Array) {
  const starts = (...b: number[]) => b.every((x, i) => head[i] === x);
  if (path.endsWith('.jpg')) return starts(0xff, 0xd8, 0xff);
  if (path.endsWith('.webm')) return starts(0x1a, 0x45, 0xdf, 0xa3);
  if (!/\.(mp4|mov|m4v)$/.test(path) || head.length < 8) return false;
  const length = new DataView(head.buffer, head.byteOffset, head.byteLength).getUint32(0);
  return (length === 0 || length === 1 || length >= 8) && MP4_ATOMS.includes(String.fromCharCode(...head.slice(4, 8)));
}
