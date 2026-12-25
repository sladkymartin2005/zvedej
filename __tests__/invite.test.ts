import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { joinLink } from '../src/lib/coach';
import { dropInvite, invitedBy, keepInvite, pendingInvite, settleStartInvite } from '../src/lib/invite';

let mockUrl: string | null = null;
jest.mock('expo-linking', () => ({ getInitialURL: async () => mockUrl, createURL: (p: string) => `zvedej://${p}` }));
const mockStore = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: async (k: string) => mockStore.get(k) ?? null,
    setItem: async (k: string, v: string) => void mockStore.set(k, v),
    removeItem: async (k: string) => void mockStore.delete(k),
  },
}));

const COACH = '22222222-2222-4222-8222-222222222222';
const OTHER = '33333333-3333-4333-8333-333333333333';

describe('Pozvánka od trenéra', () => {
  beforeEach(() => mockStore.clear());

  test('pozná se v adrese webu i aplikace', () => {
    for (const url of [
      `/join/${COACH}`,
      `/zvedej/join/${COACH}/`,
      `https://sladkymartin2005.github.io/zvedej/join/${COACH}?x=1`,
      `zvedej://join/${COACH}`,
      `zvedej:///join/${COACH}`,
    ])
      expect(invitedBy(url)).toBe(COACH);
    for (const url of [null, '', '/', '/join/', '/join/neco', `/user/${COACH}`]) expect(invitedBy(url)).toBeNull();
  });

  test('odkaz z telefonu otevře i ten, kdo aplikaci nemá', () => {
    expect(joinLink(COACH)).toMatch(/^https:\/\//);
    expect(invitedBy(joinLink(COACH))).toBe(COACH);
  });

  test('vydrží přihlášení, ale ne věčně', async () => {
    mockUrl = `zvedej://join/${COACH}`;
    expect(await pendingInvite()).toBe(COACH);
    await settleStartInvite(false);
    expect(await pendingInvite()).toBe(COACH);
    expect(await pendingInvite(Date.now() + 15 * 86400000)).toBeNull();
    await dropInvite();
    // adresa, se kterou se aplikace otevřela, se počítá jen jednou
    expect(await pendingInvite()).toBeNull();
    await keepInvite(OTHER);
    expect(await pendingInvite()).toBe(OTHER);
  });

  test('poškozený zápis aplikaci neshodí', async () => {
    await AsyncStorage.setItem('zvedej:invite', '{');
    expect(await pendingInvite()).toBeNull();
  });
});
