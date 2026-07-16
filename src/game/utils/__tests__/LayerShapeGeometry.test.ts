import { describe, expect, it } from 'vitest';
import {
  computeShapeAreaBounds,
  computeUsablePlacementArea,
  isShapeStrictlyWithinBounds,
  shouldReapOffScreenShape,
} from '../LayerShapeGeometry';

const rect = (x: number, y: number, width: number, height: number) => ({ x, y, width, height });

describe('computeShapeAreaBounds', () => {
  it('uses the requested start Y and fills the remaining canvas height when it is tall enough', () => {
    const { bounds, adjusted } = computeShapeAreaBounds(400, 800, 120);
    expect(adjusted).toBe(false);
    expect(bounds).toEqual(rect(0, 120, 400, 680));
  });

  it('raises the start Y to reclaim min height when the default area is too short', () => {
    // canvas 800 tall, requested start 650 -> area would be 150 (< 200 min).
    // => startY = max(100, 800-200) = 600, area = 200.
    const { bounds, adjusted } = computeShapeAreaBounds(400, 800, 650);
    expect(adjusted).toBe(true);
    expect(bounds).toEqual(rect(0, 600, 400, 200));
  });

  it('floors the start Y at floorY when the canvas itself is shorter than min height', () => {
    // canvas 150 tall, min 200 -> startY = max(100, 150-200)=max(100,-50)=100, area=50.
    const { bounds, adjusted } = computeShapeAreaBounds(400, 150, 120);
    expect(adjusted).toBe(true);
    expect(bounds).toEqual(rect(0, 100, 400, 50));
  });

  it('does not trigger adjustment at exactly the min-height boundary', () => {
    // area == min => not < min, so no adjustment.
    const { bounds, adjusted } = computeShapeAreaBounds(400, 320, 120, 200);
    expect(adjusted).toBe(false);
    expect(bounds).toEqual(rect(0, 120, 400, 200));
  });

  it('honors custom min-height and floor overrides', () => {
    const { bounds, adjusted } = computeShapeAreaBounds(400, 500, 400, 300, 150);
    // area would be 100 (< 300) => startY = max(150, 500-300)=200, area=300.
    expect(adjusted).toBe(true);
    expect(bounds).toEqual(rect(0, 200, 400, 300));
  });
});

describe('isShapeStrictlyWithinBounds', () => {
  const layer = rect(0, 0, 400, 800);

  it('returns true when the shape sits fully inside with the default 2px margin', () => {
    // x in [2, 398], y in [2, 798].
    expect(isShapeStrictlyWithinBounds(rect(2, 2, 396, 796), layer)).toBe(true);
    expect(isShapeStrictlyWithinBounds(rect(10, 10, 100, 100), layer)).toBe(true);
  });

  it('is inclusive at the margin boundary', () => {
    expect(isShapeStrictlyWithinBounds(rect(2, 2, 396, 796), layer)).toBe(true);
  });

  it('returns false when the shape protrudes past the left edge inside the margin', () => {
    expect(isShapeStrictlyWithinBounds(rect(1, 2, 100, 100), layer)).toBe(false);
  });

  it('returns false when the shape protrudes past the right edge', () => {
    // right edge x+width must be <= 400-2 = 398; 399 protrudes.
    expect(isShapeStrictlyWithinBounds(rect(2, 2, 397, 100), layer)).toBe(false);
  });

  it('returns false when the shape protrudes past the bottom edge', () => {
    expect(isShapeStrictlyWithinBounds(rect(2, 2, 100, 797), layer)).toBe(false);
  });

  it('honors a custom margin', () => {
    // margin 10: x must be >= 10; x=5 fails.
    expect(isShapeStrictlyWithinBounds(rect(5, 10, 100, 100), layer, 10)).toBe(false);
    expect(isShapeStrictlyWithinBounds(rect(10, 10, 380, 780), layer, 10)).toBe(true);
  });
});

