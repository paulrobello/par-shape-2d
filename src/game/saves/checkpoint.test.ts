import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GameStateCore } from '../core/GameStateCore';
import { SaveLoadManager } from '../core/managers/SaveLoadManager';
import { EventBus } from '../events/EventBus';
import { CHECKPOINT_KEY, decodeCheckpoint, INITIAL, isCheckpoint, MAX_LEVEL, readCheckpoint, RECOVERY_KEY, writeCheckpoint } from './checkpoint';

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => { map.set(key, value); },
  };
}

describe('level checkpoints', () => {
  it('rejects unsupported levels, invalid scores and unrelated state', () => {
    for (const bad of [null, '1', {}, { ...INITIAL, level: 0 }, { ...INITIAL, level: 2.2 },
      { ...INITIAL, level: 1e12 }, { ...INITIAL, totalScore: -1 }, { ...INITIAL, totalScore: Infinity },
      { ...INITIAL, email: 'player@example.test' }]) {
      expect(isCheckpoint(bad)).toBe(false);
    }
    expect(isCheckpoint(INITIAL)).toBe(true);
    expect(() => decodeCheckpoint('{')).toThrow();
    expect(isCheckpoint({ level: 1, totalScore: 0, completed: true })).toBe(false);
    expect(isCheckpoint({ level: MAX_LEVEL, totalScore: 0, completed: true })).toBe(true);
    expect(decodeCheckpoint(JSON.stringify({ gameState: { currentLevel: MAX_LEVEL, levelComplete: true, totalScore: 7 } })))
      .toEqual({ level: MAX_LEVEL, totalScore: 7, completed: true });
  });

  it('reads the old local format without reviving trays from a different board', () => {
    const storage = memoryStorage();
    storage.setItem('par-shape-2d-save', JSON.stringify({
      gameState: { currentLevel: 3, levelComplete: true, levelScore: 300, totalScore: 950 },
      containers: [{ holes: ['old-board'] }],
    }));
    expect(readCheckpoint(storage)).toEqual({ level: 4, totalScore: 950 });
    writeCheckpoint(storage, { level: 9, totalScore: 2700 }, true);
    expect(JSON.parse(storage.getItem(RECOVERY_KEY)!)).toEqual({ level: 4, totalScore: 950 });
    expect(readCheckpoint(storage)).toEqual({ level: 9, totalScore: 2700 });
  });

  it('keeps the original when the recovery write fails', () => {
    const storage = memoryStorage();
    writeCheckpoint(storage, INITIAL);
    const write = storage.setItem;
    storage.setItem = (key, value) => {
      if (key === RECOVERY_KEY) throw new Error('Storage full');
      write(key, value);
    };
    expect(() => writeCheckpoint(storage, { level: 6, totalScore: 200 }, true)).toThrow('Storage full');
    expect(readCheckpoint(storage)).toEqual(INITIAL);
  });
});

