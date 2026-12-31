/**
 * ScrewPicker - Screw hit-testing / selection collaborator extracted from GameManager (ARC-017).
 *
 * Owns the "which screw did the player tap?" decision: proximity-based collision
 * detection with preference for non-blocked screws and colors that still have
 * container capacity. GameManager delegates lookups to this class.
 */

import { Vector2, Screw } from '@/types/game';
import { DEBUG_CONFIG, UI_CONSTANTS } from '@/shared/utils/Constants';
import { DebugLogger } from '@/shared/utils/DebugLogger';
import type { RenderState } from './managers/GameManagerTypes';
import type { ScrewManager } from '@/game/systems/ScrewManager';

/**
 * Dependencies injected by GameManager. Each is a provider callback rather than a
 * direct reference so the picker never reaches back into its owner and so values
 * that are wired up after construction (e.g. SystemCoordinator) are resolved at
 * call time.
 */
export interface ScrewPickerDeps {
  /** Only the layers currently drawn can receive input. */
  readonly getRenderState: () => RenderState;
  /** Screw blocking query (null/undefined until SystemCoordinator is wired). */
  readonly getScrewManager: () => ScrewManager | null | undefined;
  /** Map of screw-color -> remaining container holes for that color. */
  readonly getAvailableHolesByColor: () => Map<string, number>;
}

export class ScrewPicker {
  private readonly deps: ScrewPickerDeps;

  constructor(deps: ScrewPickerDeps) {
    this.deps = deps;
  }

  public visibleScrews(): Screw[] {
    return this.deps.getRenderState().visibleLayers
      .flatMap(layer => layer.getAllShapes())
      .flatMap(shape => shape.getAllScrews())
      .filter(screw => screw.ownerType === 'shape' && !screw.isBeingCollected && !screw.isCollected);
  }

  /**
   * Finds the best screw within interaction radius using proximity-based collision detection.
   * Selects closest screw, with slight preference for non-blocked screws when distances are similar.
   *
   * Algorithm:
   * 1. Retrieves all screws from current render state
   * 2. Calculates Euclidean distance from point to each screw center
   * 3. Tracks both closest screw overall and closest non-blocked screw
   * 4. Applies intelligent selection with distance threshold
   * 5. Handles edge cases (no screws, all outside range)
   *
   * Selection Priority:
   * 1. Closest screw gets selected (blocked or not) for consistent interaction
   * 2. Non-blocked screw preferred only if within 5px of blocked screw distance
   * 3. Ensures blocked screws maintain full interaction radius for shake feedback
   *
   * Performance: O(n) where n = total screws in visible layers
   *
   * Touch vs Mouse Interaction:
   * - Touch: 30px radius for comfortable finger interaction
   * - Mouse: 15px radius for precise cursor targeting
   *
   * @param point - Interaction point in game coordinates (not screen coordinates)
   * @param inputType - Input method determines interaction radius
   * @returns Best screw within range or null if none found
   */
  public findScrewAtPoint(point: Vector2, inputType: 'mouse' | 'touch'): Screw | null {
    const maxDistance = inputType === 'touch' ? UI_CONSTANTS.input.touchRadius : UI_CONSTANTS.input.mouseRadius;
    const visible = this.visibleScrews();
    const screwManager = this.deps.getScrewManager();
    const availableByColor = this.deps.getAvailableHolesByColor();

    if (DEBUG_CONFIG.logCollisionDetection) {
      DebugLogger.logCollision(`findScrewAtPoint: Searching ${visible.length} screws for point (${point.x.toFixed(1)}, ${point.y.toFixed(1)}), maxDistance: ${maxDistance}`);
    }

    // Build candidate list within interaction radius, annotated with block/capacity state
    type Candidate = { screw: Screw; distance: number; isBlocked: boolean; hasCapacity: boolean };
    const candidates: Candidate[] = [];

    visible.forEach(screw => {
      const distance = Math.hypot(screw.position.x - point.x, screw.position.y - point.y);
      if (distance <= maxDistance) {
        const isBlocked = screwManager?.isScrewBlocked?.(screw.id) ?? false;
        const hasCapacity = (availableByColor.get(screw.color) || 0) > 0;
        if (DEBUG_CONFIG.logCollisionDetection) {
          DebugLogger.logCollision(`Screw ${screw.id} at (${screw.position.x.toFixed(1)}, ${screw.position.y.toFixed(1)}), dist: ${distance.toFixed(1)}, blocked: ${isBlocked}, capacity: ${hasCapacity}`);
        }
        candidates.push({ screw, distance, isBlocked, hasCapacity });
      }
    });

    const pickBest = (list: Candidate[]): { screw: Screw | null; distance: number; wasBlocked: boolean } => {
      let closestAny: Candidate | null = null;
      let closestNonBlocked: Candidate | null = null;
      for (const c of list) {
        if (!closestAny || c.distance <= closestAny.distance) closestAny = c;
        if (!c.isBlocked && (!closestNonBlocked || c.distance <= closestNonBlocked.distance)) closestNonBlocked = c;
      }
      if (!closestAny && !closestNonBlocked) return { screw: null, distance: maxDistance, wasBlocked: false };
      if (closestAny && closestNonBlocked) {
        const threshold = 5; // px tolerance to prefer non-blocked
        if (closestNonBlocked.distance <= closestAny.distance + threshold) {
          return { screw: closestNonBlocked.screw, distance: closestNonBlocked.distance, wasBlocked: false };
        }
        return { screw: closestAny.screw, distance: closestAny.distance, wasBlocked: closestAny.isBlocked };
      }
      const chosen = closestAny || closestNonBlocked!;
      return { screw: chosen.screw, distance: chosen.distance, wasBlocked: chosen.isBlocked };
    };

    // A nearby tray match must not steal a direct hit on a different screw.
    const availableCandidates = candidates.filter(c => c.hasCapacity);
    const { screw: selectedAvail, distance: distAvail, wasBlocked: wasBlockedAvail } = pickBest(availableCandidates);
    const { screw: selectedAny, distance: distAny, wasBlocked: wasBlockedAny } = pickBest(candidates);

    const preferAvailable = selectedAvail && distAvail <= distAny + 5 && (wasBlockedAny || !wasBlockedAvail);
    const selectedScrew = preferAvailable ? selectedAvail : selectedAny;
    const selectedDistance = preferAvailable ? distAvail : distAny;
    const wasBlocked = preferAvailable ? wasBlockedAvail : wasBlockedAny;

    if (selectedScrew) {
      const screwType = wasBlocked ? 'blocked' : 'non-blocked';
      DebugLogger.logCollision(`Selected screw ${selectedScrew.id} at ${selectedDistance.toFixed(1)} (${screwType}) [capacityFirst=${!!preferAvailable}]`);
    } else {
      DebugLogger.logCollision('Found screw: none');
    }

    return selectedScrew ?? null;
  }
}
