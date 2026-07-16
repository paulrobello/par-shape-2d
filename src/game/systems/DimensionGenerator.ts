/**
 * Dimension generation for shape definitions (QA-003).
 *
 * Extracted from `ShapeFactory.generateDimensions`, which was a single ~145-line
 * `switch (category)` with cyclomatic complexity 36. Each category is now an
 * independent strategy keyed off `ShapeDefinition.category`, and randomness is
 * injected (`DimensionRng`) so the strategies are unit-testable with
 * deterministic fakes.
 *
 * Behavior is value-identical to the original: the same RNG calls produce the
 * same numbers (ShapeFactory wires the real `randomBetween` / `levelRandom`),
 * the same casts are applied, and every debug log is preserved verbatim.
 */
import { ShapeDefinition, ShapeDimensions } from '@/types/shapes';
import { UI_CONSTANTS, DEBUG_CONFIG } from '@/shared/utils/Constants';
import { DebugLogger } from '@/shared/utils/DebugLogger';

/**
 * Randomness source for dimension generation. Injected (rather than imported at
 * module scope) so tests can drive every branch deterministically. Mirrors the
 * two RNG helpers the original used directly: `randomBetween` (MathUtils) and
 * `levelRandom` (SeededRandom).
 */
export interface DimensionRng {
  /** Uniform float in [min, max). */
  randomBetween(min: number, max: number): number;
  /** Uniform float in [0, 1). */
  random(): number;
}

type DimensionStrategy = (
  definition: ShapeDefinition,
  reduction: number,
  rng: DimensionRng,
) => ShapeDimensions | null;

const STRATEGIES: Record<ShapeDefinition['category'], DimensionStrategy> = {
  basic: generateBasicDimensions,
  polygon: generatePolygonDimensions,
  path: generatePathDimensions,
  composite: generateCompositeDimensions,
};

/**
 * Generate concrete `ShapeDimensions` for a definition, applying a retry-driven
 * `sizeReduction` (0 = full size). Returns `null` for categories without a
 * registered strategy, matching the original switch fall-through.
 */
export function generateDimensions(
  definition: ShapeDefinition,
  sizeReduction: number,
  rng: DimensionRng,
): ShapeDimensions | null {
  const reduction = 1 - sizeReduction;

  DebugLogger.logConditional(
    DEBUG_CONFIG.logShapeCreation && definition.id === 'rectangle',
    `🔧 Generating dimensions for ${definition.id}, reduction: ${reduction}`,
  );

  const strategy = STRATEGIES[definition.category];
  return strategy ? strategy(definition, reduction, rng) : null;
}

/** Basic shapes: rectangle (aspect-ratio-aware) and circle. */
function generateBasicDimensions(
  definition: ShapeDefinition,
  reduction: number,
  rng: DimensionRng,
): ShapeDimensions | null {
  const dims = definition.dimensions;

  if (definition.id === 'rectangle') {
    const aspectRatio = rng.randomBetween(dims.aspectRatio!.min, dims.aspectRatio!.max);
    const widthRange = dims.width as { min: number; max: number };
    const baseSize = rng.randomBetween(widthRange.min, widthRange.max) * reduction;

    if (aspectRatio < 1) {
      return {
        width: Math.round(baseSize),
        height: Math.round(baseSize * aspectRatio),
      };
    }
    return {
      width: Math.round(baseSize / aspectRatio),
      height: Math.round(baseSize),
    };
  }

  if (definition.id === 'circle') {
    const radiusRange = dims.radius as { min: number; max: number };
    return {
      radius: rng.randomBetween(radiusRange.min, radiusRange.max) * reduction,
    };
  }

  return null;
}

