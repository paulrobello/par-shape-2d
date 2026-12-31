import { describe, expect, it, vi } from 'vitest';
import {
  LevelCompletionBurstController,
  BurstEventSink,
  BurstEffectFactory,
} from '../managers/LevelCompletionBurstController';
import { LevelCompletionBurstEffect } from '@/shared/rendering/components/LevelCompletionBurstEffect';
import { ANIMATION_CONSTANTS } from '@/shared/utils/Constants';

const CENTER = { x: 400, y: 300 };

/** The optimized completion config the controller passes to the effect factory. */
const COMPLETION_BURST_CONFIG = {
  burstRadius: 300,
  sparkleRadius: 240,
  burstParticleCount: 25,
  sparkleParticleCount: 50,
};

/** Minimal recording sink — pushes a tag per call so order is assertable. */
function recordingSink() {
  const calls: string[] = [];
  const sink: BurstEventSink = {
    emitBurstStarted: vi.fn(() => calls.push('started')),
    emitBurstCompleted: vi.fn(() => calls.push('completed')),
    emitAllContainersRemoved: vi.fn(() => calls.push('all_removed')),
    triggerHaptic: vi.fn(() => calls.push('haptic')),
  };
  return { sink, calls };
}

/** Fake canvas-backed effect with controllable update result + active flag. */
function fakeEffect(opts: { updateReturns?: boolean; active?: boolean } = {}) {
  return {
    start: vi.fn(),
    update: vi.fn(() => opts.updateReturns ?? false),
    render: vi.fn(),
    isActive: vi.fn(() => opts.active ?? true),
  };
}

/** Factory that hands back the supplied fake effect. */
function fakeFactory(
  effect: ReturnType<typeof fakeEffect>,
): BurstEffectFactory {
  return vi.fn(() => effect as unknown as LevelCompletionBurstEffect);
}

