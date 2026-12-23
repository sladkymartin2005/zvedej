import { describe, expect, it } from '@jest/globals';
import { searchWords } from '../src/lib/search';

describe('hledání vzpěračů', () => {
  it('bez diakritiky, velikosti písmen a mezer navíc', () => {
    expect(searchWords('  Nováček   JIŘÍ ')).toEqual(['novacek', 'jiri']);
  });
  it('zástupné znaky se neuplatní', () => {
    expect(searchWords('%_*\\ a%b')).toEqual(['ab']);
    expect(searchWords('')).toEqual([]);
  });
});