/** Polygons: regular (radius) or irregular (width/height, with optional aspect-ratio constraint). */
function generatePolygonDimensions(
  definition: ShapeDefinition,
  reduction: number,
  rng: DimensionRng,
): ShapeDimensions | null {
  const dims = definition.dimensions;

  // Regular polygons (with radius).
  if (dims.radius) {
    const polygonRadiusRange = dims.radius as { min: number; max: number };
    return {
      radius: rng.randomBetween(polygonRadiusRange.min, polygonRadiusRange.max) * reduction,
      sides: dims.sides,
    };
  }

  // Irregular polygons (with width/height, like a rectangle).
  if (dims.width && dims.height) {
    const widthRange = dims.width as { min: number; max: number };
    const heightRange = dims.height as { min: number; max: number };
    let width = rng.randomBetween(widthRange.min, widthRange.max) * reduction;
    let height = rng.randomBetween(heightRange.min, heightRange.max) * reduction;

    DebugLogger.logConditional(
      DEBUG_CONFIG.logShapeCreation && definition.id === 'rectangle',
      `🔧 Rectangle initial dimensions: width=${width.toFixed(1)}, height=${height.toFixed(1)}`,
    );

    // Apply aspect-ratio constraints if defined.
    if (dims.aspectRatio) {
      const aspectRatioRange = dims.aspectRatio as { min: number; max: number };
      const targetRatio = rng.randomBetween(aspectRatioRange.min, aspectRatioRange.max);
      const currentRatio = width / height;

      DebugLogger.logConditional(
        DEBUG_CONFIG.logShapeCreation && definition.id === 'rectangle',
        `🔧 Rectangle aspect ratio: current=${currentRatio.toFixed(2)}, target=${targetRatio.toFixed(2)}`,
      );

      // Try to adjust to target ratio while staying within original bounds.
      if (currentRatio > targetRatio) {
        // Width is too large relative to height, try to reduce width first.
        const newWidth = height * targetRatio;
        if (newWidth >= widthRange.min && newWidth <= widthRange.max) {
          width = newWidth;
        } else if (newWidth < widthRange.min) {
          // Width would be too small, increase height instead.
          const newHeight = width / targetRatio;
          if (newHeight >= heightRange.min && newHeight <= heightRange.max) {
            height = newHeight;
          }
          // If neither adjustment works, keep original dimensions.
        }
      } else {
        // Height is too large relative to width, try to reduce height first.
        const newHeight = width / targetRatio;
        if (newHeight >= heightRange.min && newHeight <= heightRange.max) {
          height = newHeight;
        } else if (newHeight < heightRange.min) {
          // Height would be too small, increase width instead.
          const newWidth = height * targetRatio;
          if (newWidth >= widthRange.min && newWidth <= widthRange.max) {
            width = newWidth;
          }
          // If neither adjustment works, keep original dimensions.
        }
      }

      DebugLogger.logConditional(
        DEBUG_CONFIG.logShapeCreation && definition.id === 'rectangle',
        `🔧 Rectangle final dimensions: width=${width.toFixed(1)}, height=${height.toFixed(1)}, final ratio=${(width / height).toFixed(2)}`,
      );
    }

    return {
      width,
      height,
      sides: dims.sides,
    };
  }

  throw new Error(`Polygon shape ${definition.id} must have either radius or width/height defined`);
}

/** Path shapes: scaled by a fixed value or a random range (default 1.0). */
function generatePathDimensions(
  definition: ShapeDefinition,
  reduction: number,
  rng: DimensionRng,
): ShapeDimensions | null {
  const dims = definition.dimensions;

  let scaleValue: number;
  if (typeof dims.scale === 'number') {
    scaleValue = dims.scale;
  } else if (dims.scale && typeof dims.scale === 'object') {
    scaleValue = rng.randomBetween(dims.scale.min, dims.scale.max);
  } else {
    scaleValue = 1.0; // Default scale
  }

  return {
    path: dims.path,
    scale: scaleValue * reduction,
  };
}

/** Composite shapes: currently only the capsule, whose width is screw-count-driven. */
function generateCompositeDimensions(
  definition: ShapeDefinition,
  reduction: number,
  rng: DimensionRng,
): ShapeDimensions | null {
  if (definition.id !== 'capsule') {
    return null;
  }

  const dims = definition.dimensions;
  // Random number of screws determines width.
  const screwCount = Math.floor(rng.random() * 4) + 2; // 2-5 screws
  const screwRadius = UI_CONSTANTS.screws.radius;
  const spacing = 5;
  const width = screwCount * (screwRadius * 2) + (screwCount - 1) * spacing;

  const calculatedWidth = Math.round(width * reduction);
  const calculatedHeight = Math.round((dims.height as number) * reduction);

  // Ensure capsule width is always >= height for proper capsule geometry.
  const finalDimensions = {
    width: Math.max(calculatedWidth, calculatedHeight),
    height: calculatedHeight,
  };

  DebugLogger.logConditional(
    DEBUG_CONFIG.logCapsuleGeneration,
    `🔵 CAPSULE DIMENSIONS: screwCount=${screwCount}, width=${width}*${reduction}=${finalDimensions.width}, height=${dims.height}*${reduction}=${finalDimensions.height}`,
  );

  return finalDimensions;
}
