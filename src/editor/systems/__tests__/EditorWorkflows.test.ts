import { describe, expect, it } from 'vitest';
import { EditorEventBus } from '../../core/EditorEventBus';
import { EditorState } from '../../core/EditorState';
import { PropertyManager } from '../PropertyManager';
import type { ShapeDefinition } from '@/types/shapes';

const rectangle: ShapeDefinition = {
  id: 'panel', name: 'Panel', enabled: true, category: 'basic',
  dimensions: { type: 'fixed', width: 160, height: 100 },
  physics: { type: 'rectangle' }, rendering: { type: 'primitive' },
  screwPlacement: { strategy: 'corners', cornerMargin: 20 },
  visual: { supportsHoles: true },
  behavior: { allowSingleScrew: true, singleScrewDynamic: true, rotationalInertiaMultiplier: 3 },
};

describe('Editor workflows', () => {
  it('keeps a drawing unsaved and stops even a paused simulation on New', async () => {
    const bus = EditorEventBus.getInstance();
    const state = new EditorState();
    await state.initialize();
    try {
      bus.emit({ type: 'editor:file:load:completed', payload: { shapeDefinition: rectangle, created: true, filename: 'Panel' } });
      expect(state.isDirty()).toBe(true);
      expect(state.getState().filename).toBeNull();
      bus.emit({ type: 'editor:physics:start:requested', payload: { shapeId: state.getCurrentShapeId()! } });
      bus.emit({ type: 'editor:physics:pause:requested', payload: {} });
      expect(state.isSimulating()).toBe(true);
      expect(state.isSimulationPaused()).toBe(true);
      await state.clearCurrentShape();
      expect(state.isSimulating()).toBe(false);
      expect(state.isSimulationPaused()).toBe(false);
      expect(state.getCurrentShape()).toBeNull();
    } finally {
      state.destroy();
    }
  });

  it('restores complete property groups after a strategy change', async () => {
    const bus = EditorEventBus.getInstance();
    const state = new EditorState();
    const properties = new PropertyManager();
    await state.initialize();
    await properties.initialize();
    try {
      await state.setCurrentShape(rectangle);
      bus.emit({ type: 'editor:property:changed', payload: {
        path: 'screwPlacement', value: { strategy: 'custom', customPositions: [] },
      } });
      expect(state.getCurrentShape()?.screwPlacement.strategy).toBe('custom');
      bus.emit({ type: 'editor:property:reset:requested', payload: {} });
      await new Promise(resolve => setTimeout(resolve, 0));
      expect(state.getCurrentShape()).toEqual(rectangle);
    } finally {
      properties.destroy();
      state.destroy();
    }
  });
});
