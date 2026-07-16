import { describe, expect, it } from 'vitest';
import { stepContainerFade } from '../ContainerFade';
import { Container } from '@/types/game';

/** Minimal fadable slice — only the fade fields matter to stepContainerFade. */
function fadeSlice(opts: Partial<Pick<Container,
  'fadeOpacity' | 'isFadingOut' | 'isFadingIn' | 'fadeStartTime' | 'fadeDuration'>> = {}) {
  return {
    fadeOpacity: opts.fadeOpacity ?? 1,
    isFadingOut: opts.isFadingOut ?? false,
    isFadingIn: opts.isFadingIn ?? false,
    fadeStartTime: opts.fadeStartTime ?? 0,
    fadeDuration: opts.fadeDuration ?? 500,
  };
}

describe('stepContainerFade', () => {
  it('passes a non-fading container through unchanged', () => {
    const c = fadeSlice({ fadeOpacity: 0.5, isFadingOut: false, isFadingIn: false });
    expect(stepContainerFade(c, 1000)).toEqual({
      fadeOpacity: 0.5,
      isFadingOut: false,
      isFadingIn: false,
    });
  });

  it('advances a fade-out from 1 toward 0 over time', () => {
    const c = fadeSlice({ fadeOpacity: 1, isFadingOut: true, fadeStartTime: 0, fadeDuration: 500 });
    // 250ms into a 500ms fade → progress 0.5 → opacity 0.5
    expect(stepContainerFade(c, 250)).toEqual({
      fadeOpacity: 0.5,
      isFadingOut: true,
      isFadingIn: false,
    });
  });

  it('completes a fade-out (opacity 0, flag cleared) once the duration elapses', () => {
    const c = fadeSlice({ fadeOpacity: 0.5, isFadingOut: true, fadeStartTime: 0, fadeDuration: 500 });
    expect(stepContainerFade(c, 500)).toEqual({
      fadeOpacity: 0,
      isFadingOut: false,
      isFadingIn: false,
    });
  });

  it('advances a fade-in from 0 toward 1 over time', () => {
    const c = fadeSlice({ fadeOpacity: 0, isFadingIn: true, fadeStartTime: 0, fadeDuration: 500 });
    // 125ms into a 500ms fade → progress 0.25 → opacity 0.25
    expect(stepContainerFade(c, 125)).toEqual({
      fadeOpacity: 0.25,
      isFadingOut: false,
      isFadingIn: true,
    });
  });

  it('completes a fade-in (opacity 1, flag cleared) once the duration elapses', () => {
    const c = fadeSlice({ fadeOpacity: 0.6, isFadingIn: true, fadeStartTime: 0, fadeDuration: 500 });
    expect(stepContainerFade(c, 500)).toEqual({
      fadeOpacity: 1,
      isFadingOut: false,
      isFadingIn: false,
    });
  });

  it('clamps progress at 1 when elapsed exceeds the duration', () => {
    const c = fadeSlice({ fadeOpacity: 0.5, isFadingOut: true, fadeStartTime: 0, fadeDuration: 500 });
    expect(stepContainerFade(c, 10_000)).toEqual({
      fadeOpacity: 0,
      isFadingOut: false,
      isFadingIn: false,
    });
  });

  it('prioritizes fade-out when both flags are set, preserving the inactive fade-in flag', () => {
    // Edge case: a fade-in replacement filled before its fade completed would
    // carry both flags. The original if/else-if checked isFadingOut first and
    // left isFadingIn untouched — this pins that exact behavior.
    const c = fadeSlice({ fadeOpacity: 0.4, isFadingOut: true, isFadingIn: true, fadeStartTime: 0, fadeDuration: 500 });
    expect(stepContainerFade(c, 250)).toEqual({
      fadeOpacity: 0.5,
      isFadingOut: true,
      isFadingIn: true,
    });
    // Once the fade-out completes, isFadingOut clears but isFadingIn survives.
    expect(stepContainerFade(c, 500)).toEqual({
      fadeOpacity: 0,
      isFadingOut: false,
      isFadingIn: true,
    });
  });
});
