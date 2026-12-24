export interface SlotCell {
  /** podle místa od desetinné čárky: jednotky zůstanou jednotkami, i když číslice přibude nebo ubude */
  key: string;
  char: string;
  digit: boolean;
}

const isDigit = (c: string) => c >= '0' && c <= '9';

/** Rozloží text s číslem na znaky, které se dají jednotlivě vyměnit. */
export function slotCells(text: string): SlotCell[] {
  const chars = [...text];
  // jednotky: poslední číslice před desetinnou čárkou, jinak poslední číslice vůbec
  const comma = chars.findIndex((c, i) => (c === ',' || c === '.') && isDigit(chars[i - 1] ?? '') && isDigit(chars[i + 1] ?? ''));
  const units = comma > 0 ? comma - 1 : chars.reduce((last, c, i) => (isDigit(c) ? i : last), -1);
  return chars.map((c, i) => {
    const digit = isDigit(c);
    // mezera na začátku nebo konci řádku by se jinak ztratila
    return { key: `${digit ? 'd' : 'c'}${units - i}`, char: c === ' ' ? '\u00a0' : c, digit };
  });
}

/** Číslo z textu („72,5 kg“); bez číslic (pomlčka) nula. */
export function slotValue(text: string) {
  const n = parseFloat(text.replace(/[^\d.,]/g, '').replace(',', '.'));
  return Number.isNaN(n) ? 0 : n;
}

/** Točí se nahoru? */
export const slotDirection = (from: string, to: string) => slotValue(to) >= slotValue(from);
