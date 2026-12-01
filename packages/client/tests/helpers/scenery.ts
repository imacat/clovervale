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
//   imacat@mail.imacat.idv.tw (imacat), 2026/12/1
// AI assistance: Claude Code (Anthropic)

/**
 * @module client/tests/helpers/scenery Helpers for the tests of the
 *   scenery.
 */

import { Group, Mesh, Vector3 } from 'three';
import type { BufferAttribute, Color, MeshStandardMaterial } from 'three';

import { MODEL_FILES } from '@clovervale/models';
import { VILLAGE_TERRAIN, findTurn, turnVector } from '@clovervale/shared';
import type {
  Boundary,
  GroundVector,
  ModelId,
  Pose,
} from '@clovervale/shared';

import type { LoadedModel } from '../../src/models/model-loader.ts';

/** The boundary of the village. */
const BOUNDARY: Boundary = VILLAGE_TERRAIN.boundary;

/**
 * Creates a model of a single mesh.
 *
 * @param {ModelId} model - The identifier of the model.
 * @returns {LoadedModel} The model, with no animation clips.
 */
export function createModel(model: ModelId): LoadedModel {
  const root = new Group();
  root.add(new Mesh());
  return { file: MODEL_FILES[model], root, clips: [] };
}

/**
 * Finds where a point lies as a model that stands somewhere has it.
 *
 * @param {Pose} pose - Where the model stands, and which way it faces.
 * @param {GroundVector} point - The point, in the world.
 * @returns {GroundVector} The point, as the model has it.
 */
export function findLocal(pose: Pose, point: GroundVector): GroundVector {
  return turnVector(
    { x: point.x - pose.x, z: point.z - pose.z },
    findTurn(-pose.yaw),
  );
}

/**
 * Measures how far a point lies from a line through several points.
 *
 * @param {GroundVector} point - The point.
 * @param {readonly GroundVector[]} line - The points of the line.
 * @returns {number} The distance, in meters.
 */
export function measureFromLine(
  point: GroundVector,
  line: readonly GroundVector[],
): number {
  let least = Infinity;
  line.forEach((end: GroundVector, index: number) => {
    const start: GroundVector = line[index - 1] ?? end;
    const dx: number = end.x - start.x;
    const dz: number = end.z - start.z;
    const length: number = dx * dx + dz * dz;
    const along: number =
      length === 0
        ? 0
        : Math.min(
            1,
            Math.max(
              0,
              ((point.x - start.x) * dx + (point.z - start.z) * dz) / length,
            ),
          );
    least = Math.min(
      least,
      Math.hypot(
        point.x - (start.x + along * dx),
        point.z - (start.z + along * dz),
      ),
    );
  });
  return least;
}

/**
 * Lists the corners of a mesh, in world space.
 *
 * @param {Mesh} mesh - The mesh, its world matrix up to date.
 * @returns {Vector3[]} The corners.
 */
export function listCorners(mesh: Mesh): Vector3[] {
  const position = mesh.geometry.getAttribute('position') as BufferAttribute;
  return Array.from({ length: position.count }, (_, index: number) =>
    new Vector3()
      .fromBufferAttribute(position, index)
      .applyMatrix4(mesh.matrixWorld),
  );
}

/**
 * Measures how far a point is from the middle of the boundary of the
 * village along the ground.
 *
 * @param {Vector3} point - The point.
 * @returns {number} The distance, in meters.
 */
export function measureReach(point: Vector3): number {
  return Math.hypot(point.x - BOUNDARY.x, point.z - BOUNDARY.z);
}

/**
 * Measures the light a material gives off by itself.
 *
 * @param {MeshStandardMaterial} material - The material.
 * @returns {Color} The light.
 */
export function measureGlow(material: MeshStandardMaterial): Color {
  return material.emissive.clone().multiplyScalar(material.emissiveIntensity);
}
