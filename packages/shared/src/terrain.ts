// The Clovervale project.
// Copyright 2026 imacat.
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.
//
// Authors:
//   imacat@mail.imacat.idv.tw (imacat), 2026/11/18
// AI assistance: Claude Code (Anthropic)

/**
 * @module shared/terrain What stands in the way of the players, and how it
 *   stops them.
 *
 * Everything here that decides where a player ends up uses only the
 * arithmetic that gives the same result to the last bit in every
 * JavaScript engine, so that a browser and the server agree exactly.
 */

import type { GroundVector } from './movement.ts';
import { createShapeGeometry, measureFromSegment } from './shapes.ts';
import type { Pose, Shape, ShapeGeometry } from './shapes.ts';

export { findTurn, placePoint, turnVector } from './shapes.ts';
export type { BoxShape, CircleShape, Pose, Shape, Turn } from './shapes.ts';

/** The radius of the body of a player on the ground, in meters. */
export const PLAYER_RADIUS = 0.3;

/**
 * How far a player may reach into an obstacle or into a villager who
 * pushes the players aside, such as Toby, and still count as only touching
 * it, in meters, to allow for rounding.
 */
export const OVERLAP_TOLERANCE = 1e-9;

/** The most times a move is pushed out of the obstacles in its way. */
const PUSH_PASSES = 4;

/**
 * How far apart a walk is looked at for whether it stays within a boundary
 * where it runs onto its road, in meters.
 */
const BOUNDARY_PATH_STEP = 0.25;

/**
 * The number of halvings that find where the road of a boundary leaves its
 * circle.
 */
const MOUTH_HALVINGS = 60;

/**
 * A straight road that leads out of a boundary toward +Z, square with the
 * Z axis, from the middle of the boundary to its end, where players walk on
 * beyond its edge.
 */
export interface BoundaryCorridor {
  /** Half the width of the road, in meters. */
  readonly halfWidth: number;
  /**
   * How far the end of the road lies from the middle of the boundary,
   * toward +Z, in meters.
   */
  readonly length: number;
}

/**
 * The edge on the ground around a middle that players cannot leave: a
 * circle, or an outline round the middle, with or without a straight road
 * that leads out of it toward +Z.
 */
export interface Boundary {
  /** The middle along the X axis, in meters. */
  readonly x: number;
  /** The middle along the Z axis, in meters. */
  readonly z: number;
  /**
   * The radius of the circle, in meters: the edge, for a boundary without
   * an outline, or how far out from the middle its outline lies at most.
   */
  readonly radius: number;
  /**
   * The outline of the edge, if it is not the circle: the corners of a
   * polygon in the world, in order around it, every point of which is seen
   * from the middle along a straight line that stays within it.
   */
  readonly outline?: readonly GroundVector[];
  /** The road that leads out of the circle or the outline, if any. */
  readonly corridor?: BoundaryCorridor;
  /**
   * The ground beyond the circle or the outline that players walk on as
   * well, if any: the corners of a polygon in the world, in order around
   * it, of any shape.
   */
  readonly annex?: readonly GroundVector[];
}

/** A point, as the position of a player that can be changed in place. */
interface Spot {
  /** The position along the X axis, in meters. */
  x: number;
  /** The position along the Z axis, in meters. */
  z: number;
}

/** The axis-aligned box around an outline, in the world. */
interface OutlineBounds {
  /** The least position along the X axis, in meters. */
  readonly minX: number;
  /** The greatest position along the X axis, in meters. */
  readonly maxX: number;
  /** The least position along the Z axis, in meters. */
  readonly minZ: number;
  /** The greatest position along the Z axis, in meters. */
  readonly maxZ: number;
}

/** The boxes around the outlines already looked at, by outline. */
const OUTLINE_BOUNDS = new WeakMap<readonly GroundVector[], OutlineBounds>();

/**
 * Measures the square of how far a point lies from the box around an
 * outline, a cheap least distance from the outline for a point outside it.
 *
 * @param {GroundVector} point - The point.
 * @param {readonly GroundVector[]} outline - The corners of the outline.
 * @returns {number} The square of the distance, in square meters, 0 within
 *   the box.
 */
