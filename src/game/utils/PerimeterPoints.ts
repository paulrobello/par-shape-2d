/**
 * Perimeter-point generation for screw placement (QA-003).
 *
 * Extracted verbatim from `Shape.getPerimeterPoints` (cc 30): the per-type math
 * is now a set of pure functions over shape geometry, so each is unit-testable
 * without a Matter.js body. `Shape.getPerimeterPoints` dispatches to these by
 * type; output is value-identical to the original (same formulas, same default
 * fallbacks).
 */
import { Vector2 } from '@/types/game';

/** Generate `count` points evenly spaced around a circle's perimeter. */
export function circlePerimeterPoints(center: Vector2, radius: number, count: number): Vector2[] {
  const points: Vector2[] = [];
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    points.push({
      x: center.x + Math.cos(angle) * radius,
      y: center.y + Math.sin(angle) * radius,
    });
  }
  return points;
}

/**
 * Generate `count` points evenly spaced along a rectangle's perimeter, walking
 * the top → right → bottom → left edges.
 */
export function rectanglePerimeterPoints(center: Vector2, width: number, height: number, count: number): Vector2[] {
  const points: Vector2[] = [];
  const perimeter = 2 * (width + height);

  for (let i = 0; i < count; i++) {
    const t = (i / count) * perimeter;
    let x: number;
    let y: number;

    if (t < width) {
      // Top edge
      x = center.x - width / 2 + t;
      y = center.y - height / 2;
    } else if (t < width + height) {
      // Right edge
      x = center.x + width / 2;
      y = center.y - height / 2 + (t - width);
    } else if (t < 2 * width + height) {
      // Bottom edge
      x = center.x + width / 2 - (t - width - height);
      y = center.y + height / 2;
    } else {
      // Left edge
      x = center.x - width / 2;
      y = center.y + height / 2 - (t - 2 * width - height);
    }

    points.push({ x, y });
  }
  return points;
}

/**
 * Generate `count` points evenly spaced along a regular polygon's perimeter.
 * Vertices carry the shape's rotation to match Matter.js orientation.
 */
export function polygonPerimeterPoints(
  center: Vector2,
  radius: number,
  sides: number,
  rotation: number,
  count: number,
): Vector2[] {
  const vertices: Vector2[] = [];
  for (let i = 0; i < sides; i++) {
    const angle = (i * Math.PI * 2) / sides + Math.PI / sides + rotation;
    vertices.push({
      x: center.x + Math.cos(angle) * radius,
      y: center.y + Math.sin(angle) * radius,
    });
  }

  // Distribute points along polygon edges.
  const points: Vector2[] = [];
  for (let i = 0; i < count; i++) {
    const edgeIndex = Math.floor((i / count) * vertices.length);
    const t = ((i / count) * vertices.length) % 1;
    const v1 = vertices[edgeIndex];
    const v2 = vertices[(edgeIndex + 1) % vertices.length];
    points.push({
      x: v1.x + (v2.x - v1.x) * t,
      y: v1.y + (v2.y - v1.y) * t,
    });
  }
  return points;
}

/**
 * Generate `count` points evenly spaced along a capsule's perimeter: two
 * straight edges joined by two semicircular caps.
 */
export function capsulePerimeterPoints(center: Vector2, width: number, height: number, count: number): Vector2[] {
  const points: Vector2[] = [];
  const radius = height / 2;
  const straight = width - 2 * radius;
  const perimeter = 2 * straight + 2 * Math.PI * radius;

  for (let i = 0; i < count; i++) {
    const t = (i / count) * perimeter;
    let x: number;
    let y: number;

    if (t < straight) {
      // Top straight edge
      x = center.x - width / 2 + radius + t;
      y = center.y - height / 2;
    } else if (t < straight + Math.PI * radius) {
      // Right semicircle
      const angle = -Math.PI / 2 + (t - straight) / radius;
      x = center.x + width / 2 - radius + Math.cos(angle) * radius;
      y = center.y + Math.sin(angle) * radius;
    } else if (t < 2 * straight + Math.PI * radius) {
      // Bottom straight edge
      x = center.x + width / 2 - radius - (t - (straight + Math.PI * radius));
      y = center.y + height / 2;
    } else {
      // Left semicircle
      const angle = Math.PI / 2 + (t - (2 * straight + Math.PI * radius)) / radius;
      x = center.x - width / 2 + radius + Math.cos(angle) * radius;
      y = center.y + Math.sin(angle) * radius;
    }

    points.push({ x, y });
  }
  return points;
}

/** Total perimeter length of a closed polygon defined by its vertices. */
function perimeterLength(vertices: { x: number; y: number }[]): number {
  let length = 0;
  for (let i = 0; i < vertices.length; i++) {
    const v1 = vertices[i];
    const v2 = vertices[(i + 1) % vertices.length];
    length += Math.sqrt(Math.pow(v2.x - v1.x, 2) + Math.pow(v2.y - v1.y, 2));
  }
  return length;
}

/** Point at `targetDistance` along a closed polygon, falling back to the last vertex. */
function pointAtDistance(vertices: { x: number; y: number }[], targetDistance: number): Vector2 {
  let currentDistance = 0;
  for (let i = 0; i < vertices.length; i++) {
    const v1 = vertices[i];
    const v2 = vertices[(i + 1) % vertices.length];
    const edgeLength = Math.sqrt(Math.pow(v2.x - v1.x, 2) + Math.pow(v2.y - v1.y, 2));

    if (currentDistance + edgeLength >= targetDistance) {
      const t = (targetDistance - currentDistance) / edgeLength;
      return {
        x: v1.x + (v2.x - v1.x) * t,
        y: v1.y + (v2.y - v1.y) * t,
      };
    }
    currentDistance += edgeLength;
  }

  // Fallback to last vertex.
  return { x: vertices[vertices.length - 1].x, y: vertices[vertices.length - 1].y };
}

/**
 * Generate `count` points evenly spaced along the perimeter of an arbitrary
 * closed vertex polygon (path-based shapes: arrow, chevron, star, horseshoe).
 * Returns `[]` when there are no vertices.
 */
export function vertexPathPerimeterPoints(
  vertices: { x: number; y: number }[] | undefined,
  count: number,
): Vector2[] {
  if (!vertices || vertices.length === 0) {
    return [];
  }

  const totalLength = perimeterLength(vertices);
  const points: Vector2[] = [];
  for (let i = 0; i < count; i++) {
    const targetDistance = (i / count) * totalLength;
    points.push(pointAtDistance(vertices, targetDistance));
  }
  return points;
}
