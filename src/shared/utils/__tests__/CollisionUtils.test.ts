import { describe, it, expect, vi } from 'vitest';

// CollisionUtils imports the Shape entity, which transitively pulls in the
// canvas-backed GeometryRenderer. The pure geometry helpers under test do not
// use Shape at runtime (it is a type-only dependency in their signatures), so
// stub it out to keep the module loadable in a node environment.
vi.mock('@/game/entities/Shape', () => ({
  Shape: class Shape {},
}));

import {
  isPointInPolygon,
  distanceFromPointToLineSegment,
  isCircleIntersectingLineSegment,
  getDistanceToNearestEdge,
} from '@/shared/utils/CollisionUtils';

const v = (x: number, y: number) => ({ x, y });

/**
 * Characterization tests for the pure, deterministic geometry helpers in
 * CollisionUtils. Inputs and expected outputs are exact (verified by hand).
 */
describe('CollisionUtils — pure geometry', () => {
  // Unit square with corners (0,0),(10,0),(10,10),(0,10).
  const square = [v(0, 0), v(10, 0), v(10, 10), v(0, 10)];

  describe('isPointInPolygon', () => {
    it('returns true for a point strictly inside a convex polygon', () => {
      expect(isPointInPolygon(v(5, 5), square)).toBe(true);
    });

    it('returns false for a point outside', () => {
      expect(isPointInPolygon(v(20, 5), square)).toBe(false);
    });

    it('handles concave polygons (point in the notch is outside, point in the body is inside)', () => {
      // Square with a V-notch cut into the right side, vertex at (5,5).
      const concave = [v(0, 0), v(10, 0), v(5, 5), v(10, 10), v(0, 10)];

      expect(isPointInPolygon(v(3, 5), concave)).toBe(true); // left body -> inside
      expect(isPointInPolygon(v(7, 4), concave)).toBe(false); // right of notch -> outside
    });
  });

  describe('distanceFromPointToLineSegment', () => {
    it('returns the perpendicular distance when the projection lands on the segment', () => {
      // Horizontal segment (0,0)-(10,0); point (5,3) -> distance 3.
      expect(distanceFromPointToLineSegment(v(5, 3), v(0, 0), v(10, 0))).toBeCloseTo(3, 5);
    });

    it('returns the distance to the nearest endpoint when the projection falls outside', () => {
      // Point (12,1); nearest endpoint is (10,0); distance sqrt(5).
      expect(distanceFromPointToLineSegment(v(12, 1), v(0, 0), v(10, 0))).toBeCloseTo(Math.sqrt(5), 5);
    });

    it('degrades to point-to-point distance when the segment is degenerate (a single point)', () => {
      expect(distanceFromPointToLineSegment(v(3, 4), v(0, 0), v(0, 0))).toBeCloseTo(5, 5);
    });
  });

  describe('isCircleIntersectingLineSegment', () => {
    it('detects overlap when the circle reaches the segment', () => {
      // Circle center (5,2), radius 3; segment on y=0 -> perpendicular distance 2 <= 3.
      expect(isCircleIntersectingLineSegment(v(5, 2), 3, v(0, 0), v(10, 0))).toBe(true);
    });

    it('returns false when the circle is too far from the segment', () => {
      expect(isCircleIntersectingLineSegment(v(5, 10), 3, v(0, 0), v(10, 0))).toBe(false);
    });

    it('treats tangency as intersection (distance === radius)', () => {
      expect(isCircleIntersectingLineSegment(v(5, 3), 3, v(0, 0), v(10, 0))).toBe(true);
    });
  });

  describe('getDistanceToNearestEdge', () => {
    it('returns the distance to the closest edge at the polygon center', () => {
      // Square 0..10; center (5,5) is 5 from every edge.
      expect(getDistanceToNearestEdge(v(5, 5), square)).toBeCloseTo(5, 5);
    });

    it('shrinks as the point moves toward an edge', () => {
      // Point (5,8) is 2 from the top edge (y=10).
      expect(getDistanceToNearestEdge(v(5, 8), square)).toBeCloseTo(2, 5);
    });
  });
});