function measureFromBounds(
  point: GroundVector,
  outline: readonly GroundVector[],
): number {
  let bounds: OutlineBounds | undefined = OUTLINE_BOUNDS.get(outline);
  if (bounds === undefined) {
    bounds = {
      minX: Math.min(...outline.map(({ x }: GroundVector) => x)),
      maxX: Math.max(...outline.map(({ x }: GroundVector) => x)),
      minZ: Math.min(...outline.map(({ z }: GroundVector) => z)),
      maxZ: Math.max(...outline.map(({ z }: GroundVector) => z)),
    };
    OUTLINE_BOUNDS.set(outline, bounds);
  }
  const dx: number = Math.max(bounds.minX - point.x, 0, point.x - bounds.maxX);
  const dz: number = Math.max(bounds.minZ - point.z, 0, point.z - bounds.maxZ);
  return dx * dx + dz * dz;
}

/**
 * Measures how far out from its middle the edge of a boundary lies in a
 * direction, alike to the last bit in every JavaScript engine: its circle
 * or its outline, or, where its road leads on beyond that, the side or the
 * end of its road.
 *
 * @param {Boundary} boundary - The boundary.
 * @param {GroundVector} direction - The direction, of any length but zero.
 * @returns {number} The distance from the middle to the edge, in meters,
 *   the radius of the boundary in any direction if it has neither an
 *   outline nor a road, or for a direction of zero length.
 */
export function measureBoundaryReach(
  boundary: Boundary,
  direction: GroundVector,
): number {
  return Math.max(
    measureEdgeReach(boundary, direction),
    measureCorridorReach(boundary, direction),
  );
}

/**
 * Measures how far out from its middle the circle or the outline of a
 * boundary lies in a direction, alike to the last bit in every JavaScript
 * engine, leaving out its road.
 *
 * @param {Boundary} boundary - The boundary.
 * @param {GroundVector} direction - The direction, of any length but zero.
 * @returns {number} The distance from the middle to the circle or the
 *   outline, in meters, the radius of the boundary in any direction if it
 *   has no outline, or for a direction of zero length.
 */
function measureEdgeReach(
  boundary: Boundary,
  direction: GroundVector,
): number {
  const outline: readonly GroundVector[] | undefined = boundary.outline;
  const length: number = Math.sqrt(
    direction.x * direction.x + direction.z * direction.z,
  );
  if (outline === undefined || length === 0) {
    return boundary.radius;
  }
  let farthest = 0;
  outline.forEach((start: GroundVector, index: number) => {
    const end: GroundVector = outline[(index + 1) % outline.length] ?? start;
    const ex: number = end.x - start.x;
    const ez: number = end.z - start.z;
    const wx: number = start.x - boundary.x;
    const wz: number = start.z - boundary.z;
    const across: number = direction.x * ez - direction.z * ex;
    if (across === 0) {
      return;
    }
    const out: number = (wx * ez - wz * ex) / across;
    const along: number = (wx * direction.z - wz * direction.x) / across;
    if (out > 0 && along >= 0 && along <= 1) {
      farthest = Math.max(farthest, out);
    }
  });
  return farthest * length;
}

/**
 * Measures how far out from the middle of a boundary its road reaches in a
 * direction, alike to the last bit in every JavaScript engine.
 *
 * @param {Boundary} boundary - The boundary.
 * @param {GroundVector} direction - The direction, of any length.
 * @returns {number} The distance from the middle to where the direction
 *   leaves the road, by its side or its end, in meters, or 0 if the
 *   boundary has no road, for a direction that does not lead toward +Z,
 *   or for a direction of zero length.
 */
function measureCorridorReach(
  boundary: Boundary,
  direction: GroundVector,
): number {
  const corridor: BoundaryCorridor | undefined = boundary.corridor;
  if (corridor === undefined || direction.z <= 0) {
    return 0;
  }
  const length: number = Math.sqrt(
    direction.x * direction.x + direction.z * direction.z,
  );
  const toEnd: number = (corridor.length * length) / direction.z;
  if (direction.x === 0) {
    return toEnd;
  }
  return Math.min(
    toEnd,
    (corridor.halfWidth * length) / Math.abs(direction.x),
  );
}

/**
 * Tells whether a point lies on the road of a boundary, with some room
 * from its sides and its end.
 *
 * @param {GroundVector} offset - The point, from the middle of the
 *   boundary.
 * @param {BoundaryCorridor | undefined} corridor - The road, if any.
 * @param {number} least - The room the point must have from the sides and
 *   the end of the road, in meters.
 * @returns {boolean} Whether it does, false if there is no road.
 */
