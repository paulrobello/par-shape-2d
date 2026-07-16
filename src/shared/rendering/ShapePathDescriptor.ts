/**
 * Pure decision logic for {@link ShapeRenderer.getShapePath}.
 *
 * `getShapePath` builds a `Path2D` per shape type, but `Path2D` is unavailable in
 * the `node` vitest environment, so the branching — which geometry kind applies,
 * the origin-relative vertex math, and the per-category corner radii — is split
 * out here as a pure descriptor that is fully unit-testable without any canvas.
 * `ShapeRenderer` consumes the descriptor to construct the actual `Path2D`.
 *
 * Extracted verbatim (QA-003) from `ShapeRenderer.getShapePath`; the geometry
 * values, corner radii (12 for the polygon family, 8 for custom ≥3-vertex
 * shapes), and origin-relative coordinate convention are unchanged.
 */

/** Narrow structural slice of RenderableShape the path decision reads. */
export interface ShapePathInput {
  type: string;
  position: { x: number; y: number };
  vertices?: { x: number; y: number }[];
  radius?: number;
  width?: number;
  height?: number;
}

/** Decides how a shape's Path2D is constructed. */
export type ShapePathDescriptor =
  /** Circle centered at the origin; transform positions it. */
  | { kind: 'circle'; radius: number }
  /** Axis-aligned rectangle centered at the origin. */
  | { kind: 'rectangle'; width: number; height: number }
  /** Capsule centered at the origin. */
  | { kind: 'capsule'; width: number; height: number }
  /** Rounded polygon from origin-relative vertices (polygon family + custom ≥3). */
  | { kind: 'roundedPolygon'; vertices: { x: number; y: number }[]; cornerRadius: number }
  /** Raw moveTo/lineTo path over origin-relative vertices (custom <3 vertices). */
  | { kind: 'vertexPath'; vertices: { x: number; y: number }[] }
  /** No drawable geometry (e.g. circle without a radius). Renders as an empty Path2D. */
  | { kind: 'empty' };

/** Shape types rendered as a rounded polygon at cornerRadius 12. */
const POLYGON_TYPES = new Set([
  'polygon',
  'triangle',
  'pentagon',
  'hexagon',
  'heptagon',
  'octagon',
]);

/** Corner radius for the polygon type family. */
const POLYGON_CORNER_RADIUS = 12;
/** Corner radius for custom (default-case) ≥3-vertex shapes. */
const CUSTOM_CORNER_RADIUS = 8;

/**
 * Convert world-coordinate vertices to origin-relative coordinates by
 * subtracting the shape position. Transform application positions the path.
 */
export function toRelativeVertices(shape: ShapePathInput): { x: number; y: number }[] {
  return (shape.vertices ?? []).map(v => ({
    x: v.x - shape.position.x,
    y: v.y - shape.position.y,
  }));
}

/**
 * Decide which path geometry applies to a shape, without constructing any
 * `Path2D`. Behavior-identical to the per-type dispatch previously inlined in
 * `ShapeRenderer.getShapePath`.
 */
export function describeShapePath(shape: ShapePathInput): ShapePathDescriptor {
  const { type } = shape;

  if (type === 'circle') {
    return shape.radius
      ? { kind: 'circle', radius: shape.radius }
      : { kind: 'empty' };
  }

  if (type === 'rectangle' || type === 'square') {
    return shape.width && shape.height
      ? { kind: 'rectangle', width: shape.width, height: shape.height }
      : { kind: 'empty' };
  }

  if (POLYGON_TYPES.has(type)) {
    if (shape.vertices && shape.vertices.length > 0) {
      return { kind: 'roundedPolygon', vertices: toRelativeVertices(shape), cornerRadius: POLYGON_CORNER_RADIUS };
    }
    return { kind: 'empty' };
  }

  if (type === 'capsule') {
    return shape.width && shape.height
      ? { kind: 'capsule', width: shape.width, height: shape.height }
      : { kind: 'empty' };
  }

  // default — custom shapes drawn from vertices
  if (shape.vertices && shape.vertices.length > 0) {
    const relativeVertices = toRelativeVertices(shape);
    return relativeVertices.length >= 3
      ? { kind: 'roundedPolygon', vertices: relativeVertices, cornerRadius: CUSTOM_CORNER_RADIUS }
      : { kind: 'vertexPath', vertices: relativeVertices };
  }

  return { kind: 'empty' };
}
