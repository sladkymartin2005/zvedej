import { describe, expect, test } from '@jest/globals';
import { movedUrl } from '../src/lib/moved';

const at = (pathname: string, search = '', hash = '') => ({ pathname, search, hash });
const go = (l: ReturnType<typeof at>) => movedUrl(l, '/zvedej', 'https://zvedej.com/');

describe('stejná stránka na nové adrese', () => {
  test('úvod', () => {
    expect(go(at('/zvedej/'))).toBe('https://zvedej.com/');
    expect(go(at('/zvedej'))).toBe('https://zvedej.com/');
  });
  test('pozvánka od trenéra a právní texty', () => {
    expect(go(at('/zvedej/join/abc'))).toBe('https://zvedej.com/join/abc');
    expect(go(at('/zvedej/legal/privacy/', '?lang=en'))).toBe('https://zvedej.com/legal/privacy/?lang=en');
  });
  test('cizí server z adresy udělat nejde', () => {
    expect(go(at('/zvedej//evil.example/x'))).toBe('https://zvedej.com/evil.example/x');
  });
});
