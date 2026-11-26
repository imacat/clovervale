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
//   imacat@mail.imacat.idv.tw (imacat), 2026/11/26
// AI assistance: Claude Code (Anthropic)

/**
 * @module shared/shapes The shapes on the ground, and the math of each kind
 *   of them.
 *
 * Everything here that decides where a player ends up uses only the
 * arithmetic that gives the same result to the last bit in every
 * JavaScript engine, so that a browser and the server agree exactly.
 */

import { assertNever } from './assert.ts';
import type { GroundVector } from './movement.ts';

/** The number of terms of the series for the sine and the cosine. */
const SERIES_TERMS = 12;

/** The number of waypoints around a round obstacle. */
const CIRCLE_WAYPOINTS = 8;

/** The length of a side of the outline of a circle at most, in meters. */
const ARC_LENGTH = 0.25;

/** The fewest sides of the outline of a circle. */
const MIN_ARC_COUNT = 16;

/** A turn around the Y axis, as its cosine and its sine. */
export interface Turn {
  /** The cosine of the turn. */
  readonly cos: number;
  /** The sine of the turn. */
  readonly sin: number;
}

/** Where something stands on the ground, and which way it faces. */
export interface Pose {
  /** The position along the X axis, in meters. */
  readonly x: number;
  /** The position along the Z axis, in meters. */
  readonly z: number;
  /** The turn around the Y axis from facing +Z toward +X, in degrees. */
  readonly yaw: number;
}

/** A round shape on the ground. */
export interface CircleShape {
  /** The shape discriminator. */
  readonly shape: 'circle';
  /** The center along the X axis, in meters. */
  readonly x: number;
  /** The center along the Z axis, in meters. */
  readonly z: number;
  /** The radius, in meters. */
  readonly radius: number;
}

/** A rectangle on the ground, turned around its center. */
export interface BoxShape {
  /** The shape discriminator. */
  readonly shape: 'box';
  /** The center along the X axis, in meters. */
  readonly x: number;
  /** The center along the Z axis, in meters. */
  readonly z: number;
  /** Half the size along its own X axis, in meters. */
  readonly halfWidth: number;
  /** Half the size along its own Z axis, in meters. */
  readonly halfDepth: number;
  /** The turn around the Y axis from facing +Z toward +X, in degrees. */
  readonly yaw: number;
}

/** A shape on the ground that players cannot walk into. */
export type Shape = CircleShape | BoxShape;

/**
 * The math of a shape on the ground, alike to the last bit in every
 * JavaScript engine where it decides where a player ends up.
 */
export interface ShapeGeometry {
  /** The shape. */
  readonly shape: Shape;
  /** The distance from the center of the shape to its farthest point. */
  readonly reach: number;

  /**
   * Finds where the shape lies in the world, as a model has it before it
   * is placed.
   *
   * @param {Pose} pose - Where the model stands, and which way it faces.
   * @returns {Shape} The shape in the world.
   */
  place(pose: Pose): Shape;

  /**
   * Measures how far a point is from the edge of the shape.
   *
   * @param {GroundVector} point - The point.
   * @returns {number} The distance, or how deep the point is inside as a
   *   negative number.
   */
  measureFromPoint(point: GroundVector): number;

  /**
   * Measures how far a line segment is from the shape.
   *
   * @param {GroundVector} start - One end of the segment.
   * @param {GroundVector} end - The other end of the segment.
   * @returns {number} The least distance, zero or less if they meet.
   */
  measureFromPath(start: GroundVector, end: GroundVector): number;

  /**
   * Finds where a round body is pushed to out of the shape, the shortest
   * way, if it reaches into the shape.
   *
   * @param {GroundVector} point - The center of the body.
   * @param {number} radius - The radius of the body, in meters.
   * @returns {GroundVector | null} The center of the body pushed out,
   *   touching the shape, or `null` if the body does not reach into it.
   */
  pushOut(point: GroundVector, radius: number): GroundVector | null;

  /**
   * Places waypoints around the shape: one off each corner of a box, and a
   * ring of them around a circle.
   *
   * @param {number} room - The room, in meters, that each waypoint, and a
   *   straight walk from each waypoint to the next, keeps from the shape.
   * @returns {GroundVector[]} The waypoints, in order around the shape.
   */
  placeWaypoints(room: number): GroundVector[];

