/** Pomůcky pro videa výzvy (bez Reactu, zkoušejí je testy). */

/** kolik videí měsíce se načte najednou; víc než tolik se do seznamu nevejde */
export const VIDEO_LIST_LIMIT = 200;

/**
 * Nové načtení seznamu nesmí přeházet videa pod rukama: známá zůstanou na místě (s čerstvými čísly),
 * nová přibudou na konec, smazaná a skrytá zmizí.
 */
export function keepOrder<T extends { id: string }>(prev: T[] | null, next: T[]): T[] {
  if (!prev?.length) return next;
  const fresh = new Map(next.map((v) => [v.id, v]));
  const kept = prev.flatMap((v) => fresh.get(v.id) ?? []);
  const known = new Set(kept.map((v) => v.id));
  return [...kept, ...next.filter((v) => !known.has(v.id))];
}

/** výsledek odeslání lajku; při chybě `state` = co teď opravdu platí na serveru */
export type LikeResult = { ok: true } | { ok: false; state: boolean; error: unknown };

/**
 * Lajky jednoho videa se posílají po sobě a jen poslední přání: rychlé klepání jinak mohlo skončit
 * opačným stavem, než ukazuje srdíčko.
 */
export function createLikeQueue(send: (videoId: string, liked: boolean) => Promise<void>) {
  const jobs = new Map<string, { want: boolean; run: Promise<LikeResult> }>();

  async function work(videoId: string, job: { want: boolean }): Promise<LikeResult> {
    let state = !job.want; // klepnutí vždy mění dosavadní stav
    try {
      while (state !== job.want) {
        const next: boolean = job.want;
        await send(videoId, next);
        state = next;
      }
      return { ok: true };
    } catch (error) {
      return { ok: false, state, error };
    } finally {
      jobs.delete(videoId);
    }
  }

  return (videoId: string, liked: boolean): Promise<LikeResult> => {
    const running = jobs.get(videoId);
    if (running) {
      running.want = liked;
      return running.run;
    }
    const job = { want: liked, run: Promise.resolve<LikeResult>({ ok: true }) };
    jobs.set(videoId, job);
    job.run = work(videoId, job);
    return job.run;
  };
}

/** nejdelší text nahlášení, který databáze přijme */
const REPORT_MAX = 500;

export function reportText(parts: string[]) {
  return parts
    .map((p) => p.trim())
    .filter(Boolean)
    .join(' – ')
    .slice(0, REPORT_MAX);
}

/** Zamíchá seznam; každé pořadí je stejně pravděpodobné. */
export function shuffle<T>(list: T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Náhodné uuid jako místo, od kterého se vybírají videa (nejde o tajemství). */
export const randomStart = () =>
  '00000000-0000-4000-8000-000000000000'.replace(/0/g, () => Math.floor(Math.random() * 16).toString(16));

/**
 * Výběr z velkého množství videí: od náhodného místa v pořadí podle id a přes konec zase od začátku.
 * Bez toho by se nad limit nikdy nikomu neukázala videa s nejmíň lajky.
 */
export async function randomPage<T>(
  page: (range: { from: string } | { before: string }, limit: number) => Promise<T[]>,
  start: string,
  limit: number,
): Promise<T[]> {
  const rest = await page({ from: start }, limit);
  return rest.length < limit ? [...rest, ...(await page({ before: start }, limit - rest.length))] : rest;
}
