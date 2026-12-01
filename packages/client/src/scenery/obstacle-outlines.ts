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
 * @module client/scenery/obstacle-outlines Drawing on the ground what stands in
 *   the way of the players.
 */

import {
  BufferGeometry,
  Group,
  LineBasicMaterial,
  LineLoop,
  LineSegments,
  Vector3,
} from 'three';

import {
  createShapeGeometry,
  findCorridorMouth,
  isInsideOutline,
  measureBoundaryReach,
} from '@clovervale/shared';
import type {
  Boundary,
  BoundaryCorridor,
  GroundVector,
  Shape,
  Terrain,
} from '@clovervale/shared';

/** The color of the outline of an obstacle. */
const OBSTACLE_COLOR = '#d6283c';
/** The color of the outline of the boundary. */
const BOUNDARY_COLOR = '#1f4fd8';
/** The height of the outlines above the ground, in meters. */
const OUTLINE_HEIGHT = 0.02;
/**
 * How near a corner of one outline must lie to a side of another to count
 * as lying on it, in meters.
 */
const ON_SIDE_TOLERANCE = 1e-6;
/**
 * How far to either side of a piece of a side of an outline the ground is
 * looked at, to tell whether the piece bounds where the players walk, in
 * meters.
 */
const SIDE_LOOK = 1e-4;

/** A piece of the edge of a boundary, from one end to the other. */
type EdgePiece = readonly [start: GroundVector, end: GroundVector];

/**
 * Lists the corners of the outline of a boundary that has one, with the
 * corners of its road, if it has one, where the road leads out through the
 * front of the outline.
 *
 * @param {Boundary} boundary - The boundary.
 * @param {readonly GroundVector[]} outline - The outline of the boundary.
 * @returns {GroundVector[]} The corners, all on its edge, in order around
 *   it.
 */
function listOutlinePoints(
  boundary: Boundary,
  outline: readonly GroundVector[],
): GroundVector[] {
  const corridor: BoundaryCorridor | undefined = boundary.corridor;
  if (corridor === undefined) {
    return [...outline];
  }
  // The front of the outline: the side it crosses the middle of the road
  // at, farthest out along the road.
  let front = -1;
  let frontZ = -Infinity;
  outline.forEach((start: GroundVector, index: number) => {
    const end: GroundVector = outline[(index + 1) % outline.length] ?? start;
    const from: number = start.x - boundary.x;
    const to: number = end.x - boundary.x;
    if (from === to || (from > 0 && to > 0) || (from < 0 && to < 0)) {
      return;
    }
    const z: number = start.z + ((end.z - start.z) * from) / (from - to);
    if (z > frontZ) {
      front = index;
      frontZ = z;
    }
  });
  const start: GroundVector | undefined = outline[front];
  const end: GroundVector | undefined =
    outline[(front + 1) % outline.length];
  if (start === undefined || end === undefined) {
    return [...outline];
  }
  const right: GroundVector = findCorridorMouth(boundary, 1);
  const left: GroundVector = findCorridorMouth(boundary, -1);
  const road: GroundVector[] = [
    left,
    { x: -corridor.halfWidth, z: corridor.length },
    { x: corridor.halfWidth, z: corridor.length },
    right,
  ].map((point: GroundVector) => ({
    x: boundary.x + point.x,
    z: boundary.z + point.z,
  }));
  if (end.x < start.x) {
    road.reverse();
  }
  return [
    ...outline.slice(0, front + 1),
    ...road,
    ...outline.slice(front + 1),
  ];
}

/**
 * Lists the corners of the outline of a boundary, the corners of its road
 * among them, if it has one.
 *
 * @param {Boundary} boundary - The boundary.
 * @returns {GroundVector[]} The corners, all on its edge, in order around
 *   it.
 */