function isOnCorridor(
  offset: GroundVector,
  corridor: BoundaryCorridor | undefined,
  least: number,
): boolean {
  return (
    corridor !== undefined &&
    Math.abs(offset.x) <= corridor.halfWidth - least &&
    offset.z >= 0 &&
    offset.z <= corridor.length - least
  );
}

/**
 * Tells whether a point lies on the ground beyond the edge of a boundary
 * that players walk on as well, with some room from its edge.
 *
 * @param {GroundVector} point - The point, in the world.
 * @param {(readonly GroundVector[]) | undefined} annex - The outline of
 *   the ground, if any.
 * @param {number} least - The room the point must have from the edge of
 *   the ground, in meters.
 * @returns {boolean} Whether it does, false if there is no such ground.
 */
function isInAnnex(
  point: GroundVector,
  annex: readonly GroundVector[] | undefined,
  least: number,
): boolean {
  if (annex === undefined) {
    return false;
  }
  // Outside the box around the ground, the point lies outside it, at least
  // as far from it as from the box.
  const outside: number = measureFromBounds(point, annex);
  if (outside > 0 && (least >= 0 || outside > least * least)) {
    return false;
  }
  return measureOutlineDepth(point, annex) >= least;
}

/**
 * Finds the corner where the circle or the outline of a boundary meets a
 * side of its road, at the mouth of the road: for an outline, the
 * farthest out along the road that it crosses that side.
 *
 * @param {Boundary} boundary - The boundary, with a road.
 * @param {number} side - The side of the road: 1 for the side toward +X,
 *   or -1 for the side toward -X.
 * @returns {GroundVector} The corner, as an offset from the middle of the
 *   boundary, on the side of the road.
 * @throws {Error} If the boundary has no road.
 */
export function findCorridorMouth(
  boundary: Boundary,
  side: number,
): GroundVector {
  const corridor: BoundaryCorridor | undefined = boundary.corridor;
  if (corridor === undefined) {
    throw new Error('The boundary has no road.');
  }
  const outline: readonly GroundVector[] | undefined = boundary.outline;
  if (outline !== undefined) {
    const across: number = side * corridor.halfWidth;
    let mouth = -Infinity;
    outline.forEach((start: GroundVector, index: number) => {
      const end: GroundVector = outline[(index + 1) % outline.length] ?? start;
      const from: number = start.x - boundary.x - across;
      const to: number = end.x - boundary.x - across;
      if (from === to || (from > 0 && to > 0) || (from < 0 && to < 0)) {
        return;
      }
      const share: number = from / (from - to);
      mouth = Math.max(
        mouth,
        start.z + (end.z - start.z) * share - boundary.z,
      );
    });
    return { x: across, z: mouth };
  }
  const findDirection = (turn: number): GroundVector => ({
    x: side * Math.sin(turn),
    z: Math.cos(turn),
  });
  let near = 0;
  let far: number = Math.PI / 2;
  for (let step = 0; step < MOUTH_HALVINGS; step++) {
    const middle: number = (near + far) / 2;
    const across: number =
      measureEdgeReach(boundary, findDirection(middle)) * Math.sin(middle);
    if (across > corridor.halfWidth) {
      far = middle;
    } else {
      near = middle;
    }
  }
  const reach: number = measureEdgeReach(boundary, findDirection(far));
  return { x: side * corridor.halfWidth, z: reach * Math.cos(far) };
}

/**
 * Finds where a shape of a model lies in the world.
 *
 * @param {Pose} pose - Where the model stands, and which way it faces.
 * @param {Shape} shape - The shape, as the model has it before it is
 *   placed.
 * @returns {Shape} The shape in the world.
 */
export function placeShape(pose: Pose, shape: Shape): Shape {
  return createShapeGeometry(shape).place(pose);
}

/**
 * The ground the players walk on: the obstacles that stand in their way,
 * and the boundary they cannot leave.
 *
 * Players do not stand in the way of each other.
 */
export class Terrain {
  /** The shapes of the obstacles, in the world. */
  readonly shapes: readonly Shape[];
  /** The boundary the players cannot leave. */
  readonly boundary: Boundary;
  readonly #obstacles: readonly ShapeGeometry[];

