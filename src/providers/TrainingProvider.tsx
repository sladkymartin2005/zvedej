import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { api } from '../lib/api';
import { addDays, nextMonday, startOfWeek, toISODate, todayISO } from '../lib/date';
import { uid } from '../lib/id';
import * as Network from 'expo-network';
import { AppState, Platform } from 'react-native';
import {
  activePlan,
  clonePlan,
  coachPlanId,
  isLogged,
  mergeAssignedPlans,
  withActivePlan,
  withArchivedPlan,
  withCustomExercise,
  withoutCustomExercise,
  withoutWellness,
  withPlanFrom,
  withRenamedExercise,
  lastActivity,
  workoutMinutes,
} from '../lib/training';
import { TrainingStore } from '../lib/trainingStore';
import type {
  CustomDrill,
  LoggedExercise,
  GoingMeet,
  Meet,
  PrOrigin,
  Routine,
  RoutineItem,
  TrainingData,
  TrainingPlan,
  WellnessEntry,
  WorkoutLog,
} from '../lib/types';
import { useAuth } from './AuthProvider';

/**
 * Tréninky jsou „local-first“: ukládají se okamžitě do zařízení (fungují offline
 * v posilovně bez signálu) a na pozadí se synchronizují na server.
 */

export interface ActiveWorkout {
  id: string;
  startedAt: string;
  /** poslední zápis do tréninku, podle něj se zkrátí zapomenutý trénink */
  lastAt?: string;
  date: string;
  planId: string | null;
  dayId: string | null;
  title: string;
  exercises: LoggedExercise[];
  /** rozcvička k odškrtání (nepočítá se do nástupů ani tonáže) */
  warmup?: { name: string; items: RoutineItem[]; done: string[] } | null;
  /** návrh podle připravenosti: true = váhy ubrané, false = zavřeno */
  formAdjusted?: boolean;
  /** volný trénink se připravuje (přidávají se cviky), čas běží až po „Začít trénink“ */
  notStarted?: boolean;
}

type RemovableKind = 'log' | 'plan' | 'routine' | 'meet';

interface Ctx {
  data: TrainingData;
  /** 'pending' = změny čekají v telefonu na odeslání (bez signálu) */
  syncState: 'synced' | 'pending';
  ready: boolean;
  active: ActiveWorkout | null;
  savePlan: (p: TrainingPlan) => void;
  /** upraví uložený plán podle jeho poslední podoby; vrací novou, smazaný plán null */
  editPlan: (id: string, fn: (p: TrainingPlan) => TrainingPlan) => TrainingPlan | null;
  deletePlan: (id: string) => void;
  /**
   * `start` = začátek vybraný v průvodci, bez něj se začíná nejdřív dnes.
   * Vrací true, když se přitom do deníku uložil rozdělaný trénink, který k novému plánu nepatří.
   */
  activatePlan: (id: string, start?: string) => boolean;
  archivePlan: (id: string) => void;
  /** Upravený plán platí jako kopie od příštího pondělí, uložený doběhne do neděle; vrací id kopie */
  changeFromNextWeek: (edited: TrainingPlan) => string;
  duplicatePlan: (src: TrainingPlan) => string;
  setMax: (exerciseId: string, kg: number | null) => void;
  /** přidá cvik do sekce Moje maxima */
  addMaxLift: (exerciseId: string) => void;
  /** odebere přidaný cvik z maxim (včetně zadané hodnoty) */
  removeMaxLift: (exerciseId: string) => void;
  addCustomExercise: (name: string) => string;
  renameCustomExercise: (id: string, name: string) => void;
  /** odebere cvik z nabídky; vrací funkci, která ho vrátí zpátky */
  removeCustomExercise: (id: string) => () => void;
  startWorkout: (w: Omit<ActiveWorkout, 'id' | 'startedAt' | 'lastAt'>) => void;
  updateActive: (fn: (w: ActiveWorkout) => ActiveWorkout) => void;
  /** spustí čas připraveného tréninku (notStarted) */
  beginWorkout: () => void;
  finishWorkout: (extra: Pick<WorkoutLog, 'notes' | 'rpe' | 'bodyweight' | 'feeling'>) => WorkoutLog | null;
  discardWorkout: () => void;
  saveLog: (log: WorkoutLog) => void;
  deleteLog: (id: string) => void;
  /** stáhne plány od trenéra a promítne je do dat */
  syncCoachPlans: () => Promise<void>;
  /** deník regenerace */
  saveWellness: (e: WellnessEntry) => void;
  /** smaže jeden den; vrací funkci, která ho vrátí zpátky */
  deleteWellness: (date: string) => () => void;
  /** souhlas se zpracováním údajů o zdraví; odvolání smaže všechny záznamy */
  setWellnessConsent: (on: boolean) => void;
  setWellnessShareCoach: (on: boolean) => void;
  /** rozcvičky a doplňky */
  saveRoutine: (r: Routine) => void;
  deleteRoutine: (id: string) => void;
  /** vlastní cvik do rozcvičky; vrací id */
  addCustomDrill: (name: string, group: CustomDrill['group']) => string;
  deleteCustomDrill: (id: string) => void;
  /** historie vlastních závodů */
  saveMeet: (m: Meet) => void;
  /** závody z kalendáře se zapnutým odpočtem */
  saveGoing: (change: (list: GoingMeet[] | undefined) => GoingMeet[]) => void;
  setPrOrigin: (o: PrOrigin) => void;
  /**
   * Smazání s možností vrátit: záznam hned zmizí, opravdu se smaže až po pár sekundách.
   * Vrací funkci, která smazání zruší.
   */
  removeWithUndo: (kind: RemovableKind, id: string) => () => void;
  /** vrátí zahozený rozpracovaný trénink */
  restoreWorkout: (w: ActiveWorkout) => void;
  /** před odhlášením: dokončí smazání a odešle, co čeká. false = něco by se odhlášením ztratilo */
  saveEverything: () => Promise<boolean>;
}

