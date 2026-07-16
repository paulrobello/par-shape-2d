import { describe, expect, it } from 'vitest';
import { ContainerSlotRegistry } from '../managers/ContainerSlotRegistry';
import { Container, ScrewColor } from '@/types/game';

/** Minimal valid Container fixture — only identity and color matter to the registry. */
function makeContainer(id: string, color: ScrewColor = 'red'): Container {
  return {
    id,
    color,
    position: { x: 0, y: 0 },
    holes: [],
    reservedHoles: [],
    maxHoles: 0,
    isFull: false,
    fadeOpacity: 1,
    fadeStartTime: 0,
    fadeDuration: 500,
    isFadingOut: false,
    isFadingIn: false,
  };
}

describe('ContainerSlotRegistry', () => {
  describe('empty state', () => {
    it('starts with no containers in either view', () => {
      const registry = new ContainerSlotRegistry();
      expect(registry.all()).toEqual([]);
      expect(registry.inSlotOrder()).toEqual([]);
    });

    it('reports the first slot as the first vacant slot', () => {
      expect(new ContainerSlotRegistry().findVacantSlot()).toBe(0);
    });

    it('exposes a fixed slot capacity of 4', () => {
      expect(ContainerSlotRegistry.MAX_SLOTS).toBe(4);
    });

    it('returns null for out-of-range or vacant slot lookups', () => {
      const registry = new ContainerSlotRegistry();
      expect(registry.atSlot(-1)).toBeNull();
      expect(registry.atSlot(99)).toBeNull();
      expect(registry.atSlot(0)).toBeNull();
    });
  });

  describe('place (explicit slot)', () => {
    it('stores a container at the given slot and in the insertion list', () => {
      const registry = new ContainerSlotRegistry();
      const red = makeContainer('red');

      registry.place(red, 0);

      expect(registry.atSlot(0)).toBe(red);
      expect(registry.all()).toEqual([red]);
      expect(registry.inSlotOrder()).toEqual([red]);
      expect(registry.slotIndexOf(red)).toBe(0);
    });

    it('keeps insertion order and slot order distinct when placed out of sequence', () => {
      const registry = new ContainerSlotRegistry();
      const firstPlaced = makeContainer('a');
      const secondPlaced = makeContainer('b');

      registry.place(firstPlaced, 2);
      registry.place(secondPlaced, 0);

      // Insertion order follows the sequence of place() calls.
      expect(registry.all()).toEqual([firstPlaced, secondPlaced]);
      // Slot order follows the physical slot index (0 before 2).
      expect(registry.inSlotOrder()).toEqual([secondPlaced, firstPlaced]);
    });

    it('advances the next vacant slot as slots fill', () => {
      const registry = new ContainerSlotRegistry();
      registry.place(makeContainer('a'), 0);
      registry.place(makeContainer('b'), 1);

      expect(registry.findVacantSlot()).toBe(2);
    });
  });

  describe('findVacantSlot', () => {
    it('skips occupied slots and returns the next free one', () => {
      const registry = new ContainerSlotRegistry();
      registry.place(makeContainer('a'), 0);
      registry.place(makeContainer('b'), 2);

      // Slot 1 is still free even though 0 and 2 are taken.
      expect(registry.findVacantSlot()).toBe(1);
    });

    it('returns -1 when every slot is occupied', () => {
      const registry = new ContainerSlotRegistry();
      for (let i = 0; i < ContainerSlotRegistry.MAX_SLOTS; i++) {
        registry.place(makeContainer(`c${i}`), i);
      }
      expect(registry.findVacantSlot()).toBe(-1);
    });
  });

  describe('findPreferredVacantSlot', () => {
    it('claims the first preferred slot that is free and unused', () => {
      const registry = new ContainerSlotRegistry();
      const used = new Set<number>();

      expect(registry.findPreferredVacantSlot([2, 3], used)).toBe(2);
      expect(used.has(2)).toBe(true);
    });

    it('does not return the same preferred slot twice within a batch', () => {
      const registry = new ContainerSlotRegistry();
      const used = new Set<number>();

      registry.findPreferredVacantSlot([2, 3], used);
      // Slot 2 is consumed for this batch, so the next call picks 3.
      expect(registry.findPreferredVacantSlot([2, 3], used)).toBe(3);
      expect(used.has(3)).toBe(true);
    });

    it('falls back to the first vacant slot when no preferred slot is free', () => {
      const registry = new ContainerSlotRegistry();
      registry.place(makeContainer('taken'), 2);
      const used = new Set<number>();

      // Preferred slot 2 is occupied; falls back to slot 0.
      expect(registry.findPreferredVacantSlot([2], used)).toBe(0);
    });

    it('skips out-of-range and non-vacant preferred entries', () => {
      const registry = new ContainerSlotRegistry();
      const used = new Set<number>();

      // -1 is out of range, 99 is out of range — falls back to 0.
      expect(registry.findPreferredVacantSlot([-1, 99], used)).toBe(0);
    });

    it('returns -1 when the registry is full regardless of preferences', () => {
      const registry = new ContainerSlotRegistry();
      for (let i = 0; i < ContainerSlotRegistry.MAX_SLOTS; i++) {
        registry.place(makeContainer(`c${i}`), i);
      }
      expect(registry.findPreferredVacantSlot([0, 1], new Set())).toBe(-1);
    });
  });

  describe('remove', () => {
    it('removes a container from its slot and the insertion list, returning the slot', () => {
      const registry = new ContainerSlotRegistry();
      const red = makeContainer('red');
      registry.place(red, 1);

      const freedSlot = registry.remove(red);

      expect(freedSlot).toBe(1);
      expect(registry.atSlot(1)).toBeNull();
      expect(registry.all()).toEqual([]);
      expect(registry.inSlotOrder()).toEqual([]);
    });

    it('preserves the insertion order of the remaining containers', () => {
      const registry = new ContainerSlotRegistry();
      const a = makeContainer('a');
      const b = makeContainer('b');
      const c = makeContainer('c');
      registry.place(a, 0);
      registry.place(b, 1);
      registry.place(c, 2);

      registry.remove(b);

      expect(registry.all()).toEqual([a, c]);
      expect(registry.inSlotOrder()).toEqual([a, c]);
    });

    it('returns -1 and does not mutate when the container is absent', () => {
      const registry = new ContainerSlotRegistry();
      const present = makeContainer('present');
      const stranger = makeContainer('stranger');
      registry.place(present, 0);

      expect(registry.remove(stranger)).toBe(-1);
      expect(registry.all()).toEqual([present]);
      expect(registry.atSlot(0)).toBe(present);
    });
  });

  describe('forEachSlot', () => {
    it('visits every slot position including vacant ones, in slot order', () => {
      const registry = new ContainerSlotRegistry();
      const a = makeContainer('a');
      const b = makeContainer('b');
      registry.place(a, 0);
      registry.place(b, 2);

      const visited: (string | null)[] = [];
      registry.forEachSlot((container, slotIndex) => {
        visited[slotIndex] = container ? container.id : null;
      });

      expect(visited).toEqual(['a', null, 'b', null]);
    });
  });

  describe('clear', () => {
    it('vacates every slot and empties the insertion list', () => {
      const registry = new ContainerSlotRegistry();
      registry.place(makeContainer('a'), 0);
      registry.place(makeContainer('b'), 3);

      registry.clear();

      expect(registry.all()).toEqual([]);
      expect(registry.inSlotOrder()).toEqual([]);
      expect(registry.findVacantSlot()).toBe(0);
      // forEachSlot confirms all slots are null again.
      const seen: (string | null)[] = [];
      registry.forEachSlot(c => seen.push(c ? c.id : null));
      expect(seen).toEqual([null, null, null, null]);
    });

    it('allows the registry to be reused after clearing', () => {
      const registry = new ContainerSlotRegistry();
      registry.place(makeContainer('a'), 0);
      registry.clear();

      const fresh = makeContainer('fresh');
      registry.place(fresh, 1);

      expect(registry.all()).toEqual([fresh]);
      expect(registry.atSlot(1)).toBe(fresh);
    });
  });
});
