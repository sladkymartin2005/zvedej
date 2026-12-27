import { afterEach, describe, expect, test } from '@jest/globals';
import appJson from '../app.json';

// app.config.js čte proměnnou až při volání, stejně jako při sestavení
// eslint-disable-next-line @typescript-eslint/no-require-imports
const baseUrl = () => require('../app.config.js')({ config: structuredClone(appJson.expo) }).experiments.baseUrl;
const before = process.env.EXPO_PUBLIC_WEB_URL;

describe('adresa webu při sestavení', () => {
  afterEach(() => {
    if (before === undefined) delete process.env.EXPO_PUBLIC_WEB_URL;
    else process.env.EXPO_PUBLIC_WEB_URL = before;
  });

  test('na vlastní doméně běží web v kořeni', () => {
    process.env.EXPO_PUBLIC_WEB_URL = 'https://zvedej.com/';
    expect(baseUrl()).toBe('');
  });
  test('na GitHub Pages běží v podadresáři', () => {
    process.env.EXPO_PUBLIC_WEB_URL = 'https://sladkymartin2005.github.io/zvedej/';
    expect(baseUrl()).toBe('/zvedej');
  });
  test('bez proměnné platí app.json', () => {
    delete process.env.EXPO_PUBLIC_WEB_URL;
    expect(baseUrl()).toBe(appJson.expo.experiments.baseUrl);
  });
});