describe('game progress', () => {
  beforeEach(() => {
    vi.stubGlobal('window', new EventTarget());
    vi.stubGlobal('document', Object.assign(new EventTarget(), { hidden: false }));
    vi.stubGlobal('navigator', {});
    vi.stubGlobal('localStorage', memoryStorage());
  });
  afterEach(() => vi.unstubAllGlobals());

  it('banks score once, unlocks the next level before the victory animation ends and restores it', async () => {
    const bus = new EventBus();
    const core = new GameStateCore(bus);
    const saves = new SaveLoadManager(bus);
    await core.initialize();
    await saves.initialize();
    const initial = { level: 3, totalScore: 110 };
    saves.replace(initial);
    core.startGame(saves.getSnapshot().progress);
    expect(core.getLevel().number).toBe(3);
    bus.emit({ type: 'container:filled', containerIndex: 1, color: 'green', screws: ['a', 'b', 'c'] });
    expect(readCheckpoint(localStorage)).toEqual(initial);
    for (let i = 0; i < 2; i++) {
      bus.emit({ type: 'level:win:condition:met', totalScrews: 3, finalProgress: 100 });
    }
    expect(readCheckpoint(localStorage)).toEqual({ level: 4, totalScore: 140 });
    core.destroy();
    saves.destroy();
    const nextBus = new EventBus();
    const next = new SaveLoadManager(nextBus);
    const game = new GameStateCore(nextBus);
    await next.initialize();
    await game.initialize();
    nextBus.emit({ type: 'restore:requested' });
    expect(game.getState().gameStarted).toBe(false);
    game.startGame(next.getSnapshot().progress);
    expect(game.getState()).toMatchObject({ currentLevel: 4, levelScore: 0, totalScore: 140 });
    next.destroy();
    game.destroy();
  });

  it('will not overwrite malformed local progress with an empty checkpoint', async () => {
    localStorage.setItem(CHECKPOINT_KEY, 'bad');
    const saves = new SaveLoadManager(new EventBus());
    await saves.initialize();
    expect(saves.getSnapshot().error).toBeTruthy();
    expect(() => saves.replace(INITIAL)).toThrow();
    expect(localStorage.getItem(CHECKPOINT_KEY)).toBe('bad');
    saves.destroy();
  });

  it('protects newer local progress if a storage event is still pending', async () => {
    const saves = new SaveLoadManager(new EventBus());
    await saves.initialize();
    const newer = { level: 7, totalScore: 800 };
    writeCheckpoint(localStorage, newer);
    expect(() => saves.replace(INITIAL)).toThrow('newer device checkpoint');
    expect(readCheckpoint(localStorage)).toEqual(newer);
    expect(saves.getSnapshot().progress).toEqual(newer);
    saves.destroy();
  });

  it('keeps the final checkpoint at level 1000 and does not bank replay points', async () => {
    const bus = new EventBus();
    const core = new GameStateCore(bus);
    const saves = new SaveLoadManager(bus);
    await core.initialize();
    await saves.initialize();
    saves.replace({ level: MAX_LEVEL, totalScore: 890 });
    core.startGame(saves.getSnapshot().progress);
    bus.emit({ type: 'container:filled', containerIndex: 0, color: 'red', screws: ['last'] });
    bus.emit({ type: 'level:win:condition:met', totalScrews: 1, finalProgress: 100 });
    expect(readCheckpoint(localStorage)).toEqual({ level: MAX_LEVEL, totalScore: 900, completed: true });
    core.restartLevel();
    bus.emit({ type: 'container:filled', containerIndex: 0, color: 'red', screws: ['retry'] });
    bus.emit({ type: 'level:win:condition:met', totalScrews: 1, finalProgress: 100 });
    expect(core.getState().totalScore).toBe(900);
    core.startGame(saves.getSnapshot().progress);
    bus.emit({ type: 'container:filled', containerIndex: 1, color: 'green', screws: ['a'] });
    bus.emit({ type: 'level:win:condition:met', totalScrews: 1, finalProgress: 100 });

    expect(core.getState()).toMatchObject({ currentLevel: MAX_LEVEL, totalScore: 900, levelScore: 10 });
    expect(saves.getSnapshot().progress).toEqual({ level: MAX_LEVEL, totalScore: 900, completed: true });
    expect(readCheckpoint(localStorage)).toEqual({ level: MAX_LEVEL, totalScore: 900, completed: true });
    core.nextLevel();
    expect(core.getState().currentLevel).toBe(MAX_LEVEL);
    core.destroy();
    saves.destroy();
  });

  it('relinquishes write ownership while hidden and reads the newer device copy on return', async () => {
    const saves = new SaveLoadManager(new EventBus());
    await saves.initialize();
    Object.assign(document, { hidden: true });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(() => saves.replace(INITIAL)).toThrow();
    const updated = { level: 7, totalScore: 700 };
    writeCheckpoint(localStorage, updated);
    Object.assign(document, { hidden: false });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(saves.getSnapshot()).toMatchObject({ writable: true, progress: updated });
    saves.destroy();
  });
});
