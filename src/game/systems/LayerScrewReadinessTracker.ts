import { ScrewColor } from '@/types/game';

export interface ScrewReadyData {
  id: string;
  color: ScrewColor;
}

/**
 * Tracks screw-generation readiness across a level's layers (QA-006 extraction
 * from LayerManager). Owns the bookkeeping — which shapes have reported screws
 * ready, per-shape screw counts/data, which layers are complete, and whether the
 * all-layers-ready signal has fired. Pure data manipulation; LayerManager does
 * the layer lookup and event emission and queries this tracker.
 */
export class LayerScrewReadinessTracker {
  private readonly shapesWithScrewsReady = new Map<string, Set<string>>();
  private readonly layersWithScrewsReady = new Set<string>();
  private allLayersScrewsReadyEmitted = false;
  private readonly expectedShapesPerLayer = new Map<string, number>();
  private readonly screwCountsByShape = new Map<string, number>();
  private readonly screwsByShape = new Map<string, ScrewReadyData[]>();

  /** Set how many shapes a layer must report ready before it's complete. */
  setExpectedShapeCount(layerId: string, count: number): void {
    this.expectedShapesPerLayer.set(layerId, count);
  }

  /** Record that a shape has its screws ready. screws.length is stored as its count. */
  recordShapeReady(layerId: string, shapeId: string, screws: ScrewReadyData[]): void {
    let shapeSet = this.shapesWithScrewsReady.get(layerId);
    if (!shapeSet) {
      shapeSet = new Set();
      this.shapesWithScrewsReady.set(layerId, shapeSet);
    }
    shapeSet.add(shapeId);
    this.screwCountsByShape.set(shapeId, screws.length);
    this.screwsByShape.set(shapeId, screws);
  }

  /**
   * A layer is complete when its ready-shape count equals the expected count.
   * Matches the original `expectedShapeCount === shapesWithScrewsInLayer.size`
   * check (strict equality). The `expected > 0` / `ready !== undefined` guards
   * only affect standalone calls that never reached the original comparison
   * site (where a shape had just been added, so the set always existed).
   */
  isLayerComplete(layerId: string): boolean {
    const expected = this.expectedShapesPerLayer.get(layerId) || 0;
    const ready = this.shapesWithScrewsReady.get(layerId);
    return expected > 0 && ready !== undefined && ready.size === expected;
  }

  markLayerReady(layerId: string): void {
    this.layersWithScrewsReady.add(layerId);
  }

  /**
   * True when the ready-layer count equals totalLayersForLevel AND the
   * all-ready signal hasn't fired yet. Matches the original
   * `layersWithScrewsReady.size === totalLayersForLevel && !allLayersScrewsReadyEmitted`
   * check (strict equality).
   */
  allLayersReady(totalLayersForLevel: number): boolean {
    return this.layersWithScrewsReady.size === totalLayersForLevel && !this.allLayersScrewsReadyEmitted;
  }

  markAllReadyEmitted(): void {
    this.allLayersScrewsReadyEmitted = true;
  }

  /** Tracked screw count for a shape (undefined if not yet reported). */
  getScrewCount(shapeId: string): number | undefined {
    return this.screwCountsByShape.get(shapeId);
  }

  /** Expected ready-shape count for a layer (0 if never set). For debug logging. */
  getExpectedShapeCount(layerId: string): number {
    return this.expectedShapesPerLayer.get(layerId) || 0;
  }

  /** Snapshot of shape ids that have reported ready for a layer (empty if none). For debug logging. */
  getReadyShapeIds(layerId: string): string[] {
    return Array.from(this.shapesWithScrewsReady.get(layerId) ?? []);
  }

  /** Unique screw colors across the given shapes, in first-seen order. */
  getScrewColorsForShapes(shapeIds: string[]): ScrewColor[] {
    const colors: ScrewColor[] = [];
    for (const shapeId of shapeIds) {
      const screws = this.screwsByShape.get(shapeId) ?? [];
      for (const screw of screws) {
        if (!colors.includes(screw.color)) {
          colors.push(screw.color);
        }
      }
    }
    return colors;
  }

  /** Reset all readiness state (called on level clear / restart). */
  clear(): void {
    this.shapesWithScrewsReady.clear();
    this.layersWithScrewsReady.clear();
    this.allLayersScrewsReadyEmitted = false;
    this.expectedShapesPerLayer.clear();
    this.screwCountsByShape.clear();
    this.screwsByShape.clear();
  }
}