function listBoundaryPoints(boundary: Boundary): GroundVector[] {
  if (boundary.outline !== undefined) {
    return listOutlinePoints(boundary, boundary.outline);
  }
  let offsets: GroundVector[] = createShapeGeometry({
    shape: 'circle',
    x: 0,
    z: 0,
    radius: boundary.radius,
  }).listOutline();
  const corridor: BoundaryCorridor | undefined = boundary.corridor;
  if (corridor !== undefined) {
    const right: GroundVector = findCorridorMouth(boundary, 1);
    const left: GroundVector = findCorridorMouth(boundary, -1);
    const start: number = Math.atan2(right.x, right.z);
    const end: number = Math.atan2(left.x, left.z) + 2 * Math.PI;
    offsets = [
      { x: corridor.halfWidth, z: corridor.length },
      right,
      ...offsets.filter((point: GroundVector) => {
        const turn: number = Math.atan2(point.x, point.z);
        const around: number = turn < 0 ? turn + 2 * Math.PI : turn;
        return around > start && around < end;
      }),
      left,
      { x: -corridor.halfWidth, z: corridor.length },
    ];
  }
  return offsets.map((point: GroundVector) => {
    const scale: number =
      measureBoundaryReach(boundary, point) / Math.hypot(point.x, point.z);
    return {
      x: boundary.x + point.x * scale,
      z: boundary.z + point.z * scale,
    };
  });
}

/**
 * Lists where along a side of one outline another outline meets it: where
 * a side of the other crosses it, and where a corner of the other lies on
 * it.
 *
 * @param {GroundVector} start - Where the side starts.
 * @param {GroundVector} end - Where the side ends.
 * @param {readonly GroundVector[]} other - The corners of the other
 *   outline, in order around it.
 * @returns {number[]} How far along the side each meeting lies, as a share
 *   of its length, strictly between its ends.
 */
function listMeetings(
  start: GroundVector,
  end: GroundVector,
  other: readonly GroundVector[],
): number[] {
  const ex: number = end.x - start.x;
  const ez: number = end.z - start.z;
  const square: number = ex * ex + ez * ez;
  if (square === 0) {
    return [];
  }
  const shares: number[] = [];
  other.forEach((from: GroundVector, index: number) => {
    const to: GroundVector = other[(index + 1) % other.length] ?? from;
    const wx: number = from.x - start.x;
    const wz: number = from.z - start.z;
    const onto: number = (wx * ex + wz * ez) / square;
    if (
      onto > 0 &&
      onto < 1 &&
      Math.hypot(ex * onto - wx, ez * onto - wz) < ON_SIDE_TOLERANCE
    ) {
      shares.push(onto);
    }
    const fx: number = to.x - from.x;
    const fz: number = to.z - from.z;
    const across: number = ex * fz - ez * fx;
    if (across === 0) {
      return;
    }
    const share: number = (wx * fz - wz * fx) / across;
    const along: number = (wx * ez - wz * ex) / across;
    if (share > 0 && share < 1 && along >= 0 && along <= 1) {
      shares.push(share);
    }
  });
  return shares;
}

/**
 * Lists the pieces of the edge of the ground within any of some outlines:
 * the pieces of their sides with that ground on one side only, so that
 * where they overlap, the sides within the others are left out.
 *
 * @param {readonly (readonly GroundVector[])[]} outlines - The outlines,
 *   each the corners of one, in order around it.
 * @returns {EdgePiece[]} The pieces, in the world.
 */
