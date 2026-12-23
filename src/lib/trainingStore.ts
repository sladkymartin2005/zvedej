import { EMPTY_TRAINING, mergeTraining, sameTraining } from './training';
import type { TrainingData } from './types';

/**
 * Tréninková data v zařízení a jejich odesílání na server (bez Reactu, ať jde vyzkoušet testy).
 *
 * Pravidla:
 *  - změna se hned uloží do telefonu, na server se posílá na pozadí,
 *  - na server se zapisuje jen nad verzí, kterou jsme četli; když mezitím zapsalo jiné zařízení,
 *    obě verze se nejdřív spojí (nic se nepřepíše),
 *  - data jednoho účtu se nikdy nezapíšou pod druhý účet.
 */

export interface TrainingRemote {
  /** data ze serveru a značka jejich verze; null = server zatím nic nemá */
  load(userId: string): Promise<{ data: TrainingData; rev: string } | null>;
  /** zapíše data nad verzí `rev`; vrátí novou verzi, nebo null, když mezitím zapsal někdo jiný */
  save(userId: string, data: TrainingData, rev: string | null): Promise<string | null>;
  /** jen značka verze – levné zjištění, zda něco přibylo na jiném zařízení */
  rev(userId: string): Promise<string | null>;
}

export interface TrainingStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export type SyncState = 'synced' | 'pending';

/** Neměnný snímek pro obrazovky. */
export interface TrainingSnapshot {
  data: TrainingData;
  state: SyncState;
  /** účet, jehož data jsou načtená; null = zatím se čtou z telefonu */
  loadedFor: string | null;
}

export const dataKey = (u: string) => `zvedej:training:${u}`;
export const pendingKey = (u: string) => `zvedej:training:pending:${u}`;

const SOON_MS = 1500;
const RETRY_MS = 30000;
/** kolikrát za sebou zkusit spojit verze, když ostatní zařízení právě zapisují */
const MAX_ROUNDS = 5;

export class TrainingStore {
  data: TrainingData = EMPTY_TRAINING;
  state: SyncState = 'synced';
  /** účet, jehož data jsou právě načtená z telefonu */
  loadedFor: string | null = null;

  snapshot: TrainingSnapshot = { data: EMPTY_TRAINING, state: 'synced', loadedFor: null };

  private user: string | null = null;
  /** pořadí otevření účtu: cokoli rozběhnutého pro předchozí účet se zahodí */
  private epoch = 0;
  /** verze na serveru; undefined = zatím nevíme, nejdřív se musí načíst a spojit */
  private rev: string | null | undefined;
  private waiting: ((d: TrainingData) => TrainingData)[] = [];
  private running: Promise<boolean> | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private listeners = new Set<() => void>();
  /** zápisy do telefonu jdou po sobě, aby starší nepřepsal novější */
  private writes: Promise<unknown> = Promise.resolve();