  /**
   * Lists the corners of the outline of the shape.
   *
   * @returns {GroundVector[]} The corners, the four corners of a box or
   *   points on a circle, in order around the shape.
   */
  listOutline(): GroundVector[];
}

/**
 * Finds the cosine and the sine of a turn, alike to the last bit in every
 * JavaScript engine, unlike `Math.cos` and `Math.sin`.
 *
 * @param {number} yaw - The turn, in degrees.
 * @returns {Turn} The turn, exact for every multiple of 90 degrees.
 */
export function findTurn(yaw: number): Turn {
  const quarters: number = Math.round(yaw / 90);
  const angle: number = ((yaw - quarters * 90) * Math.PI) / 180;
  const square: number = angle * angle;
  let sin: number = angle;
  let cos = 1;
  let sinTerm: number = angle;
  let cosTerm = 1;
  for (let n = 1; n <= SERIES_TERMS; n++) {
    sinTerm = (-sinTerm * square) / (2 * n * (2 * n + 1));
    cosTerm = (-cosTerm * square) / ((2 * n - 1) * 2 * n);
    sin += sinTerm;
    cos += cosTerm;
  }
  switch (((quarters % 4) + 4) % 4) {
    case 1:
      return { cos: -sin, sin: cos };
    case 2:
      return { cos: -cos, sin: -sin };
    case 3:
      return { cos: sin, sin: -cos };
    default:
      return { cos, sin };
  }
}

/**
 * Turns a vector on the ground around the Y axis, the way a model turns.
 *
 * @param {GroundVector} vector - The vector.
 * @param {Turn} turn - The turn.
 * @returns {GroundVector} The turned vector.
 */
export function turnVector(vector: GroundVector, turn: Turn): GroundVector {
  return {
    x: vector.x * turn.cos + vector.z * turn.sin,
    z: vector.z * turn.cos - vector.x * turn.sin,
  };
}

/**
 * Finds where a point of a model stands in the world.
 *
 * @param {Pose} pose - Where the model stands, and which way it faces.
 * @param {GroundVector} local - The point, as the model has it before it
 *   is placed.
 * @returns {GroundVector} The point in the world.
 */
export function placePoint(pose: Pose, local: GroundVector): GroundVector {
  const turned: GroundVector = turnVector(local, findTurn(pose.yaw));
  return { x: pose.x + turned.x, z: pose.z + turned.z };
}

/**
 * Measures how far a point is from a line segment.
 *
 * @param {number} x - The point along the X axis.
 * @param {number} z - The point along the Z axis.
 * @param {GroundVector} start - One end of the segment.
 * @param {GroundVector} end - The other end of the segment.
 * @returns {number} The distance.
 */
export function measureFromSegment(
  x: number,
  z: number,
  start: GroundVector,
  end: GroundVector,
): number {
  const dx: number = end.x - start.x;
  const dz: number = end.z - start.z;
  const length: number = dx * dx + dz * dz;
  let along = 0;
  if (length > 0) {
    along = ((x - start.x) * dx + (z - start.z) * dz) / length;
    along = Math.min(Math.max(along, 0), 1);
  }
  const ex: number = x - (start.x + along * dx);
  const ez: number = z - (start.z + along * dz);
  return Math.sqrt(ex * ex + ez * ez);
}

/**
 * Measures how far a point is from a rectangle around the origin.
 *
 * @param {number} x - The point along the X axis.
 * @param {number} z - The point along the Z axis.
 * @param {number} halfWidth - Half the size of the rectangle along X.
 * @param {number} halfDepth - Half the size of the rectangle along Z.
 * @returns {number} The distance, or how deep the point is inside as a
 *   negative number.
 */
function measureFromBox(
  x: number,
  z: number,
  halfWidth: number,
  halfDepth: number,
): number {
  const outX: number = Math.abs(x) - halfWidth;
  const outZ: number = Math.abs(z) - halfDepth;
  if (outX <= 0 && outZ <= 0) {
    return Math.max(outX, outZ);
  }
  const ex: number = Math.max(outX, 0);
  const ez: number = Math.max(outZ, 0);
  return Math.sqrt(ex * ex + ez * ez);
}

