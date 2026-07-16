/**
 * Pure path-construction logic for rounded polygons.
 *
 * `GeometryRenderer` builds a rounded-polygon path in two sinks — a `Path2D`
 * (`createRoundedPolygonPath2D`) and a `CanvasRenderingContext2D`
 * (`createRoundedPolygonPath`) — and the corner-rounding algorithm was
 * duplicated verbatim across both. `Path2D` is also unavailable in the `node`
 * vitest environment. Both problems are solved by splitting the geometry
 * decision out here as a pure descriptor: `describeRoundedPolygonPath` returns
 * the ordered path operations, and each sink replays them into its target.
 *
 * Extracted verbatim (QA-006) from `GeometryRenderer`; the edge-vector math,
 * the `safeRadius = min(radius, len1/2, len2/2)` clamp, the `Math.max(3, …)`
 * floor, and the closed/open/degenerate branching are unchanged.
 */

/** A single path operation emitted while constructing a rounded polygon. */
export type RoundedPolyOp =
  | { op: 'moveTo'; x: number; y: number }
  | { op: 'lineTo'; x: number; y: number }
  | { op: 'quadraticCurveTo'; cpx: number; cpy: number; x: number; y: number }
  | { op: 'closePath' };

/**
 * Describe a rounded-polygon path as an ordered list of plain path operations,
 * without touching `Path2D` or a canvas context. Behavior-identical to the
 * corner-rounding algorithm previously inlined (twice) in `GeometryRenderer`.
 *
 * @param points       Polygon vertices.
 * @param cornerRadius Desired corner radius; floored to ≥ 3px and clamped
 *                     per-edge to no more than half the adjacent edge length.
 * @param closed       Whether the path closes back to the first vertex (default true).
 * @returns Ordered path operations for a sink to replay.
 */
export function describeRoundedPolygonPath(
  points: { x: number; y: number }[],
  cornerRadius: number,
  closed: boolean = true
): RoundedPolyOp[] {
  const ops: RoundedPolyOp[] = [];

  if (points.length < 2) return ops;

  // Ensure we have a meaningful radius (minimum 3px to avoid invisible corners)
  const radius = Math.max(3, cornerRadius);

  if (radius <= 0 || points.length < 3) {
    // No rounding or insufficient points, draw regular polygon
    ops.push({ op: 'moveTo', x: points[0].x, y: points[0].y });
    for (let i = 1; i < points.length; i++) {
      ops.push({ op: 'lineTo', x: points[i].x, y: points[i].y });
    }
    if (closed) {
      ops.push({ op: 'closePath' });
    }
    return ops;
  }

  if (closed) {
    // For closed polygons, process all corners
    for (let i = 0; i < points.length; i++) {
      const current = points[i];
      const next = points[(i + 1) % points.length];
      const prev = points[(i - 1 + points.length) % points.length];

      // Calculate edge vectors
      const edge1x = current.x - prev.x;
      const edge1y = current.y - prev.y;
      const edge2x = next.x - current.x;
      const edge2y = next.y - current.y;

      // Calculate edge lengths
      const len1 = Math.sqrt(edge1x * edge1x + edge1y * edge1y);
      const len2 = Math.sqrt(edge2x * edge2x + edge2y * edge2y);

      if (len1 > 0 && len2 > 0) {
        // Calculate safe radius (can't be more than half of either edge)
        const safeRadius = Math.min(radius, len1 / 2, len2 / 2);

        // Calculate unit vectors
        const u1x = edge1x / len1;
        const u1y = edge1y / len1;
        const u2x = edge2x / len2;
        const u2y = edge2y / len2;

        // Calculate corner start and end points
        const cornerStartX = current.x - u1x * safeRadius;
        const cornerStartY = current.y - u1y * safeRadius;
        const cornerEndX = current.x + u2x * safeRadius;
        const cornerEndY = current.y + u2y * safeRadius;

        if (i === 0) {
          // Start the path at the first corner start
          ops.push({ op: 'moveTo', x: cornerStartX, y: cornerStartY });
        } else {
          // Draw line to this corner's start
          ops.push({ op: 'lineTo', x: cornerStartX, y: cornerStartY });
        }

        // Draw the rounded corner using quadratic curve
        ops.push({ op: 'quadraticCurveTo', cpx: current.x, cpy: current.y, x: cornerEndX, y: cornerEndY });
      } else {
        // Degenerate edge, just draw to the point
        if (i === 0) {
          ops.push({ op: 'moveTo', x: current.x, y: current.y });
        } else {
          ops.push({ op: 'lineTo', x: current.x, y: current.y });
        }
      }
    }

    ops.push({ op: 'closePath' });
  } else {
    // For open paths, start at first point
    ops.push({ op: 'moveTo', x: points[0].x, y: points[0].y });

    // Process middle points only (skip first and last)
    for (let i = 1; i < points.length - 1; i++) {
      const current = points[i];
      const next = points[i + 1];
      const prev = points[i - 1];

      // Calculate edge vectors
      const edge1x = current.x - prev.x;
      const edge1y = current.y - prev.y;
      const edge2x = next.x - current.x;
      const edge2y = next.y - current.y;

      // Calculate edge lengths
      const len1 = Math.sqrt(edge1x * edge1x + edge1y * edge1y);
      const len2 = Math.sqrt(edge2x * edge2x + edge2y * edge2y);

      if (len1 > 0 && len2 > 0) {
        // Calculate safe radius
        const safeRadius = Math.min(radius, len1 / 2, len2 / 2);

        // Calculate unit vectors
        const u1x = edge1x / len1;
        const u1y = edge1y / len1;
        const u2x = edge2x / len2;
        const u2y = edge2y / len2;

        // Calculate corner points
        const cornerStartX = current.x - u1x * safeRadius;
        const cornerStartY = current.y - u1y * safeRadius;
        const cornerEndX = current.x + u2x * safeRadius;
        const cornerEndY = current.y + u2y * safeRadius;

        // Draw to corner start, then curve around corner
        ops.push({ op: 'lineTo', x: cornerStartX, y: cornerStartY });
        ops.push({ op: 'quadraticCurveTo', cpx: current.x, cpy: current.y, x: cornerEndX, y: cornerEndY });
      } else {
        // Degenerate edge, just draw to the point
        ops.push({ op: 'lineTo', x: current.x, y: current.y });
      }
    }

    // Draw to final point
    ops.push({ op: 'lineTo', x: points[points.length - 1].x, y: points[points.length - 1].y });
  }

  return ops;
}
