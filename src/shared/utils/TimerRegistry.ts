/**
 * TimerRegistry - Tracks ad-hoc setTimeout/setInterval timers so any owner
 * (system, manager) can cancel every pending timer in one call on destroy.
 *
 * This is a thin wrapper around the native scheduler: timing, ordering, and
 * callback semantics are IDENTICAL to calling setTimeout/setInterval directly.
 * The only added behavior is that every scheduled handle is recorded and can
 * be cleared wholesale via {@link clearAll}, preventing orphaned-timer leaks
 * when a system is torn down.
 *
 * Use this for non-React, one-shot or recurring timers whose owner has a
 * lifecycle (e.g. a BaseSystem onDestroy). Do NOT route React useEffect
 * timers or self-contained throttle/debounce primitives (which already expose
 * their own cancel()) through this registry.
 */

export class TimerRegistry {
  private readonly timeouts = new Set<ReturnType<typeof setTimeout>>();
  private readonly intervals = new Set<ReturnType<typeof setInterval>>();

  /**
   * Schedule a one-shot timer, equivalent to setTimeout. The handle is
   * auto-removed from the registry when the callback fires.
   */
  setTimeout(callback: () => void, delay: number): ReturnType<typeof setTimeout> {
    const handle = setTimeout(() => {
      this.timeouts.delete(handle);
      callback();
    }, delay);
    this.timeouts.add(handle);
    return handle;
  }

  /**
   * Schedule a recurring interval, equivalent to setInterval. The handle is
   * NOT auto-removed (intervals fire indefinitely); call clearInterval or
   * clearAll to stop and untrack it.
   */
  setInterval(callback: () => void, delay: number): ReturnType<typeof setInterval> {
    const handle = setInterval(callback, delay);
    this.intervals.add(handle);
    return handle;
  }

  /** Cancel and untrack a previously scheduled one-shot timer. */
  clearTimeout(handle: ReturnType<typeof setTimeout>): void {
    clearTimeout(handle);
    this.timeouts.delete(handle);
  }

  /** Cancel and untrack a previously scheduled interval. */
  clearInterval(handle: ReturnType<typeof setInterval>): void {
    clearInterval(handle);
    this.intervals.delete(handle);
  }

  /**
   * Cancel and untrack every pending timer. Safe to call on destroy/teardown
   * and safe to call when nothing is pending.
   */
  clearAll(): void {
    for (const handle of this.timeouts) {
      clearTimeout(handle);
    }
    for (const handle of this.intervals) {
      clearInterval(handle);
    }
    this.timeouts.clear();
    this.intervals.clear();
  }

  /** Number of currently tracked pending timers (one-shot + recurring). */
  get pendingCount(): number {
    return this.timeouts.size + this.intervals.size;
  }
}
