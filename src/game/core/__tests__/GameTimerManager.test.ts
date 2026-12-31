import { afterEach, describe, expect, it, vi } from 'vitest';
import { GameTimerManager } from '../managers/GameTimerManager';

describe('full holding slots', () => {
  afterEach(() => { vi.useRealTimers(); });

  it('only counts down while playing, including repeated pauses', () => {
    vi.useFakeTimers();
    const timer = new GameTimerManager();
    const lose = vi.fn();
    timer.startGameOverCountdown(lose);
    for (let i = 0; i < 2; i++) {
      vi.advanceTimersByTime(1250);
      timer.setPaused(true);
      const remaining = timer.countdownSeconds();
      vi.advanceTimersByTime(8000);
      expect(timer.countdownSeconds()).toBe(remaining);
      expect(lose).not.toHaveBeenCalled();
      timer.setPaused(false);
    }
    vi.advanceTimersByTime(2499);
    expect(lose).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(lose).toHaveBeenCalledOnce();
    expect(timer.countdownSeconds()).toBeNull();
  });

  it('does not revive a cleared timer on resume', () => {
    vi.useFakeTimers();
    const timer = new GameTimerManager();
    const lose = vi.fn();
    timer.setPaused(true);
    timer.startGameOverCountdown(lose);
    timer.clearGameOverTimer();
    timer.setPaused(false);
    vi.advanceTimersByTime(6000);
    expect(lose).not.toHaveBeenCalled();
  });
});

describe('level celebration', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('enables advancement after the medal settles and cancels it on restart', () => {
    vi.useFakeTimers();
    const timer = new GameTimerManager();
    const show = vi.fn();
    timer.startLevelCompleteTimer(show);
    vi.advanceTimersByTime(1599);
    expect(show).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(show).toHaveBeenCalledOnce();
    timer.startLevelCompleteTimer(show);
    timer.clearAllTimers();
    vi.runAllTimers();
    expect(show).toHaveBeenCalledOnce();
  });

  it('does not hold the result screen for reduced motion', () => {
    vi.useFakeTimers();
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const show = vi.fn();
    new GameTimerManager().startLevelCompleteTimer(show);
    expect(vi.getTimerCount()).toBe(0);
    expect(show).toHaveBeenCalledOnce();
  });
});
