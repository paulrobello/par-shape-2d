/**
 * Pure counting logic for the `remaining:screws:requested` flow.
 *
 * Extracted verbatim from ScrewEventHandler.handleRemainingScrewCountsRequested
 * (QA-003) so the three counting phases — same-color container occupancy,
 * screws-on-shapes, and holding-hole screws — are unit-testable over a narrow
 * structural slice of EventHandlerState without an EventBus or callbacks.
 */

import { Screw } from '@/game/entities/Screw';
import { Shape } from '@/game/entities/Shape';
import { Container, HoldingHole } from '@/types/game';

/** Structural slice of EventHandlerState the counting logic reads. */
export interface RemainingScrewCountInput {
  screws: Map<string, Screw>;
  allShapes: Shape[];
  containers: Container[];
  holdingHoles: HoldingHole[];
  visibleLayers: Set<string>;
}

/** Per-screw detail captured for the gated debug logging. */
export interface ScrewCountDetail {
  id: string;
  isRemovable: boolean;
  ownerType: string;
  isCollected: boolean;
  isBeingCollected: boolean;
  isBeingTransferred: boolean;
  isInVisibleLayer: boolean;
}

export interface RemainingScrewCounts {
  /** Screws needing container space, all layers (shape + holding holes, minus same-color-container occupants). */
  screwsByColor: Map<string, number>;
  /** Subset counted for visible-layer / holding-hole container planning. */
  visibleScrewsByColor: Map<string, number>;
  /** Colors eligible for container creation. */
  visibleColors: Set<string>;
  /** Screws already occupying same-color container holes (the exclusion set). */
  screwsInContainersByColor: Map<string, Set<string>>;
  /** Count of screws-on-shapes (debug aggregate). */
  totalCountedScrews: number;
  /** Per-color screw detail (debug aggregate). */
  screwDetailsByColor: Map<string, ScrewCountDetail[]>;
  /** Holding-hole screws by color (debug aggregate). */
  holdingHoleScrews: Map<string, number>;
}

/**
 * Mutable per-color counters shared by the shape- and holding-hole counting
 * phases. Grouped so each phase helper mutates one well-named accumulator
 * instead of a long parameter list.
 */
interface ScrewCountAccumulators {
  screwsByColor: Map<string, number>;
  visibleScrewsByColor: Map<string, number>;
  visibleColors: Set<string>;
}

/** Phase 1 — screws already occupying same-color container holes (exclusion set). */
function collectScrewsInContainers(containers: Container[]): Map<string, Set<string>> {
  const screwsInContainersByColor = new Map<string, Set<string>>();
  for (const container of containers) {
    if (!screwsInContainersByColor.has(container.color)) {
      screwsInContainersByColor.set(container.color, new Set());
    }
    const colorSet = screwsInContainersByColor.get(container.color)!;

    for (const screwId of container.holes) {
      if (screwId) {
        colorSet.add(screwId);
      }
    }
  }
  return screwsInContainersByColor;
}

/** Phase 2 — count screws sitting on shapes (not collected, ownerType 'shape'). Returns the total counted. */
function countShapeScrews(
  screws: Map<string, Screw>,
  shapesById: Map<string, Shape>,
  visibleLayers: Set<string>,
  acc: ScrewCountAccumulators,
  screwDetailsByColor: Map<string, ScrewCountDetail[]>
): number {
  let totalCountedScrews = 0;

  for (const screw of screws.values()) {
    if (!screw.isCollected && screw.ownerType === 'shape') {
      const count = acc.screwsByColor.get(screw.color) || 0;
      acc.screwsByColor.set(screw.color, count + 1);
      totalCountedScrews++;

      // Check if this screw is in a visible layer for container color selection
      const screwShape = shapesById.get(screw.shapeId);
      const isInVisibleLayer = screwShape && visibleLayers.has(screwShape.layerId);
      if (isInVisibleLayer) {
        acc.visibleColors.add(screw.color);
        // Count visible screws separately for accurate container planning
        const visibleCount = acc.visibleScrewsByColor.get(screw.color) || 0;
        acc.visibleScrewsByColor.set(screw.color, visibleCount + 1);
      }

      // Track details for debugging
      if (!screwDetailsByColor.has(screw.color)) {
        screwDetailsByColor.set(screw.color, []);
      }
      screwDetailsByColor.get(screw.color)!.push({
        id: screw.id,
        isRemovable: screw.isRemovable,
        ownerType: screw.ownerType,
        isCollected: screw.isCollected,
        isBeingCollected: screw.isBeingCollected,
        isBeingTransferred: screw.isBeingTransferred,
        isInVisibleLayer: !!isInVisibleLayer
      });
    }
  }

  return totalCountedScrews;
}

/** Phase 3 — holding-hole screws needing container space eventually, excluding ones already in a same-color container. */
function countHoldingHoleScrews(
  holdingHoles: HoldingHole[],
  screws: Map<string, Screw>,
  screwsInContainersByColor: Map<string, Set<string>>,
  acc: ScrewCountAccumulators
): Map<string, number> {
  const holdingHoleScrews = new Map<string, number>();
  for (const hole of holdingHoles) {
    if (hole.screwId) {
      const screw = screws.get(hole.screwId);
      if (screw) {
        const sameColorContainerScrews = screwsInContainersByColor.get(screw.color) || new Set();
        // Only count if not already in a same-color container
        if (!sameColorContainerScrews.has(hole.screwId)) {
          const count = acc.screwsByColor.get(screw.color) || 0;
          acc.screwsByColor.set(screw.color, count + 1);
          // Track holding hole screws separately for debugging
          const holdingCount = holdingHoleScrews.get(screw.color) || 0;
          holdingHoleScrews.set(screw.color, holdingCount + 1);
          // Screws in holding holes are considered "visible" for container color selection
          acc.visibleColors.add(screw.color);
          // Count holding hole screws as visible for container planning
          const visibleCount = acc.visibleScrewsByColor.get(screw.color) || 0;
          acc.visibleScrewsByColor.set(screw.color, visibleCount + 1);
        }
      }
    }
  }
  return holdingHoleScrews;
}

/**
 * Computes the remaining-screw counts that drive container color selection and
 * hole sizing. Behavior-identical to the inline handler logic; the handler now
 * delegates here and only retains the gated debug logging + callback dispatch.
 *
 * The three counting phases are split into helpers so each stays well under the
 * complexity budget; the 13 characterization tests pin the aggregate behavior.
 */
export function computeRemainingScrewCounts(input: RemainingScrewCountInput): RemainingScrewCounts {
  const { screws, allShapes, containers, holdingHoles, visibleLayers } = input;

  const acc: ScrewCountAccumulators = {
    screwsByColor: new Map<string, number>(),
    visibleScrewsByColor: new Map<string, number>(),
    visibleColors: new Set<string>(),
  };

  const screwsInContainersByColor = collectScrewsInContainers(containers);
  const shapesById = new Map(allShapes.map(shape => [shape.id, shape]));

  const screwDetailsByColor = new Map<string, ScrewCountDetail[]>();
  const totalCountedScrews = countShapeScrews(screws, shapesById, visibleLayers, acc, screwDetailsByColor);

  const holdingHoleScrews = countHoldingHoleScrews(holdingHoles, screws, screwsInContainersByColor, acc);

  return {
    screwsByColor: acc.screwsByColor,
    visibleScrewsByColor: acc.visibleScrewsByColor,
    visibleColors: acc.visibleColors,
    screwsInContainersByColor,
    totalCountedScrews,
    screwDetailsByColor,
    holdingHoleScrews,
  };
}
