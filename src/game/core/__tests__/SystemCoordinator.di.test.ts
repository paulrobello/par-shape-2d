import { describe, it, expect, vi } from 'vitest';
import { SystemCoordinator } from '../SystemCoordinator';
import { EventBus } from '../../events/EventBus';

/**
 * ARC-006: the game event bus is no longer a module-level singleton. It is
 * constructed and owned by SystemCoordinator and injected into every system.
 * These tests lock in the key invariants: each coordinator gets its own bus,
 * two buses are independent, and EventBus is constructable without a global
 * getInstance.
 */
describe('ARC-006: EventBus dependency injection', () => {
  it('EventBus is constructable directly (no global singleton required)', () => {
    expect(new EventBus()).not.toBe(new EventBus());
  });

  it('SystemCoordinator owns an independent bus per instance', () => {
    const a = new SystemCoordinator();
    const b = new SystemCoordinator();
    expect(a.getEventBus()).toBeInstanceOf(EventBus);
    expect(b.getEventBus()).toBeInstanceOf(EventBus);
    // Two coordinators must not share a bus — this is what unlocks running
    // two game instances on one page and avoiding HMR subscription leaks.
    expect(a.getEventBus()).not.toBe(b.getEventBus());
  });

  it('events emitted on one bus do not reach a different bus', () => {
    const a = new EventBus();
    const b = new EventBus();
    const handler = vi.fn();

    a.subscribe('system:ready', handler);
    b.emit({ type: 'system:ready', timestamp: Date.now() });
    expect(handler).not.toHaveBeenCalled();

    a.emit({ type: 'system:ready', timestamp: Date.now() });
    expect(handler).toHaveBeenCalledTimes(1);
  });
});
