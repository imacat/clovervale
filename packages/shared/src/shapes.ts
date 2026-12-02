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

/**
 * How many times, at most, a round body is pushed out of the stretch of a
 * band it reaches deepest into, one push after another, before the push
 * out of the band is done.
 */
const BAND_PUSHES = 3;

/** The number of points round either end of the outline of a band. */
const BAND_END_POINTS = 6;

/**
 * The number of stretches of a band, at most, that are passed over
 * together when a point or a path is too far from all of them to matter.
 */
const BAND_CHUNK_STRETCHES = 4;

/**
 * How much nearer a chunk of a band is taken to be than the least distance
 * it may lie at, in meters: a hair, so that rounding never passes over a
 * chunk that matters.
 */
const BAND_CHUNK_SLACK = 1e-9;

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

/** A point of the middle line of a band, with how wide the band is there. */
export interface BandPoint {
  /** The position along the X axis, in meters. */
  readonly x: number;
  /** The position along the Z axis, in meters. */
  readonly z: number;
  /** Half the width of the band there, in meters. */
  readonly halfWidth: number;
}

/**
 * A band on the ground along a line of points, such as a stream: as wide
 * at each point as that point tells, widening or narrowing evenly from
 * each point to the next, and round at either end.
 */
export interface BandShape {
  /** The shape discriminator. */
  readonly shape: 'band';
  /**
   * The middle of the box around the middle line along the X axis, in
   * meters.
   */
  readonly x: number;
  /**
   * The middle of the box around the middle line along the Z axis, in
   * meters.
   */
  readonly z: number;
  /** The points of the middle line, two or more, in order along it. */
  readonly points: readonly BandPoint[];
}

/** A shape on the ground that players cannot walk into. */
export type Shape = CircleShape | BoxShape | BandShape;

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
   * Places waypoints around the shape: one off each corner of a box, a
   * ring of them around a circle, and two off either end of a band.
   *
   * @param {number} room - The room, in meters, that each waypoint, and a
   *   straight walk from each waypoint to the next, keeps from the shape.
   * @returns {GroundVector[]} The waypoints, in order around the shape.
   */
  placeWaypoints(room: number): GroundVector[];

  /**
   * Lists the corners of the outline of the shape.
   *
   * @returns {GroundVector[]} The corners, the four corners of a box,
   *   points on a circle, or points along either side of a band and round
   *   its ends, in order around the shape.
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
 * Makes a band along a line of points.
 *
 * @param {readonly BandPoint[]} points - The points of its middle line,
 *   two or more, in order along it.
 * @returns {BandShape} The band, its middle at the middle of the box
 *   around its middle line.
 * @throws {Error} If there are fewer than two points.
 */
export function createBand(points: readonly BandPoint[]): BandShape {
  if (points.length < 2) {
    throw new Error('A band needs two points or more.');
  }
  const xs: number[] = points.map(({ x }: BandPoint) => x);
  const zs: number[] = points.map(({ z }: BandPoint) => z);
  return {
    shape: 'band',
    x: (Math.min(...xs) + Math.max(...xs)) / 2,
    z: (Math.min(...zs) + Math.max(...zs)) / 2,
    points,
  };
}

/** A stretch of a band, from one point of its middle line to the next. */
interface BandStretch {
  /** The point it starts at. */
  readonly start: BandPoint;
  /** The point it ends at. */
  readonly end: BandPoint;
  /** The way it runs, of unit length. */
  readonly along: GroundVector;
  /** Its length, in meters. */
  readonly length: number;
}

/** A run of stretches of a band next to each other, and the room round them. */
interface BandChunk {
  /** The middle of the box round the middle line of its stretches. */
  readonly center: GroundVector;
  /**
   * How far from its middle the band reaches, at most, along its
   * stretches, in meters.
   */
  readonly reach: number;
  /** The index of its first stretch. */
  readonly first: number;
  /** Its stretches, in order. */
  readonly stretches: readonly BandStretch[];
}

