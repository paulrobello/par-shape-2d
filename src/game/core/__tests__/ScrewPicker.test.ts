import { describe, expect, it } from 'vitest';
import { Screw } from '../../entities/Screw';
import { ScrewPicker } from '../ScrewPicker';
import { Layer } from '../../entities/Layer';
import { Bodies } from 'matter-js';
import { Shape } from '../../entities/Shape';
import { GameRenderManager } from '../managers/GameRenderManager';

describe('Picking a screw', () => {
  it('keeps a direct hit when another screw in reach has a matching tray', () => {
    const point = { x: 110, y: 200 };
    const direct = new Screw('direct', 'shape', point, 'blue');
    const nearby = new Screw('nearby', 'shape', { ...point, x: 135 }, 'pink');
    const hidden = new Screw('hidden', 'hidden', point, 'pink');
    const layer = new Layer({ id: 'front', index: 0, depthIndex: 0, colorIndex: 0, physicsLayerGroup: 1 });
    const shape = new Shape('shape', 'circle', point, Bodies.circle(110, 200, 50), 'front', 'blue', 'blue', 'panel');
    shape.addScrew(direct);
    shape.addScrew(nearby);
    layer.addShape(shape);
    const render = new GameRenderManager();
    render.updateRenderData({ visibleLayers: [layer], allScrews: [direct, nearby, hidden] });
    const picker = new ScrewPicker({
      getRenderState: () => render.getRenderState(),
      getScrewManager: () => null,
      getAvailableHolesByColor: () => new Map([['pink', 3]]),
    });
    expect(picker.findScrewAtPoint(point, 'touch')).toBe(direct);
    direct.isBeingCollected = true;
    expect(picker.findScrewAtPoint(point, 'mouse')).toBeNull();
    expect(picker.findScrewAtPoint(point, 'touch')).toBe(nearby);
  });
});