  /**
   * Lays out the ground.
   *
   * @param {readonly Shape[]} shapes - The shapes of the obstacles.
   * @param {Boundary} boundary - The boundary the players cannot leave.
   */
  constructor(shapes: readonly Shape[], boundary: Boundary) {
    this.shapes = shapes;
    this.boundary = boundary;
    this.#obstacles = shapes.map(createShapeGeometry);
  }

  /**
   * Finds where a player that walks from one point toward another ends
   * up, with the obstacles in its way.
   *
   * A player that walks into an obstacle at an angle slides along it, and
   * one that walks straight into it stops.  A player stays where it is if
   * the obstacles leave it no room.
   *
   * @param {GroundVector} from - Where the player stands, clear of the
   *   obstacles.
   * @param {GroundVector} to - Where the player would be with nothing in its
   *   way.
   * @returns {GroundVector} Where the player ends up, clear of the
   *   obstacles and within the boundary.
   */
  resolveMove(from: GroundVector, to: GroundVector): GroundVector {
    const spot: Spot = { x: to.x, z: to.z };
    for (let pass = 0; pass < PUSH_PASSES; pass++) {
      let isPushed = false;
      for (const obstacle of this.#obstacles) {
        if (pushOut(spot, obstacle)) {
          isPushed = true;
        }
      }
      if (keepWithin(spot, this.boundary)) {
        isPushed = true;
      }
      if (!isPushed) {
        break;
      }
    }
    if (!this.isClear(spot)) {
      return { x: from.x, z: from.z };
    }
    return { x: spot.x, z: spot.z };
  }

  /**
   * Tells whether a player can stand at a point.
   *
   * @param {GroundVector} point - The point.
   * @param {number} [clearance] - The least room the player must have
   *   between itself and every obstacle and the boundary, in meters, or
   *   none by default, when merely touching is clear.
   * @returns {boolean} Whether the player has that room there.
   */
  isClear(point: GroundVector, clearance = 0): boolean {
    const least: number = PLAYER_RADIUS + clearance - OVERLAP_TOLERANCE;
    for (const obstacle of this.#obstacles) {
      const { shape, reach } = obstacle;
      const dx: number = point.x - shape.x;
      const dz: number = point.z - shape.z;
      if (Math.abs(dx) >= reach + least || Math.abs(dz) >= reach + least) {
        continue;
      }
      if (obstacle.measureFromPoint(point) < least) {
        return false;
      }
    }
    return isWithin(point, this.boundary, least);
  }

  /**
   * Tells whether a player can walk in a straight line from one point to
   * another without touching anything.
   *
   * @param {GroundVector} from - Where the walk starts.
   * @param {GroundVector} to - Where the walk ends.
   * @param {number} [clearance] - The least room the player must have
   *   along the way between itself and every obstacle and the boundary, in
   *   meters, or none by default, when merely touching is clear.
   * @returns {boolean} Whether the player has that room all the way.
   */
  isPathClear(
    from: GroundVector,
    to: GroundVector,
    clearance = 0,
  ): boolean {
    const least: number = PLAYER_RADIUS + clearance - OVERLAP_TOLERANCE;
    for (const obstacle of this.#obstacles) {
      const { shape, reach } = obstacle;
      const distance: number = measureFromSegment(shape.x, shape.z, from, to);
      if (distance >= reach + least) {
        continue;
      }
      if (obstacle.measureFromPath(from, to) < least) {
        return false;
      }
    }
    return isPathWithin(from, to, this.boundary, least);
  }
}

/**
 * Tells whether a player at a point has some room within the boundary.
 *
 * @param {GroundVector} point - The point.
 * @param {Boundary} boundary - The boundary.
 * @param {number} least - The room the center of the player must have from
 *   the boundary, in meters.
 * @returns {boolean} Whether it has.
 */
function isWithin(
  point: GroundVector,
  boundary: Boundary,
  least: number,
): boolean {
  const offset: GroundVector = {
    x: point.x - boundary.x,
    z: point.z - boundary.z,
  };
  if (
    isOnCorridor(offset, boundary.corridor, least) ||
    isInAnnex(point, boundary.annex, least)
  ) {
    return true;
  }
  const outline: readonly GroundVector[] | undefined = boundary.outline;
  if (outline !== undefined) {
    return measureOutlineDepth(point, outline) >= least;
  }
  const distance: number = Math.sqrt(
    offset.x * offset.x + offset.z * offset.z,
  );
  return distance <= boundary.radius - least;
}

