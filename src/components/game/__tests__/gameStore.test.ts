import { describe, it, expect, vi, beforeEach } from 'vitest';
import { EventBus } from '@/game/events/EventBus';
import { GameStore } from '../gameStore';

/**
 * ARC-009 / ARC-022: characterization tests for the GameStore external-store
 * adapter. The store (not the React hook) is the unit under test — the hook is
 * a one-line useSyncExternalStore wrapper that needs a DOM to exercise.
 *
 * Key invariant under test: the store reads GameManager state (never the event
 * payload) on each EventBus ping, and `everStarted` latches once true so the
 * start screen never reappears on game-over/restart.
 */

/**
 * Minimal fake manager. Matches the GameManagerLike structural type. The store
 * reads from getState()/getDebugMode(), so the test mutates these BEFORE
 * emitting to model the real world (GameManager mutates state, then emits).
 */
function createFakeManager() {
  let debugMode = false;
  let state = {
    gameStarted: false, gameOver: false, levelComplete: false, levelWon: false,
    levelScore: 0, totalScore: 0, currentLevel: 1, screwsRemovedThisLevel: 0,
    progressData: { totalScrews: 0, screwsInContainer: 0, progress: 0 },
    paused: false, holdingHolesFull: false,
  };
  let notify = () => {};
  return {
    subscribeState(listener: () => void) { notify = listener; return () => { notify = () => {}; }; },
    finish() { state = { ...state, levelComplete: true }; notify(); },
    setDebugMode(v: boolean) { debugMode = v; },
    setStarted(v: boolean) { state = { ...state, gameStarted: v }; },
    setOver(v: boolean) { state = { ...state, gameOver: v }; },
    getDebugMode: () => debugMode,
    getState: () => state,
  };
}

// EventBus emit payloads must satisfy the GameEvent union; the store handlers
// ignore the payload, so these just need to typecheck.
const emitStarted = (bus: EventBus) => bus.emit({ type: 'game:started' });
const emitOver = (bus: EventBus) =>
  bus.emit({ type: 'game:over', reason: 'user_triggered', finalScore: 0 });
const emitDebug = (bus: EventBus, enabled = true) =>
  bus.emit({ type: 'debug:mode:toggled', enabled });

describe('GameStore', () => {
  let bus: EventBus;
  let manager: ReturnType<typeof createFakeManager>;
  let store: GameStore;

  beforeEach(() => {
    bus = new EventBus();
    manager = createFakeManager();
    store = new GameStore();
  });

  it('returns the default snapshot before attach and is referentially stable', () => {
    const a = store.getSnapshot();
    const b = store.getSnapshot();
    expect(a).toBe(b);
    expect(a).toMatchObject({
      gameStarted: false,
      gameOver: false,
      debugMode: false,
      everStarted: false,
    });
  });

  it('seeds the snapshot from the manager current state on attach', () => {
    manager.setStarted(true);
    manager.setDebugMode(true);
    store.attach(bus, () => manager);
    expect(store.getSnapshot()).toMatchObject({
      gameStarted: true,
      gameOver: false,
      debugMode: true,
      everStarted: true,
    });
  });

  it('reflects delayed completion without another bus event', () => {
    manager.setStarted(true);
    store.attach(bus, () => manager);
    manager.finish();
    expect(store.getSnapshot().levelComplete).toBe(true);
  });

  it('updates the snapshot and notifies a listener when game:started fires', () => {
    store.attach(bus, () => manager);
    const before = store.getSnapshot();
    expect(before.gameStarted).toBe(false);

    const listener = vi.fn();
    store.subscribe(listener);

    manager.setStarted(true);
    emitStarted(bus);

    const after = store.getSnapshot();
    expect(after.gameStarted).toBe(true);
    expect(after.everStarted).toBe(true);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('latches everStarted: stays true after game:over resets gameStarted', () => {
    store.attach(bus, () => manager);

    manager.setStarted(true);
    emitStarted(bus);
    expect(store.getSnapshot()).toMatchObject({ gameStarted: true, everStarted: true });

    // GameManager.endGame() flips gameStarted false, gameOver true.
    manager.setStarted(false);
    manager.setOver(true);
    emitOver(bus);

    const snap = store.getSnapshot();
    expect(snap.gameStarted).toBe(false);
    expect(snap.gameOver).toBe(true);
    // The whole point: everStarted must NOT reset.
    expect(snap.everStarted).toBe(true);
  });

  it('keeps the same snapshot reference and skips notification when nothing changed', () => {
    store.attach(bus, () => manager);
    const ref = store.getSnapshot();

    const listener = vi.fn();
    store.subscribe(listener);

    // Emit without mutating manager state — rebuild must short-circuit.
    emitStarted(bus);

    expect(store.getSnapshot()).toBe(ref);
    expect(listener).not.toHaveBeenCalled();
  });

  it('stops notifications after a subscribe unsubscribe handle is called', () => {
    store.attach(bus, () => manager);
    const listener = vi.fn();
    const unsub = store.subscribe(listener);

    unsub();
    manager.setStarted(true);
    emitStarted(bus);

    expect(listener).not.toHaveBeenCalled();
    // The store itself still updated — only the one listener was removed.
    expect(store.getSnapshot().gameStarted).toBe(true);
  });

  it('stops event-driven updates after detach()', () => {
    store.attach(bus, () => manager);
    store.detach();

    manager.setStarted(true);
    emitStarted(bus);

    expect(store.getSnapshot().gameStarted).toBe(false);
  });

  it('reflects debug:mode:toggled by reading the manager debug flag', () => {
    store.attach(bus, () => manager);
    expect(store.getSnapshot().debugMode).toBe(false);

    manager.setDebugMode(true);
    emitDebug(bus, true);
    expect(store.getSnapshot().debugMode).toBe(true);

    manager.setDebugMode(false);
    emitDebug(bus, false);
    expect(store.getSnapshot().debugMode).toBe(false);
  });
});