  constructor(
    private storage: TrainingStorage,
    private remote: TrainingRemote | null,
  ) {}

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };

  getSnapshot = () => this.snapshot;

  private emit() {
    this.snapshot = { data: this.data, state: this.state, loadedFor: this.loadedFor };
    for (const l of [...this.listeners]) l();
  }

  private canSync() {
    return !!this.remote && !!this.user && this.user !== 'anon';
  }

  private write(fn: () => Promise<unknown>) {
    this.writes = this.writes.then(fn).catch(() => {});
    return this.writes;
  }

  /** Načte data účtu z telefonu a pak je spojí se serverem. */
  async open(userId: string) {
    this.stopTimer();
    const epoch = ++this.epoch;
    this.user = userId;
    this.loadedFor = null;
    this.rev = undefined;
    this.waiting = [];
    this.data = EMPTY_TRAINING;
    this.state = 'synced';
    this.running = null;
    this.emit();

    await this.writes;
    const raw = await this.storage.getItem(dataKey(userId)).catch(() => null);
    const pending = await this.storage.getItem(pendingKey(userId)).catch(() => null);
    if (epoch !== this.epoch) return;
    let local = EMPTY_TRAINING;
    try {
      if (raw) local = { ...EMPTY_TRAINING, ...JSON.parse(raw) };
    } catch {
      // poškozený zápis v telefonu – platí verze ze serveru
    }
    this.data = local;
    this.loadedFor = userId;
    if (pending && this.canSync()) this.state = 'pending';
    const queued = this.waiting;
    this.waiting = [];
    for (const fn of queued) this.mutate(fn);
    this.emit();
    await this.flush();
  }

  /** Změní data. Dokud se nenačtou z telefonu, změna počká. */
  mutate(fn: (d: TrainingData) => TrainingData) {
    if (this.loadedFor === null) {
      this.waiting.push(fn);
      return;
    }
    const next = fn(this.data);
    if (next === this.data) return;
    this.data = { ...next, updatedAt: new Date().toISOString() };
    this.store();
    if (this.canSync()) {
      const user = this.user!;
      this.state = 'pending';
      this.write(() => this.storage.setItem(pendingKey(user), '1'));
      this.schedule(SOON_MS);
    }
    this.emit();
  }

  private store() {
    const user = this.user!;
    const text = JSON.stringify(this.data);
    this.write(() => this.storage.setItem(dataKey(user), text));
  }

  /** Odešle, co čeká. true = na serveru je všechno; false = zkusí se to znovu později. */
  flush(): Promise<boolean> {
    if (!this.canSync()) return Promise.resolve(true);
    if (this.loadedFor !== this.user) return Promise.resolve(false);
    if (this.running) return this.running;
    const epoch = this.epoch;
    this.stopTimer();
    const run = this.sync(epoch)
      .catch(() => false)
      .then((done) => {
        if (epoch !== this.epoch) return false;
        this.running = null;
        // server neznáme nebo něco čeká → zkusit znovu (hned po připojení zavolá flush obrazovka)
        if (!done) this.schedule(RETRY_MS);
        return done;
      });
    this.running = run;
    return run;
  }

  private async sync(epoch: number): Promise<boolean> {
    const user = this.user!;
    const remote = this.remote!;
    const stale = () => epoch !== this.epoch;
    await this.writes; // nejdřív jistota v telefonu, pak síť
    if (stale()) return false;
    for (let i = 0; i < MAX_ROUNDS; i++) {
      if (this.rev === undefined) {
        const row = await remote.load(user);
        if (stale()) return false;
        this.rev = row?.rev ?? null;
        const merged = mergeTraining(this.data, row?.data ?? null);
        if (!sameTraining(merged, this.data)) {
          this.data = merged;
          this.store();
          this.emit();
        }
        if (row && sameTraining(this.data, row.data)) {
          await this.settled(user);
          return true;
        }
        if (!row && sameTraining(this.data, EMPTY_TRAINING)) {
          await this.settled(user);
          return true;
        }
      } else if (this.state === 'synced') {
        return true;
      }
      const sent = this.data;
      const rev = await remote.save(user, sent, this.rev);
      if (stale()) return false;
      if (rev === null) {
        this.rev = undefined; // zapsalo jiné zařízení → načíst a spojit
        continue;
      }
      this.rev = rev;
      if (this.data === sent) {
        await this.settled(user);
        return true;
      }
    }
    return false;
  }

  private async settled(user: string) {
    if (this.state !== 'synced') {
      this.state = 'synced';
      this.emit();
    }
    await this.write(() => this.storage.removeItem(pendingKey(user)));
  }

  /** Po návratu do aplikace: přibylo něco na jiném zařízení? Celá data stahuje, jen když ano. */
  async recheck(): Promise<boolean> {
    const known = this.rev;
    if (this.canSync() && known !== undefined && !this.running) {
      const epoch = this.epoch;
      const now = await this.remote!.rev(this.user!).catch(() => known);
      if (epoch !== this.epoch) return false;
      if (now !== known && this.rev === known && !this.running) this.rev = undefined;
    }
    return this.flush();
  }

  private schedule(ms: number) {
    this.stopTimer();
    this.timer = setTimeout(() => {
      this.timer = null;
      this.flush();
    }, ms);
  }

  private stopTimer() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  close() {
    this.epoch++;
    this.stopTimer();
    this.listeners.clear();
  }
}
