import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BaseEvent, EventPriority } from '@/shared/events/BaseEventTypes';
import { SharedEventBus } from '@/shared/events/SharedEventBus';

type TestEvent = BaseEvent & { payload?: string };

/**
 * Characterization tests for SharedEventBus's public contract:
 * loop detection, per-handler error isolation, priority ordering, one-shot
 * subscriptions, and async queue ordering.
 */
describe('SharedEventBus', () => {
  let bus: SharedEventBus<TestEvent>;

  beforeEach(() => {
    bus = new SharedEventBus<TestEvent>();
  });

  it('delivers an emitted event to a subscribed handler', () => {
    const handler = vi.fn();
    bus.subscribe('test:event', handler);
    const event: TestEvent = { type: 'test:event', payload: 'hello' };
    bus.emit(event);
    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler).toHaveBeenCalledWith(event);
  });

  it('isolates handler errors: a throwing handler does not block later handlers', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const order: string[] = [];

    bus.subscribe('e', () => { order.push('thrower'); throw new Error('boom'); }, { priority: EventPriority.HIGH });
    bus.subscribe('e', () => { order.push('after'); }, { priority: EventPriority.NORMAL });

    bus.emit({ type: 'e' });

    expect(order).toEqual(['thrower', 'after']);
    errorSpy.mockRestore();
  });

  it('invokes handlers in priority order (HIGH before NORMAL before LOW)', () => {
    const order: string[] = [];
    bus.subscribe('e', () => { order.push('low'); }, { priority: EventPriority.LOW });
    bus.subscribe('e', () => { order.push('high'); }, { priority: EventPriority.HIGH });
    bus.subscribe('e', () => { order.push('normal'); }, { priority: EventPriority.NORMAL });

    bus.emit({ type: 'e' });

    expect(order).toEqual(['high', 'normal', 'low']);
  });

  it('fires a "once" handler exactly one time across multiple emits', () => {
    const handler = vi.fn();
    bus.subscribe('e', handler, { once: true });

    bus.emit({ type: 'e' });
    bus.emit({ type: 'e' });

    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('stops delivering an event after unsubscribe()', () => {
    const handler = vi.fn();
    const id = bus.subscribe('e', handler);

    bus.unsubscribe(id);
    bus.emit({ type: 'e' });

    expect(handler).not.toHaveBeenCalled();
  });

  describe('loop detection', () => {
    it('blocks an infinite synchronous cascade once maxLoopCount is reached', () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      const traceSpy = vi.spyOn(console, 'trace').mockImplementation(() => undefined);

      const capped = new SharedEventBus<TestEvent>({ maxLoopCount: 3 });
      let count = 0;
      // A self-retriggering handler forms a synchronous cascade: each emit
      // re-emits before the outermost emit unwinds, so the per-identity
      // counter accumulates. Without loop detection this would recurse
      // indefinitely; the cap must stop it at maxLoopCount deliveries.
      capped.subscribe('e', () => {
        count++;
        if (count < 50) {
          capped.emit({ type: 'e' });
        }
      });

      capped.emit({ type: 'e' });

      expect(count).toBe(3);

      errorSpy.mockRestore();
      traceSpy.mockRestore();
    });
  });

  describe('async queue', () => {
    it('preserves FIFO order for emitAsync()', async () => {
      const order: string[] = [];
      bus.subscribe('e', (ev) => { order.push(ev.payload ?? ''); });

      bus.emitAsync({ type: 'e', payload: 'A' });
      bus.emitAsync({ type: 'e', payload: 'B' });
      bus.emitAsync({ type: 'e', payload: 'C' });

      await vi.waitFor(() => expect(order).toEqual(['A', 'B', 'C']));
    });
  });
});
