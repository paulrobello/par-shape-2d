/**
 * Editor preview body construction (QA-003).
 *
 * Extracted verbatim from `ShapeEditorManager.createShape` (cc 28): the 5-branch
 * `definition.physics.type` dispatch that builds a Matter.js body is now a set of
 * pure per-type functions, each unit-testable without the editor system. The
 * public `buildEditorShapeBody` dispatches by type exactly as `createShape` did;
 * output is value-identical (same `Bodies`/`Body`/`Vertices` calls, same defaults,
 * same `shapeType` strings). `createShape` now reduces to a single call.
 */
import { Bodies, Body, Vertices, Bounds } from 'matter-js';
import { Vector2 } from '@/types/game';
import { ShapeDefinition } from '@/types/shapes';
import { initializePolyDecomp, isPolyDecompInitialized } from '@/game/utils/PhysicsInit';

/** Resolved dimensions, as produced by `ShapeEditorManager.generateDimensions`. */
export interface EditorDimensionResult {
  width?: number;
  height?: number;
  radius?: number;
  sides?: number;
  path?: string;
  scale?: number;
}

/** Dimension snapshot handed to the `Shape` entity. */
export interface EditorShapeDimensions {
  width?: number;
  height?: number;
  radius?: number;
  sides?: number;
  vertices?: Vector2[];
}

/** Result of building an editor preview body for one shape definition. */
export interface EditorShapeBody {
  body: Body;
  shapeType: string;
  shapeDimensions: EditorShapeDimensions;
}

/** Circle body at `center`; `radius` defaults to 50 (the editor default). */
function buildCircleBody(center: Vector2, radius?: number): EditorShapeBody {
  const r = radius || 50;
  return {
    body: Bodies.circle(center.x, center.y, r),
    shapeType: 'circle',
    shapeDimensions: { radius: r },
  };
}

/** Regular polygon body (`sides` sides of `radius`). */
function buildPolygonBody(center: Vector2, radius: number, sides: number): EditorShapeBody {
  return {
    body: Bodies.polygon(center.x, center.y, sides, radius),
    shapeType: 'polygon',
    shapeDimensions: { radius, sides },
  };
}

/**
 * Path (fromVertices) body: parse the SVG-like path, optionally scale about its
 * centroid, recenter at the origin for relative positioning, then build a
 * concave-aware body. `shapeType` is 'star' (the path-shape fallback) and the
 * recentered vertices are returned for rendering.
 */
function buildPathBody(center: Vector2, dimensions: EditorDimensionResult): EditorShapeBody {
  // @ts-expect-error the @types lib is not up to date
  const pathVertices = Vertices.fromPath(dimensions.path);

  // Scale the vertices if scale is specified
  if (dimensions.scale && dimensions.scale !== 1 && dimensions.scale > 0) {
    const initialBounds = Bounds.create(pathVertices);
    const scaleCenter = {
      x: (initialBounds.min.x + initialBounds.max.x) / 2,
      y: (initialBounds.min.y + initialBounds.max.y) / 2,
    };
    Vertices.scale(pathVertices, dimensions.scale, dimensions.scale, scaleCenter);
  }

  // Center the vertices at origin for relative positioning
  const bounds = Bounds.create(pathVertices);
  const centerVertexX = (bounds.min.x + bounds.max.x) / 2;
  const centerVertexY = (bounds.min.y + bounds.max.y) / 2;
  Vertices.translate(pathVertices, { x: -centerVertexX, y: -centerVertexY }, 1);

  // Store original vertices for rendering (in local coordinates)
  const originalVertices: Vector2[] = pathVertices.map(v => ({ x: v.x, y: v.y }));

  // Ensure poly-decomp is initialized before creating physics body
  if (!isPolyDecompInitialized()) {
    initializePolyDecomp();
  }

  // Create physics body
  return {
    body: Bodies.fromVertices(center.x, center.y, [pathVertices], {}, true),
    shapeType: 'star', // Use 'star' as fallback type for path shapes
    shapeDimensions: { vertices: originalVertices },
  };
}

/** Capsule (composite) body: a rectangle with two circular end caps. */
function buildCapsuleBody(center: Vector2, width?: number, height?: number): EditorShapeBody {
  const finalWidth = width || 120;
  const finalHeight = height || 40;
  const radius = finalHeight / 2;
  const rectWidth = finalWidth - finalHeight;

  // Create the parts
  const rectangle = Bodies.rectangle(center.x, center.y, rectWidth, finalHeight);
  const leftCircle = Bodies.circle(center.x - rectWidth / 2, center.y, radius);
  const rightCircle = Bodies.circle(center.x + rectWidth / 2, center.y, radius);

  // Create composite body
  const body = Body.create({ parts: [rectangle, leftCircle, rightCircle] });
  Body.setPosition(body, { x: center.x, y: center.y });

  return {
    body,
    shapeType: 'capsule',
    shapeDimensions: { width: finalWidth, height: finalHeight },
  };
}

/** Default rectangle body; `width`/`height` default to 100. */
function buildRectangleBody(center: Vector2, width?: number, height?: number): EditorShapeBody {
  const finalWidth = width || 100;
  const finalHeight = height || 100;
  return {
    body: Bodies.rectangle(center.x, center.y, finalWidth, finalHeight),
    shapeType: 'rectangle',
    shapeDimensions: { width: finalWidth, height: finalHeight },
  };
}

/**
 * Build the editor preview body for a shape definition. Dispatches on
 * `definition.physics.type` exactly as `createShape` did; falls back to a
 * rectangle when no specific branch matches.
 */
export function buildEditorShapeBody(
  definition: ShapeDefinition,
  dimensions: EditorDimensionResult,
  center: Vector2,
): EditorShapeBody {
  if (definition.physics.type === 'circle') {
    // Circle shape
    return buildCircleBody(center, dimensions.radius);
  }
  if (definition.physics.type === 'polygon' && dimensions.radius && dimensions.sides) {
    // Polygon shape
    return buildPolygonBody(center, dimensions.radius, dimensions.sides);
  }
  if (definition.physics.type === 'fromVertices' && dimensions.path) {
    // Path shape - use fromVertices to create physics body
    return buildPathBody(center, dimensions);
  }
  if (definition.physics.type === 'composite' && definition.id.includes('capsule')) {
    // Capsule shape - create composite body like ShapeFactory
    return buildCapsuleBody(center, dimensions.width, dimensions.height);
  }
  // Rectangle/other shapes
  return buildRectangleBody(center, dimensions.width, dimensions.height);
}
