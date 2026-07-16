import { useSyncExternalStore } from 'react';
import { EventBus } from '@/game/events/EventBus';

/**
 * ARC-009 / ARC-022: React state for the game UI derives from a single source
 * of truth (GameManager) via useSyncExternalStore, replacing the 200ms polling
 * useEffect and the keyboard 'd' read-back that previously kept React state in
 * sync with imperative game state.
 *
 * The snapshot is rebuilt on three EventBus signals — game:started,
 * game:over, debug:mode:toggled — each treated as a "state may have changed"
 * ping. The values themselves always come from GameManager, never from the
 * event payload.
 *
 * `everStarted` is LATCHING: once true it never resets. This preserves the
 * shipped start-screen behavior — the overlay shows only before the first
 * start and never reappears on game-over or restart (both flip `gameStarted`
 * back to false). Without the latch, `!gameStarted` would wrongly reshow the
 * start screen at end-of-game.
 *
 * The manager accessor is supplied at attach() time (not in the constructor)
 * so the store can be created during render via a useState lazy initializer
 * without capturing any React ref — that keeps the `react-hooks/refs` rule
 * satisfied. attach() runs inside the init effect, after the coordinator exists.
 */

export interface GameUiSnapshot {
  gameStarted: boolean;
  gameOver: boolean;
  debugMode: boolean;
  everStarted: boolean;
}

const DEFAULT_SNAPSHOT: GameUiSnapshot = {
  gameStarted: false,
  gameOver: false,
  debugMode: false,
  everStarted: false,
};

/**
 * Structural view of GameManager. The real GameManager satisfies this and
 * tests pass a smaller fake, keeping the store decoupled from the concrete
 * class.
 */
interface GameManagerLike {
  getDebugMode(): boolean;
  getState(): { gameStarted: boolean; gameOver: boolean };
}

export class GameStore {
  private snapshot: GameUiSnapshot = DEFAULT_SNAPSHOT;
  private everStarted = false;
  private listeners = new Set<() => void>();
  private unsubs: Array<() => void> = [];
  private wired = false;
  private getGameManager: (() => GameManagerLike | null) | null = null;

  /**
   * Subscribe to the coordinator-owned EventBus and bind the manager
   * accessor. Idempotent — safe to call from an effect that may re-run. Each
   * handler ignores its event arg and pings rebuild(); the data is read from
   * GameManager, not the payload.
   */
  attach(bus: EventBus, getGameManager: () => GameManagerLike | null): void {
    if (this.wired) return;
    this.wired = true;
    this.getGameManager = getGameManager;
    const ids = [
      bus.subscribe('game:started', () => this.rebuild()),
      bus.subscribe('game:over', () => this.rebuild()),
      bus.subscribe('debug:mode:toggled', () => this.rebuild()),
    ];
    this.unsubs = ids.map((id) => () => bus.unsubscribe(id));
    this.rebuild();
  }

  /** Unsubscribe from the bus and drop the manager binding. Safe when not attached. */
  detach(): void {
    for (const unsub of this.unsubs) {
      unsub();
    }
    this.unsubs = [];
    this.getGameManager = null;
    this.wired = false;
  }

  // Arrow properties so subscribe/getSnapshot have stable identity across
  // renders — required by useSyncExternalStore.
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): GameUiSnapshot => this.snapshot;

  // Server snapshot for Next.js prerendering (useSyncExternalStore requires a
  // third arg during SSR). Returns the pre-game default, which matches the
  // client's initial render before attach() runs, so hydration is consistent.
  getServerSnapshot = (): GameUiSnapshot => DEFAULT_SNAPSHOT;

  /**
   * Re-read GameManager and, if any primitive field changed, replace the
   * snapshot and notify listeners. Referential stability on no-change is
   * REQUIRED by useSyncExternalStore — returning a fresh object each call
   * would trigger an infinite render loop.
   */
  private rebuild(): void {
    const gm = this.getGameManager ? this.getGameManager() : null;
    if (!gm) return;
    const state = gm.getState();
    const next: GameUiSnapshot = {
      gameStarted: state.gameStarted,
      gameOver: state.gameOver,
      debugMode: gm.getDebugMode(),
      everStarted: this.everStarted || state.gameStarted,
    };
    if (
      next.gameStarted !== this.snapshot.gameStarted ||
      next.gameOver !== this.snapshot.gameOver ||
      next.debugMode !== this.snapshot.debugMode ||
      next.everStarted !== this.snapshot.everStarted
    ) {
      this.everStarted = next.everStarted;
      this.snapshot = next;
      for (const listener of this.listeners) {
        listener();
      }
    }
  }
}

export function useGameManagerState(store: GameStore): GameUiSnapshot {
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
}
