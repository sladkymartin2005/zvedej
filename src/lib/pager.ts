import { Glide } from './glide';

/** pohyb přepínače i obsahu po klepnutí a po puštění prstu */
export const PAGE_SPRING = { response: 0.32 };

/**
 * Společný pohyb přepínače sekcí a jejich obsahu. Hodnoty jsou v pořadí sekcí: 0 = první, 1 = druhá, 0,5 = mezi nimi.
 */
export class Pager {
  readonly page: Glide;
  readonly thumb: Glide;
  private asked: number | null = null;
  private near: number | null = null;
  private listeners = new Set<() => void>();

  constructor(index: number) {
    this.page = new Glide(index, 0.001);
    this.thumb = new Glide(index, 0.002);
  }

  /** Na tuhle sekci se přejelo prstem; obrazovka si ji teprve zapíše. */
  ask(i: number | null) {
    this.asked = i;
  }

  /** Vyřídil změnu na `i` už tah prstem? */
  settled(i: number) {
    if (this.asked === null) return false;
    if (this.asked === i) this.asked = null;
    return true;
  }

  /** položka zvýrazněná dřív, než ji obrazovka opravdu vybere (při tahu a hned po klepnutí) */
  getNear = () => this.near;

  setNear(i: number | null) {
    if (this.near === i) return;
    this.near = i;
    this.listeners.forEach((l) => l());
  }

  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => {
      this.listeners.delete(l);
    };
  };
}

/** Kde tah skončí: nejbližší místo k tomu, kam by prvek setrvačností dojel. */
export function settle(at: number, momentum: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(at + momentum)));
}
