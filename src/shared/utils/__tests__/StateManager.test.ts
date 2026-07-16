import { describe, it, expect, vi, beforeEach } from 'vitest';
import { StateManager } from '@/shared/utils/StateManager';

interface TestState {
  score: number;
  level: number;
  isPaused: boolean;
}

/**
 * Characterization tests for StateManager's public contract.
 *
 * These assert observable behavior (return values, get()/getState() reads,
 * subscriber notifications) rather than internal cloning/history timing, so
 * they remain valid if the implementation details shift.
 */
describe('StateManager', () => {
  let sm: StateManager<TestState>;

  beforeEach(() => {
    sm = new StateManager<TestState>({ score: 0, level: 1, isPaused: false });
  });

  it('applies a valid update and reports true', () => {
    expect(sm.update({ score: 10 })).toBe(true);
    expect(sm.get('score')).toBe(10);
  });

  it('rejects an update when a validator returns false (fail-closed: state untouched)', () => {
    sm.addValidator('score', (nv) => nv >= 0);
    expect(sm.update({ score: -5 })).toBe(false);
    expect(sm.get('score')).toBe(0);
  });

  it('rejects an update when a validator returns a string message', () => {
    sm.addValidator('score', (nv) => (nv >= 0 ? true : 'score must be non-negative'));
    expect(sm.update({ score: -1 })).toBe(false);
    expect(sm.get('score')).toBe(0);
  });

  it('rejects all updates while frozen and reports false', () => {
    sm.freeze();
    expect(sm.isFrozen()).toBe(true);
    expect(sm.update({ score: 5 })).toBe(false);
    expect(sm.get('score')).toBe(0);

    sm.unfreeze();
    expect(sm.isFrozen()).toBe(false);
    expect(sm.update({ score: 5 })).toBe(true);
    expect(sm.get('score')).toBe(5);
  });

  it('does not notify subscribers on a no-op update (value unchanged)', () => {
    const fn = vi.fn();
    sm.subscribe('score', fn);
    expect(sm.update({ score: 0 })).toBe(true); // 0 === initial 0
    expect(fn).not.toHaveBeenCalled();
  });

  it('notifies subscribers with (newValue, oldValue) and honors unsubscribe()', () => {
    const fn = vi.fn();
    const unsub = sm.subscribe('score', fn);

    sm.update({ score: 42 });
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith(42, 0, expect.anything());

    unsub();
    fn.mockClear();
    sm.update({ score: 100 });
    expect(fn).not.toHaveBeenCalled();
  });

  it('notifies global subscribers once with the full list of changes', () => {
    const fn = vi.fn();
    sm.subscribeAll(fn);

    sm.update({ score: 7, level: 2 });
    expect(fn).toHaveBeenCalledTimes(1);
    const changes = fn.mock.calls[0][0] as Array<{ property: string }>;
    expect(changes).toHaveLength(2);
    expect(changes.map((c) => c.property).sort()).toEqual(['level', 'score']);
  });

  it('reset() restores the initial state', () => {
    sm.update({ score: 99, level: 5 });
    sm.reset();
    expect(sm.getState()).toEqual({ score: 0, level: 1, isPaused: false });
  });

  it('undo() reverts the last change and redo() reapplies it', () => {
    expect(sm.canUndo()).toBe(false);

    expect(sm.update({ score: 10 })).toBe(true);
    expect(sm.canUndo()).toBe(true);

    expect(sm.undo()).toBe(true);
    expect(sm.get('score')).toBe(0);
    expect(sm.canRedo()).toBe(true);

    expect(sm.redo()).toBe(true);
    expect(sm.get('score')).toBe(10);
    expect(sm.canRedo()).toBe(false);
  });

  it('enforces transition rules fail-closed: non-matching updates are rejected', () => {
    type Status = { status: 'idle' | 'running' | 'stopped' };
    const tm = new StateManager<Status>({ status: 'idle' });
    tm.addTransition({ from: { status: 'idle' }, to: { status: 'running' } });

    // Matching transition is allowed.
    expect(tm.update({ status: 'running' })).toBe(true);
    expect(tm.get('status')).toBe('running');

    // No transition matches "running -> stopped" -> rejected, state unchanged.
    expect(tm.update({ status: 'stopped' })).toBe(false);
    expect(tm.get('status')).toBe('running');
  });

  it('ignores update keys that are not part of the state shape', () => {
    const result = sm.update({ unknown: 999 } as unknown as Partial<TestState>);
    expect(result).toBe(true);
    expect(sm.getState()).toEqual({ score: 0, level: 1, isPaused: false });
  });

  it('returns a deep copy from getState() so callers cannot mutate internal state', () => {
    sm.update({ score: 5 });
    const snapshot = sm.getState() as TestState;
    snapshot.score = 9999;
    expect(sm.get('score')).toBe(5);
  });
});
