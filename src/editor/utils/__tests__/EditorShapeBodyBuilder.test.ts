import { describe, it, expect } from 'vitest';
import { buildEditorShapeBody } from '../EditorShapeBodyBuilder';
import { ShapeDefinition } from '@/types/shapes';
import { Vector2 } from '@/types/game';

const CENTER: Vector2 = { x: 400, y: 300 };

/** Minimal valid ShapeDefinition; only `physics.type` and `id` drive the dispatch. */
function makeDefinition(overrides: { physicsType: ShapeDefinition['physics']['type']; id?: string }): ShapeDefinition {
  return {
    id: overrides.id ?? 'shape-1',
    name: 'test',
    category: 'basic',
    enabled: true,
    dimensions: { type: 'fixed' },
    physics: { type: overrides.physicsType },
    rendering: { type: 'primitive' },
    screwPlacement: { strategy: 'corners' },
    visual: {},
    behavior: {},
  };
}

/** Bounding box of a vertex list (order-independent). */
function bbox(verts: { x: number; y: number }[]) {
  const xs = verts.map(v => v.x);
  const ys = verts.map(v => v.y);
  return {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minY: Math.min(...ys),
    maxY: Math.max(...ys),
  };
}

describe('buildEditorShapeBody', () => {
  describe('circle branch', () => {
    it('builds a circle body with the supplied radius', () => {
      const result = buildEditorShapeBody(
        makeDefinition({ physicsType: 'circle' }),
        { radius: 25 },
        CENTER,
      );
      expect(result.shapeType).toBe('circle');
      expect(result.shapeDimensions).toEqual({ radius: 25 });
      expect(result.body.position.x).toBeCloseTo(CENTER.x, 10);
      expect(result.body.position.y).toBeCloseTo(CENTER.y, 10);
    });

    it('defaults the radius to 50 when none is supplied', () => {
      const result = buildEditorShapeBody(makeDefinition({ physicsType: 'circle' }), {}, CENTER);
      expect(result.shapeDimensions.radius).toBe(50);
    });

    it('coerces a zero radius to the 50 default (|| semantics)', () => {
      const result = buildEditorShapeBody(
        makeDefinition({ physicsType: 'circle' }),
        { radius: 0 },
        CENTER,
      );
      expect(result.shapeDimensions.radius).toBe(50);
    });
  });

  describe('polygon branch', () => {
    it('builds a polygon body when both radius and sides are present', () => {
      const result = buildEditorShapeBody(
        makeDefinition({ physicsType: 'polygon' }),
        { radius: 30, sides: 6 },
        CENTER,
      );
      expect(result.shapeType).toBe('polygon');
      expect(result.shapeDimensions).toEqual({ radius: 30, sides: 6 });
      expect(result.body.position.x).toBeCloseTo(CENTER.x, 10);
      expect(result.body.position.y).toBeCloseTo(CENTER.y, 10);
    });

    it('falls back to a rectangle when sides is missing', () => {
      const result = buildEditorShapeBody(
        makeDefinition({ physicsType: 'polygon' }),
        { radius: 30 },
        CENTER,
      );
      expect(result.shapeType).toBe('rectangle');
    });
  });

  describe('fromVertices (path) branch', () => {
    const SQUARE_PATH = 'L 0 0 L 40 0 L 40 40 L 0 40';

    it('reports shapeType "star" and recenters vertices at the origin', () => {
      const result = buildEditorShapeBody(
        makeDefinition({ physicsType: 'fromVertices' }),
        { path: SQUARE_PATH },
        CENTER,
      );
      expect(result.shapeType).toBe('star');
      const verts = result.shapeDimensions.vertices!;
      expect(verts).toHaveLength(4);
      const box = bbox(verts);
      // Centered at origin: symmetric about 0 on both axes, spanning the 40x40 path.
      expect((box.minX + box.maxX) / 2).toBeCloseTo(0, 6);
      expect((box.minY + box.maxY) / 2).toBeCloseTo(0, 6);
      expect(box.maxX - box.minX).toBeCloseTo(40, 6);
      expect(box.maxY - box.minY).toBeCloseTo(40, 6);
      expect(result.body.position.x).toBeCloseTo(CENTER.x, 10);
      expect(result.body.position.y).toBeCloseTo(CENTER.y, 10);
    });

    it('scales the vertices about their centroid before centering', () => {
      const result = buildEditorShapeBody(
        makeDefinition({ physicsType: 'fromVertices' }),
        { path: SQUARE_PATH, scale: 2 },
        CENTER,
      );
      const verts = result.shapeDimensions.vertices!;
      const box = bbox(verts);
      // scale 2 doubles the 40x40 path to an 80x80 footprint, still origin-centered.
      expect(box.maxX - box.minX).toBeCloseTo(80, 6);
      expect(box.maxY - box.minY).toBeCloseTo(80, 6);
      expect((box.minX + box.maxX) / 2).toBeCloseTo(0, 6);
    });

    it('falls back to a rectangle when no path is supplied', () => {
      const result = buildEditorShapeBody(
        makeDefinition({ physicsType: 'fromVertices' }),
        {},
        CENTER,
      );
      expect(result.shapeType).toBe('rectangle');
    });
  });

  describe('composite (capsule) branch', () => {
    it('builds a capsule composite body when the id includes "capsule"', () => {
      const result = buildEditorShapeBody(
        makeDefinition({ physicsType: 'composite', id: 'capsule-1' }),
        { width: 120, height: 40 },
        CENTER,
      );
      expect(result.shapeType).toBe('capsule');
      expect(result.shapeDimensions).toEqual({ width: 120, height: 40 });
      // Composite body: parent + rectangle + two end-cap circles.
      expect(result.body.parts.length).toBe(4);
      expect(result.body.position.x).toBeCloseTo(CENTER.x, 10);
      expect(result.body.position.y).toBeCloseTo(CENTER.y, 10);
    });

    it('defaults to 120x40 when dimensions are missing', () => {
      const result = buildEditorShapeBody(
        makeDefinition({ physicsType: 'composite', id: 'capsule-1' }),
        {},
        CENTER,
      );
      expect(result.shapeDimensions).toEqual({ width: 120, height: 40 });
    });

    it('falls back to a rectangle when the id does not include "capsule"', () => {
      const result = buildEditorShapeBody(
        makeDefinition({ physicsType: 'composite', id: 'box-1' }),
        { width: 120, height: 40 },
        CENTER,
      );
      expect(result.shapeType).toBe('rectangle');
    });
  });

  describe('rectangle (default) branch', () => {
    it('builds a rectangle body with the supplied width and height', () => {
      const result = buildEditorShapeBody(
        makeDefinition({ physicsType: 'rectangle' }),
        { width: 80, height: 60 },
        CENTER,
      );
      expect(result.shapeType).toBe('rectangle');
      expect(result.shapeDimensions).toEqual({ width: 80, height: 60 });
      expect(result.body.position.x).toBeCloseTo(CENTER.x, 10);
      expect(result.body.position.y).toBeCloseTo(CENTER.y, 10);
    });

    it('defaults to 100x100 when dimensions are missing', () => {
      const result = buildEditorShapeBody(makeDefinition({ physicsType: 'rectangle' }), {}, CENTER);
      expect(result.shapeDimensions).toEqual({ width: 100, height: 100 });
    });
  });
});
