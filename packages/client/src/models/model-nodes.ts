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
//   imacat@mail.imacat.idv.tw (imacat), 2026/12/2
// AI assistance: Claude Code (Anthropic)

/**
 * @module client/models/model-nodes Telling what kind of node a node of a
 *   model is.
 */

import { Mesh } from 'three';
import type { Object3D } from 'three';

/**
 * Tells whether a node of a model is a mesh.
 *
 * @param {Object3D} node - The node.
 * @returns {boolean} True if the node is a mesh, or false otherwise.
 */
export function isMesh(node: Object3D): node is Mesh {
  return node instanceof Mesh;
}
