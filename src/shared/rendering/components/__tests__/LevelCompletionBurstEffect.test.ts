import { describe, expect, it, vi } from 'vitest';
import { LevelCompletionBurstEffect } from '../LevelCompletionBurstEffect';

function render(effect: LevelCompletionBurstEffect) {
  const calls = {
    save: vi.fn(), restore: vi.fn(), translate: vi.fn(), rotate: vi.fn(), scale: vi.fn(),
    fillRect: vi.fn(), beginPath: vi.fn(), arc: vi.fn(), moveTo: vi.fn(), lineTo: vi.fn(),
    stroke: vi.fn(), fill: vi.fn(), closePath: vi.fn(), fillText: vi.fn(),
  };
  effect.render(calls as Partial<CanvasRenderingContext2D> as CanvasRenderingContext2D);
  return calls;
}

describe('LevelCompletionBurstEffect', () => {
  it('positions and rotates the same particles at equal elapsed times across frame rates', () => {
    const first = new LevelCompletionBurstEffect();
    const second = new LevelCompletionBurstEffect();
    first.start({ x: 187.5, y: 406 });
    second.start({ x: 187.5, y: 406 });
    first.update(600);
    for (let i = 0; i < 30; i++) second.update(20);
    const a = render(first);
    const b = render(second);
    expect(a.fillRect).toHaveBeenCalledWith(0, 0, 375, 812);
    expect(a.arc).toHaveBeenCalled();
    expect(a.translate.mock.calls).toEqual(b.translate.mock.calls);
    expect(a.rotate.mock.calls).toEqual(b.rotate.mock.calls);
    expect(a.save.mock.calls.length).toBe(a.restore.mock.calls.length);
    expect(a.fillText).not.toHaveBeenCalled();
  });

  it('stops drawing when the effect ends and resets on replay', () => {
    const effect = new LevelCompletionBurstEffect({ duration: 1450 });
    effect.start({ x: 320, y: 400 });
    expect(effect.update(1449)).toBe(false);
    expect(effect.update(1)).toBe(true);
    expect(effect.isActive()).toBe(false);
    expect(render(effect).fillRect).not.toHaveBeenCalled();
    effect.start({ x: 160, y: 250 });
    effect.update(150);
    expect(render(effect).fillRect).toHaveBeenCalledWith(0, 0, 320, 500);
  });
});