/** Where a point lies from a stretch of a band. */
interface BandReach {
  /** The nearest point of the middle line of the stretch. */
  readonly nearest: GroundVector;
  /** Half the width of the band there, in meters. */
  readonly halfWidth: number;
  /** How far the point is from the nearest point, in meters. */
  readonly distance: number;
}

/**
 * The math of a band, alike to the last bit in every JavaScript engine
 * where it decides where a player ends up: a chain of stretches, each
 * swept by a circle that grows or shrinks evenly from the half-width at
 * its start to the half-width at its end.  How far a point is from a
 * stretch is measured square from its middle line, from the half-width
 * there.
 */
class BandGeometry implements ShapeGeometry {
  /** The shape. */
  readonly shape: BandShape;
  /** The distance from the center of the shape to its farthest point. */
  readonly reach: number;
  readonly #stretches: readonly BandStretch[];
  readonly #chunks: readonly BandChunk[];

  /**
   * Readies the math of a band.
   *
   * @param {BandShape} shape - The shape.
   */
  constructor(shape: BandShape) {
    this.shape = shape;
    this.reach = Math.max(
      ...shape.points.map(({ x, z, halfWidth }: BandPoint) => {
        const dx: number = x - shape.x;
        const dz: number = z - shape.z;
        return Math.sqrt(dx * dx + dz * dz) + halfWidth;
      }),
    );
    const stretches: BandStretch[] = [];
    shape.points.forEach((start: BandPoint, index: number) => {
      const end: BandPoint | undefined = shape.points[index + 1];
      if (end === undefined) {
        return;
      }
      const dx: number = end.x - start.x;
      const dz: number = end.z - start.z;
      const length: number = Math.sqrt(dx * dx + dz * dz);
      const along: GroundVector =
        length > 0 ? { x: dx / length, z: dz / length } : { x: 0, z: 1 };
      stretches.push({ start, end, along, length });
    });
    this.#stretches = stretches;
    this.#chunks = gatherChunks(stretches);
  }

  /**
   * Finds where the shape lies in the world, as a model has it before it
   * is placed.
   *
   * @param {Pose} pose - Where the model stands, and which way it faces.
   * @returns {Shape} The shape in the world.
   */
  place(pose: Pose): Shape {
    return createBand(
      this.shape.points.map((point: BandPoint): BandPoint => ({
        ...placePoint(pose, point),
        halfWidth: point.halfWidth,
      })),
    );
  }

  /**
   * Measures how far a point is from the edge of the shape.
   *
   * @param {GroundVector} point - The point.
   * @returns {number} The distance, or how deep the point is inside as a
   *   negative number.
   */
  measureFromPoint(point: GroundVector): number {
    const { reach } = this.#findDeepest(point);
    return reach.distance - reach.halfWidth;
  }

  /**
   * Measures how far a line segment is from the shape: the least that any
   * point of it is, as {@link measureFromPoint} measures each.
   *
   * @param {GroundVector} start - One end of the segment.
   * @param {GroundVector} end - The other end of the segment.
   * @returns {number} The least distance, zero or less if they meet.
   */
  measureFromPath(start: GroundVector, end: GroundVector): number {
    const nears: number[] = this.#chunks.map(
      (chunk: BandChunk): number =>
        measureFromSegment(chunk.center.x, chunk.center.z, start, end) -
        chunk.reach -
        BAND_CHUNK_SLACK,
    );
    let least = Infinity;
    for (const index of listNearestFirst(nears)) {
      const chunk: BandChunk | undefined = this.#chunks[index];
      if (chunk === undefined || (nears[index] ?? -Infinity) > least) {
        continue;
      }
      least = Math.min(least, measurePathFromChunk(start, end, chunk));
    }
    return least;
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
    if (Math.min(...this.#measureChunksFromPoint(point)) >= radius) {
      return null;
    }
    let spot: GroundVector = point;
    let isPushed = false;
    for (let push = 0; push < BAND_PUSHES; push++) {
      const { reach, stretch } = this.#findDeepest(spot);
      const { nearest, halfWidth, distance } = reach;
      const least: number = halfWidth + radius;
      if (distance >= least) {
        break;
      }
      // Square out from the middle line, or out to its left on it.
      const out: GroundVector =
        distance > 0
          ? {
              x: (spot.x - nearest.x) / distance,
              z: (spot.z - nearest.z) / distance,
            }
          : { x: -stretch.along.z, z: stretch.along.x };
      spot = { x: nearest.x + out.x * least, z: nearest.z + out.z * least };
      isPushed = true;
    }
    return isPushed ? spot : null;
  }