/**
 * Finds the nearest point of a line segment to a point.
 *
 * @param {GroundVector} point - The point.
 * @param {GroundVector} start - One end of the segment.
 * @param {GroundVector} end - The other end of the segment.
 * @returns {GroundVector} The nearest point of the segment.
 */
function findNearestOnSegment(
  point: GroundVector,
  start: GroundVector,
  end: GroundVector,
): GroundVector {
  const dx: number = end.x - start.x;
  const dz: number = end.z - start.z;
  const length: number = dx * dx + dz * dz;
  let along = 0;
  if (length > 0) {
    along = ((point.x - start.x) * dx + (point.z - start.z) * dz) / length;
    along = Math.min(Math.max(along, 0), 1);
  }
  return { x: start.x + along * dx, z: start.z + along * dz };
}

/**
 * Tells whether a point lies inside an outline.
 *
 * @param {GroundVector} point - The point.
 * @param {readonly GroundVector[]} outline - The corners of the outline, in
 *   order around it.
 * @returns {boolean} Whether it does.
 */
export function isInsideOutline(
  point: GroundVector,
  outline: readonly GroundVector[],
): boolean {
  let isInside = false;
  outline.forEach((start: GroundVector, index: number) => {
    const end: GroundVector = outline[(index + 1) % outline.length] ?? start;
    if (
      start.z > point.z !== end.z > point.z &&
      point.x <
        start.x +
          ((end.x - start.x) * (point.z - start.z)) / (end.z - start.z)
    ) {
      isInside = !isInside;
    }
  });
  return isInside;
}

/**
 * Finds the nearest point of an outline to a point.
 *
 * @param {GroundVector} point - The point.
 * @param {readonly GroundVector[]} outline - The corners of the outline, in
 *   order around it.
 * @returns {[GroundVector, number, number]} The nearest point, the square
 *   of its distance from the point, and the index of the corner its side
 *   starts at.
 */
function findNearestOnOutline(
  point: GroundVector,
  outline: readonly GroundVector[],
): [GroundVector, number, number] {
  let nearest: GroundVector = point;
  let least = Infinity;
  let side = 0;
  outline.forEach((start: GroundVector, index: number) => {
    const end: GroundVector = outline[(index + 1) % outline.length] ?? start;
    const on: GroundVector = findNearestOnSegment(point, start, end);
    const dx: number = point.x - on.x;
    const dz: number = point.z - on.z;
    const square: number = dx * dx + dz * dz;
    if (square < least) {
      nearest = on;
      least = square;
      side = index;
    }
  });
  return [nearest, least, side];
}

/**
 * Measures how far inside an outline a point lies.
 *
 * @param {GroundVector} point - The point.
 * @param {readonly GroundVector[]} outline - The corners of the outline, in
 *   order around it.
 * @returns {number} The distance from the point to the nearest point of the
 *   outline, in meters, negative outside it.
 */
function measureOutlineDepth(
  point: GroundVector,
  outline: readonly GroundVector[],
): number {
  const [, square] = findNearestOnOutline(point, outline);
  const distance: number = Math.sqrt(square);
  return isInsideOutline(point, outline) ? distance : -distance;
}

/**
 * Tells whether two line segments cross each other.
 *
 * @param {GroundVector} a - One end of the first segment.
 * @param {GroundVector} b - The other end of the first segment.
 * @param {GroundVector} c - One end of the second segment.
 * @param {GroundVector} d - The other end of the second segment.
 * @returns {boolean} Whether each runs from one side of the other to the
 *   other side.
 */
function isCrossing(
  a: GroundVector,
  b: GroundVector,
  c: GroundVector,
  d: GroundVector,
): boolean {
  const turn = (
    from: GroundVector,
    to: GroundVector,
    point: GroundVector,
  ): number =>
    (to.x - from.x) * (point.z - from.z) -
    (to.z - from.z) * (point.x - from.x);
  return (
    turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0
  );
}

