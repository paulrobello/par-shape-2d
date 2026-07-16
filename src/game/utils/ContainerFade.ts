import { Container } from '@/types/game';

/**
 * Pure container fade-animation progression for {@link ContainerManager}.
 *
 * The fade in/out state machine — advance `fadeOpacity` from 0→1 (fade-in) or
 * 1→0 (fade-out) based on elapsed time, latching to the terminal opacity and
 * clearing the flag once complete — was previously inlined in
 * `ContainerManager.updateContainerAnimations`. Extracting it makes the
 * progression unit-testable and removes the time math from the manager.
 *
 * Pure: no Matter.js, canvas, events, or timers. Returns the next fade state;
 * the manager writes it back onto the live container (the renderer reads
 * `fadeOpacity` each frame).
 */
export interface ContainerFadeState {
  fadeOpacity: number;
  isFadingOut: boolean;
  isFadingIn: boolean;
}

type Fadable = Pick<
  Container,
  'fadeOpacity' | 'isFadingOut' | 'isFadingIn' | 'fadeStartTime' | 'fadeDuration'
>;

/**
 * Compute the next fade state for `container` at `currentTime`.
 *
 * A container not actively fading passes through unchanged. The non-active
 * flag is always echoed verbatim (mirroring the original `if / else-if`, which
 * touched only the active flag), so a container carrying both flags — e.g. a
 * fade-in replacement filled before its fade completed — keeps the inactive
 * one intact.
 */
export function stepContainerFade(container: Fadable, currentTime: number): ContainerFadeState {
  if (!container.isFadingOut && !container.isFadingIn) {
    return {
      fadeOpacity: container.fadeOpacity,
      isFadingOut: container.isFadingOut,
      isFadingIn: container.isFadingIn,
    };
  }

  const elapsed = currentTime - container.fadeStartTime;
  const progress = Math.min(elapsed / container.fadeDuration, 1);

  if (container.isFadingOut) {
    if (progress >= 1) {
      return { fadeOpacity: 0, isFadingOut: false, isFadingIn: container.isFadingIn };
    }
    return { fadeOpacity: 1 - progress, isFadingOut: true, isFadingIn: container.isFadingIn };
  }

  // isFadingIn (reached only when isFadingOut is false — the original else-if).
  if (progress >= 1) {
    return { fadeOpacity: 1, isFadingOut: container.isFadingOut, isFadingIn: false };
  }
  return { fadeOpacity: progress, isFadingOut: container.isFadingOut, isFadingIn: true };
}
