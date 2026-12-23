import { beforeEach, describe, expect, jest, test } from '@jest/globals';

/** Odhlášení: zařízení nesmí dál dostávat oznámení předchozího účtu – ani bez signálu. */
const mockUnregister = jest.fn<(t: string) => Promise<void>>();
jest.mock('../src/lib/api', () => ({ api: { unregisterPushToken: (t: string) => mockUnregister(t) } }));

const setServiceWorker = (ready: Promise<unknown>) =>
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { serviceWorker: { ready } } });

describe('Zapomenutí zařízení na webu', () => {
  beforeEach(() => {
    mockUnregister.mockReset().mockResolvedValue(undefined);
    jest.useRealTimers();
  });

  test('bez service workeru odhlášení neuvízne', async () => {
    jest.useFakeTimers();
    setServiceWorker(new Promise(() => {}));
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { forgetDevice } = require('../src/lib/push.web');
    let done = false;
    const p = forgetDevice().then(() => (done = true));
    await jest.advanceTimersByTimeAsync(4000);
    expect(done).toBe(true);
    await p;
  });

  test('bez signálu se oznámení vypnou aspoň v prohlížeči', async () => {
    const unsubscribe = jest.fn(async () => true);
    setServiceWorker(Promise.resolve({ pushManager: { getSubscription: async () => ({ endpoint: 'https://push.example/1', unsubscribe }) } }));
    mockUnregister.mockRejectedValue(new Error('offline'));
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { forgetDevice } = require('../src/lib/push.web');
    await forgetDevice();
    expect(unsubscribe).toHaveBeenCalled();
    expect(mockUnregister).toHaveBeenCalledWith('https://push.example/1');
  });
});
