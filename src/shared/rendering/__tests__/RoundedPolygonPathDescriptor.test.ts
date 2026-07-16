import { describe, it, expect } from 'vitest';
import { describeRoundedPolygonPath, RoundedPolyOp } from '../RoundedPolygonPathDescriptor';

const pt = (x: number, y: number) => ({ x, y });

const moveTo = (x: number, y: number): RoundedPolyOp => ({ op: 'moveTo', x, y });
const lineTo = (x: number, y: number): RoundedPolyOp => ({ op: 'lineTo', x, y });
const quad = (cpx: number, cpy: number, x: number, y: number): RoundedPolyOp => ({
  op: 'quadraticCurveTo',
  cpx,
  cpy,
  x,
  y,
});
const close = (): RoundedPolyOp => ({ op: 'closePath' });

describe('describeRoundedPolygonPath', () => {
  describe('short input (passthrough)', () => {
    it('returns no ops for fewer than 2 points', () => {
      expect(describeRoundedPolygonPath([], 10, true)).toEqual([]);
      expect(describeRoundedPolygonPath([pt(1, 1)], 10, true)).toEqual([]);
    });

    it('draws a plain line for exactly 2 points, closed', () => {
      expect(describeRoundedPolygonPath([pt(0, 0), pt(10, 0)], 10, true)).toEqual([
        moveTo(0, 0),
        lineTo(10, 0),
        close(),
      ]);
    });

    it('draws a plain line for exactly 2 points, open (no closePath)', () => {
      expect(describeRoundedPolygonPath([pt(0, 0), pt(10, 0)], 10, false)).toEqual([
        moveTo(0, 0),
        lineTo(10, 0),
      ]);
    });
  });

  describe('closed polygon with rounding', () => {
    // Unit square; all edges length 10. At cornerRadius 3 the safeRadius is
    // min(3, 5, 5) = 3, so each corner is inset exactly 3px along its edges.
    const square = [pt(0, 0), pt(10, 0), pt(10, 10), pt(0, 10)];

    it('rounds every corner and closes the path', () => {
      expect(describeRoundedPolygonPath(square, 3, true)).toEqual([
        moveTo(0, 3),
        quad(0, 0, 3, 0),
        lineTo(7, 0),
        quad(10, 0, 10, 3),
        lineTo(10, 7),
        quad(10, 10, 7, 10),
        lineTo(3, 10),
        quad(0, 10, 0, 7),
        close(),
      ]);
    });

    it('starts at the first corner start and curves through each vertex', () => {
      const ops = describeRoundedPolygonPath(square, 3, true);
      expect(ops[0]).toEqual(moveTo(0, 3));
      // One quadraticCurveTo per corner (control point == vertex) + closePath.
      const curves = ops.filter(o => o.op === 'quadraticCurveTo');
      expect(curves).toHaveLength(4);
      expect(ops[ops.length - 1]).toEqual(close());
    });
  });

  describe('radius floor (Math.max(3, cornerRadius))', () => {
    const square = [pt(0, 0), pt(10, 0), pt(10, 10), pt(0, 10)];

    it('treats cornerRadius 0 identically to cornerRadius 3', () => {
      expect(describeRoundedPolygonPath(square, 0, true)).toEqual(describeRoundedPolygonPath(square, 3, true));
    });

    it('treats a negative cornerRadius identically to cornerRadius 3', () => {
      expect(describeRoundedPolygonPath(square, -5, true)).toEqual(describeRoundedPolygonPath(square, 3, true));
    });
  });

  describe('safeRadius clamping (min(radius, len1/2, len2/2))', () => {
    // Same unit square, but cornerRadius 100 exceeds half each edge (5), so the
    // safeRadius clamps to 5 and each corner insets 5px instead of 3px.
    const square = [pt(0, 0), pt(10, 0), pt(10, 10), pt(0, 10)];

    it('clamps the radius to half the adjacent edge length', () => {
      expect(describeRoundedPolygonPath(square, 100, true)).toEqual([
        moveTo(0, 5),
        quad(0, 0, 5, 0),
        lineTo(5, 0),
        quad(10, 0, 10, 5),
        lineTo(10, 5),
        quad(10, 10, 5, 10),
        lineTo(5, 10),
        quad(0, 10, 0, 5),
        close(),
      ]);
    });

    it('clamps per-edge: a short edge limits only its two corners', () => {
      // Rectangle 20 wide, 4 tall. The short vertical edges (len 4) clamp their
      // corners to safeRadius min(3, 2) = 2; the long horizontal edges (len 20)
      // allow the full floored radius 3.
      const rect = [pt(0, 0), pt(20, 0), pt(20, 4), pt(0, 4)];
      const ops = describeRoundedPolygonPath(rect, 3, true);
      // First corner (0,0): edge1 = down (len 4), edge2 = right (len 20).
      // safeRadius = min(3, 2, 10) = 2; cornerStart = (0,0)-(0,-1)*2 = (0,2).
      expect(ops[0]).toEqual(moveTo(0, 2));
    });
  });

  describe('degenerate (zero-length) edges', () => {
    it('falls back to a plain vertex when an adjacent edge has zero length', () => {
      // Duplicate first point creates a zero-length edge at the start.
      const points = [pt(0, 0), pt(0, 0), pt(10, 0)];
      expect(describeRoundedPolygonPath(points, 3, true)).toEqual([
        moveTo(0, 0),
        lineTo(0, 0),
        lineTo(7, 0),
        quad(10, 0, 7, 0),
        close(),
      ]);
    });
  });

  describe('open path', () => {
    it('rounds only interior vertices and never closes', () => {
      // Right-angle polyline: (0,0) -> (10,0) -> (10,10). Only the middle
      // vertex (10,0) is rounded; the endpoints are drawn through directly.
      const points = [pt(0, 0), pt(10, 0), pt(10, 10)];
      expect(describeRoundedPolygonPath(points, 3, false)).toEqual([
        moveTo(0, 0),
        lineTo(7, 0),
        quad(10, 0, 10, 3),
        lineTo(10, 10),
      ]);
    });

    it('does not round a 3-point open path when closed is true (closed rounds all)', () => {
      // Sanity: closing the same 3 points rounds the endpoints too and closes.
      const points = [pt(0, 0), pt(10, 0), pt(10, 10)];
      const ops = describeRoundedPolygonPath(points, 3, true);
      expect(ops[ops.length - 1]).toEqual(close());
      expect(ops.filter(o => o.op === 'quadraticCurveTo')).toHaveLength(3);
    });
  });
});
