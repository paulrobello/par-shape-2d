import { afterEach, describe, expect, it, vi } from 'vitest';
import { GameAudio } from './GameAudio';

class FakeNode {
  public gain = { value: 0, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), setTargetAtTime: vi.fn(), cancelScheduledValues: vi.fn() };
  public playbackRate = { value: 1 };
  public buffer: { duration: number } | null = null;
  public loop = false;
  public onended: (() => void) | null = null;
  public starts: number[][] = [];
  public stops = 0;
  public connect = vi.fn();
  public disconnect = vi.fn();
  public start = (...args: number[]): void => { this.starts.push(args); };
  public stop = (): void => { this.stops += 1; };
}

class FakeContext {
  public currentTime = 0;
  public state = 'suspended';
  public readonly destination = {};
  public readonly sources: FakeNode[] = [];
  public readonly gains: FakeNode[] = [];
  public resume = vi.fn(async () => { this.state = 'running'; });
  public close = vi.fn(async () => {});
  public createGain = (): FakeNode => { const node = new FakeNode(); this.gains.push(node); return node; };
  public createBufferSource = (): FakeNode => { const node = new FakeNode(); this.sources.push(node); return node; };
  public decodeAudioData = vi.fn(async () => ({ duration: 10 }));
}

const response = { ok: true, arrayBuffer: vi.fn(async () => new ArrayBuffer(1)) };

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('GameAudio', () => {
  it('does not create audio or fetch until unlock, then starts the looping music', async () => {
    const context = new FakeContext();
    vi.stubGlobal('AudioContext', class { public constructor() { return context as unknown as this; } });
    const fetchMock = vi.fn(async () => response);
    vi.stubGlobal('fetch', fetchMock);
    const audio = new GameAudio();

    expect(fetchMock).not.toHaveBeenCalled();
    audio.setPlaying(true);
    audio.unlock();
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(7));
    expect(context.resume).toHaveBeenCalledOnce();
    expect(context.sources[0]?.loop).toBe(true);
    audio.dispose();
  });

  it('pauses and resumes music from its retained loop offset', async () => {
    const context = new FakeContext();
    vi.stubGlobal('AudioContext', class { public constructor() { return context as unknown as this; } });
    vi.stubGlobal('fetch', vi.fn(async () => response));
    const audio = new GameAudio();
    audio.setPlaying(true);
    audio.unlock();
    await vi.waitFor(() => expect(context.sources).toHaveLength(1));
    context.currentTime = 3.25;
    audio.setPlaying(false);
    audio.setPlaying(true);
    expect(context.sources).toHaveLength(2);
    expect(context.sources[1]?.starts[0]).toEqual([0, 3.25]);
    audio.dispose();
  });

  it('drops effects when full, keeps them independent of music state, and stops them', async () => {
    const context = new FakeContext();
    vi.stubGlobal('AudioContext', class { public constructor() { return context as unknown as this; } });
    vi.stubGlobal('fetch', vi.fn(async () => response));
    const audio = new GameAudio();
    audio.setPlaying(true);
    audio.unlock();
    await vi.waitFor(() => expect(context.sources).toHaveLength(1));
    audio.setPlaying(false);
    for (let index = 0; index < 20; index += 1) {
      audio.play('land');
      audio.play('land');
      if (index === 0) expect(context.sources).toHaveLength(2);
      context.currentTime += 0.05;
    }
    expect(context.sources).toHaveLength(9);
    audio.stopEffects();
    expect(context.sources.slice(1).every((source) => source.stops === 1)).toBe(true);
    audio.dispose();
  });

  it('clamps volumes and survives unavailable resources and disposal during loading', async () => {
    const context = new FakeContext();
    vi.stubGlobal('AudioContext', class { public constructor() { return context as unknown as this; } });
    let resolveFetch!: (value: typeof response) => void;
    vi.stubGlobal('fetch', vi.fn(() => new Promise<typeof response>((resolve) => { resolveFetch = resolve; })));
    const audio = new GameAudio();
    audio.setVolumes(2, -1);
    audio.unlock();
    await vi.waitFor(() => expect(resolveFetch).toBeTypeOf('function'));
    audio.dispose();
    resolveFetch(response);
    await Promise.resolve();
    expect(context.close).toHaveBeenCalledOnce();
    expect(() => audio.play('win')).not.toThrow();
  });

  it('skips muted channels and deduplicates successful loads across unlocks', async () => {
    const context = new FakeContext();
    vi.stubGlobal('AudioContext', class { public constructor() { return context as unknown as this; } });
    const fetchMock = vi.fn(async () => response);
    vi.stubGlobal('fetch', fetchMock);
    const audio = new GameAudio();
    audio.setVolumes(0, 0);
    audio.unlock();
    await Promise.resolve();
    expect(fetchMock).not.toHaveBeenCalled();
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    audio.setVolumes(0.4, 0.7);
    audio.unlock();
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(7));
    audio.unlock();
    await Promise.resolve();
    expect(fetchMock).toHaveBeenCalledTimes(7);
    audio.dispose();
  });
});

it('lets effects play while music loads and retries only the failed file', async () => {
  const context = new FakeContext();
  vi.stubGlobal('AudioContext', class { public constructor() { return context as unknown as this; } });
  let rejectMusic!: () => void;
  const fetchMock = vi.fn((url: string) => url.endsWith('.mp3')
    ? new Promise<typeof response>((_, reject) => { rejectMusic = () => reject(Error('offline')); })
    : Promise.resolve(response));
  vi.stubGlobal('fetch', fetchMock);
  const audio = new GameAudio();
  audio.setPlaying(true);
  audio.unlock();
  await vi.waitFor(() => expect(context.decodeAudioData).toHaveBeenCalledTimes(6));
  audio.play('release');
  expect(context.sources).toHaveLength(1);
  rejectMusic();
  await Promise.resolve();
  fetchMock.mockResolvedValue(response);
  audio.unlock();
  await vi.waitFor(() => expect(context.sources).toHaveLength(2));
  expect(fetchMock).toHaveBeenCalledTimes(8);
  expect(context.sources[1]?.loop).toBe(true);
  audio.dispose();
});

it.each([
  { delay: 60, stopped: false, expected: 1 },
  { delay: 500, stopped: false, expected: 0 },
  { delay: 60, stopped: true, expected: 0 },
])('only plays the latest fresh tap on first decode ($delay ms, stopped $stopped)', async ({ delay, stopped, expected }) => {
  const context = new FakeContext();
  vi.stubGlobal('AudioContext', class { public constructor() { return context as unknown as this; } });
  const now = vi.spyOn(performance, 'now').mockReturnValue(0);
  vi.stubGlobal('fetch', vi.fn(async () => response));
  const audio = new GameAudio();
  audio.unlock();
  audio.play('release');
  audio.play('release');
  if (stopped) audio.stopEffects();
  now.mockReturnValue(delay);
  await new Promise<void>(resolve => setTimeout(resolve, 0));
  expect(context.decodeAudioData).toHaveBeenCalledTimes(7);
  expect(context.sources).toHaveLength(expected);
  audio.dispose();
});