describe('computeUsablePlacementArea', () => {
  it('subtracts the default 50px margin from each side', () => {
    const { usableWidth, usableHeight } = computeUsablePlacementArea(rect(0, 0, 400, 800));
    expect(usableWidth).toBe(300);
    expect(usableHeight).toBe(700);
  });

  it('floors each dimension at 100 when the layer is smaller than the margins', () => {
    const { usableWidth, usableHeight } = computeUsablePlacementArea(rect(0, 0, 80, 90));
    expect(usableWidth).toBe(100);
    expect(usableHeight).toBe(100);
  });

  it('honors a custom shape margin', () => {
    const { usableWidth, usableHeight } = computeUsablePlacementArea(rect(0, 0, 400, 800), 100);
    expect(usableWidth).toBe(200);
    expect(usableHeight).toBe(600);
  });
});

describe('shouldReapOffScreenShape', () => {
  const layer = rect(0, 200, 400, 600); // shape area starts at y=200
  const shapeAreaStartY = 200;

  it('does not reap a shape resting in the center of the layer', () => {
    const decision = shouldReapOffScreenShape({ x: 200, y: 500 }, layer, shapeAreaStartY);
    expect(decision).toEqual({ remove: false, farFromVisibleArea: false, hidingInHUD: false });
  });

  it('reaps a shape past the left off-screen margin', () => {
    const decision = shouldReapOffScreenShape({ x: -201, y: 500 }, layer, shapeAreaStartY);
    expect(decision.remove).toBe(true);
    expect(decision.farFromVisibleArea).toBe(true); // x deviation > width also trips far
  });

  it('reaps a shape past the bottom fall distance', () => {
    // bottom = 200+600=800; +fallDistance 500 => 1300; y=1301 reaps.
    const decision = shouldReapOffScreenShape({ x: 200, y: 1301 }, layer, shapeAreaStartY);
    expect(decision.remove).toBe(true);
  });

  it('flags hidingInHUD (and reaps) when the shape is above the HUD buffer', () => {
    // HUD band: y < 200 - 50 = 150; y=149.
    const decision = shouldReapOffScreenShape({ x: 200, y: 149 }, layer, shapeAreaStartY);
    expect(decision.hidingInHUD).toBe(true);
    expect(decision.remove).toBe(true);
  });

  it('does not flag hidingInHUD at exactly the HUD buffer boundary', () => {
    // y == 150 is NOT < 150.
    const decision = shouldReapOffScreenShape({ x: 200, y: 150 }, layer, shapeAreaStartY);
    expect(decision.hidingInHUD).toBe(false);
    expect(decision.remove).toBe(false);
  });

  it('flags farFromVisibleArea when horizontal deviation exceeds the layer width', () => {
    // center x = 200; deviation |x-200| > 400 => x < -200 or x > 600. x=601 (also off-screen, but verifies the far flag fires).
    const decision = shouldReapOffScreenShape({ x: 601, y: 500 }, layer, shapeAreaStartY);
    expect(decision.farFromVisibleArea).toBe(true);
    expect(decision.remove).toBe(true);
  });

  it('flags farFromVisibleArea when vertical deviation exceeds 1.5x layer height', () => {
    // center y = 200+300=500; threshold = height*1.5 = 900 => |y-500| > 900 => y > 1400. y=1401.
    const decision = shouldReapOffScreenShape({ x: 200, y: 1401 }, layer, shapeAreaStartY);
    expect(decision.farFromVisibleArea).toBe(true);
    expect(decision.remove).toBe(true);
  });

  it('honors custom config overrides', () => {
    // With a 10px margin, x=-11 is off-screen; with hudBuffer 0, y=199 (< 200) hides in HUD.
    const decision = shouldReapOffScreenShape(
      { x: -11, y: 199 },
      layer,
      shapeAreaStartY,
      { margin: 10, hudBuffer: 0 },
    );
    expect(decision.remove).toBe(true);
    expect(decision.hidingInHUD).toBe(true);
  });
});
