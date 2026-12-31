/**
 * Level-completion burst controller.
 *
 * Owns the {@link LevelCompletionBurstEffect} lifecycle and the celebration
 * side-effects — the burst start/complete events, the all-containers-removed
 * event, and the level-complete haptic — on behalf of {@link ContainerManager}.
 *
 * Extracted from ContainerManager (QA-006) so the manager keeps container
 * lifecycle / planning / transfer and delegates the completion celebration here,
 * mirroring the ContainerSlotRegistry / LayerScrewReadinessTracker precedent.
 */

import { Vector2 } from '@/types/game';
import {
  LevelCompletionBurstEffect,
  BurstEffectConfig,
  COMPLETION_BURST_CONFIG,
} from '@/shared/rendering/components/LevelCompletionBurstEffect';
import { ANIMATION_CONSTANTS, DEBUG_CONFIG } from '@/shared/utils/Constants';
import { DebugLogger } from '@/shared/utils/DebugLogger';

/**
 * Narrow, typed ports the controller drives. ContainerManager wires these to
 * EventEmissionUtils + HapticUtils; tests pass recording fakes.
 */
export interface BurstEventSink {
  /** Fire `level:completion:burst:started`. */
  emitBurstStarted(position: Vector2, duration: number): void;
  /** Fire `level:completion:burst:completed`. */
  emitBurstCompleted(): void;
  /** Fire `container:all_removed` (completion path only — never the debug path). */
  emitAllContainersRemoved(): void;
  /** Trigger the level-complete haptic. */
  triggerHaptic(): void;
}

/** Constructs the canvas-backed effect. Injectable for lifecycle tests. */
export type BurstEffectFactory = (config: BurstEffectConfig) => LevelCompletionBurstEffect;

export interface LevelCompletionBurstControllerDeps {
  sink: BurstEventSink;
  /** Defaults to the real {@link LevelCompletionBurstEffect} factory. */
  createEffect?: BurstEffectFactory;
}

export class LevelCompletionBurstController {
  private effect: LevelCompletionBurstEffect | null = null;
  private readonly createEffect: BurstEffectFactory;

  constructor(private readonly deps: LevelCompletionBurstControllerDeps) {
    this.createEffect =
      deps.createEffect ?? ((config) => new LevelCompletionBurstEffect(config));
  }

  /**
   * Full completion sequence: start the burst, emit `burst:started`, trigger the
   * haptic, then fire `container:all_removed`. Called when the last non-removed
   * container is gone.
   */
  onLastContainerRemoved(center: Vector2): void {
    DebugLogger.logConditional(
      DEBUG_CONFIG.logLevelCompletionEffects,
      '🎆 Last container removed - triggering burst effect!',
    );
    this.start(center, /* emitAllRemoved */ true);
  }

  /**
   * Debug / manual trigger: same burst + haptic as completion, but does NOT fire
   * `container:all_removed` — so it cannot drive downstream removal logic.
   */
  triggerDebug(center: Vector2): void {
    DebugLogger.logConditional(
      DEBUG_CONFIG.logLevelCompletionEffects,
      '🎆 Debug: Manually triggering burst effect',
    );
    this.start(center, /* emitAllRemoved */ false);
  }

  private start(center: Vector2, emitAllRemoved: boolean): void {
    const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    this.effect = reduced ? null : this.createEffect(COMPLETION_BURST_CONFIG);
    this.effect?.start(center);

    this.deps.sink.emitBurstStarted(center, reduced ? 0 : ANIMATION_CONSTANTS.levelCompletion.burstDuration);
    this.deps.sink.triggerHaptic();
    if (emitAllRemoved) {
      this.deps.sink.emitAllContainersRemoved();
    }
    if (reduced) this.deps.sink.emitBurstCompleted();
  }

  /**
   * Advance the effect. Emits `burst:completed` and drops the effect when it
   * finishes. No-op when nothing is active.
   */
  update(deltaTime: number): void {
    if (!this.effect || !this.effect.isActive()) return;

    const isComplete = this.effect.update(deltaTime);
    if (isComplete) {
      DebugLogger.logConditional(
        DEBUG_CONFIG.logLevelCompletionEffects,
        '🎆 Burst effect completed',
      );
      this.deps.sink.emitBurstCompleted();
      this.effect = null;
    }
  }

  /** Render the active effect. No-op when nothing is active. */
  render(ctx: CanvasRenderingContext2D): void {
    if (this.effect && this.effect.isActive()) {
      this.effect.render(ctx);
    }
  }

  /** Whether a burst is currently animating. */
  isActive(): boolean {
    return this.effect !== null && this.effect.isActive();
  }

  /** Drop any active effect (teardown). */
  dispose(): void {
    this.effect = null;
  }
}