/** jak dlouho jde smazání vrátit (o něco déle, než svítí zpráva „Vrátit“) */
const UNDO_MS = 5600;

const TrainingContext = createContext<Ctx | null>(null);

/** Zapíše čas změny jedné položky, aby se při spojení dvou zařízení poznala ta novější. */
function stamped(d: TrainingData, ...keys: string[]) {
  const now = new Date().toISOString();
  return { ...d.stamps, ...Object.fromEntries(keys.map((k) => [k, now])) };
}

const activeKey = (u: string) => `zvedej:training:active:${u}`;
/** jak často se po návratu do aplikace ptát serveru na změny z jiného zařízení */
const RECHECK_MS = 60000;

/** jak dlouho při odhlášení čekat na odeslání (slabý signál) */
const SAVE_WAIT_MS = 6000;

const newStore = () =>
  new TrainingStore(
    AsyncStorage,
    api.mode === 'supabase' ? { load: api.loadTraining, save: api.saveTraining, rev: api.trainingRev } : null,
  );

export function TrainingProvider({ children }: { children: React.ReactNode }) {
  const { session } = useAuth();
  const userId = session?.userId ?? 'anon';
  const [store] = useState(newStore);
  const { data, state: syncState, loadedFor } = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  const [active, setActiveState] = useState<ActiveWorkout | null>(null);
  const activeRef = useRef<ActiveWorkout | null>(null);
  const [activeFor, setActiveFor] = useState<string | null>(null);
  const ready = loadedFor === userId && activeFor === userId;
  const canSync = api.mode === 'supabase' && userId !== 'anon';

  const syncCoachPlans = useCallback(async () => {
    if (userId === 'anon') return;
    try {
      const assigned = await api.myAssignedPlans();
      if (store.loadedFor !== userId) return;
      // plány, které svěřenec smazal, se smažou i na serveru (bez signálu to vyjde příště)
      const deleted = new Set(store.getSnapshot().data.deleted);
      for (const a of assigned) if (deleted.has(coachPlanId(a))) api.dropAssignedPlan(a.id).catch(() => {});
      store.mutate((d) => mergeAssignedPlans(d, assigned));
    } catch {
      // bez signálu – plány od trenéra se stáhnou příště
    }
  }, [store, userId]);

  useEffect(() => {
    let alive = true;
    activeRef.current = null;
    (async () => {
      let stored: ActiveWorkout | null = null;
      try {
        const a = await AsyncStorage.getItem(activeKey(userId));
        stored = a ? JSON.parse(a) : null;
      } catch {
        // poškozený zápis – rozpracovaný trénink nejde obnovit
      }
      if (!alive) return;
      activeRef.current = stored;
      setActiveState(stored);
      setActiveFor(userId);
    })();
    store.open(userId).then(() => {
      if (alive) syncCoachPlans();
    });
    return () => {
      alive = false;
    };
  }, [store, userId, syncCoachPlans]);

  // po obnovení připojení nebo návratu do aplikace hned odešli, co čeká
  useEffect(() => {
    if (!canSync) return;
    let last = Date.now();
    const wake = () => {
      if (Date.now() - last < RECHECK_MS) return store.flush();
      last = Date.now();
      return store.recheck();
    };
    const sub = Network.addNetworkStateListener((e) => {
      if (e.isConnected) store.flush();
    });
    const app = AppState.addEventListener('change', (st) => {
      if (st === 'active') wake();
    });
    const online = () => store.flush();
    if (Platform.OS === 'web' && typeof window !== 'undefined') window.addEventListener('online', online);
    return () => {
      sub.remove();
      app.remove();
      if (Platform.OS === 'web' && typeof window !== 'undefined') window.removeEventListener('online', online);
    };
  }, [store, canSync]);

  const mutate = useCallback((fn: (d: TrainingData) => TrainingData) => store.mutate(fn), [store]);

  const setActivePersist = useCallback(
    (w: ActiveWorkout | null) => {
      activeRef.current = w;
      setActiveState(w);
      if (w) AsyncStorage.setItem(activeKey(userId), JSON.stringify(w)).catch(() => {});
      else AsyncStorage.removeItem(activeKey(userId)).catch(() => {});
    },
    [userId],
  );

  // záznamy čekající na smazání (zatím jen skryté, aby šly vrátit)
  const [hidden, setHidden] = useState<ReadonlySet<string>>(() => new Set());
  const removals = useRef(new Map<string, { timer: ReturnType<typeof setTimeout>; run: () => void }>());
  /** dokončí čekající smazání hned (aplikace odchází na pozadí, odhlášení) */
  const commitRemovals = useCallback(() => {
    for (const r of [...removals.current.values()]) {
      clearTimeout(r.timer);
      r.run();
    }
  }, []);
  useEffect(() => {
    const waiting = removals.current;
    const sub = AppState.addEventListener('change', (st) => {
      if (st !== 'active') commitRemovals();
    });
    return () => {
      sub.remove();
      // jiný účet: nedokončené smazání se už nesmí zapsat do cizích dat
      for (const r of waiting.values()) clearTimeout(r.timer);
      waiting.clear();
    };
  }, [userId, commitRemovals]);
  const visible = useMemo<TrainingData>(() => {
    if (!hidden.size) return data;
    return {
      ...data,
      logs: data.logs.filter((l) => !hidden.has(l.id)),
      plans: data.plans.filter((p) => !hidden.has(p.id)),
      routines: (data.routines ?? []).filter((r) => !hidden.has(r.id)),
      meets: (data.meets ?? []).filter((m) => !hidden.has(m.id)),
    };
  }, [data, hidden]);

  const value = useMemo<Ctx>(() => {
    const replacePlan = (d: TrainingData, p: TrainingPlan) => ({
      ...d,
      plans: d.plans.some((x) => x.id === p.id) ? d.plans.map((x) => (x.id === p.id ? p : x)) : [...d.plans, p],
    });
    const remove = (kind: RemovableKind, id: string) =>
      mutate((d) =>
        kind === 'log'
          ? { ...d, logs: d.logs.filter((l) => l.id !== id), deleted: [...(d.deleted ?? []), id] }
          : kind === 'plan'
            ? { ...d, plans: d.plans.filter((p) => p.id !== id), deleted: [...(d.deleted ?? []), id] }
            : kind === 'meet'
              ? { ...d, meets: (d.meets ?? []).filter((m) => m.id !== id), deleted: [...(d.deleted ?? []), id] }
              : { ...d, routines: (d.routines ?? []).filter((x) => x.id !== id), deleted: [...(d.deleted ?? []), id] },
      );
    const unhide = (id: string) =>
      setHidden((h) => {
        if (!h.has(id)) return h;
        const n = new Set(h);
        n.delete(id);
        return n;
      });
    const saveWellness = (e: WellnessEntry) =>
      mutate((d) => ({
        ...d,
        wellness: [...(d.wellness ?? []).filter((w) => w.date !== e.date), { ...e, updatedAt: new Date().toISOString() }],
      }));
    const finishActive = (extra?: Partial<WorkoutLog>) => {
      // z ref, ne ze stavu: dvojí klepnutí na „Dokončit“ nesmí trénink zapsat dvakrát
      const active = activeRef.current;
      if (!active) return null;
      const log: WorkoutLog = {
        id: active.id,
        date: active.date,
        planId: active.planId,
        dayId: active.dayId,
        title: active.title,
        exercises: active.exercises.map((e) => ({ ...e, sets: e.sets.filter(isLogged) })).filter((e) => e.sets.length > 0),
        warmup: active.warmup && active.warmup.done.length > 0 ? active.warmup.name : undefined,
        durationMin: workoutMinutes(active),
        createdAt: new Date().toISOString(),
        ...extra,
      };
      mutate((d) => ({ ...d, logs: [...d.logs.filter((l) => l.id !== log.id), log] }));
      setActivePersist(null);
      return log;
    };
    return {
      data: visible,
      syncState,
      ready,
      active,
      savePlan: (p) => mutate((d) => replacePlan(d, { ...p, updatedAt: new Date().toISOString() })),
      editPlan: (id, fn) => {
        let next: TrainingPlan | null = null;
        mutate((d) => {
          const p = d.plans.find((x) => x.id === id);
          if (!p) return d;
          next = { ...fn(p), updatedAt: new Date().toISOString() };
          return replacePlan(d, next);
        });
        return next;
      },
      deletePlan: (id) =>
        mutate((d) => ({ ...d, plans: d.plans.filter((p) => p.id !== id), deleted: [...(d.deleted ?? []), id] })),
      activatePlan: (id, start) => {
        mutate((d) => withActivePlan(d, id, todayISO(), start));
        // nový plán začíná načisto: rozdělaný trénink se nesmí tvářit jako jeho pokračování
        const w = activeRef.current;
        const running = activePlan(store.getSnapshot().data)?.id;
        // když plán začne až později, dnešní trénink podle dosavadního plánu nebo bez plánu ještě platí
        if (!w || w.planId === running || (running !== id && !w.planId)) return false;
        const worked = w.exercises.some((e) => e.sets.some(isLogged));
        if (worked) finishActive();
        else setActivePersist(null);
        return worked;
      },
      archivePlan: (id) => mutate((d) => withArchivedPlan(d, id)),
      changeFromNextWeek: (edited) => {
        let id = edited.id;
        mutate((d) => {
          const r = withPlanFrom(d, edited, toISODate(nextMonday()));
          id = r.id;
          return r.data;
        });
        return id;
      },
      duplicatePlan: (src) => {
        const copy = clonePlan(src, {
          status: 'draft',
          name: `${src.name} (2)`,
          startDate: toISODate(startOfWeek(new Date())),
          endDate: null,
          statusAt: undefined,
        });
        mutate((d) => ({ ...d, plans: [...d.plans, copy] }));
        return copy.id;
      },
      setMax: (exerciseId, kg) =>
        mutate((d) => {
          const maxes = { ...d.maxes };
          const stamps = stamped(d, `max:${exerciseId}`);
          if (kg && kg > 0) maxes[exerciseId] = kg;
          else delete maxes[exerciseId];
          if (!kg || kg <= 0) return { ...d, maxes, stamps };
          // historie pro graf vývoje maxim (jeden záznam za den a cvik)
          const date = todayISO();
          const prev = d.maxHistory ?? [];
          // první zápis: pokud už maximum existovalo, zachovej ho jako výchozí bod
          const seeded =
            prev.some((h) => h.exerciseId === exerciseId) || !d.maxes[exerciseId] || d.maxes[exerciseId] === kg
              ? prev
              : [...prev, { exerciseId, kg: d.maxes[exerciseId], date: toISODate(addDays(new Date(), -1)) }];
          const maxHistory = [
            ...seeded.filter((h) => !(h.exerciseId === exerciseId && h.date === date)),
            { exerciseId, kg, date },
          ];
          return { ...d, maxes, maxHistory, stamps };
        }),
      addMaxLift: (exerciseId) => mutate((d) => ({ ...d, maxLifts: Array.from(new Set([...(d.maxLifts ?? []), exerciseId])) })),
      removeMaxLift: (exerciseId) =>
        mutate((d) => {
          const maxes = { ...d.maxes };
          delete maxes[exerciseId];
          return {
            ...d,
            maxes,
            maxLifts: (d.maxLifts ?? []).filter((x) => x !== exerciseId),
            stamps: stamped(d, `max:${exerciseId}`),
          };
        }),
      addCustomExercise: (name) => {
        const { id } = withCustomExercise(store.getSnapshot().data, name);
        mutate((d) => withCustomExercise(d, name, id).data);
        return id;
      },
      renameCustomExercise: (id, name) => mutate((d) => withRenamedExercise(d, id, name)),
      removeCustomExercise: (id) => {
        const before = data.customExercises.find((c) => c.id === id);
        mutate((d) => withoutCustomExercise(d, id));
        return () => {
          if (before) mutate((d) => withCustomExercise(d, before.name).data);
        };
      },
      startWorkout: (w) => {
        const now = new Date().toISOString();
        setActivePersist({ ...w, id: uid('wl'), startedAt: now, lastAt: now });
      },
      beginWorkout: () => {
        const w = activeRef.current;
        const now = new Date().toISOString();
        if (w?.notStarted) setActivePersist({ ...w, notStarted: false, startedAt: now, lastAt: now });
      },
      updateActive: (fn) => {
        const w = activeRef.current;
        if (w) setActivePersist({ ...fn(w), lastAt: lastActivity(w) });
      },
      finishWorkout: finishActive,
      discardWorkout: () => setActivePersist(null),
      saveRoutine: (r) =>
        mutate((d) => ({
          ...d,
          routines: [...(d.routines ?? []).filter((x) => x.id !== r.id), { ...r, updatedAt: new Date().toISOString() }],
        })),
      deleteRoutine: (id) =>
        mutate((d) => ({
          ...d,
          routines: (d.routines ?? []).filter((x) => x.id !== id),
          deleted: [...(d.deleted ?? []), id],
        })),
      addCustomDrill: (name, group) => {
        const id = uid('cd');
        mutate((d) => ({ ...d, customDrills: [...(d.customDrills ?? []), { id, name: name.trim(), group }] }));
        return id;
      },
      deleteCustomDrill: (id) =>
        mutate((d) => ({
          ...d,
          customDrills: (d.customDrills ?? []).filter((x) => x.id !== id),
          deleted: [...(d.deleted ?? []), id],
        })),
      saveMeet: (m) =>
        mutate((d) => ({
          ...d,
          meets: [...(d.meets ?? []).filter((x) => x.id !== m.id), { ...m, updatedAt: new Date().toISOString() }],
        })),
      saveGoing: (change) => mutate((d) => ({ ...d, goingMeets: change(d.goingMeets) })),
      setPrOrigin: (prOrigin) => mutate((d) => ({ ...d, prOrigin })),
      saveLog: (log) =>
        mutate((d) => ({
          ...d,
          logs: [...d.logs.filter((l) => l.id !== log.id), { ...log, updatedAt: new Date().toISOString() }],
        })),
      deleteLog: (id) => mutate((d) => ({ ...d, logs: d.logs.filter((l) => l.id !== id), deleted: [...(d.deleted ?? []), id] })),
      saveWellness,
      deleteWellness: (date) => {
        const before = data.wellness?.find((w) => w.date === date);
        mutate((d) => withoutWellness(d, date));
        return () => {
          if (before) saveWellness(before);
        };
      },
      setWellnessConsent: (on) =>
        mutate((d) =>
          on
            ? { ...d, wellnessConsentAt: new Date().toISOString(), stamps: stamped(d, 'consent') }
            : { ...d, wellnessConsentAt: null, wellness: [], wellnessShareCoach: false, stamps: stamped(d, 'consent', 'share') },
        ),
      setWellnessShareCoach: (on) => mutate((d) => ({ ...d, wellnessShareCoach: on, stamps: stamped(d, 'share') })),
      removeWithUndo: (kind, id) => {
        setHidden((h) => new Set(h).add(id));
        const fromCoach = kind === 'plan' && data.plans.some((p) => p.id === id && p.fromCoach);
        const run = () => {
          removals.current.delete(id);
          remove(kind, id);
          unhide(id);
          if (fromCoach) syncCoachPlans();
        };
        removals.current.set(id, { timer: setTimeout(run, UNDO_MS), run });
        return () => {
          const r = removals.current.get(id);
          if (r) clearTimeout(r.timer);
          removals.current.delete(id);
          unhide(id);
        };
      },
      restoreWorkout: (w) => setActivePersist(w),
      saveEverything: async () => {
        commitRemovals();
        // rozpracovaný trénink je jen v telefonu
        if (activeRef.current && !activeRef.current.notStarted) return false;
        return Promise.race([store.flush(), new Promise<boolean>((done) => setTimeout(() => done(false), SAVE_WAIT_MS))]);
      },
      syncCoachPlans,
    };
  }, [data, visible, syncState, ready, active, mutate, setActivePersist, store, syncCoachPlans, commitRemovals]);

  return <TrainingContext.Provider value={value}>{children}</TrainingContext.Provider>;
}

export function useTraining() {
  const c = useContext(TrainingContext);
  if (!c) throw new Error('useTraining outside provider');
  return c;
}
