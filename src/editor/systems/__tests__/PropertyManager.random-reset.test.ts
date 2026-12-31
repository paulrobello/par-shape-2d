import { describe, expect, it } from 'vitest';
import { EditorEventBus } from '../../core/EditorEventBus';
import { PropertyManager } from '../PropertyManager';
import type { ShapeDefinition } from '@/types/shapes';

const circle: ShapeDefinition = {
  id: 'loaded-circle',
  name: 'Loaded Circle',
  category: 'basic',
  enabled: true,
  dimensions: { type: 'fixed', radius: 42 },
  physics: { type: 'circle' },
  rendering: { type: 'primitive' },
  screwPlacement: { strategy: 'corners', cornerMargin: 30, minSeparation: 48 },
  visual: { supportsHoles: true },
  behavior: { allowSingleScrew: true, singleScrewDynamic: true, rotationalInertiaMultiplier: 3 },
};

describe('PropertyManager random and reset actions', () => {
  it('rejects shapes that omit required inspector fields', () => {
    const manager = new PropertyManager();
    const incomplete = { ...circle, name: undefined } as unknown as ShapeDefinition;

    expect(manager.validateShape(incomplete).isValid).toBe(false);
    expect(manager.validateShape(incomplete).errors).toContain('name: This field is required');
    manager.destroy();
  });

  it('randomizes scalar circle dimensions without writing nested min/max paths', async () => {
    const bus = EditorEventBus.getInstance();
    const manager = new PropertyManager();
    const changedPaths: string[] = [];
    const subscription = bus.subscribe('editor:property:changed', event => {
      if ('path' in event.payload) changedPaths.push(event.payload.path);
    });
    await manager.initialize();

    bus.emit({ type: 'editor:shape:created', timestamp: Date.now(), payload: { shapeDefinition: circle, shapeId: circle.id } });
    bus.emit({ type: 'editor:property:random:requested', timestamp: Date.now(), payload: {} });
    await new Promise(resolve => setTimeout(resolve, 0));

    expect(changedPaths).toContain('dimensions.radius');
    expect(changedPaths.some(path => path.startsWith('dimensions.radius.'))).toBe(false);
    manager.destroy();
    bus.unsubscribe(subscription);
  });

  it('resets the loaded shape values and identity instead of rectangle defaults', async () => {
    const bus = EditorEventBus.getInstance();
    const manager = new PropertyManager();
    const values = new Map<string, unknown>();
    const subscription = bus.subscribe('editor:property:changed', event => {
      if ('path' in event.payload && 'value' in event.payload) values.set(event.payload.path, event.payload.value);
    });
    await manager.initialize();

    bus.emit({ type: 'editor:shape:created', timestamp: Date.now(), payload: { shapeDefinition: circle, shapeId: circle.id } });
    bus.emit({ type: 'editor:property:changed', timestamp: Date.now(), payload: { path: 'dimensions.radius', value: 125 } });
    bus.emit({ type: 'editor:property:changed', timestamp: Date.now(), payload: { path: 'id', value: 'changed-id' } });
    values.clear();
    bus.emit({ type: 'editor:property:reset:requested', timestamp: Date.now(), payload: {} });
    await new Promise(resolve => setTimeout(resolve, 0));

    expect(values.get('id')).toBe('loaded-circle');
    expect(values.get('dimensions')).toEqual(circle.dimensions);
    expect(values.get('physics')).toEqual(circle.physics);
    expect(values.get('category')).toBe('basic');
    manager.destroy();
    bus.unsubscribe(subscription);
  });
});
