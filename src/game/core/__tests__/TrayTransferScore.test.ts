import { expect, it, vi } from 'vitest';
import { Screw } from '../../entities/Screw';
import { EventBus } from '../../events/EventBus';
import { ScrewManager } from '../../systems/ScrewManager';
import { GameStateCore } from '../GameStateCore';
import { ContainerManager } from '../managers/ContainerManager';
import { HapticUtils } from '@/shared/utils/HapticUtils';

it('awards one tray and one haptic when a transfer fills its final hole', async () => {
  const bus = new EventBus();
  const state = new GameStateCore(bus);
  const containers = new ContainerManager(bus);
  const screws = new ScrewManager(bus);
  const haptic = vi.spyOn(HapticUtils, 'trigger').mockImplementation(() => {});
  try {
    await state.initialize();
    await containers.initialize();
    await screws.initialize();
    const last = new Screw('last', 'plate', { x: 0, y: 0 }, 'red');
    screws['state'].screws.set(last.id, last);
    const tray = {
      id: 'tray', color: 'red' as const, position: { x: 0, y: 0 }, maxHoles: 3,
      holes: ['first', 'second', null], reservedHoles: [null, null, last.id],
      isFull: false, fadeOpacity: 1, fadeStartTime: 0, fadeDuration: 500,
      isFadingOut: false, isFadingIn: false,
    };
    containers['slots'].place(tray, 0);
    bus.emit({ type: 'container:state:updated', timestamp: Date.now(), containers: [tray] });
    const filled = vi.fn();
    bus.subscribe('container:filled', filled);
    bus.emit({
      type: 'screw:transfer:completed', timestamp: Date.now(), screwId: last.id,
      fromHoleIndex: 0, toContainerIndex: 0, toHoleIndex: 2,
    });
    expect(filled).toHaveBeenCalledOnce();
    expect(state.getState().levelScore).toBe(30);
    expect(tray.holes).toEqual(['first', 'second', 'last']);
    expect(last.isInContainer).toBe(true);
    expect(haptic).toHaveBeenCalledExactlyOnceWith('container_filled');
  } finally {
    haptic.mockRestore();
    screws.destroy();
    containers.destroy();
    state.destroy();
  }
});