  /**
   * Places waypoints around the shape, two off either end.
   *
   * @param {number} room - The room, in meters, that each waypoint, and a
   *   straight walk from each waypoint to the next past either end, keeps
   *   from the shape.
   * @returns {GroundVector[]} The waypoints, in order around the shape.
   */
  placeWaypoints(room: number): GroundVector[] {
    const first: BandStretch | undefined = this.#stretches[0];
    const last: BandStretch | undefined = this.#stretches.at(-1);
    if (first === undefined || last === undefined) {
      return [];
    }
    return [
      ...this.#placeEndCorners(first.start, first.along, -1, room),
      ...this.#placeEndCorners(last.end, last.along, 1, room),
    ];
  }

  /**
   * Lists the corners of the outline of the shape.
   *
   * @returns {GroundVector[]} The corners along its left side, round its
   *   end, back along its right side and round its start.
   */
  listOutline(): GroundVector[] {
    const { points } = this.shape;
    const sides: GroundVector[] = points.map(
      (point: BandPoint, index: number) => {
        const before: BandStretch | undefined = this.#stretches[index - 1];
        const after: BandStretch | undefined = this.#stretches[index];
        const along: GroundVector = {
          x: (before?.along.x ?? 0) + (after?.along.x ?? 0),
          z: (before?.along.z ?? 0) + (after?.along.z ?? 0),
        };
        const length: number = Math.sqrt(
          along.x * along.x + along.z * along.z,
        );
        return length > 0
          ? { x: along.x / length, z: along.z / length }
          : { x: 0, z: 1 };
      },
    );
    const offset = (index: number, side: number): GroundVector => {
      const point: BandPoint | undefined = points[index];
      const along: GroundVector = sides[index] ?? { x: 0, z: 1 };
      const width: number = (point?.halfWidth ?? 0) * side;
      return {
        x: (point?.x ?? 0) - along.z * width,
        z: (point?.z ?? 0) + along.x * width,
      };
    };
    const round = (index: number, way: number): GroundVector[] => {
      const point: BandPoint | undefined = points[index];
      const along: GroundVector = sides[index] ?? { x: 0, z: 1 };
      const width: number = point?.halfWidth ?? 0;
      return Array.from({ length: BAND_END_POINTS }, (_, step: number) => {
        const angle: number = (Math.PI * (step + 1)) / (BAND_END_POINTS + 1);
        const out: number = Math.sin(angle) * width * way;
        const left: number = Math.cos(angle) * width * way;
        return {
          x: (point?.x ?? 0) + along.x * out - along.z * left,
          z: (point?.z ?? 0) + along.z * out + along.x * left,
        };
      });
    };
    const lastIndex: number = points.length - 1;
    return [
      ...points.map((_, index: number) => offset(index, 1)),
      ...round(lastIndex, 1),
      ...points.map((_, index: number) => offset(lastIndex - index, -1)),
      ...round(0, -1),
    ];
  }

