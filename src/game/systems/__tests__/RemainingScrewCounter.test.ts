import { describe, it, expect } from 'vitest';
import { computeRemainingScrewCounts } from '../screw/RemainingScrewCounter';
import { Screw } from '@/game/entities/Screw';
import { Shape } from '@/game/entities/Shape';
import { Container, HoldingHole } from '@/types/game';

// Characterization tests for computeRemainingScrewCounts, the pure counting
// logic extracted from ScrewEventHandler.handleRemainingScrewCountsRequested
// (QA-003). These pin the callback(visibleScrewsByColor, screwsByColor,
// visibleColors) output plus the debug aggregates so the extraction can be
// verified behavior-preserving in isolation.

function screw(id: string, color: string, shapeId: string, mut?: (s: Screw) => void): Screw {
  const s = new Screw(id, shapeId, { x: 0, y: 0 }, color as never);
  mut?.(s);
  return s;
}

function shape(id: string, layerId: string): Shape {
  return { id, layerId } as unknown as Shape;
}

function container(id: string, color: string, holes: (string | null)[]): Container {
  return { id, color, holes } as unknown as Container;
}

function holdingHole(id: string, screwId: string | null): HoldingHole {
  return { id, screwId } as unknown as HoldingHole;
}

describe('computeRemainingScrewCounts', () => {
  describe('empty state', () => {
    it('returns empty maps and sets when there is nothing to count', () => {
      const result = computeRemainingScrewCounts({
        screws: new Map(),
        allShapes: [],
        containers: [],
        holdingHoles: [],
        visibleLayers: new Set(),
      });

      expect(result.screwsByColor.size).toBe(0);
      expect(result.visibleScrewsByColor.size).toBe(0);
      expect(result.visibleColors.size).toBe(0);
      expect(result.totalCountedScrews).toBe(0);
      expect(result.holdingHoleScrews.size).toBe(0);
    });
  });

  describe('screws on shapes', () => {
    it('counts an uncollected shape screw into screwsByColor', () => {
      const screws = new Map([['s1', screw('s1', 'red', 'shape-1')]]);
      const result = computeRemainingScrewCounts({
        screws,
        allShapes: [shape('shape-1', 'layer-1')],
        containers: [],
        holdingHoles: [],
        visibleLayers: new Set(),
      });

      expect(result.screwsByColor.get('red')).toBe(1);
      expect(result.totalCountedScrews).toBe(1);
    });

    it('does NOT count a screw whose layer is not visible toward visible maps', () => {
      const screws = new Map([['s1', screw('s1', 'red', 'shape-1')]]);
      const result = computeRemainingScrewCounts({
        screws,
        allShapes: [shape('shape-1', 'layer-1')],
        containers: [],
        holdingHoles: [],
        visibleLayers: new Set(['layer-other']),
      });

      // Still needs container space overall, just not "visible".
      expect(result.screwsByColor.get('red')).toBe(1);
      expect(result.visibleScrewsByColor.has('red')).toBe(false);
      expect(result.visibleColors.has('red')).toBe(false);
    });

    it('counts a screw on a visible layer into visibleScrewsByColor and visibleColors', () => {
      const screws = new Map([['s1', screw('s1', 'red', 'shape-1')]]);
      const result = computeRemainingScrewCounts({
        screws,
        allShapes: [shape('shape-1', 'layer-1')],
        containers: [],
        holdingHoles: [],
        visibleLayers: new Set(['layer-1']),
      });

      expect(result.screwsByColor.get('red')).toBe(1);
      expect(result.visibleScrewsByColor.get('red')).toBe(1);
      expect(result.visibleColors.has('red')).toBe(true);
    });

    it('excludes collected screws', () => {
      const screws = new Map([
        ['s1', screw('s1', 'red', 'shape-1', s => { s.isCollected = true; })],
        ['s2', screw('s2', 'red', 'shape-1')],
      ]);
      const result = computeRemainingScrewCounts({
        screws,
        allShapes: [shape('shape-1', 'layer-1')],
        containers: [],
        holdingHoles: [],
        visibleLayers: new Set(['layer-1']),
      });

      expect(result.screwsByColor.get('red')).toBe(1);
      expect(result.totalCountedScrews).toBe(1);
    });

    it('excludes screws whose ownerType is not "shape"', () => {
      const screws = new Map([
        ['s1', screw('s1', 'red', 'shape-1', s => { s.ownerType = 'container'; })],
        ['s2', screw('s2', 'red', 'shape-1', s => { s.ownerType = 'holding_hole'; })],
      ]);
      const result = computeRemainingScrewCounts({
        screws,
        allShapes: [shape('shape-1', 'layer-1')],
        containers: [],
        holdingHoles: [],
        visibleLayers: new Set(['layer-1']),
      });

      expect(result.screwsByColor.size).toBe(0);
      expect(result.totalCountedScrews).toBe(0);
    });

    it('accumulates multiple colors separately', () => {
      const screws = new Map([
        ['r1', screw('r1', 'red', 'shape-1')],
        ['r2', screw('r2', 'red', 'shape-1')],
        ['b1', screw('b1', 'blue', 'shape-1')],
      ]);
      const result = computeRemainingScrewCounts({
        screws,
        allShapes: [shape('shape-1', 'layer-1')],
        containers: [],
        holdingHoles: [],
        visibleLayers: new Set(['layer-1']),
      });

      expect(result.screwsByColor.get('red')).toBe(2);
      expect(result.screwsByColor.get('blue')).toBe(1);
      expect(result.totalCountedScrews).toBe(3);
      expect(Array.from(result.visibleColors).sort()).toEqual(['blue', 'red']);
    });

    it('records per-color detail with the isInVisibleLayer flag', () => {
      const screws = new Map([
        ['s1', screw('s1', 'red', 'shape-vis')],
        ['s2', screw('s2', 'red', 'shape-hidden')],
      ]);
      const result = computeRemainingScrewCounts({
        screws,
        allShapes: [shape('shape-vis', 'layer-1'), shape('shape-hidden', 'layer-2')],
        containers: [],
        holdingHoles: [],
        visibleLayers: new Set(['layer-1']),
      });

      const details = result.screwDetailsByColor.get('red')!;
      expect(details).toHaveLength(2);
      expect(details.find(d => d.id === 's1')!.isInVisibleLayer).toBe(true);
      expect(details.find(d => d.id === 's2')!.isInVisibleLayer).toBe(false);
    });
  });

  describe('holding holes', () => {
    it('counts a holding-hole screw toward screwsByColor and visible maps', () => {
      const screws = new Map([
        ['h1', screw('h1', 'green', 'shape-x', s => { s.ownerType = 'holding_hole'; })],
      ]);
      const result = computeRemainingScrewCounts({
        screws,
        allShapes: [],
        containers: [],
        holdingHoles: [holdingHole('hole-1', 'h1')],
        visibleLayers: new Set(),
      });

      expect(result.screwsByColor.get('green')).toBe(1);
      expect(result.visibleScrewsByColor.get('green')).toBe(1);
      expect(result.visibleColors.has('green')).toBe(true);
      expect(result.holdingHoleScrews.get('green')).toBe(1);
    });

    it('excludes a holding-hole screw already sitting in a same-color container', () => {
      // h1 is in a holding hole AND its id appears in a same-color container's holes.
      const screws = new Map([
        ['h1', screw('h1', 'green', 'shape-x', s => { s.ownerType = 'holding_hole'; })],
      ]);
      const result = computeRemainingScrewCounts({
        screws,
        allShapes: [],
        containers: [container('c1', 'green', ['h1', null])],
        holdingHoles: [holdingHole('hole-1', 'h1')],
        visibleLayers: new Set(),
      });

      expect(result.screwsByColor.has('green')).toBe(false);
      expect(result.holdingHoleScrews.has('green')).toBe(false);
      expect(result.screwsInContainersByColor.get('green')!.has('h1')).toBe(true);
    });

    it('ignores a holding hole with no screw', () => {
      const result = computeRemainingScrewCounts({
        screws: new Map(),
        allShapes: [],
        containers: [],
        holdingHoles: [holdingHole('empty', null)],
        visibleLayers: new Set(),
      });

      expect(result.holdingHoleScrews.size).toBe(0);
      expect(result.screwsByColor.size).toBe(0);
    });
  });

  describe('combined shape + holding-hole counting', () => {
    it('sums a shape screw and a holding-hole screw of the same color', () => {
      const screws = new Map([
        ['s1', screw('s1', 'red', 'shape-1')],
        ['h1', screw('h1', 'red', 'shape-1', s => { s.ownerType = 'holding_hole'; })],
      ]);
      const result = computeRemainingScrewCounts({
        screws,
        allShapes: [shape('shape-1', 'layer-1')],
        containers: [],
        holdingHoles: [holdingHole('hole-1', 'h1')],
        visibleLayers: new Set(['layer-1']),
      });

      expect(result.screwsByColor.get('red')).toBe(2);
      expect(result.visibleScrewsByColor.get('red')).toBe(2);
      expect(result.totalCountedScrews).toBe(1);
      expect(result.holdingHoleScrews.get('red')).toBe(1);
    });

    it('records container occupancy set sizes by color', () => {
      const result = computeRemainingScrewCounts({
        screws: new Map(),
        allShapes: [],
        containers: [
          container('c-red', 'red', ['a', 'b']),
          container('c-blue', 'blue', [null]),
        ],
        holdingHoles: [],
        visibleLayers: new Set(),
      });

      expect(result.screwsInContainersByColor.get('red')!.size).toBe(2);
      expect(result.screwsInContainersByColor.has('blue')).toBe(true);
      expect(result.screwsInContainersByColor.get('blue')!.size).toBe(0);
    });
  });
});