/**
 * Tells whether a walk in a straight line between two points within an
 * outline keeps some room from it all the way.
 *
 * @param {GroundVector} from - Where the walk starts.
 * @param {GroundVector} to - Where the walk ends.
 * @param {readonly GroundVector[]} outline - The corners of the outline, in
 *   order around it.
 * @param {number} least - The room the walk must keep from the outline, in
 *   meters.
 * @returns {boolean} Whether it crosses no side of the outline, and keeps
 *   that room from every side.
 */
function isPathWithinOutline(
  from: GroundVector,
  to: GroundVector,
  outline: readonly GroundVector[],
  least: number,
): boolean {
  return outline.every((start: GroundVector, index: number) => {
    const end: GroundVector = outline[(index + 1) % outline.length] ?? start;
    if (isCrossing(from, to, start, end)) {
      return false;
    }
    return (
      Math.min(
        measureFromSegment(from.x, from.z, start, end),
        measureFromSegment(to.x, to.z, start, end),
        measureFromSegment(start.x, start.z, from, to),
        measureFromSegment(end.x, end.z, from, to),
      ) >= least
    );
  });
}

/**
 * Tells whether a player that walks in a straight line from one point to
 * another keeps some room within the boundary all the way.
 *
 * @param {GroundVector} from - Where the walk starts.
 * @param {GroundVector} to - Where the walk ends.
 * @param {Boundary} boundary - The boundary.
 * @param {number} least - The room the center of the player must have from
 *   the boundary, in meters.
 * @returns {boolean} Whether it keeps that room at both ends; between two
 *   points within an outline, all the way from it; and otherwise, within a
 *   boundary with an outline, a road or ground beyond its edge, at every
 *   point along the walk a quarter of a meter or less from the next.
 */
function isPathWithin(
  from: GroundVector,
  to: GroundVector,
  boundary: Boundary,
  least: number,
): boolean {
  if (!isWithin(from, boundary, least) || !isWithin(to, boundary, least)) {
    return false;
  }
  const outline: readonly GroundVector[] | undefined = boundary.outline;
  // A walk between two points within a circle stays within it.
  if (
    outline === undefined &&
    boundary.corridor === undefined &&
    boundary.annex === undefined
  ) {
    return true;
  }
  if (
    outline !== undefined &&
    measureOutlineDepth(from, outline) >= least &&
    measureOutlineDepth(to, outline) >= least
  ) {
    return isPathWithinOutline(from, to, outline, least);
  }
  const dx: number = to.x - from.x;
  const dz: number = to.z - from.z;
  const steps: number = Math.ceil(
    Math.sqrt(dx * dx + dz * dz) / BOUNDARY_PATH_STEP,
  );
  for (let step = 1; step < steps; step++) {
    const share: number = step / steps;
    const point: GroundVector = {
      x: from.x + dx * share,
      z: from.z + dz * share,
    };
    if (!isWithin(point, boundary, least)) {
      return false;
    }
  }
  return true;
}

/**
 * Pushes a player out of an obstacle it reaches into, the shortest way.
 *
 * @param {Spot} spot - Where the player is, which changes to where it is
 *   pushed to.
 * @param {ShapeGeometry} obstacle - The obstacle.
 * @returns {boolean} Whether the player was pushed.
 */
function pushOut(spot: Spot, obstacle: ShapeGeometry): boolean {
  const { shape, reach } = obstacle;
  const dx: number = spot.x - shape.x;
  const dz: number = spot.z - shape.z;
  const limit: number = reach + PLAYER_RADIUS;
  if (Math.abs(dx) >= limit || Math.abs(dz) >= limit) {
    return false;
  }
  const pushed: GroundVector | null = obstacle.pushOut(spot, PLAYER_RADIUS);
  if (pushed === null) {
    return false;
  }
  spot.x = pushed.x;
  spot.z = pushed.z;
  return true;
}

/**
 * Finds where a player is pulled back within an outline, as near as it can
 * stand to where it is: from the nearest point of the outline, the room of
 * a player in.
 *
 * @param {GroundVector} point - Where the player is.
 * @param {readonly GroundVector[]} outline - The corners of the outline, in
 *   order around it.
 * @returns {GroundVector} Where the player is pulled back to.
 */
