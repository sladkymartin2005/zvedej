import { describe, expect, it } from '@jest/globals';
import { exerciseName } from '../src/data/exercises';
import { parseQuickLog } from '../src/lib/quickLog';
import {
  EMPTY_TRAINING,
  mergeTraining,
  pickableExercises,
  withCustomExercise,
  withoutCustomExercise,
  withoutWellness,
  withRenamedExercise,
} from '../src/lib/training';
import type { TrainingData, WellnessEntry } from '../src/lib/types';

const base: TrainingData = { ...EMPTY_TRAINING, updatedAt: '2026-12-01T10:00:00Z' };
const at = (d: TrainingData, updatedAt: string): TrainingData => ({ ...d, updatedAt });

describe('vlastní cviky', () => {
  it('odebraný cvik zmizí z nabídky, ale staré tréninky si jeho název nechají', () => {
    const { data, id } = withCustomExercise(base, ' Tah s pauzou ');
    const removed = withoutCustomExercise(data, id);
    expect(pickableExercises(data).map((c) => c.name)).toEqual(['Tah s pauzou']);
    expect(pickableExercises(removed)).toEqual([]);
    expect(exerciseName(id, 'cs', removed.customExercises)).toBe('Tah s pauzou');
  });

  it('znovu přidaný stejný název vrátí původní cvik i s historií', () => {
    const { data, id } = withCustomExercise(base, 'Tah s pauzou');
    const again = withCustomExercise(withoutCustomExercise(data, id), 'tah s pauzou');
    expect(again.id).toBe(id);
    expect(pickableExercises(again.data)).toHaveLength(1);
    expect(again.data.customExercises).toHaveLength(1);
  });

  it('stejný název podruhé nezaloží druhý cvik', () => {
    const { data, id } = withCustomExercise(base, 'Tah');
    const again = withCustomExercise(data, 'TAH');
    expect(again.id).toBe(id);
    expect(again.data.customExercises).toHaveLength(1);
  });

  it('přejmenování platí i po spojení s telefonem, který má novější jiné změny', () => {
    const { data, id } = withCustomExercise(base, 'Tah');
    const renamed = at(withRenamedExercise(data, id, ' Tah z bloků '), '2026-12-02T10:00:00Z');
    const phone = at({ ...data, maxes: { snatch: 80 } }, '2026-12-03T10:00:00Z');
    expect(mergeTraining(phone, renamed).customExercises).toMatchObject([{ id, name: 'Tah z bloků' }]);
  });

  it('prázdné jméno cvik nepřejmenuje', () => {
    const { data, id } = withCustomExercise(base, 'Tah');
    expect(withRenamedExercise(data, id, '  ').customExercises[0].name).toBe('Tah');
  });

  it('rychlý zápis odebraný cvik sám nevybere', () => {
    const { data, id } = withCustomExercise(base, 'Houpačka');
    expect(parseQuickLog('Houpačka 3x5 20', pickableExercises(data), {}, 'kg')[0].exerciseId).toBe(id);
    expect(
      parseQuickLog('Houpačka 3x5 20', pickableExercises(withoutCustomExercise(data, id)), {}, 'kg')[0].exerciseId,
    ).toBeNull();
  });
});

describe('deník regenerace', () => {
  const day = (date: string, updatedAt: string): WellnessEntry => ({
    date,
    sleepHours: 8,
    sleep: 4,
    energy: 4,
    soreness: 4,
    mood: 4,
    updatedAt,
  });

  it('smazaný den se po spojení s druhým zařízením nevrátí', () => {
    const both = at(
      { ...base, wellness: [day('2026-12-01', '2026-12-01T08:00:00Z'), day('2026-12-02', '2026-12-02T08:00:00Z')] },
      '2026-12-02T08:00:00Z',
    );
    const deleted = at(withoutWellness(both, '2026-12-01'), '2026-12-03T08:00:00Z');
    const phone = at({ ...both, maxes: { snatch: 80 } }, '2026-12-04T08:00:00Z');
    expect(deleted.wellness?.map((w) => w.date)).toEqual(['2026-12-02']);
    expect(mergeTraining(deleted, phone).wellness?.map((w) => w.date)).toEqual(['2026-12-02']);
    expect(mergeTraining(phone, deleted).wellness?.map((w) => w.date)).toEqual(['2026-12-02']);
  });

  it('den vyplněný znovu po smazání zůstane', () => {
    const old = at({ ...base, wellness: [day('2026-12-01', '2026-12-01T08:00:00Z')] }, '2026-12-01T08:00:00Z');
    const deleted = withoutWellness(old, '2026-12-01');
    const again = at({ ...deleted, wellness: [day('2026-12-01', '2099-01-01T00:00:00Z')] }, '2099-01-01T00:00:00Z');
    expect(mergeTraining(old, again).wellness).toHaveLength(1);
  });
});
