import { describe, expect, it } from 'vitest';
import { InputManager } from '../InputManager';
import type { RenderState } from '../managers/GameManagerTypes';

describe('Board input', () => {
  const input = new InputManager({
    getRenderState: () => ({
      canvas: {
        width: 780, height: 1500,
        getBoundingClientRect: () => ({ left: 10, top: 53, width: 390, height: 750 }),
      },
      canvasOffset: { x: 6, y: 8 },
      canvasScale: 2,
    } as RenderState),
  });

  it('maps both CSS inputs through the backing store and board offset', () => {
    const point = { clientX: 113, clientY: 257 };
    expect(input.mouseEventToPoint(point)).toEqual({ x: 100, y: 200 });
    expect(input.touchEventToPoint({ changedTouches: [point] }))
      .toEqual({ x: 100, y: 200 });
  });
});
