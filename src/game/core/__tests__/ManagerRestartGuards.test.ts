import { afterEach, describe, expect, it, vi } from 'vitest';
import { EventBus } from '../../events/EventBus';
import { ContainerManager } from '../managers/ContainerManager';
import { HoldingHoleManager } from '../managers/HoldingHoleManager';

describe('manager restart guards', () => {
  afterEach(() => vi.useRealTimers());

  it('does not let a pre-restart container fade remove a new level container', async () => {
    vi.useFakeTimers();
    const bus = new EventBus();
    const manager = new ContainerManager(bus);
    const removed = vi.fn();
    bus.subscribe('container:removed', removed);
    bus.subscribe('remaining:screws:requested', event => {
      if (event.type !== 'remaining:screws:requested') return;
      event.callback(new Map([['red', 1]]), new Map([['red', 1]]), new Set(['red']));
    });
    await manager.initialize();
    bus.emit({ type: 'container:initialize', timestamp: Date.now() });

    const oldContainer = manager.getContainers()[0];
    oldContainer.holes.fill('screw-1');
    oldContainer.isFull = true;
    bus.emit({ type: 'container:filled', timestamp: Date.now(), containerIndex: 0, color: oldContainer.color, screws: ['screw-1'] });
    bus.emit({ type: 'container:initialize', timestamp: Date.now() });

    expect(oldContainer.isFadingOut).toBe(true);
    await vi.advanceTimersByTimeAsync(oldContainer.fadeDuration + 1);
    expect(removed).not.toHaveBeenCalled();
    expect(manager.getContainers()).toHaveLength(1);
    manager.destroy();
  });

  it('does not let a delayed transfer clear a hole from the next level', async () => {
    vi.useFakeTimers();
    const bus = new EventBus();
    const manager = new HoldingHoleManager(bus);
    await manager.initialize();
    manager.initializeHoldingHoles();
    bus.emit({ type: 'holding_hole:filled', timestamp: Date.now(), holeIndex: 0, screwId: 'screw-1', screwColor: 'red' });
    bus.emit({
      type: 'screw:transfer:started', timestamp: Date.now(), fromHoleIndex: 0, screwId: 'screw-1',
      toContainerIndex: 0, toHoleIndex: 0, fromPosition: { x: 20, y: 158 }, toPosition: { x: 20, y: 120 },
    });
    manager.initializeHoldingHoles();

    bus.emit({ type: 'holding_hole:filled', timestamp: Date.now(), holeIndex: 0, screwId: 'screw-1', screwColor: 'red' });
    const updates = vi.fn();
    bus.subscribe('holding_hole:state:updated', updates);
    await vi.advanceTimersByTimeAsync(51);
    expect(updates).not.toHaveBeenCalled();
    expect(manager.getHoldingHoles()[0].screwId).toBe('screw-1');
    manager.destroy();
  });
});
