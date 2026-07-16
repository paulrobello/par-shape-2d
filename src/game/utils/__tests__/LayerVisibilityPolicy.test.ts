import { describe, expect, it } from 'vitest';
import { decideLayerVisibility, type LayerVisibilityInput } from '../LayerVisibilityPolicy';

/**
 * Inputs default to a fully-settled, visible-by-index layer with no fade in
 * progress; each test overrides only the field it exercises.
 */
const baseInput = (overrides: Partial<LayerVisibilityInput> = {}): LayerVisibilityInput => ({
  isVisible: false,
  fadeOpacity: 1,
  fadeStartTime: 0,
  index: 0,
  maxVisible: 4,
  now: 10_000,
  ...overrides,
});

describe('decideLayerVisibility — index rule', () => {
  it('reveals a hidden layer whose index is under the max-visible cap', () => {
    const d = decideLayerVisibility(baseInput({ isVisible: false, index: 2, maxVisible: 4 }));
    expect(d.shouldBeVisibleByIndex).toBe(true);
    expect(d.action).toBe('made-visible');
    expect(d.finalVisible).toBe(true);
    expect(d.changed).toBe(true);
    expect(d.preserve).toBe(false);
  });

  it('leaves an already-visible indexed layer untouched', () => {
    const d = decideLayerVisibility(baseInput({ isVisible: true, index: 1, maxVisible: 4 }));
    expect(d.action).toBe('none');
    expect(d.finalVisible).toBe(true);
    expect(d.changed).toBe(false);
  });

  it('hides a visible layer once its index reaches the max-visible cap', () => {
    const d = decideLayerVisibility(baseInput({ isVisible: true, index: 4, maxVisible: 4 }));
    expect(d.shouldBeVisibleByIndex).toBe(false);
    expect(d.action).toBe('made-hidden');
    expect(d.finalVisible).toBe(false);
    expect(d.changed).toBe(true);
    expect(d.preserve).toBe(false);
  });

  it('leaves an already-hidden beyond-cap layer untouched', () => {
    const d = decideLayerVisibility(baseInput({ isVisible: false, index: 5, maxVisible: 4 }));
    expect(d.action).toBe('none');
    expect(d.finalVisible).toBe(false);
    expect(d.changed).toBe(false);
  });

  it('treats the max-visible boundary as exclusive (index === maxVisible hides)', () => {
    const atCap = decideLayerVisibility(baseInput({ isVisible: true, index: 4, maxVisible: 4 }));
    const justUnder = decideLayerVisibility(baseInput({ isVisible: false, index: 3, maxVisible: 4 }));
    expect(atCap.shouldBeVisibleByIndex).toBe(false);
    expect(justUnder.shouldBeVisibleByIndex).toBe(true);
  });
});

describe('decideLayerVisibility — fade preservation', () => {
  it('preserves a fading-in layer even when its index is beyond the cap', () => {
    const d = decideLayerVisibility(
      baseInput({ isVisible: true, fadeOpacity: 0.5, fadeStartTime: 9_500, index: 6, maxVisible: 4, now: 10_000 }),
    );
    expect(d.isFadingIn).toBe(true);
    expect(d.preserve).toBe(true);
    // Preserved => shouldBeVisible true => already visible => no toggle.
    expect(d.action).toBe('none');
    expect(d.finalVisible).toBe(true);
    expect(d.changed).toBe(false);
  });

  it('preserves a fully-faded-in layer that was revealed within the recent window', () => {
    // fadeOpacity is 1 (not fading) but reveal happened 500ms ago.
    const d = decideLayerVisibility(
      baseInput({ isVisible: true, fadeOpacity: 1, fadeStartTime: 9_500, index: 6, maxVisible: 4, now: 10_000 }),
    );
    expect(d.isFadingIn).toBe(false);
    expect(d.recentlyMadeVisible).toBe(true);
    expect(d.preserve).toBe(true);
    expect(d.action).toBe('none');
    expect(d.finalVisible).toBe(true);
  });

  it('stops preserving once the recent-reveal window has elapsed', () => {
    // Reveal happened 2500ms ago -> outside the 2000ms window -> no longer recent.
    const d = decideLayerVisibility(
      baseInput({ isVisible: true, fadeOpacity: 1, fadeStartTime: 7_500, index: 6, maxVisible: 4, now: 10_000 }),
    );
    expect(d.recentlyMadeVisible).toBe(false);
    expect(d.preserve).toBe(false);
    expect(d.action).toBe('made-hidden');
    expect(d.finalVisible).toBe(false);
  });

  it('treats the recent-window boundary as exclusive (exactly 2000ms is no longer recent)', () => {
    const d = decideLayerVisibility(
      baseInput({ isVisible: true, fadeOpacity: 1, fadeStartTime: 8_000, index: 6, maxVisible: 4, now: 10_000 }),
    );
    expect(d.recentlyMadeVisible).toBe(false);
    expect(d.preserve).toBe(false);
  });
});

describe('decideLayerVisibility — fade-state flags', () => {
  it('does not consider a layer fading when fadeOpacity is exactly 1', () => {
    const d = decideLayerVisibility(
      baseInput({ isVisible: true, fadeOpacity: 1, fadeStartTime: 9_500, index: 0, maxVisible: 4, now: 10_000 }),
    );
    expect(d.isFadingIn).toBe(false);
  });

  it('does not consider a layer fading when fadeStartTime is 0', () => {
    const d = decideLayerVisibility(
      baseInput({ isVisible: true, fadeOpacity: 0.2, fadeStartTime: 0, index: 0, maxVisible: 4, now: 10_000 }),
    );
    expect(d.isFadingIn).toBe(false);
    expect(d.recentlyMadeVisible).toBe(false);
    expect(d.preserve).toBe(false);
  });

  it('only treats a layer as recently-revealed when it is currently visible', () => {
    // Hidden layer with a stale fadeStartTime: recentlyMadeVisible requires isVisible.
    const d = decideLayerVisibility(
      baseInput({ isVisible: false, fadeOpacity: 0.5, fadeStartTime: 9_500, index: 6, maxVisible: 4, now: 10_000 }),
    );
    expect(d.isFadingIn).toBe(true);
    expect(d.recentlyMadeVisible).toBe(false);
    expect(d.preserve).toBe(false);
    // Beyond cap, not preserved, not visible -> stays hidden.
    expect(d.action).toBe('none');
    expect(d.finalVisible).toBe(false);
  });
});
