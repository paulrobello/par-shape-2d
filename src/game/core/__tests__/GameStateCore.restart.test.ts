import { describe, expect, it } from 'vitest';
import { EventBus } from '../../events/EventBus';
import { GameStateCore } from '../GameStateCore';

describe('GameStateCore level restart', () => {
  it('resets level progress while preserving the current level and banked score', async () => {
    const bus = new EventBus();
    const state = new GameStateCore(bus);
    await state.initialize();

    state.startGame();
    bus.emit({ type: 'container:filled', timestamp: Date.now(), containerIndex: 0, color: 'red', screws: ['a', 'b'] });
    bus.emit({ type: 'level:win:condition:met', timestamp: Date.now(), totalScrews: 2, finalProgress: 100 });
    state.nextLevel();
    bus.emit({ type: 'container:filled', timestamp: Date.now(), containerIndex: 0, color: 'blue', screws: ['c'] });

    state.restartLevel();

    expect(state.getState()).toMatchObject({
      currentLevel: 2,
      levelScore: 0,
      totalScore: 20,
      gameStarted: true,
      gameOver: false,
      levelComplete: false,
      shapesRemovedThisLevel: 0,
    });
    expect(state.getLevel()).toMatchObject({ number: 2, layersGenerated: 0, layers: [] });
  });

  it('does not add the same level score twice when win is reported repeatedly', async () => {
    const bus = new EventBus();
    const state = new GameStateCore(bus);
    await state.initialize();

    state.startGame();
    bus.emit({ type: 'container:filled', timestamp: Date.now(), containerIndex: 0, color: 'red', screws: ['a'] });
    const win = { type: 'level:win:condition:met' as const, timestamp: Date.now(), totalScrews: 1, finalProgress: 100 };
    bus.emit(win);
    bus.emit(win);

    expect(state.getState()).toMatchObject({ levelScore: 10, totalScore: 10, levelComplete: true });
  });
});
