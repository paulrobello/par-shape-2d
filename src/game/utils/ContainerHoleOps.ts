import { Container } from '@/types/game';

/**
 * Pure hole-state operations for {@link ContainerManager}.
 *
 * Container hole occupancy is reasoned about in several manager methods —
 * availability queries (`findAvailableContainer`, `getAvailableHolesByColor`),
 * fullness detection, screw placement, and reservation clearing. Centralizing
 * that logic here (rather than smearing inline `holes[i] === null &&
 * reservedHoles[i] === null` checks across the manager) makes the invariants
 * explicit and unit-testable.
 *
 * Pure functions: no Matter.js, canvas, events, or timers. They mutate the
 * passed {@link Container} in place for placement / reservation clearing (the
 * manager holds live references and the renderer reads them back).
 */

/** A hole is placeable when it is neither filled nor reserved. */
export function isHoleAvailable(container: Container, holeIndex: number): boolean {
  return container.holes[holeIndex] === null && container.reservedHoles[holeIndex] === null;
}

/** Number of holes that are neither filled nor reserved. */
export function countAvailableHoles(container: Container): number {
  let count = 0;
  for (let i = 0; i < container.maxHoles; i++) {
    if (isHoleAvailable(container, i)) count++;
  }
  return count;
}

/** Whether any hole can still accept a screw. */
export function hasAvailableHole(container: Container): boolean {
  return container.holes.some((hole, idx) => hole === null && container.reservedHoles[idx] === null);
}

/** Whether every hole is filled (authoritative — computed from `holes`, not the `isFull` flag). */
export function isContainerFull(container: Container): boolean {
  return container.holes.filter(h => h !== null).length === container.maxHoles;
}

export type ScrewPlacementResult =
  | { ok: true; isNowFull: boolean }
  | { ok: false; reason: 'marked-for-removal' | 'hole-out-of-range' | 'hole-occupied' };

/**
 * Validate and place `screwId` into `holeIndex`, clearing its reservation.
 * Sets `isFull` when the placement fills the container. Returns the outcome
 * (and the new fullness on success) so the caller can emit the right events;
 * does not emit anything itself.
 */
export function placeScrew(container: Container, holeIndex: number, screwId: string): ScrewPlacementResult {
  if (container.isMarkedForRemoval) return { ok: false, reason: 'marked-for-removal' };
  if (holeIndex < 0 || holeIndex >= container.maxHoles) return { ok: false, reason: 'hole-out-of-range' };
  if (container.holes[holeIndex] !== null) return { ok: false, reason: 'hole-occupied' };

  container.reservedHoles[holeIndex] = null;
  container.holes[holeIndex] = screwId;

  const isNowFull = isContainerFull(container);
  if (isNowFull) container.isFull = true;
  return { ok: true, isNowFull };
}

/**
 * Clear a screw's hole reservation. Only clears when the reserved screw id
 * matches (a stale or mismatched reservation is left untouched). Returns
 * whether a reservation was cleared.
 */
export function clearReservation(container: Container, holeIndex: number, screwId: string): boolean {
  if (holeIndex < 0 || holeIndex >= container.maxHoles) return false;
  if (container.reservedHoles[holeIndex] !== screwId) return false;
  container.reservedHoles[holeIndex] = null;
  return true;
}
