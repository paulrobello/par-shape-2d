/**
 * Pure layer-visibility decision policy.
 *
 * Captures the per-layer "should this layer be visible, and is it safe to
 * toggle right now?" decision that LayerManager needs on every visibility
 * pass — without touching the Layer, the event bus, or Date.now(). Extracted
 * from LayerManager.updateLayerVisibilityOriginal so the index-cap vs.
 * fade-preservation rules are unit-testable in isolation.
 *
 * The decision returns structured flags rather than mutating the layer, so the
 * manager can replicate its original per-reason debug logging verbatim while
 * the policy stays side-effect free (mirrors the LayerShapeGeometry precedent).
 */

/** Inputs to a single layer's visibility decision. */
export interface LayerVisibilityInput {
  /** Current `isVisible` flag of the layer. */
  isVisible: boolean;
  /** Current fade opacity (0..1); < 1 means a fade is in progress. */
  fadeOpacity: number;
  /** Timestamp the current fade started (0 = none). */
  fadeStartTime: number;
  /** The layer's position in the layer list. */
  index: number;
  /** Number of layers that may be visible by index (GAME_CONFIG.layer.maxVisible). */
  maxVisible: number;
  /** Current time (ms). Injected so the policy is deterministic in tests. */
  now: number;
}

/** What toggle (if any) the manager should apply — drives its debug logs. */
export type LayerVisibilityAction =
  /** Hidden → visible via the index rule (index < maxVisible). */
  | 'made-visible'
  /** Visible → hidden (index >= maxVisible, not fading). */
  | 'made-hidden'
  /** Would hide by index but is fading / recently revealed — leave visible. */
  | 'skip-hide-fading'
  /** No toggle required. */
  | 'none';

export interface LayerVisibilityDecision {
  /** What `isVisible` should be after this pass (may equal the current value). */
  finalVisible: boolean;
  /** True if `finalVisible` differs from the input `isVisible`. */
  changed: boolean;
  /** True when the layer is explicitly preserved (fading in or recently revealed). */
  preserve: boolean;
  /** What toggle (if any) the manager should apply. */
  action: LayerVisibilityAction;
  /** Exposed for the manager's detailed debug log line. */
  isFadingIn: boolean;
  recentlyMadeVisible: boolean;
  shouldBeVisibleByIndex: boolean;
}

/** Window after a reveal during which a layer is kept visible even if its index says otherwise. */
const RECENTLY_REVEALED_WINDOW_MS = 2000;

/**
 * Decide a single layer's target visibility. Pure: given the layer's current
 * visibility, fade state, list index, the max-visible cap, and the current
 * time, returns whether the layer should be visible and whether toggling is
 * safe — without reading or mutating anything else.
 */
export function decideLayerVisibility(input: LayerVisibilityInput): LayerVisibilityDecision {
  const { isVisible, fadeOpacity, fadeStartTime, index, maxVisible, now } = input;

  const shouldBeVisibleByIndex = index < maxVisible;
  const isFadingIn = fadeOpacity < 1 && fadeStartTime > 0;
  const recentlyMadeVisible = isVisible && fadeStartTime > 0 && (now - fadeStartTime) < RECENTLY_REVEALED_WINDOW_MS;
  const preserve = isVisible && (isFadingIn || recentlyMadeVisible);

  // CRITICAL: a layer explicitly revealed (e.g. by showNextHiddenLayer) is
  // preserved regardless of the index-based rule, so fade-in animations are
  // never interrupted by a visibility pass.
  const shouldBeVisible = preserve ? true : shouldBeVisibleByIndex;

  let finalVisible = isVisible;
  let action: LayerVisibilityAction = 'none';

  if (isVisible !== shouldBeVisible) {
    if (shouldBeVisible) {
      finalVisible = true;
      action = 'made-visible';
    } else if (!isFadingIn && !recentlyMadeVisible) {
      finalVisible = false;
      action = 'made-hidden';
    } else {
      // NOTE: currently unreachable — a visible layer that is fading or freshly
      // revealed is `preserve` above, which forces shouldBeVisible=true and so
      // never enters this toggle block. Ported verbatim from the original
      // LayerManager logic; kept as a defensive guard. Candidate for later removal.
      action = 'skip-hide-fading';
    }
  }

  return {
    finalVisible,
    changed: finalVisible !== isVisible,
    preserve,
    action,
    isFadingIn,
    recentlyMadeVisible,
    shouldBeVisibleByIndex,
  };
}
