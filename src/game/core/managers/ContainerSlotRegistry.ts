import { Container } from '@/types/game';

/**
 * Owns container storage for {@link ContainerManager}: an insertion-ordered
 * list paired with a fixed-size slot array that records each container's
 * visual position.
 *
 * The two views carry different semantics and must stay in sync — a container
 * occupies exactly one slot and appears exactly once in the insertion list.
 * Centralizing that invariant here (rather than smearing `this.containers[]`
 * and `this.containerSlots[]` across half a dozen manager methods) makes the
 * bookkeeping explicit and unit-testable.
 *
 * Pure data structure: no Matter.js, canvas, events, or timers.
 */
export class ContainerSlotRegistry {
  /** Fixed number of container slots (visual positions). */
  static readonly MAX_SLOTS = 4;

  private readonly slots: (Container | null)[];
  private readonly byInsertion: Container[] = [];

  constructor() {
    this.slots = new Array(ContainerSlotRegistry.MAX_SLOTS).fill(null);
  }

  /** Every container currently held, in insertion order. */
  all(): Container[] {
    return this.byInsertion;
  }

  /** Containers in slot order, left-to-right (the visual render order). */
  inSlotOrder(): Container[] {
    return this.slots.filter((c): c is Container => c !== null);
  }

  /** Container at `slotIndex`, or null if the slot is vacant or out of range. */
  atSlot(slotIndex: number): Container | null {
    if (slotIndex >= 0 && slotIndex < this.slots.length) {
      return this.slots[slotIndex];
    }
    return null;
  }

  /** Slot index holding `container`, or -1 if it is not placed. */
  slotIndexOf(container: Container): number {
    return this.slots.indexOf(container);
  }

  /** First vacant slot index, or -1 if every slot is occupied. */
  findVacantSlot(): number {
    return this.slots.findIndex(slot => slot === null);
  }

  /**
   * First preferred slot that is in range, vacant, and not already consumed in
   * this batch (`usedPreferred`); falls back to the first vacant slot.
   *
   * `usedPreferred` is mutated so successive calls within one replacement batch
   * do not claim the same preferred slot twice. Returns -1 when full.
   */
  findPreferredVacantSlot(preferredSlots: number[], usedPreferred: Set<number>): number {
    for (const idx of preferredSlots) {
      if (!usedPreferred.has(idx) && idx >= 0 && idx < this.slots.length && this.slots[idx] === null) {
        usedPreferred.add(idx);
        return idx;
      }
    }
    return this.findVacantSlot();
  }

  /**
   * Place `container` into an explicit (assumed vacant) slot and append it to
   * the insertion list. Used when the slot is chosen up-front — e.g. the
   * clear-existing path, where the slot index is also baked into the id.
   */
  place(container: Container, slotIndex: number): void {
    this.byInsertion.push(container);
    this.slots[slotIndex] = container;
  }

  /**
   * Remove `container` from the insertion list and vacate its slot. Returns the
   * slot it occupied, or -1 if it was not present.
   */
  remove(container: Container): number {
    const slotIndex = this.slots.indexOf(container);
    if (slotIndex !== -1) {
      this.slots[slotIndex] = null;
    }
    const insertionIndex = this.byInsertion.indexOf(container);
    if (insertionIndex !== -1) {
      this.byInsertion.splice(insertionIndex, 1);
    }
    return slotIndex;
  }

  /** Visit every slot position (including vacant ones), in slot order. */
  forEachSlot(callback: (container: Container | null, slotIndex: number) => void): void {
    this.slots.forEach((container, slotIndex) => callback(container, slotIndex));
  }

  /** Vacate every slot and forget every container (teardown / clear-existing). */
  clear(): void {
    this.slots.fill(null);
    this.byInsertion.length = 0;
  }
}
