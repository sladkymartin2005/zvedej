import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { playWebReel } from '../src/components/reels/webPlayback';
import { createFrameClock } from '../src/lib/videoTiming';

describe('Časování videí z telefonu', () => {
  it.each([32, 48, 50, 59.94, 60, 120])('převádí %i fps na pravidelných 30 fps bez posunu stopy', (fps) => {
    const time = createFrameClock();
    const frames = Array.from({ length: Math.round(fps * 10) }, (_, i) => time(0.125 + i / fps))
      .filter((t) => t !== null);
    expect(frames).toEqual(Array.from({ length: 300 }, (_, i) => 0.125 + i / 30));
  });

  it('neposune zvuk při mezeře ve zdroji ani při opakovaném snímku', () => {
    const time = createFrameClock();
    expect([0, 0.016, 0.033, 0.033, 2, 2.033].map(time)).toEqual([0, null, 1 / 30, null, 2, 61 / 30]);
  });
});

function player() {
  const events = new Map<string, () => void>();
  const play = jest.fn<() => Promise<void>>().mockResolvedValue(undefined);
  const video = {
    src: 'https://example.org/video.mp4',
    paused: true,
    currentTime: 0,
    duration: 20,
    readyState: 1,
    buffered: { length: 1, start: () => 0, end: () => 0.1 },
    play,
    addEventListener: (name: string, callback: () => void) => events.set(name, callback),
    removeEventListener: (name: string) => events.delete(name),
  } as unknown as HTMLVideoElement;
  return { video, play, events };
}

describe('Přehrávání výzev na webu', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('počká na data, pak spustí video právě jednou', () => {
    jest.useFakeTimers();
    const { video, play, events } = player();
    playWebReel(video, jest.fn());
    events.get('progress')?.();
    expect(play).not.toHaveBeenCalled();
    video.buffered.end = () => 2;
    events.get('progress')?.();
    expect(play).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(1000);
    expect(play).toHaveBeenCalledTimes(1);
    expect(events.size).toBe(0);
  });

  it('spustí i video v Safari, které bez play() nenačítá další data', () => {
    jest.useFakeTimers();
    const { video, play } = player();
    playWebReel(video, jest.fn());
    jest.advanceTimersByTime(1000);
    expect(play).toHaveBeenCalledTimes(1);
  });

  it('po swipu nespustí staré video', () => {
    jest.useFakeTimers();
    const { video, play, events } = player();
    const stop = playWebReel(video, jest.fn());
    stop();
    jest.advanceTimersByTime(1000);
    expect(events.size).toBe(0);
    expect(play).not.toHaveBeenCalled();
  });

  it('při pokračování nečeká a při zákazu zvuku zkusí ztlumené přehrání', async () => {
    const { video, play } = player();
    video.currentTime = 3;
    play.mockRejectedValueOnce({ name: 'NotAllowedError' });
    const mute = jest.fn();
    playWebReel(video, mute);
    expect(play).toHaveBeenCalledTimes(1);
    await Promise.resolve();
    expect(mute).toHaveBeenCalledTimes(1);
    expect(play).toHaveBeenCalledTimes(2);
  });
});