  /**
   * Measures the least distance from the edge of each chunk of the band
   * that a point may lie at, a hair less.
   *
   * @param {GroundVector} point - The point.
   * @returns {number[]} The distances, in meters, one a chunk, in order.
   */
  #measureChunksFromPoint(point: GroundVector): number[] {
    return this.#chunks.map((chunk: BandChunk): number => {
      const dx: number = point.x - chunk.center.x;
      const dz: number = point.z - chunk.center.z;
      return Math.sqrt(dx * dx + dz * dz) - chunk.reach - BAND_CHUNK_SLACK;
    });
  }

  /**
   * Finds the stretch of the band a point reaches deepest into, or lies
   * nearest the edge of.
   *
   * @param {GroundVector} point - The point.
   * @returns {{ reach: BandReach, stretch: BandStretch }} Where the point
   *   lies from that stretch, and the stretch.
   */
  #findDeepest(point: GroundVector): {
    reach: BandReach;
    stretch: BandStretch;
  } {
    const nears: number[] = this.#measureChunksFromPoint(point);
    let found: { reach: BandReach; stretch: BandStretch } | null = null;
    let deepest = Infinity;
    let foundAt = -1;
    // The chunk the point may lie nearest the edge of first, so that the
    // farther ones are passed over.
    for (const index of listNearestFirst(nears)) {
      const chunk: BandChunk | undefined = this.#chunks[index];
      if (chunk === undefined || (nears[index] ?? -Infinity) > deepest) {
        continue;
      }
      for (const [offset, stretch] of chunk.stretches.entries()) {
        const reach: BandReach = locateOnStretch(point, stretch);
        const depth: number = reach.distance - reach.halfWidth;
        const at: number = chunk.first + offset;
        // Of stretches alike, the first along the band.
        if (depth < deepest || (depth === deepest && at < foundAt)) {
          found = { reach, stretch };
          deepest = depth;
          foundAt = at;
        }
      }
    }
    if (found === null) {
      throw new Error('A band needs two points or more.');
    }
    return found;
  }

  /**
   * Places the two waypoints off an end of the band, on either side of
   * it.
   *
   * @param {BandPoint} end - The point of the end.
   * @param {GroundVector} along - The way the band runs there, of unit
   *   length.
   * @param {number} way - Which way the end faces along the band: -1 for
   *   its start, or 1 for its end.
   * @param {number} room - The room the waypoints keep from the band.
   * @returns {GroundVector[]} The two waypoints, in order around the band.
   */
  #placeEndCorners(
    end: BandPoint,
    along: GroundVector,
    way: number,
    room: number,
  ): GroundVector[] {
    const reach: number = end.halfWidth + room;
    return [way, -way].map((side: number) => ({
      x: end.x + along.x * way * reach - along.z * side * reach,
      z: end.z + along.z * way * reach + along.x * side * reach,
    }));
  }
}

/**
 * Finds where a point lies from a stretch of a band.
 *
 * @param {GroundVector} point - The point.
 * @param {BandStretch} stretch - The stretch.
 * @returns {BandReach} The nearest point of its middle line, the
 *   half-width of the band there and the distance to it.
 */
function locateOnStretch(
  point: GroundVector,
  stretch: BandStretch,
): BandReach {
  const { start, end, along, length } = stretch;
  const ahead: number =
    (point.x - start.x) * along.x + (point.z - start.z) * along.z;
  const at: number = Math.min(Math.max(ahead, 0), length);
  const share: number = length > 0 ? at / length : 0;
  const nearest: GroundVector = {
    x: start.x + along.x * at,
    z: start.z + along.z * at,
  };
  const dx: number = point.x - nearest.x;
  const dz: number = point.z - nearest.z;
  return {
    nearest,
    halfWidth: start.halfWidth + (end.halfWidth - start.halfWidth) * share,
    distance: Math.sqrt(dx * dx + dz * dz),
  };
}

/**
 * Gathers the stretches of a band into chunks of stretches next to each
 * other, each with the room round them.
 *
 * @param {readonly BandStretch[]} stretches - The stretches, in order.
 * @returns {BandChunk[]} The chunks, in order.
 */
function gatherChunks(stretches: readonly BandStretch[]): BandChunk[] {
  const chunks: BandChunk[] = [];
  for (
    let first = 0;
    first < stretches.length;
    first += BAND_CHUNK_STRETCHES
  ) {
    const run: BandStretch[] = stretches.slice(
      first,
      first + BAND_CHUNK_STRETCHES,
    );
    const points: BandPoint[] = [
      ...run.map((stretch: BandStretch) => stretch.start),
      ...run.slice(-1).map((stretch: BandStretch) => stretch.end),
    ];
    const xs: number[] = points.map(({ x }: BandPoint) => x);
    const zs: number[] = points.map(({ z }: BandPoint) => z);
    const center: GroundVector = {
      x: (Math.min(...xs) + Math.max(...xs)) / 2,
      z: (Math.min(...zs) + Math.max(...zs)) / 2,
    };
    const reach: number = Math.max(
      ...points.map(({ x, z, halfWidth }: BandPoint) => {
        const dx: number = x - center.x;
        const dz: number = z - center.z;
        return Math.sqrt(dx * dx + dz * dz) + halfWidth;
      }),
    );
    chunks.push({ center, reach, first, stretches: run });
  }
  return chunks;
}