/**
 * Tells whether a line segment crosses a rectangle around the origin.
 *
 * @param {GroundVector} start - One end of the segment.
 * @param {GroundVector} end - The other end of the segment.
 * @param {number} halfWidth - Half the size of the rectangle along X.
 * @param {number} halfDepth - Half the size of the rectangle along Z.
 * @returns {boolean} Whether any point of the segment is in the rectangle.
 */
function isSegmentInBox(
  start: GroundVector,
  end: GroundVector,
  halfWidth: number,
  halfDepth: number,
): boolean {
  let enter = 0;
  let leave = 1;
  const axes: [number, number, number][] = [
    [start.x, end.x - start.x, halfWidth],
    [start.z, end.z - start.z, halfDepth],
  ];
  for (const [from, change, half] of axes) {
    if (change === 0) {
      if (Math.abs(from) > half) {
        return false;
      }
      continue;
    }
    const first: number = (-half - from) / change;
    const second: number = (half - from) / change;
    enter = Math.max(enter, Math.min(first, second));
    leave = Math.min(leave, Math.max(first, second));
    if (enter > leave) {
      return false;
    }
  }
  return true;
}

/**
 * Turns an offset from the center of a box into the frame of the box.
 *
 * @param {number} dx - The offset along the X axis of the world.
 * @param {number} dz - The offset along the Z axis of the world.
 * @param {Turn} turn - The turn of the box.
 * @returns {GroundVector} The offset along the axes of the box.
 */
function turnBack(dx: number, dz: number, turn: Turn): GroundVector {
  return {
    x: dx * turn.cos - dz * turn.sin,
    z: dx * turn.sin + dz * turn.cos,
  };
}

/**
 * Measures how far a line segment is from a box, in the frame of the box.
 *
 * @param {GroundVector} start - One end of the segment.
 * @param {GroundVector} end - The other end of the segment.
 * @param {BoxShape} box - The box.
 * @returns {number} The least distance, or zero if they meet.
 */
function measureSegmentFromBox(
  start: GroundVector,
  end: GroundVector,
  box: BoxShape,
): number {
  const { halfWidth, halfDepth } = box;
  if (isSegmentInBox(start, end, halfWidth, halfDepth)) {
    return 0;
  }
  // Apart, the two come closest at an end of the segment or a corner.
  let least: number = Math.min(
    measureFromBox(start.x, start.z, halfWidth, halfDepth),
    measureFromBox(end.x, end.z, halfWidth, halfDepth),
  );
  for (const x of [-halfWidth, halfWidth]) {
    for (const z of [-halfDepth, halfDepth]) {
      least = Math.min(least, measureFromSegment(x, z, start, end));
    }
  }
  return least;
}

/**
 * Lists points on a circle, evenly around it.
 *
 * @param {GroundVector} center - The center of the circle.
 * @param {number} radius - The radius of the circle.
 * @param {number} count - The number of points.
 * @returns {GroundVector[]} The points, starting toward +Z and turning
 *   toward +X.
 */
function listCirclePoints(
  center: GroundVector,
  radius: number,
  count: number,
): GroundVector[] {
  return Array.from({ length: count }, (_, index: number) => {
    const angle: number = (2 * Math.PI * index) / count;
    return {
      x: center.x + radius * Math.sin(angle),
      z: center.z + radius * Math.cos(angle),
    };
  });
}

/** The math of a round shape. */
class CircleGeometry implements ShapeGeometry {
  /** The shape. */
  readonly shape: CircleShape;
  /** The distance from the center of the shape to its farthest point. */
  readonly reach: number;

  /**
   * Readies the math of a round shape.
   *
   * @param {CircleShape} shape - The shape.
   */
  constructor(shape: CircleShape) {
    this.shape = shape;
    this.reach = shape.radius;
  }

  /**
   * Finds where the shape lies in the world, as a model has it before it
   * is placed.
   *
   * @param {Pose} pose - Where the model stands, and which way it faces.
   * @returns {Shape} The shape in the world.
   */
  place(pose: Pose): Shape {
    const center: GroundVector = placePoint(pose, this.shape);
    return { ...this.shape, x: center.x, z: center.z };
  }

