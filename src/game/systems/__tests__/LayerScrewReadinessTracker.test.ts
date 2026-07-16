import { describe, it, expect, beforeEach } from 'vitest';
import { LayerScrewReadinessTracker, ScrewReadyData } from '../LayerScrewReadinessTracker';

// Characterization tests for the LayerScrewReadinessTracker, captured BEFORE
// rewiring LayerManager to delegate to it. These pin the bookkeeping behavior
// that was previously inline in LayerManager.handleShapeScrewsReady so the
// extraction (QA-006) can be verified behavior-preserving in isolation.

describe('LayerScrewReadinessTracker', () => {
  let tracker: LayerScrewReadinessTracker;

  beforeEach(() => {
    tracker = new LayerScrewReadinessTracker();
  });

  describe('isLayerComplete', () => {
    it('is false before any expected count or ready shapes are recorded', () => {
      expect(tracker.isLayerComplete('layer-1')).toBe(false);
    });

    it('is false when an expected count is set but not enough shapes are ready', () => {
      tracker.setExpectedShapeCount('layer-1', 2);
      tracker.recordShapeReady('layer-1', 'shape-a', []);

      expect(tracker.isLayerComplete('layer-1')).toBe(false);
    });

    it('is true once the ready-shape count equals the expected count (strict equality)', () => {
      tracker.setExpectedShapeCount('layer-1', 2);
      tracker.recordShapeReady('layer-1', 'shape-a', []);
      tracker.recordShapeReady('layer-1', 'shape-b', []);

      expect(tracker.isLayerComplete('layer-1')).toBe(true);
    });

    it('does not count a layer with expected 0 as complete', () => {
      tracker.setExpectedShapeCount('layer-1', 0);
      tracker.recordShapeReady('layer-1', 'shape-a', []);

      // Original: expectedShapeCount (0) === size (1) -> false.
      expect(tracker.isLayerComplete('layer-1')).toBe(false);
    });
  });

  describe('recordShapeReady / getScrewCount / getScrewColorsForShapes', () => {
    it('stores screw count = screws.length and exposes it via getScrewCount', () => {
      const screws: ScrewReadyData[] = [
        { id: 's1', color: 'red' },
        { id: 's2', color: 'blue' },
        { id: 's3', color: 'red' }
      ];
      tracker.recordShapeReady('layer-1', 'shape-a', screws);

      expect(tracker.getScrewCount('shape-a')).toBe(3);
    });

    it('returns undefined from getScrewCount for an unreported shape', () => {
      expect(tracker.getScrewCount('never-reported')).toBeUndefined();
    });

    it('returns unique screw colors across multiple shapes in first-seen order', () => {
      tracker.recordShapeReady('layer-1', 'shape-a', [
        { id: 's1', color: 'red' },
        { id: 's2', color: 'blue' }
      ]);
      tracker.recordShapeReady('layer-1', 'shape-b', [
        { id: 's3', color: 'blue' },
        { id: 's4', color: 'green' },
        { id: 's5', color: 'red' } // duplicate of an earlier color
      ]);

      expect(tracker.getScrewColorsForShapes(['shape-a', 'shape-b'])).toEqual(['red', 'blue', 'green']);
    });

    it('returns an empty color list when none of the shapes have been reported', () => {
      expect(tracker.getScrewColorsForShapes(['unknown'])).toEqual([]);
    });

    it('does not double-count a shape reported ready twice (Set semantics)', () => {
      tracker.setExpectedShapeCount('layer-1', 1);
      tracker.recordShapeReady('layer-1', 'shape-a', [{ id: 's1', color: 'red' }]);
      // Duplicate report: the layer should still be complete at count 1, not 2.
      tracker.recordShapeReady('layer-1', 'shape-a', [{ id: 's1', color: 'red' }]);

      expect(tracker.isLayerComplete('layer-1')).toBe(true);
    });
  });

  describe('allLayersReady latch', () => {
    it('is false until markLayerReady has been called for totalLayersForLevel layers', () => {
      expect(tracker.allLayersReady(3)).toBe(false);

      tracker.markLayerReady('layer-1');
      tracker.markLayerReady('layer-2');
      expect(tracker.allLayersReady(3)).toBe(false);

      tracker.markLayerReady('layer-3');
      expect(tracker.allLayersReady(3)).toBe(true);
    });

    it('becomes false again after markAllReadyEmitted (the latch)', () => {
      tracker.markLayerReady('layer-1');
      tracker.markLayerReady('layer-2');
      tracker.markLayerReady('layer-3');
      expect(tracker.allLayersReady(3)).toBe(true);

      tracker.markAllReadyEmitted();
      expect(tracker.allLayersReady(3)).toBe(false);
    });
  });

  describe('clear', () => {
    it('resets all readiness state', () => {
      tracker.setExpectedShapeCount('layer-1', 2);
      tracker.recordShapeReady('layer-1', 'shape-a', [{ id: 's1', color: 'red' }]);
      tracker.recordShapeReady('layer-1', 'shape-b', [{ id: 's2', color: 'blue' }]);
      tracker.markLayerReady('layer-1');
      tracker.markAllReadyEmitted();

      tracker.clear();

      expect(tracker.isLayerComplete('layer-1')).toBe(false);
      expect(tracker.allLayersReady(1)).toBe(false);
      expect(tracker.getScrewCount('shape-a')).toBeUndefined();
      expect(tracker.getScrewColorsForShapes(['shape-a', 'shape-b'])).toEqual([]);
    });

    it('allows the tracker to be reused after clearing', () => {
      tracker.setExpectedShapeCount('layer-1', 1);
      tracker.recordShapeReady('layer-1', 'shape-a', [{ id: 's1', color: 'red' }]);
      tracker.clear();

      tracker.setExpectedShapeCount('layer-2', 1);
      tracker.recordShapeReady('layer-2', 'shape-b', [{ id: 's2', color: 'green' }]);

      expect(tracker.isLayerComplete('layer-2')).toBe(true);
      expect(tracker.getScrewCount('shape-b')).toBe(1);
    });
  });
});
