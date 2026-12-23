export type Experience = 'new' | 'mid' | 'pro';
export type PerWeek = 2 | 3 | 4 | 5;
export type Goal = 'general' | 'technique' | 'strength' | 'competition';

/** Doporučený plán z knihovny podle odpovědí v úvodním průvodci. */
export function recommendTemplate(a: { exp: Experience; perWeek: PerWeek; goal: Goal; knowsMaxes: boolean }): string {
  // začátečník: jen podle počtu tréninků, plány jsou bez procent, takže maxima nehrají roli
  if (a.exp === 'new') return a.perWeek === 2 ? 'beginner2' : a.perWeek === 3 ? 'beginner3' : 'beginner4';
  if (!a.knowsMaxes) return 'rpe3';
  if (a.goal === 'competition') return a.exp === 'pro' ? 'comp6' : '4day';
  if (a.goal === 'strength') return 'strength4';
  if (a.goal === 'technique') return 'technique';
  if (a.perWeek <= 3) return '3day';
  if (a.perWeek === 4) return '4day';
  return a.exp === 'pro' ? '5day' : '4day';
}
