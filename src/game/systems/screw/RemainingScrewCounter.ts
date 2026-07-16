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
 * Computes the remaining-screw counts that drive container color selection and
 * hole sizing. Behavior-identical to the inline handler logic; the handler now
 * delegates here and only retains the gated debug logging + callback dispatch.
 */
export function computeRemainingScrewCounts(input: RemainingScrewCountInput): RemainingScrewCounts {
  const { screws, allShapes, containers, holdingHoles, visibleLayers } = input;

  const screwsByColor = new Map<string, number>();
  const visibleScrewsByColor = new Map<string, number>();
  const visibleColors = new Set<string>();

  // Phase 1 — screws already in same-color container holes (exclusion set).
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

  // Phase 2 — count screws sitting on shapes (not collected, ownerType 'shape').
  let totalCountedScrews = 0;
  const screwDetailsByColor = new Map<string, ScrewCountDetail[]>();

  for (const screw of screws.values()) {
    if (!screw.isCollected && screw.ownerType === 'shape') {
      const count = screwsByColor.get(screw.color) || 0;
      screwsByColor.set(screw.color, count + 1);
      totalCountedScrews++;

      // Check if this screw is in a visible layer for container color selection
      const screwShape = allShapes.find(shape => shape.id === screw.shapeId);
      const isInVisibleLayer = screwShape && visibleLayers.has(screwShape.layerId);
      if (isInVisibleLayer) {
        visibleColors.add(screw.color);
        // Count visible screws separately for accurate container planning
        const visibleCount = visibleScrewsByColor.get(screw.color) || 0;
        visibleScrewsByColor.set(screw.color, visibleCount + 1);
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

  // Phase 3 — holding-hole screws need container space eventually, but exclude
  // ones already in a same-color container. They also count as "visible" colors.
  const holdingHoleScrews = new Map<string, number>();
  for (const hole of holdingHoles) {
    if (hole.screwId) {
      const screw = screws.get(hole.screwId);
      if (screw) {
        const sameColorContainerScrews = screwsInContainersByColor.get(screw.color) || new Set();
        // Only count if not already in a same-color container
        if (!sameColorContainerScrews.has(hole.screwId)) {
          const count = screwsByColor.get(screw.color) || 0;
          screwsByColor.set(screw.color, count + 1);
          // Track holding hole screws separately for debugging
          const holdingCount = holdingHoleScrews.get(screw.color) || 0;
          holdingHoleScrews.set(screw.color, holdingCount + 1);
          // Screws in holding holes are considered "visible" for container color selection
          visibleColors.add(screw.color);
          // Count holding hole screws as visible for container planning
          const visibleCount = visibleScrewsByColor.get(screw.color) || 0;
          visibleScrewsByColor.set(screw.color, visibleCount + 1);
        }
      }
    }
  }

  return {
    screwsByColor,
    visibleScrewsByColor,
    visibleColors,
    screwsInContainersByColor,
    totalCountedScrews,
    screwDetailsByColor,
    holdingHoleScrews,
  };
}