  /**
   * Measures how far a point is from the edge of the shape.
   *
   * @param {GroundVector} point - The point.
   * @returns {number} The distance, or how deep the point is inside as a
   *   negative number.
   */
  measureFromPoint(point: GroundVector): number {
    const dx: number = point.x - this.shape.x;
    const dz: number = point.z - this.shape.z;
    return Math.sqrt(dx * dx + dz * dz) - this.shape.radius;
  }

  /**
   * Measures how far a line segment is from the shape.
   *
   * @param {GroundVector} start - One end of the segment.
   * @param {GroundVector} end - The other end of the segment.
   * @returns {number} The least distance, zero or less if they meet.
   */
  measureFromPath(start: GroundVector, end: GroundVector): number {
    const { x, z, radius } = this.shape;
    return measureFromSegment(x, z, start, end) - radius;
  }

  /**
   * Finds where a round body is pushed to out of the shape, the shortest
   * way, if it reaches into the shape.
   *
   * @param {GroundVector} point - The center of the body.
   * @param {number} radius - The radius of the body, in meters.
   * @returns {GroundVector | null} The center of the body pushed out,
   *   touching the shape, or `null` if the body does not reach into it.
   */
  pushOut(point: GroundVector, radius: number): GroundVector | null {
    const { shape } = this;
    const dx: number = point.x - shape.x;
    const dz: number = point.z - shape.z;
    const least: number = shape.radius + radius;
    const square: number = dx * dx + dz * dz;
    if (square >= least * least) {
      return null;
    }
    const distance: number = Math.sqrt(square);
    if (distance === 0) {
      return { x: shape.x + least, z: point.z };
    }
    return {
      x: shape.x + (dx / distance) * least,
      z: shape.z + (dz / distance) * least,
    };
  }

  /**
   * Places waypoints around the shape, in a ring.
   *
   * @param {number} room - The room, in meters, that each waypoint, and a
   *   straight walk from each waypoint to the next, keeps from the shape.
   * @returns {GroundVector[]} The waypoints, in order around the shape.
   */
  placeWaypoints(room: number): GroundVector[] {
    const reach: number =
      (this.shape.radius + room) / Math.cos(Math.PI / CIRCLE_WAYPOINTS);
    return listCirclePoints(this.shape, reach, CIRCLE_WAYPOINTS);
  }

  /**
   * Lists the corners of the outline of the shape.
   *
   * @returns {GroundVector[]} The corners, all on the circle, in order
   *   around it.
   */
  listOutline(): GroundVector[] {
    const { radius } = this.shape;
    const count: number = Math.max(
      MIN_ARC_COUNT,
      Math.ceil((2 * Math.PI * radius) / ARC_LENGTH),
    );
    return listCirclePoints(this.shape, radius, count);
  }
}

/** The math of a rectangle, turned around its center. */
class BoxGeometry implements ShapeGeometry {
  /** The shape. */
  readonly shape: BoxShape;
  /** The distance from the center of the shape to its farthest point. */
  readonly reach: number;
  readonly #turn: Turn;

  /**
   * Readies the math of a rectangle.
   *
   * @param {BoxShape} shape - The shape.
   */
  constructor(shape: BoxShape) {
    const { halfWidth, halfDepth } = shape;
    this.shape = shape;
    this.reach = Math.sqrt(halfWidth * halfWidth + halfDepth * halfDepth);
    this.#turn = findTurn(shape.yaw);
  }

  /**
   * Finds where the shape lies in the world, as a model has it before it
   * is placed.
   *
   * @param {Pose} pose - Where the model stands, and which way it faces.
   * @returns {Shape} The shape in the world.
   */
  place(pose: Pose): Shape {
    const center: GroundVector = placePoint(pose, this.shape);
    return {
      ...this.shape,
      x: center.x,
      z: center.z,
      yaw: pose.yaw + this.shape.yaw,
    };
  }

