import { describe, it, expect } from 'vitest';
import { describeShapePath, toRelativeVertices, ShapePathInput } from '../ShapePathDescriptor';

const pt = (x: number, y: number) => ({ x, y });

/** Minimal shape input; position defaults to origin so relative math is obvious. */
function shape(over: Partial<ShapePathInput>): ShapePathInput {
  return { type: 'unknown', position: pt(0, 0), ...over };
}

describe('describeShapePath', () => {
  describe('circle', () => {
    it('describes a circle when a radius is present', () => {
      expect(describeShapePath(shape({ type: 'circle', radius: 25 }))).toEqual({
        kind: 'circle',
        radius: 25,
      });
    });

    it('is empty without a radius', () => {
      expect(describeShapePath(shape({ type: 'circle' }))).toEqual({ kind: 'empty' });
    });

    it('is empty when radius is 0 (falsy)', () => {
      expect(describeShapePath(shape({ type: 'circle', radius: 0 }))).toEqual({ kind: 'empty' });
    });
  });

  describe('rectangle / square', () => {
    it('describes a rectangle with width and height', () => {
      expect(describeShapePath(shape({ type: 'rectangle', width: 40, height: 20 }))).toEqual({
        kind: 'rectangle',
        width: 40,
        height: 20,
      });
    });

    it('treats square identically to rectangle', () => {
      expect(describeShapePath(shape({ type: 'square', width: 30, height: 30 }))).toEqual({
        kind: 'rectangle',
        width: 30,
        height: 30,
      });
    });

    it('is empty without width or height', () => {
      expect(describeShapePath(shape({ type: 'rectangle', width: 40 }))).toEqual({ kind: 'empty' });
      expect(describeShapePath(shape({ type: 'square' }))).toEqual({ kind: 'empty' });
    });
  });

  describe('polygon family', () => {
    const polygonTypes = ['polygon', 'triangle', 'pentagon', 'hexagon', 'heptagon', 'octagon'];

    it.each(polygonTypes)('describes a rounded polygon at cornerRadius 12 for type %s', type => {
      const result = describeShapePath(
        shape({ type, position: pt(0, 0), vertices: [pt(1, 1), pt(2, 2), pt(3, 1)] })
      );
      expect(result).toEqual({
        kind: 'roundedPolygon',
        vertices: [pt(1, 1), pt(2, 2), pt(3, 1)],
        cornerRadius: 12,
      });
    });

    it('is empty for a polygon type without vertices', () => {
      expect(describeShapePath(shape({ type: 'hexagon' }))).toEqual({ kind: 'empty' });
      expect(describeShapePath(shape({ type: 'triangle', vertices: [] }))).toEqual({ kind: 'empty' });
    });
  });

  describe('capsule', () => {
    it('describes a capsule with width and height', () => {
      expect(describeShapePath(shape({ type: 'capsule', width: 60, height: 20 }))).toEqual({
        kind: 'capsule',
        width: 60,
        height: 20,
      });
    });

    it('is empty without width or height', () => {
      expect(describeShapePath(shape({ type: 'capsule', width: 60 }))).toEqual({ kind: 'empty' });
    });
  });

  describe('default / custom shapes', () => {
    it('describes a rounded polygon at cornerRadius 8 for ≥3 vertices', () => {
      const result = describeShapePath(
        shape({ type: 'arrow', position: pt(0, 0), vertices: [pt(0, 0), pt(10, 5), pt(0, 10), pt(3, 5)] })
      );
      expect(result).toEqual({
        kind: 'roundedPolygon',
        vertices: [pt(0, 0), pt(10, 5), pt(0, 10), pt(3, 5)],
        cornerRadius: 8,
      });
    });

    it('uses cornerRadius 8 for custom shapes vs 12 for the polygon family', () => {
      const custom = describeShapePath(
        shape({ type: 'arrow', vertices: [pt(0, 0), pt(1, 1), pt(2, 0)] })
      );
      const polygon = describeShapePath(
        shape({ type: 'triangle', vertices: [pt(0, 0), pt(1, 1), pt(2, 0)] })
      );
      expect(custom).toMatchObject({ cornerRadius: 8 });
      expect(polygon).toMatchObject({ cornerRadius: 12 });
    });

    it('describes a raw vertex path for <3 vertices', () => {
      expect(describeShapePath(shape({ type: 'arrow', vertices: [pt(1, 1), pt(2, 2)] }))).toEqual({
        kind: 'vertexPath',
        vertices: [pt(1, 1), pt(2, 2)],
      });
    });

    it('describes a single-vertex vertex path', () => {
      expect(describeShapePath(shape({ type: 'weird', vertices: [pt(5, 5)] }))).toEqual({
        kind: 'vertexPath',
        vertices: [pt(5, 5)],
      });
    });

    it('is empty for an unknown type with no vertices', () => {
      expect(describeShapePath(shape({ type: 'mystery' }))).toEqual({ kind: 'empty' });
      expect(describeShapePath(shape({ type: 'mystery', vertices: [] }))).toEqual({ kind: 'empty' });
    });
  });

  describe('origin-relative vertex math', () => {
    it('subtracts shape position from world vertices', () => {
      const result = describeShapePath(
        shape({
          type: 'pentagon',
          position: pt(100, 200),
          vertices: [pt(100, 200), pt(110, 200), pt(105, 210)],
        })
      );
      expect(result).toEqual({
        kind: 'roundedPolygon',
        vertices: [pt(0, 0), pt(10, 0), pt(5, 10)],
        cornerRadius: 12,
      });
    });

    it('toRelativeVertices mirrors the same offset', () => {
      expect(
        toRelativeVertices(shape({ position: pt(50, -50), vertices: [pt(50, -50), pt(60, -40)] }))
      ).toEqual([pt(0, 0), pt(10, 10)]);
    });

    it('toRelativeVertices treats missing vertices as empty', () => {
      expect(toRelativeVertices(shape({ position: pt(1, 1) }))).toEqual([]);
    });
  });
});