function pullIntoOutline(
  point: GroundVector,
  outline: readonly GroundVector[],
): GroundVector {
  const [nearest, square, side] = findNearestOnOutline(point, outline);
  const distance: number = Math.sqrt(square);
  let inX: number = nearest.x - point.x;
  let inZ: number = nearest.z - point.z;
  if (distance > 0 && isInsideOutline(point, outline)) {
    inX = -inX;
    inZ = -inZ;
  }
  let length: number = distance;
  if (distance === 0) {
    // On the outline, in square from its side.
    const start: GroundVector = outline[side] ?? point;
    const end: GroundVector = outline[(side + 1) % outline.length] ?? start;
    let area = 0;
    outline.forEach((from: GroundVector, index: number) => {
      const to: GroundVector = outline[(index + 1) % outline.length] ?? from;
      area += from.x * to.z - to.x * from.z;
    });
    const turn: number = area > 0 ? 1 : -1;
    inX = -(end.z - start.z) * turn;
    inZ = (end.x - start.x) * turn;
    length = Math.sqrt(inX * inX + inZ * inZ);
  }
  if (length === 0) {
    return { x: point.x, z: point.z };
  }
  return {
    x: nearest.x + (inX / length) * PLAYER_RADIUS,
    z: nearest.z + (inZ / length) * PLAYER_RADIUS,
  };
}

/**
 * Pulls a player back within the boundary, if it has stepped out: back
 * toward the middle within the circle, or to the nearest point within the
 * outline, so that a player that walks into the outline at an angle slides
 * along it; or, where that is nearer, square back onto the road, so that a
 * player that walks into a side of the road slides along it; or, where
 * that is nearer still, to the nearest point within the ground beyond the
 * edge, so that a player slides along its edge as well.
 *
 * @param {Spot} spot - Where the player is, which changes to where it is
 *   pulled back to.
 * @param {Boundary} boundary - The boundary.
 * @returns {boolean} Whether the player was pulled back.
 */
function keepWithin(spot: Spot, boundary: Boundary): boolean {
  const dx: number = spot.x - boundary.x;
  const dz: number = spot.z - boundary.z;
  const offset: GroundVector = { x: dx, z: dz };
  const corridor: BoundaryCorridor | undefined = boundary.corridor;
  const annex: readonly GroundVector[] | undefined = boundary.annex;
  if (
    isOnCorridor(offset, corridor, PLAYER_RADIUS) ||
    isInAnnex(spot, annex, PLAYER_RADIUS)
  ) {
    return false;
  }
  const outline: readonly GroundVector[] | undefined = boundary.outline;
  let x: number;
  let z: number;
  if (outline === undefined) {
    const most: number = boundary.radius - PLAYER_RADIUS;
    const square: number = dx * dx + dz * dz;
    if (square <= most * most) {
      return false;
    }
    const distance: number = Math.sqrt(square);
    x = (dx / distance) * most;
    z = (dz / distance) * most;
  } else {
    if (measureOutlineDepth(spot, outline) >= PLAYER_RADIUS) {
      return false;
    }
    const pulled: GroundVector = pullIntoOutline(spot, outline);
    x = pulled.x - boundary.x;
    z = pulled.z - boundary.z;
  }
  if (corridor !== undefined) {
    const side: number = corridor.halfWidth - PLAYER_RADIUS;
    const across: number = Math.min(Math.max(dx, -side), side);
    const along: number = Math.min(
      Math.max(dz, 0),
      corridor.length - PLAYER_RADIUS,
    );
    const toEdge: number = (x - dx) * (x - dx) + (z - dz) * (z - dz);
    const toCorridor: number =
      (across - dx) * (across - dx) + (along - dz) * (along - dz);
    if (toCorridor < toEdge) {
      x = across;
      z = along;
    }
  }
  const toNearest: number = (x - dx) * (x - dx) + (z - dz) * (z - dz);
  // The ground beyond the edge is no nearer than the box around it.
  if (annex !== undefined && measureFromBounds(spot, annex) < toNearest) {
    const pulled: GroundVector = pullIntoOutline(spot, annex);
    const ax: number = pulled.x - boundary.x;
    const az: number = pulled.z - boundary.z;
    const toAnnex: number = (ax - dx) * (ax - dx) + (az - dz) * (az - dz);
    if (toAnnex < toNearest) {
      x = ax;
      z = az;
    }
  }
  spot.x = boundary.x + x;
  spot.z = boundary.z + z;
  return true;
}