  /**
   * Measures how far a point is from the edge of the shape.
   *
   * @param {GroundVector} point - The point.
   * @returns {number} The distance, or how deep the point is inside as a
   *   negative number.
   */
  measureFromPoint(point: GroundVector): number {
    const { shape } = this;
    const dx: number = point.x - shape.x;
    const dz: number = point.z - shape.z;
    const local: GroundVector = turnBack(dx, dz, this.#turn);
    return measureFromBox(local.x, local.z, shape.halfWidth, shape.halfDepth);
  }

  /**
   * Measures how far a line segment is from the shape.
   *
   * @param {GroundVector} start - One end of the segment.
   * @param {GroundVector} end - The other end of the segment.
   * @returns {number} The least distance, zero if they meet.
   */
  measureFromPath(start: GroundVector, end: GroundVector): number {
    const { shape } = this;
    const from: GroundVector = turnBack(
      start.x - shape.x,
      start.z - shape.z,
      this.#turn,
    );
    const to: GroundVector = turnBack(
      end.x - shape.x,
      end.z - shape.z,
      this.#turn,
    );
    return measureSegmentFromBox(from, to, shape);
  }

  /**
   * Finds where a round body is pushed to out of the shape, the shortest
   * way, if it reaches into the shape.
   *
   * @param {GroundVector} point - The center of the body.
   * @param {number} radius - The radius of the body, in meters.
   * @returns {GroundVector | null} The center of the body pushed out,
   *   touching the shape, or `null` if the body does not reach into it.
   */
  pushOut(point: GroundVector, radius: number): GroundVector | null {
    const { shape } = this;
    const { halfWidth, halfDepth } = shape;
    const dx: number = point.x - shape.x;
    const dz: number = point.z - shape.z;
    const local: GroundVector = turnBack(dx, dz, this.#turn);
    const nearX: number = Math.min(Math.max(local.x, -halfWidth), halfWidth);
    const nearZ: number = Math.min(Math.max(local.z, -halfDepth), halfDepth);
    const ex: number = local.x - nearX;
    const ez: number = local.z - nearZ;
    const square: number = ex * ex + ez * ez;
    if (square >= radius * radius) {
      return null;
    }
    let pushed: GroundVector;
    if (square > 0) {
      const distance: number = Math.sqrt(square);
      pushed = {
        x: nearX + (ex / distance) * radius,
        z: nearZ + (ez / distance) * radius,
      };
    } else if (halfWidth - Math.abs(local.x) <= halfDepth - Math.abs(local.z)) {
      const side: number = local.x < 0 ? -1 : 1;
      pushed = { x: side * (halfWidth + radius), z: local.z };
    } else {
      const side: number = local.z < 0 ? -1 : 1;
      pushed = { x: local.x, z: side * (halfDepth + radius) };
    }
    const offset: GroundVector = turnVector(pushed, this.#turn);
    return { x: shape.x + offset.x, z: shape.z + offset.z };
  }

  /**
   * Places waypoints around the shape, one off each corner.
   *
   * @param {number} room - The room, in meters, that each waypoint, and a
   *   straight walk from each waypoint to the next, keeps from the shape.
   * @returns {GroundVector[]} The waypoints, in order around the shape.
   */
  placeWaypoints(room: number): GroundVector[] {
    const width: number = this.shape.halfWidth + room;
    const depth: number = this.shape.halfDepth + room;
    return this.#placeCorners(width, depth);
  }

  /**
   * Lists the corners of the outline of the shape.
   *
   * @returns {GroundVector[]} The four corners, in order around the shape.
   */
  listOutline(): GroundVector[] {
    return this.#placeCorners(this.shape.halfWidth, this.shape.halfDepth);
  }

  /**
   * Places the corners of a rectangle around the center of the shape,
   * turned with it.
   *
   * @param {number} width - Half the size of the rectangle along the X
   *   axis of the shape.
   * @param {number} depth - Half the size of the rectangle along the Z
   *   axis of the shape.
   * @returns {GroundVector[]} The four corners in the world, in order
   *   around the shape.
   */
  #placeCorners(width: number, depth: number): GroundVector[] {
    return [
      { x: -width, z: -depth },
      { x: width, z: -depth },
      { x: width, z: depth },
      { x: -width, z: depth },
    ].map((corner: GroundVector) => placePoint(this.shape, corner));
  }
}

/**
 * Readies the math of a shape, for its kind.
 *
 * @param {Shape} shape - The shape.
 * @returns {ShapeGeometry} The math of the shape.
 */
export function createShapeGeometry(shape: Shape): ShapeGeometry {
  switch (shape.shape) {
    case 'circle':
      return new CircleGeometry(shape);
    case 'box':
      return new BoxGeometry(shape);
    default:
      return assertNever(shape);
  }
}