/**
 * Lists the indices of distances, the least first, then the rest in order.
 *
 * @param {readonly number[]} distances - The distances.
 * @returns {number[]} The indices.
 */
function listNearestFirst(distances: readonly number[]): number[] {
  let nearest = 0;
  distances.forEach((distance: number, index: number) => {
    if (distance < (distances[nearest] ?? Infinity)) {
      nearest = index;
    }
  });
  const order: number[] = [nearest];
  for (let index = 0; index < distances.length; index++) {
    if (index !== nearest) {
      order.push(index);
    }
  }
  return order;
}

/**
 * Measures how far a line segment is from the edge of a chunk of a band:
 * the least that any point of it is from that of any of its stretches, as
 * {@link locateOnStretch} measures it.
 *
 * @param {GroundVector} start - One end of the segment.
 * @param {GroundVector} end - The other end of the segment.
 * @param {BandChunk} chunk - The chunk.
 * @returns {number} The least distance, zero or less if they meet.
 */
function measurePathFromChunk(
  start: GroundVector,
  end: GroundVector,
  chunk: BandChunk,
): number {
  let least = Infinity;
  for (const stretch of chunk.stretches) {
    for (const share of listPathShares(start, end, stretch)) {
      const reach: BandReach = locateOnStretch(
        {
          x: start.x + (end.x - start.x) * share,
          z: start.z + (end.z - start.z) * share,
        },
        stretch,
      );
      least = Math.min(least, reach.distance - reach.halfWidth);
    }
  }
  return least;
}

/**
 * Lists how far along a line segment, as shares of its length, the points
 * of it lie that may come nearest the edge of a stretch of a band: its
 * ends, where it crosses the middle line of the stretch, where it passes
 * square from either end of the stretch, and where it comes nearest
 * either end.  Between any two of them next to each other, the point of
 * the segment nearest the edge, as {@link locateOnStretch} measures it,
 * is one of the two.
 *
 * @param {GroundVector} start - One end of the segment.
 * @param {GroundVector} end - The other end of the segment.
 * @param {BandStretch} stretch - The stretch.
 * @returns {number[]} The shares, each from 0 to 1.
 */
function listPathShares(
  start: GroundVector,
  end: GroundVector,
  stretch: BandStretch,
): number[] {
  const { along, length } = stretch;
  const dx: number = end.x - start.x;
  const dz: number = end.z - start.z;
  const fromX: number = start.x - stretch.start.x;
  const fromZ: number = start.z - stretch.start.z;
  // How far ahead along the stretch, and how far to its side, the point
  // of the segment at a share of it lies: each grows evenly with it.
  const ahead: number = fromX * along.x + fromZ * along.z;
  const aheadRate: number = dx * along.x + dz * along.z;
  const aside: number = along.x * fromZ - along.z * fromX;
  const asideRate: number = along.x * dz - along.z * dx;
  const span: number = dx * dx + dz * dz;
  const shares: number[] = [0, 1];
  if (aheadRate !== 0) {
    shares.push(-ahead / aheadRate, (length - ahead) / aheadRate);
  }
  if (asideRate !== 0) {
    shares.push(-aside / asideRate);
  }
  if (span > 0) {
    for (const tip of [stretch.start, stretch.end]) {
      shares.push(((tip.x - start.x) * dx + (tip.z - start.z) * dz) / span);
    }
  }
  return shares.map((share: number) => Math.min(Math.max(share, 0), 1));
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
    case 'band':
      return new BandGeometry(shape);
    default:
      return assertNever(shape);
  }
}
