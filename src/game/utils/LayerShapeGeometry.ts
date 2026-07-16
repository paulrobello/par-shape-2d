import { Rectangle } from '@/types/game';

/**
 * Result of deciding whether a shape has left the visible play area and should
 * be reaped. `remove` is the union of the three signals; the individual flags
 * are exposed so the caller can log which rule fired (mirroring the original
 * inline logging in `LayerManager.cleanupOffScreenShapes`).
 */
export interface OffScreenReapDecision {
  remove: boolean;
  farFromVisibleArea: boolean;
  hidingInHUD: boolean;
}

/**
 * Compute the dedicated shape-area rectangle from a canvas size and a requested
 * top offset. If the resulting area would be shorter than `minShapeAreaHeight`,
 * the top is raised (down to `floorY`) so the area fits. Extracted verbatim from
 * `LayerManager.handleBoundsChanged`.
 *
 * `adjusted` is true when the min-height branch fired, so the caller can emit
 * the same adjustment warning as the original inline code.
 */
export function computeShapeAreaBounds(
  canvasWidth: number,
  canvasHeight: number,
  requestedStartY: number,
  minShapeAreaHeight = 200,
  floorY = 100,
): { bounds: Rectangle; adjusted: boolean } {
  let shapeAreaY = requestedStartY;
  let shapeAreaHeight = canvasHeight - shapeAreaY;
  let adjusted = false;
  if (shapeAreaHeight < minShapeAreaHeight) {
    shapeAreaY = Math.max(floorY, canvasHeight - minShapeAreaHeight);
    shapeAreaHeight = canvasHeight - shapeAreaY;
    adjusted = true;
  }
  return {
    bounds: { x: 0, y: shapeAreaY, width: canvasWidth, height: shapeAreaHeight },
    adjusted,
  };
}

/**
 * Strict containment check: every edge of `shapeBounds` must sit at least
 * `margin` inside `layerBounds`. Extracted verbatim from
 * `LayerManager.generateShapesForLayer` (margin defaulted to 2 there).
 */
export function isShapeStrictlyWithinBounds(
  shapeBounds: Rectangle,
  layerBounds: Rectangle,
  margin = 2,
): boolean {
  return (
    shapeBounds.x >= layerBounds.x + margin &&
    shapeBounds.x + shapeBounds.width <= layerBounds.x + layerBounds.width - margin &&
    shapeBounds.y >= layerBounds.y + margin &&
    shapeBounds.y + shapeBounds.height <= layerBounds.y + layerBounds.height - margin
  );
}

/**
 * Usable placement area inside `layerBounds` after reserving `shapeMargin` on
 * each side, floored at 100 per axis (matches the original `Math.max(100, …)`
 * guards in `generateShapesForLayer`). Extracted verbatim.
 */
export function computeUsablePlacementArea(
  layerBounds: Rectangle,
  shapeMargin = 50,
): { usableWidth: number; usableHeight: number } {
  return {
    usableWidth: Math.max(100, layerBounds.width - 2 * shapeMargin),
    usableHeight: Math.max(100, layerBounds.height - 2 * shapeMargin),
  };
}

/**
 * Decide whether a shape has left the visible play area and should be reaped.
 * Three independent signals (any true ⇒ `remove`):
 *  - off-screen past `margin` (200) on any side, or past the bottom by
 *    `fallDistance` (500);
 *  - hiding in the HUD band above `shapeAreaStartY - hudBuffer` (50);
 *  - far from the layer center beyond `width * farWidthMultiplier` (1) /
 *    `height * farHeightMultiplier` (1.5).
 *
 * Extracted verbatim from `LayerManager.cleanupOffScreenShapes`; the constants
 * mirror the originals and are overridable for testing.
 */
export function shouldReapOffScreenShape(
  pos: { x: number; y: number },
  layerBounds: Rectangle,
  shapeAreaStartY: number,
  config: {
    margin?: number;
    fallDistance?: number;
    hudBuffer?: number;
    farWidthMultiplier?: number;
    farHeightMultiplier?: number;
  } = {},
): OffScreenReapDecision {
  const margin = config.margin ?? 200;
  const fallDistance = config.fallDistance ?? 500;
  const hudBuffer = config.hudBuffer ?? 50;
  const farWidthMultiplier = config.farWidthMultiplier ?? 1;
  const farHeightMultiplier = config.farHeightMultiplier ?? 1.5;

  const offScreen =
    pos.x < -margin ||
    pos.x > layerBounds.x + layerBounds.width + margin ||
    pos.y < -margin ||
    pos.y > layerBounds.y + layerBounds.height + fallDistance;

  const hidingInHUD = pos.y < shapeAreaStartY - hudBuffer;

  const farFromVisibleArea =
    Math.abs(pos.x - (layerBounds.x + layerBounds.width / 2)) > layerBounds.width * farWidthMultiplier ||
    Math.abs(pos.y - (layerBounds.y + layerBounds.height / 2)) > layerBounds.height * farHeightMultiplier;

  return {
    remove: offScreen || farFromVisibleArea || hidingInHUD,
    farFromVisibleArea,
    hidingInHUD,
  };
}