describe('LevelCompletionBurstController', () => {
  describe('onLastContainerRemoved', () => {
    it('creates the effect with the optimized completion config and starts it at the center', () => {
      const { sink } = recordingSink();
      const effect = fakeEffect();
      const factory = fakeFactory(effect);
      const ctrl = new LevelCompletionBurstController({ sink, createEffect: factory });

      ctrl.onLastContainerRemoved(CENTER);

      expect(factory).toHaveBeenCalledTimes(1);
      expect(factory).toHaveBeenCalledWith(COMPLETION_BURST_CONFIG);
      expect(effect.start).toHaveBeenCalledTimes(1);
      expect(effect.start).toHaveBeenCalledWith(CENTER);
    });

    it('emits burst:started (with center + burst duration), triggers the haptic, then fires container:all_removed — in that order', () => {
      const { sink, calls } = recordingSink();
      const ctrl = new LevelCompletionBurstController({
        sink,
        createEffect: fakeFactory(fakeEffect()),
      });

      ctrl.onLastContainerRemoved(CENTER);

      expect(sink.emitBurstStarted).toHaveBeenCalledWith(
        CENTER,
        ANIMATION_CONSTANTS.levelCompletion.burstDuration,
      );
      expect(sink.triggerHaptic).toHaveBeenCalledTimes(1);
      expect(sink.emitAllContainersRemoved).toHaveBeenCalledTimes(1);
      expect(calls).toEqual(['started', 'haptic', 'all_removed']);
    });

    it('is active after starting', () => {
      const { sink } = recordingSink();
      const ctrl = new LevelCompletionBurstController({
        sink,
        createEffect: fakeFactory(fakeEffect()),
      });

      expect(ctrl.isActive()).toBe(false);
      ctrl.onLastContainerRemoved(CENTER);
      expect(ctrl.isActive()).toBe(true);
    });
  });

  describe('triggerDebug', () => {
    it('creates + starts the effect and emits burst:started + haptic', () => {
      const { sink, calls } = recordingSink();
      const effect = fakeEffect();
      const factory = fakeFactory(effect);
      const ctrl = new LevelCompletionBurstController({ sink, createEffect: factory });

      ctrl.triggerDebug(CENTER);

      expect(factory).toHaveBeenCalledWith(COMPLETION_BURST_CONFIG);
      expect(effect.start).toHaveBeenCalledWith(CENTER);
      expect(sink.emitBurstStarted).toHaveBeenCalledWith(
        CENTER,
        ANIMATION_CONSTANTS.levelCompletion.burstDuration,
      );
      expect(sink.triggerHaptic).toHaveBeenCalledTimes(1);
      expect(ctrl.isActive()).toBe(true);
      expect(calls).toEqual(['started', 'haptic']);
    });

    it('does NOT fire container:all_removed (so debug cannot drive downstream removal logic)', () => {
      const { sink } = recordingSink();
      const ctrl = new LevelCompletionBurstController({
        sink,
        createEffect: fakeFactory(fakeEffect()),
      });

      ctrl.triggerDebug(CENTER);

      expect(sink.emitAllContainersRemoved).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    it('emits burst:completed and drops the effect when the effect reports completion', () => {
      const { sink } = recordingSink();
      const effect = fakeEffect({ updateReturns: true });
      const ctrl = new LevelCompletionBurstController({
        sink,
        createEffect: fakeFactory(effect),
      });
      ctrl.onLastContainerRemoved(CENTER);

      ctrl.update(16);

      expect(sink.emitBurstCompleted).toHaveBeenCalledTimes(1);
      expect(ctrl.isActive()).toBe(false);
    });

    it('leaves the effect running when the effect is not yet complete', () => {
      const { sink } = recordingSink();
      const ctrl = new LevelCompletionBurstController({
        sink,
        createEffect: fakeFactory(fakeEffect({ updateReturns: false })),
      });
      ctrl.onLastContainerRemoved(CENTER);

      ctrl.update(16);

      expect(sink.emitBurstCompleted).not.toHaveBeenCalled();
      expect(ctrl.isActive()).toBe(true);
    });

    it('is a no-op when no effect is active', () => {
      const { sink } = recordingSink();
      const ctrl = new LevelCompletionBurstController({
        sink,
        createEffect: fakeFactory(fakeEffect({ updateReturns: true })),
      });

      expect(() => ctrl.update(16)).not.toThrow();
      expect(sink.emitBurstCompleted).not.toHaveBeenCalled();
    });

    it('is a no-op when the effect reports inactive (guard short-circuits before update)', () => {
      const { sink } = recordingSink();
      const effect = fakeEffect({ active: false });
      const ctrl = new LevelCompletionBurstController({
        sink,
        createEffect: fakeFactory(effect),
      });
      ctrl.onLastContainerRemoved(CENTER);

      ctrl.update(16);

      expect(effect.update).not.toHaveBeenCalled();
      expect(sink.emitBurstCompleted).not.toHaveBeenCalled();
    });

    it('does not double-emit completed after the effect has been dropped', () => {
      const { sink } = recordingSink();
      const ctrl = new LevelCompletionBurstController({
        sink,
        createEffect: fakeFactory(fakeEffect({ updateReturns: true })),
      });
      ctrl.onLastContainerRemoved(CENTER);

      ctrl.update(16); // completes + drops
      ctrl.update(16); // should be a no-op

      expect(sink.emitBurstCompleted).toHaveBeenCalledTimes(1);
    });
  });

  describe('render', () => {
    it('renders the active effect onto the supplied context', () => {
      const effect = fakeEffect();
      const ctrl = new LevelCompletionBurstController({
        sink: recordingSink().sink,
        createEffect: fakeFactory(effect),
      });
      ctrl.onLastContainerRemoved(CENTER);
      const ctx = {} as CanvasRenderingContext2D;

      ctrl.render(ctx);

      expect(effect.render).toHaveBeenCalledTimes(1);
      expect(effect.render).toHaveBeenCalledWith(ctx);
    });

    it('is a no-op when no effect is active', () => {
      const effect = fakeEffect();
      const ctrl = new LevelCompletionBurstController({
        sink: recordingSink().sink,
        createEffect: fakeFactory(effect),
      });

      ctrl.render({} as CanvasRenderingContext2D);

      expect(effect.render).not.toHaveBeenCalled();
    });
  });

  describe('re-triggering', () => {
    it('creates a fresh effect after a prior burst completed', () => {
      const { sink } = recordingSink();
      const factory = fakeFactory(fakeEffect({ updateReturns: true }));
      const ctrl = new LevelCompletionBurstController({ sink, createEffect: factory });

      ctrl.onLastContainerRemoved(CENTER);
      ctrl.update(16); // completes + drops the first effect
      ctrl.onLastContainerRemoved(CENTER); // second celebration

      expect(factory).toHaveBeenCalledTimes(2);
      expect(sink.emitAllContainersRemoved).toHaveBeenCalledTimes(2);
    });
  });

  describe('dispose', () => {
    it('drops an active effect so isActive returns false', () => {
      const ctrl = new LevelCompletionBurstController({
        sink: recordingSink().sink,
        createEffect: fakeFactory(fakeEffect()),
      });
      ctrl.onLastContainerRemoved(CENTER);
      expect(ctrl.isActive()).toBe(true);

      ctrl.dispose();

      expect(ctrl.isActive()).toBe(false);
    });
  });
});

it('keeps removal and completion events without starting particles in reduced motion', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  try {
    const { sink, calls } = recordingSink();
    const createEffect = fakeFactory(fakeEffect());
    const ctrl = new LevelCompletionBurstController({ sink, createEffect });
    ctrl.onLastContainerRemoved(CENTER);
    expect(createEffect).not.toHaveBeenCalled();
    expect(sink.emitBurstStarted).toHaveBeenCalledWith(CENTER, 0);
    expect(calls).toEqual(['started', 'haptic', 'all_removed', 'completed']);
    expect(ctrl.isActive()).toBe(false);
  } finally {
    vi.unstubAllGlobals();
  }
});
