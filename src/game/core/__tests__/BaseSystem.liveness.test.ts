import { describe, it, expect } from 'vitest';
import { BaseSystem } from '../BaseSystem';
import { EventBus } from '../../events/EventBus';
import type { SystemReadyEvent } from '../../events/EventTypes';

/**
 * ARC-007 safety net. The per-method `executeIfActive` guard is being removed.
 * Its destroyed/uninitialized checks are redundant ONLY because of this
 * invariant, which every system in the codebase relies on:
 *
 *   - Systems subscribe to events inside `onInitialize`, so an UNINITIALIZED
 *     system has no subscriptions and cannot receive events.
 *   - `destroy()` calls `unsubscribeAll()` BEFORE marking itself destroyed, so
 *     a DESTROYED system has already unsubscribed and cannot receive events.
 *   - The per-frame tick is guarded by `SystemCoordinator.update/render`, which
 *     short-circuit when the coordinator is destroyed.
 *
 * If any of these tests fail, the liveness guard (or an equivalent) must be
 * restored on the affected path before `executeIfActive` can be removed there.
 */
class FakeSystem extends BaseSystem {
  readonly calls: string[] = [];

  constructor(bus: EventBus) {
    super(bus, 'FakeSystem');
  }

  protected async onInitialize(): Promise<void> {
    // Subscriptions live in onInitialize — this is the crux of the invariant.
    this.subscribe<SystemReadyEvent>('system:ready', () => {
      this.calls.push('system:ready');
    });
  }
}

describe('ARC-007: BaseSystem liveness invariant (replaces executeIfActive)', () => {
  it('an uninitialized system receives no events (subscriptions live in onInitialize)', () => {
    const bus = new EventBus();
    const sys = new FakeSystem(bus);
    // Intentionally NOT initialized.
    bus.emit({ type: 'system:ready', timestamp: Date.now() });
    expect(sys.calls).toEqual([]);
  });

  it('an initialized system receives events', async () => {
    const bus = new EventBus();
    const sys = new FakeSystem(bus);
    await sys.initialize();
    bus.emit({ type: 'system:ready', timestamp: Date.now() });
    expect(sys.calls).toEqual(['system:ready']);
  });

  it('a destroyed system receives no further events (unsubscribe-before-destroy)', async () => {
    const bus = new EventBus();
    const sys = new FakeSystem(bus);
    await sys.initialize();
    sys.destroy();
    bus.emit({ type: 'system:ready', timestamp: Date.now() });
    expect(sys.calls).toEqual([]);
  });

  it('destroy is idempotent and marks the system destroyed', async () => {
    const bus = new EventBus();
    const sys = new FakeSystem(bus);
    await sys.initialize();
    sys.destroy();
    sys.destroy(); // second destroy warns but must not throw
    expect(sys.getIsDestroyed()).toBe(true);
  });

  it('an active system can still call its own methods after init (no regression)', async () => {
    const bus = new EventBus();
    const sys = new FakeSystem(bus);
    await sys.initialize();
    expect(sys.getIsInitialized()).toBe(true);
    expect(sys.getIsDestroyed()).toBe(false);
  });
});
