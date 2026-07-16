import { describe, expect, it } from 'vitest';
import {
  clearReservation,
  countAvailableHoles,
  hasAvailableHole,
  isContainerFull,
  isHoleAvailable,
  placeScrew,
} from '../ContainerHoleOps';
import { Container, ScrewColor } from '@/types/game';

/** Container fixture with `holes` empty holes (and matching empty reservations). */
function makeContainer(opts: Partial<Container> & { maxHoles?: number } = {}): Container {
  const maxHoles = opts.maxHoles ?? 3;
  return {
    id: opts.id ?? 'c1',
    color: opts.color ?? ('red' as ScrewColor),
    position: opts.position ?? { x: 0, y: 0 },
    holes: opts.holes ?? new Array(maxHoles).fill(null),
    reservedHoles: opts.reservedHoles ?? new Array(maxHoles).fill(null),
    maxHoles,
    isFull: opts.isFull ?? false,
    isMarkedForRemoval: opts.isMarkedForRemoval,
    fadeOpacity: opts.fadeOpacity ?? 1,
    fadeStartTime: opts.fadeStartTime ?? 0,
    fadeDuration: opts.fadeDuration ?? 500,
    isFadingOut: opts.isFadingOut ?? false,
    isFadingIn: opts.isFadingIn ?? false,
  };
}

describe('ContainerHoleOps', () => {
  describe('isHoleAvailable', () => {
    it('is available when the hole is empty and unreserved', () => {
      const c = makeContainer({ maxHoles: 2 });
      expect(isHoleAvailable(c, 0)).toBe(true);
      expect(isHoleAvailable(c, 1)).toBe(true);
    });

    it('is unavailable when the hole is filled', () => {
      const c = makeContainer({ holes: ['s1', null], maxHoles: 2 });
      expect(isHoleAvailable(c, 0)).toBe(false);
      expect(isHoleAvailable(c, 1)).toBe(true);
    });

    it('is unavailable when the hole is reserved', () => {
      const c = makeContainer({ reservedHoles: ['s1', null], maxHoles: 2 });
      expect(isHoleAvailable(c, 0)).toBe(false);
      expect(isHoleAvailable(c, 1)).toBe(true);
    });
  });

  describe('countAvailableHoles', () => {
    it('counts all holes when none are filled or reserved', () => {
      expect(countAvailableHoles(makeContainer({ maxHoles: 4 }))).toBe(4);
    });

    it('excludes filled and reserved holes', () => {
      const c = makeContainer({ holes: ['s1', null, 's3'], reservedHoles: [null, 's2', null], maxHoles: 3 });
      // hole 0 filled, hole 1 reserved, hole 2 filled → 0 available
      expect(countAvailableHoles(c)).toBe(0);
    });

    it('counts only the truly free holes', () => {
      const c = makeContainer({ holes: [null, 's2', null, null], reservedHoles: [null, null, 's3', null], maxHoles: 4 });
      // hole 0 free, hole 1 filled, hole 2 reserved, hole 3 free → 2 available
      expect(countAvailableHoles(c)).toBe(2);
    });
  });

  describe('hasAvailableHole', () => {
    it('is true when at least one hole is free', () => {
      const c = makeContainer({ holes: ['s1', null], maxHoles: 2 });
      expect(hasAvailableHole(c)).toBe(true);
    });

    it('is false when every hole is filled or reserved', () => {
      const c = makeContainer({ holes: ['s1', null], reservedHoles: [null, 's2'], maxHoles: 2 });
      expect(hasAvailableHole(c)).toBe(false);
    });
  });

  describe('isContainerFull', () => {
    it('is false when any hole is empty', () => {
      const c = makeContainer({ holes: ['s1', null, 's3'], maxHoles: 3 });
      expect(isContainerFull(c)).toBe(false);
    });

    it('is true when every hole is filled', () => {
      const c = makeContainer({ holes: ['s1', 's2', 's3'], maxHoles: 3 });
      expect(isContainerFull(c)).toBe(true);
    });

    it('ignores reservations (only filled holes count toward fullness)', () => {
      const c = makeContainer({ holes: [null, null], reservedHoles: ['s1', 's2'], maxHoles: 2 });
      expect(isContainerFull(c)).toBe(false);
    });
  });

  describe('placeScrew', () => {
    it('places a screw into an empty hole and clears any reservation there', () => {
      const c = makeContainer({ reservedHoles: ['s1', null, null], maxHoles: 3 });
      const result = placeScrew(c, 0, 's1');
      expect(result).toEqual({ ok: true, isNowFull: false });
      expect(c.holes[0]).toBe('s1');
      expect(c.reservedHoles[0]).toBeNull();
    });

    it('sets isFull (and reports isNowFull) when the placement fills the last hole', () => {
      const c = makeContainer({ holes: ['s1', 's2', null], maxHoles: 3 });
      const result = placeScrew(c, 2, 's3');
      expect(result).toEqual({ ok: true, isNowFull: true });
      expect(c.isFull).toBe(true);
    });

    it('does not flip isFull when holes remain after placement', () => {
      const c = makeContainer({ holes: [null, null, null], maxHoles: 3 });
      placeScrew(c, 0, 's1');
      expect(c.isFull).toBe(false);
    });

    it('refuses to place into a container marked for removal', () => {
      const c = makeContainer({ isMarkedForRemoval: true, maxHoles: 2 });
      expect(placeScrew(c, 0, 's1')).toEqual({ ok: false, reason: 'marked-for-removal' });
      expect(c.holes[0]).toBeNull();
    });

    it('refuses an out-of-range hole index', () => {
      const c = makeContainer({ maxHoles: 2 });
      expect(placeScrew(c, -1, 's1')).toEqual({ ok: false, reason: 'hole-out-of-range' });
      expect(placeScrew(c, 2, 's1')).toEqual({ ok: false, reason: 'hole-out-of-range' });
    });

    it('refuses to place into an already-occupied hole', () => {
      const c = makeContainer({ holes: ['s1', null], maxHoles: 2 });
      expect(placeScrew(c, 0, 's2')).toEqual({ ok: false, reason: 'hole-occupied' });
      expect(c.holes[0]).toBe('s1');
    });
  });

  describe('clearReservation', () => {
    it('clears a reservation that matches the screw id', () => {
      const c = makeContainer({ reservedHoles: ['s1', null], maxHoles: 2 });
      expect(clearReservation(c, 0, 's1')).toBe(true);
      expect(c.reservedHoles[0]).toBeNull();
    });

    it('leaves a mismatched reservation untouched', () => {
      const c = makeContainer({ reservedHoles: ['s1', null], maxHoles: 2 });
      expect(clearReservation(c, 0, 's2')).toBe(false);
      expect(c.reservedHoles[0]).toBe('s1');
    });

    it('returns false for an out-of-range hole index', () => {
      const c = makeContainer({ maxHoles: 2 });
      expect(clearReservation(c, -1, 's1')).toBe(false);
      expect(clearReservation(c, 5, 's1')).toBe(false);
    });
  });
});