function listUnionEdge(
  outlines: readonly (readonly GroundVector[])[],
): EdgePiece[] {
  const isWithin = (point: GroundVector): boolean =>
    outlines.some((outline: readonly GroundVector[]) =>
      isInsideOutline(point, outline),
    );
  const pieces: EdgePiece[] = [];
  outlines.forEach((outline: readonly GroundVector[], which: number) => {
    outline.forEach((start: GroundVector, index: number) => {
      const end: GroundVector = outline[(index + 1) % outline.length] ?? start;
      const ex: number = end.x - start.x;
      const ez: number = end.z - start.z;
      const length: number = Math.hypot(ex, ez);
      if (length === 0) {
        return;
      }
      const shares: number[] = [
        0,
        ...outlines.flatMap(
          (other: readonly GroundVector[], place: number): number[] =>
            place === which ? [] : listMeetings(start, end, other),
        ),
        1,
      ].sort((a: number, b: number) => a - b);
      const findPoint = (share: number): GroundVector => ({
        x: start.x + ex * share,
        z: start.z + ez * share,
      });
      const sideX: number = (-ez / length) * SIDE_LOOK;
      const sideZ: number = (ex / length) * SIDE_LOOK;
      shares.slice(1).forEach((to: number, at: number) => {
        const from: number = shares[at] ?? to;
        if ((to - from) * length < ON_SIDE_TOLERANCE) {
          return;
        }
        const middle: GroundVector = findPoint((from + to) / 2);
        const left: boolean = isWithin({
          x: middle.x + sideX,
          z: middle.z + sideZ,
        });
        const right: boolean = isWithin({
          x: middle.x - sideX,
          z: middle.z - sideZ,
        });
        if (left !== right) {
          pieces.push([findPoint(from), findPoint(to)]);
        }
      });
    });
  });
  return pieces;
}

/**
 * Lists the corners of the outline of a shape.
 *
 * @param {Shape} shape - The shape.
 * @returns {GroundVector[]} The corners, the four corners of a box or
 *   points on a circle.
 */
function listShapePoints(shape: Shape): GroundVector[] {
  return createShapeGeometry(shape).listOutline();
}

/**
 * Creates a closed line on the ground.
 *
 * @param {readonly GroundVector[]} points - The corners of the line.
 * @param {LineBasicMaterial} material - The material of the line.
 * @returns {LineLoop} The line.
 */
function createOutline(
  points: readonly GroundVector[],
  material: LineBasicMaterial,
): LineLoop {
  const geometry = new BufferGeometry().setFromPoints(
    points.map(({ x, z }: GroundVector) => new Vector3(x, OUTLINE_HEIGHT, z)),
  );
  const outline = new LineLoop(geometry, material);
  // Drawn last, the outline shows through the models standing on it.
  outline.renderOrder = 1;
  return outline;
}

/**
 * Creates lines on the ground, each a piece apart from the others.
 *
 * @param {readonly EdgePiece[]} pieces - The pieces of the lines.
 * @param {LineBasicMaterial} material - The material of the lines.
 * @returns {LineSegments} The lines.
 */
function createPieces(
  pieces: readonly EdgePiece[],
  material: LineBasicMaterial,
): LineSegments {
  const geometry = new BufferGeometry().setFromPoints(
    pieces.flatMap(([start, end]: EdgePiece) => [
      new Vector3(start.x, OUTLINE_HEIGHT, start.z),
      new Vector3(end.x, OUTLINE_HEIGHT, end.z),
    ]),
  );
  const lines = new LineSegments(geometry, material);
  // Drawn last, the lines show through the models standing on them.
  lines.renderOrder = 1;
  return lines;
}

/**
 * Creates the outlines on the ground of the obstacles of a piece of ground,
 * each in one color, and of its boundary, in another, which show through
 * whatever stands on them.  The boundary is a closed line, or, for one
 * with ground beyond its edge that players walk on as well, separate
 * pieces along the edge of all the ground they walk on, with none across
 * it where that ground overlaps its road.
 *
 * @param {Terrain} terrain - The ground.
 * @returns {Group} The outlines, the boundary last.
 */
export function createObstacleOutlines(terrain: Terrain): Group {
  const group = new Group();
  const obstacleMaterial = new LineBasicMaterial({
    color: OBSTACLE_COLOR,
    depthTest: false,
  });
  for (const shape of terrain.shapes) {
    group.add(createOutline(listShapePoints(shape), obstacleMaterial));
  }
  const boundary: Boundary = terrain.boundary;
  const boundaryMaterial = new LineBasicMaterial({
    color: BOUNDARY_COLOR,
    depthTest: false,
  });
  const points: GroundVector[] = listBoundaryPoints(boundary);
  group.add(
    boundary.annex === undefined
      ? createOutline(points, boundaryMaterial)
      : createPieces(
          listUnionEdge([points, boundary.annex]),
          boundaryMaterial,
        ),
  );
  return group;
}
