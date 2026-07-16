import { describe, it, expect } from 'vitest';
import {
  circlePerimeterPoints,
  rectanglePerimeterPoints,
  polygonPerimeterPoints,
  capsulePerimeterPoints,
  vertexPathPerimeterPoints,
} from '../PerimeterPoints';
import { Vector2 } from '@/types/game';

const pt = (x: number, y: number) => ({ x, y });

/** Compare two point arrays coordinate-wise with tolerance (trig values are inexact). */
function expectPoints(actual: Vector2[], expected: Vector2[]) {
  expect(actual).toHaveLength(expected.length);
  for (let i = 0; i < expected.length; i++) {
    expect(actual[i].x).toBeCloseTo(expected[i].x, 7);
    expect(actual[i].y).toBeCloseTo(expected[i].y, 7);
  }
}

describe('PerimeterPoints', () => {
  describe('circlePerimeterPoints', () => {
    it('places points at the cardinal angles for count 4', () => {
      expectPoints(circlePerimeterPoints(pt(0, 0), 10, 4), [
        pt(10, 0),
        pt(0, 10),
        pt(-10, 0),
        pt(0, -10),
      ]);
    });

    it('returns an empty array for count 0', () => {
      expect(circlePerimeterPoints(pt(0, 0), 10, 0)).toEqual([]);
    });

    it('offsets by the supplied center', () => {
      expectPoints(circlePerimeterPoints(pt(100, 50), 5, 4), [
        pt(105, 50),
        pt(100, 55),
        pt(95, 50),
        pt(100, 45),
      ]);
    });
  });

  describe('rectanglePerimeterPoints', () => {
    it('lands on the four corners for a 10x10 at count 4', () => {
      // perimeter 40; t = 0,10,20,30 -> top-left, top-right, bottom-right, bottom-left.
      expectPoints(rectanglePerimeterPoints(pt(0, 0), 10, 10, 4), [
        pt(-5, -5),
        pt(5, -5),
        pt(5, 5),
        pt(-5, 5),
      ]);
    });

    it('walks the top edge first for count 2 on a wide rectangle', () => {
      // 40x10: perimeter 100; t = 0,50. t=0 -> top-left (-20,-5). t=50: 50< w(40)? no; <w+h(50)? no (==);
      //        falls to 2w+h(90) branch -> bottom edge.
      const pts = rectanglePerimeterPoints(pt(0, 0), 40, 10, 2);
      expect(pts).toHaveLength(2);
      expectPoints([pts[0]], [pt(-20, -5)]);
    });
  });

  describe('polygonPerimeterPoints', () => {
    it('returns the rotated vertices when count equals sides', () => {
      // square (sides 4) at radius 10, rotation 0: vertices at pi/4 + k*pi/2.
      const pts = polygonPerimeterPoints(pt(0, 0), 10, 4, 0, 4);
      const r = Math.SQRT1_2 * 10; // cos(pi/4)*10
      expectPoints(pts, [pt(r, r), pt(-r, r), pt(-r, -r), pt(r, -r)]);
    });

    it('interpolates edge midpoints when count is double the sides', () => {
      // count 8 on a 4-side square: every second point is an edge midpoint.
      const pts = polygonPerimeterPoints(pt(0, 0), 10, 4, 0, 8);
      expect(pts).toHaveLength(8);
      const r = Math.SQRT1_2 * 10;
      // i=1 sits halfway along edge v0->v1.
      expectPoints([pts[1]], [pt(0, r)]);
    });
  });

  describe('capsulePerimeterPoints', () => {
    it('starts at the top-straight-edge origin for count 1', () => {
      // width 20, height 10 -> radius 5, straight 10; t=0 -> (-5,-5).
      expectPoints(capsulePerimeterPoints(pt(0, 0), 20, 10, 1), [pt(-5, -5)]);
    });

    it('returns exactly `count` points', () => {
      expect(capsulePerimeterPoints(pt(0, 0), 20, 10, 12)).toHaveLength(12);
    });
  });

  describe('vertexPathPerimeterPoints', () => {
    it('returns [] for missing or empty vertices', () => {
      expect(vertexPathPerimeterPoints(undefined, 4)).toEqual([]);
      expect(vertexPathPerimeterPoints([], 4)).toEqual([]);
    });

    it('walks a unit square, hitting each corner for count 4', () => {
      // perimeter 40; distances 0,10,20,30 -> corners in order.
      const square = [pt(0, 0), pt(10, 0), pt(10, 10), pt(0, 10)];
      expectPoints(vertexPathPerimeterPoints(square, 4), square);
    });

    it('returns exactly `count` points for a non-square polygon', () => {
      const tri = [pt(0, 0), pt(10, 0), pt(0, 10)];
      expect(vertexPathPerimeterPoints(tri, 9)).toHaveLength(9);
    });
  });
});
