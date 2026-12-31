import { useSyncExternalStore } from 'react';
import { EventBus } from '@/game/events/EventBus';
import type { GameManager } from '@/game/core/GameManager';

export interface GameUiSnapshot {
  gameStarted: boolean;
  gameOver: boolean;
  debugMode: boolean;
  everStarted: boolean;
  paused: boolean;
  levelWon: boolean;
  levelComplete: boolean;
  currentLevel: number;
  levelScore: number;
  totalScore: number;
  remaining: number | null;
  progress: number;
  holdingHolesFull: boolean;
}

const DEFAULT_SNAPSHOT: GameUiSnapshot = {
  gameStarted: false, gameOver: false, debugMode: false, everStarted: false,
  paused: false, levelWon: false, levelComplete: false, currentLevel: 1,
  levelScore: 0, totalScore: 0, remaining: null, progress: 0, holdingHolesFull: false,
};

type GameManagerLike = Pick<GameManager, 'getDebugMode' | 'getState' | 'subscribeState'>;

export class GameStore {
  private snapshot = DEFAULT_SNAPSHOT;
  private listeners = new Set<() => void>();
  private unsubs: Array<() => void> = [];

  attach(bus: EventBus, getGameManager: () => GameManagerLike | null): void {
    if (this.unsubs.length) return;
    const manager = getGameManager();
    if (!manager) return;

    const rebuild = () => {
      const state = manager.getState();
      const { totalScrews, screwsInContainer, progress } = state.progressData;
      const next: GameUiSnapshot = {
        gameStarted: state.gameStarted,
        gameOver: state.gameOver,
        debugMode: manager.getDebugMode(),
        // Game over clears gameStarted, but should never reopen the title screen.
        everStarted: this.snapshot.everStarted || state.gameStarted,
        paused: state.paused,
        levelWon: state.levelWon,
        levelComplete: state.levelComplete,
        currentLevel: state.currentLevel,
        levelScore: state.levelScore,
        totalScore: state.totalScore,
        remaining: totalScrews > 0 ? Math.max(0, totalScrews - screwsInContainer) : null,
        progress,
        holdingHolesFull: state.holdingHolesFull,
      };
      if ((Object.keys(next) as (keyof GameUiSnapshot)[]).some(key => next[key] !== this.snapshot[key])) {
        this.snapshot = next;
        for (const listener of this.listeners) listener();
      }
    };

    // The completion timer changes game state outside the bus dispatch.
    this.unsubs.push(manager.subscribeState(rebuild));
    for (const type of ['game:started', 'game:over', 'debug:mode:toggled', 'game:paused',
      'game:resumed', 'holding_holes:full', 'holding_holes:available'] as const) {
      const id = bus.subscribe(type, rebuild);
      this.unsubs.push(() => bus.unsubscribe(id));
    }
    rebuild();
  }

  detach(): void {
    for (const unsub of this.unsubs) unsub();
    this.unsubs = [];
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  getSnapshot = (): GameUiSnapshot => this.snapshot;
  getServerSnapshot = (): GameUiSnapshot => DEFAULT_SNAPSHOT;
}

export function useGameManagerState(store: GameStore): GameUiSnapshot {
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
}
