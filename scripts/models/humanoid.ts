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
//   imacat@mail.imacat.idv.tw (imacat), 2026/11/17
// AI assistance: Claude Code (Anthropic)

/**
 * @module scripts/models/humanoid The parts every humanoid shares: the
 *   skeleton, the head, the face, the hair and the legs of a grown-up NPC.
 */

import { Vector3 } from 'three';

import {
  EYE_MATERIAL,
  FOOT_BONE_PREFIX,
  HAND_BONE_PREFIX,
  HEAD_BONE,
  HIPS_BONE,
  MOUTH_MATERIAL,
  RIGHT_HAND_BONE,
} from '@clovervale/models';
import { assertNever } from '@clovervale/shared';

import {
  createBlob,
  createBox,
  createCone,
  createEllipsoid,
  createExtrusion,
  createLathe,
  createTube,
  computeFaceNormal,
  findEllipsoidPoint,
  mirrorShape,
  place,
} from './geometry.ts';
import type { Pair, Shape, Triple } from './geometry.ts';
import { getItem } from './items.ts';
import type { Model } from './model.ts';
import { SIDES } from './rig.ts';
import type { ArmBones, LegBones } from './rig.ts';

/** One degree, in radians. */
const DEG: number = Math.PI / 180;

/** A way of wearing the hair. */
export type HairStyle =
  | 'bob'
  | 'ponytail'
  | 'twintails'
  | 'buns'
  | 'long'
  | 'braid'
  | 'spiky'
  | 'puffs'
  | 'bun'
  | 'chignon'
  | 'tufts';

/** The hair of a head, in model space. */
export interface Hair {
  /** The hair itself. */
  readonly hair: Shape;
  /**
   * The ribbons and other ornaments in the hair, or the streaks of another
   * color in it.
   */
  readonly accent: Shape;
}

/**
 * Where the head of a character of another build sits, and how big it is
 * next to the head of a grown-up.
 */
export interface HeadFit {
  /** The center of the head in the rest pose. */
  readonly center: Triple;
  /** The size of the head next to that of a grown-up. */
  readonly scale: number;
}

/** Where the joints of the arms of a humanoid are, in the rest pose. */
export interface ArmJoints {
  /** How far out to the side of the middle the arm hangs. */
  readonly x: number;
  /** The height of the shoulder. */
  readonly shoulder: number;
  /** The height of the elbow. */
  readonly elbow: number;
  /** The height of the wrist. */
  readonly wrist: number;
}

/** Where the joints of the legs of a humanoid are, in the rest pose. */
export interface LegJoints {
  /** How far out to the side of the middle the leg stands. */
  readonly x: number;
  /** The height of the hip joint. */
  readonly hip: number;
  /** The height of the knee. */
  readonly knee: number;
  /** The height of the ankle. */
  readonly ankle: number;
}

/** Where the joints of a humanoid are, in the rest pose. */
export interface Skeleton {
  /** The height of the hips. */
  readonly hips: number;
  /** The height of the waist, where the chest turns. */
  readonly chest: number;
  /** The height of the neck, where the head turns. */
  readonly neck: number;
  /** Where the joints of the arms are. */
  readonly arm: ArmJoints;
  /** Where the joints of the legs are, or `null` for no legs. */
  readonly leg: LegJoints | null;
}

/** A layer worn over the shin of a grown-up NPC. */
export interface ShinLayer {
  /** The material name. */
  readonly material: string;
  /** The [radius, height] profile of the layer, turned around the shin. */
  readonly profile: readonly Pair[];
}

/** The center of the head in the rest pose. */
export const HEAD_CENTER: Triple = [0, 1.27, 0];

/** The radii of the head. */
const HEAD_RADII: Triple = [0.3, 0.285, 0.285];

/** The skin tones. */
export const SKINS = { light: '#f7cfa4', tan: '#e0a877', brown: '#a56a43' };

/** Where the joints of the arms of most grown-up NPCs are. */
export const GROWN_UP_ARM: ArmJoints = {
  x: 0.25,
  shoulder: 0.9,
  elbow: 0.73,
  wrist: 0.57,
};

/** Where the joints of the legs of a grown-up NPC are. */
export const GROWN_UP_LEG: LegJoints = {
  x: 0.1,
  hip: 0.55,
  knee: 0.3,
  ankle: 0.08,
};

/** Where the joints of most grown-up NPCs are. */
export const GROWN_UP: Skeleton = {
  hips: 0.56,
  chest: 0.66,
  neck: 0.98,
  arm: GROWN_UP_ARM,
  leg: GROWN_UP_LEG,
};

/** The bones of the arms. */
export const ARMS: Readonly<Record<'L' | 'R', ArmBones>> = {
  L: ['UpperArmL', 'ForeArmL', `${HAND_BONE_PREFIX}L`],
  R: ['UpperArmR', 'ForeArmR', RIGHT_HAND_BONE],
};

/** The bones of the legs. */
export const LEGS: Readonly<Record<'L' | 'R', LegBones>> = {
  L: ['ThighL', 'ShinL', `${FOOT_BONE_PREFIX}L`],
  R: ['ThighR', 'ShinR', `${FOOT_BONE_PREFIX}R`],
};

/**
 * Finds a point on the surface of the head.
 *
 * @param {number} yaw - The angle from the front toward the left, in
 *   degrees.
 * @param {number} down - The angle below the equator, in degrees.
 * @param {number} factor - The distance from the center, in head radii.
 * @returns {Triple} The point in model space.
 */
export function findHeadPoint(
  yaw: number,
  down: number,
  factor: number,
): Triple {
  return findEllipsoidPoint(HEAD_CENTER, HEAD_RADII, yaw, down, factor);
}

/**
 * Moves a shape made on the head of a grown-up onto the head of another
 * build, keeping its place on the head.
 *
 * @param {Shape} shape - The shape, in model space, on the head of a
 *   grown-up.
 * @param {HeadFit} fit - Where the other head sits, and how big it is.
 * @returns {Shape} The shape on the other head, in model space.
 */
export function fitToHead(shape: Shape, fit: HeadFit): Shape {
  const [x, y, z] = HEAD_CENTER;
  return place(place(shape, { pos: [-x, -y, -z] }), {
    pos: fit.center,
    scale: fit.scale,
  });
}

/**
 * Adds the head and the face.  The head is smooth-shaded; the features on
 * it are flat-shaded.
 *
 * The model needs the materials `skin`, `eye`, `white`, `blush` and
 * `mouth`.
 *
 * @param {Model} model - The model, with the bone `Head`.
 * @param {HeadFit | null} [fit] - Where the head sits and how big it is,
 *   for a character of another build, or `null` for the head of a
 *   grown-up, which it is by default.
 */
export function addHead(model: Model, fit: HeadFit | null = null): void {
  const add = (material: string, shape: Shape, smooth = false): void => {
    const fitted: Shape = fit === null ? shape : fitToHead(shape, fit);
    model.add(material, fitted, HEAD_BONE, { smooth });
  };
  add(
    'skin',
    place(createEllipsoid(HEAD_RADII, 2), { pos: HEAD_CENTER }),
    true,
  );
  for (const side of [1, -1]) {
    add(
      EYE_MATERIAL,
      place(createEllipsoid([0.043, 0.068, 0.02], 1), {
        pos: findHeadPoint(23 * side, 4, 0.985),
        rot: [4, 23 * side, 0],
      }),
    );
    add(
      'white',
      place(createEllipsoid([0.015, 0.02, 0.01], 0), {
        pos: findHeadPoint(23 * side + 3, -3, 1.035),
        rot: [0, 23 * side, 0],
      }),
    );
    add(
      'blush',
      place(createEllipsoid([0.042, 0.022, 0.01], 0), {
        pos: findHeadPoint(41 * side, 21, 0.995),
        rot: [21, 41 * side, 0],
      }),
    );
    add(
      'skin',
      place(createEllipsoid([0.03, 0.05, 0.04], 0), {
        pos: findHeadPoint(90 * side, 5, 0.98),
      }),
    );
  }
  add(
    MOUTH_MATERIAL,
    place(createEllipsoid([0.026, 0.013, 0.01], 0), {
      pos: findHeadPoint(0, 25, 0.995),
      rot: [25, 0, 0],
    }),
  );
}

/**
 * Creates the cap of hair that covers the skull.
 *
 * @param {readonly number[]} lines - How far down the hair reaches, in
 *   degrees from the crown, at nine steps from the front to the back.
 * @param {number} flare - How much the hair stands off the head toward
 *   its lower edge, in head radii.
 * @returns {Shape} The cap in model space.
 */
function createHairCap(lines: readonly number[], flare: number): Shape {
  const columns = 16;
  const rows = 5;
  const findPoint = (i: number, j: number, inner = false): Vector3 => {
    const k: number = Math.min(i % columns, columns - (i % columns));
    const phi: number = getItem(lines, k) * DEG * (j / rows);
    const theta: number = (2 * Math.PI * i) / columns;
    const low: number = Math.min(Math.max((phi / DEG - 60) / 60, 0), 1);
    const factor: number = inner ? 0.96 : 1.075 + flare * low * low;
    return new Vector3(
      HEAD_CENTER[0] + HEAD_RADII[0] * factor * Math.sin(phi) * Math.sin(theta),
      HEAD_CENTER[1] + 0.012 + HEAD_RADII[1] * factor * Math.cos(phi),
      HEAD_CENTER[2] -
        0.012 +
        HEAD_RADII[2] * factor * Math.sin(phi) * Math.cos(theta),
    );
  };
  const out: Shape = [];
  const pushTriangle = (a: Vector3, b: Vector3, c: Vector3): void => {
    const normal: Vector3 = computeFaceNormal(a, b, c);
    if (normal.length() < 1e-9) {
      return;
    }
    out.push([a, c, b]);
  };
  for (let i = 0; i < columns; i++) {
    for (let j = 0; j < rows; j++) {
      const quad: readonly [Vector3, Vector3, Vector3, Vector3] = [
        findPoint(i, j),
        findPoint(i + 1, j),
        findPoint(i + 1, j + 1),
        findPoint(i, j + 1),
      ];
      pushTriangle(quad[0], quad[1], quad[2]);
      pushTriangle(quad[0], quad[2], quad[3]);
    }
    const rim: readonly [Vector3, Vector3, Vector3, Vector3] = [
      findPoint(i, rows),
      findPoint(i + 1, rows),
      findPoint(i + 1, rows, true),
      findPoint(i, rows, true),
    ];
    pushTriangle(rim[0], rim[1], rim[2]);
    pushTriangle(rim[0], rim[2], rim[3]);
  }
  return out;
}

/**
 * Moves shapes given relative to the head center into model space.
 *
 * @param {readonly Shape[]} shapes - The shapes.
 * @returns {Shape} The merged shape in model space.
 */
function liftToHead(shapes: readonly Shape[]): Shape {
  return place(shapes.flat(), { pos: HEAD_CENTER });
}

/**
 * Pairs a shape with its mirror image across the YZ plane.
 *
 * @param {Shape} shape - The shape.
 * @returns {Shape[]} The shape and its mirror image.
 */
function pairWithMirror(shape: Shape): Shape[] {
  return [shape, mirrorShape(shape)];
}

/**
 * Creates a hairstyle.
 *
 * @param {HairStyle} style - The style.
 * @returns {Hair} The hair and its ribbons, in model space.
 */
export function createHair(style: HairStyle): Hair {
  switch (style) {
    case 'bob':
      return {
        hair: createHairCap([61, 54, 66, 114, 124, 128, 130, 130, 130], 0.16),
        accent: liftToHead([
          place(createEllipsoid([0.035, 0.05, 0.03], 0), {
            pos: [0.23, 0.13, 0.2],
            rot: [0, 40, 30],
          }),
        ]),
      };
    case 'ponytail':
      return {
        hair: [
          ...createHairCap([58, 63, 57, 102, 110, 110, 106, 102, 100], 0.03),
          ...liftToHead([
            createTube(
              [
                [0, 0.2, -0.25],
                [0, 0.29, -0.4],
                [0, 0.2, -0.54],
                [0, -0.04, -0.6],
                [0, -0.3, -0.56],
                [0, -0.42, -0.5],
              ],
              [0.05, 0.09, 0.105, 0.095, 0.06, 0],
              6,
              [0, 1, 0.01],
            ),
          ]),
        ],
        accent: liftToHead([
          place(createEllipsoid([0.075, 0.075, 0.05], 0), {
            pos: [0, 0.22, -0.3],
            rot: [-40, 0, 0],
          }),
        ]),
      };
    case 'twintails': {
      const tail: Shape = createTube(
        [
          [0.25, 0.16, -0.06],
          [0.38, 0.17, -0.08],
          [0.47, 0.02, -0.09],
          [0.47, -0.24, -0.08],
          [0.43, -0.46, -0.06],
          [0.4, -0.56, -0.05],
        ],
        [0.045, 0.085, 0.1, 0.09, 0.055, 0],
        6,
      );
      const tie: Shape = place(createEllipsoid([0.06, 0.07, 0.07], 0), {
        pos: [0.3, 0.17, -0.07],
      });
      return {
        hair: [
          ...createHairCap([62, 55, 64, 108, 116, 114, 110, 106, 104], 0.04),
          ...liftToHead(pairWithMirror(tail)),
        ],
        accent: liftToHead(pairWithMirror(tie)),
      };
    }
    case 'buns': {
      const bun: Shape = place(createBlob(1, 11, 0.06), {
        pos: [0.21, 0.27, -0.04],
        scale: 0.135,
      });
      const pin: Shape = place(createEllipsoid([0.035, 0.035, 0.035], 0), {
        pos: [0.3, 0.36, 0.02],
      });
      return {
        hair: [
          ...createHairCap([60, 65, 59, 106, 114, 116, 116, 116, 116], 0.06),
          ...liftToHead(pairWithMirror(bun)),
        ],
        accent: liftToHead(pairWithMirror(pin)),
      };
    }
    case 'long':
      return {
        hair: [
          ...createHairCap([57, 61, 67, 120, 130, 136, 138, 138, 138], 0.08),
          ...liftToHead([
            createTube(
              [
                [0, 0, -0.2],
                [0, -0.3, -0.25],
                [0, -0.55, -0.23],
                [0, -0.7, -0.2],
              ],
              [
                [0.26, 0.1],
                [0.29, 0.1],
                [0.25, 0.075],
                [0.14, 0.03],
              ],
              8,
              [0, 0, -1],
            ),
          ]),
        ],
        accent: liftToHead([
          createLathe(
            [
              [0.275, 0.115],
              [0.325, 0.115],
              [0.325, 0.16],
              [0.275, 0.16],
            ],
            16,
            { phase: 0 },
          ),
        ]),
      };
    case 'braid': {
      const knots: Shape[] = [];
      for (let i = 0; i < 5; i++) {
        knots.push(
          place(createBlob(0, 20 + i, 0.05), {
            pos: [
              (i % 2 ? 1 : -1) * 0.025,
              -0.12 - i * 0.115,
              -0.31 + i * 0.012,
            ],
            scale: [0.095 - i * 0.008, 0.085, 0.085 - i * 0.006],
          }),
        );
      }
      knots.push(
        place(createCone(0.05, 0.02, 0.1, 5), {
          pos: [0, -0.76, -0.25],
          rot: [180, 0, 0],
        }),
      );
      return {
        hair: [
          ...createHairCap([60, 55, 63, 108, 118, 124, 126, 126, 126], 0.07),
          ...liftToHead(knots),
        ],
        accent: liftToHead([
          place(createEllipsoid([0.06, 0.035, 0.06], 0), {
            pos: [0, -0.665, -0.255],
          }),
        ]),
      };
    }
    case 'spiky': {
      const spots: Pair[] = [
        [0, 20],
        [40, 25],
        [-40, 25],
        [75, 10],
        [-75, 10],
        [0, 55],
        [38, 60],
        [-38, 60],
        [0, 88],
        [24, -10],
        [-24, -10],
      ];
      const spikes: Shape[] = spots.map(([turn, tilt]: Pair) => {
        const tilted: Shape = place(
          place(createCone(0.1, 0, 0.2, 5), { pos: [0, 0.25, 0] }),
          { rot: [-tilt, 0, 0] },
        );
        return place(tilted, { rot: [0, turn, 0] });
      });
      return {
        hair: [
          ...createHairCap([56, 66, 54, 98, 108, 110, 108, 106, 104], 0.05),
          ...liftToHead(spikes),
        ],
        accent: liftToHead([
          createLathe(
            [
              [0.288, 0.085],
              [0.335, 0.085],
              [0.335, 0.135],
              [0.288, 0.135],
            ],
            16,
            { phase: 0 },
          ),
          place(createBox(0.05, 0.16, 0.02), {
            pos: [0.05, 0.02, -0.34],
            rot: [0, 0, 18],
          }),
          place(createBox(0.05, 0.13, 0.02), {
            pos: [-0.04, 0.03, -0.34],
            rot: [0, 0, -14],
          }),
        ]),
      };
    }
    case 'bun': {
      const bun: Shape = place(createBlob(1, 50, 0.06), {
        pos: [0, 0.23, -0.27],
        scale: [0.15, 0.13, 0.13],
      });
      return {
        hair: [
          ...createHairCap([56, 60, 56, 100, 110, 116, 120, 122, 122], 0.02),
          ...liftToHead([bun]),
        ],
        accent: liftToHead([
          place(
            createLathe(
              [
                [0.105, -0.03],
                [0.125, -0.02],
                [0.125, 0.02],
                [0.105, 0.03],
              ],
              8,
            ),
            { pos: [0, 0.2, -0.235], rot: [-50, 0, 0] },
          ),
        ]),
      };
    }
    case 'chignon': {
      // The hair is swept back from the brow, full over the ears, and
      // coiled in a low, neat knot at the nape; it has gone silver at the
      // temples, in streaks swept back above the ears to the knot.
      const knot: Shape = place(createBlob(1, 61, 0.05), {
        pos: [0, -0.07, -0.3],
        scale: [0.15, 0.115, 0.11],
      });
      const twist: Shape = place(
        createLathe(
          [
            [0.11, -0.025],
            [0.13, 0],
            [0.11, 0.025],
          ],
          8,
        ),
        { pos: [0, -0.07, -0.335], rot: [80, 0, 0] },
      );
      // The points each streak runs through: their angles from the front,
      // and below the equator of the head, and the radius of the streak.
      const streak: readonly (readonly [number, number, number])[] = [
        [58, -30, 0.012],
        [72, -25, 0.04],
        [96, -18, 0.045],
        [132, -8, 0.038],
        [158, 4, 0.02],
      ];
      const sweep = (side: number): Shape =>
        createTube(
          streak.map(([yaw, down]) => findHeadPoint(yaw * side, down, 1.075)),
          streak.map(([, , radius]): Pair => [radius, radius * 0.45]),
          5,
          [side, 0, 0],
        );
      return {
        hair: [
          ...createHairCap([50, 48, 56, 100, 112, 120, 124, 126, 126], 0.06),
          ...liftToHead([knot, twist]),
        ],
        accent: [...sweep(1), ...sweep(-1)],
      };
    }
    case 'tufts': {
      // Short, thick hair cut around the ears, with ragged bangs over the
      // brow, tufts that stick up all over the crown, and a cowlick standing
      // up at the back of it.
      const spots: Pair[] = [
        [0, 24],
        [64, 56],
        [-58, 60],
        [-12, 58],
        [18, 66],
        [0, 92],
        [36, 82],
        [-34, 86],
      ];
      const tufts: Shape[] = spots.map(([turn, tilt]: Pair) => {
        const tilted: Shape = place(
          place(createCone(0.085, 0, 0.1, 5), { pos: [0, 0.255, 0] }),
          { rot: [-tilt, 0, 0] },
        );
        return place(tilted, { rot: [0, turn, 0] });
      });
      return {
        hair: [
          ...createHairCap([60, 60, 64, 72, 98, 108, 110, 108, 106], 0.05),
          ...liftToHead(tufts),
        ],
        accent: liftToHead([
          createTube(
            [
              [0, 0.27, -0.13],
              [0.01, 0.33, -0.15],
              [0.05, 0.355, -0.09],
              [0.07, 0.33, -0.05],
            ],
            [0.035, 0.03, 0.02, 0],
            5,
          ),
        ]),
      };
    }
    case 'puffs': {
      const spots: (readonly [number, number, number, number])[] = [
        [0.3, -0.1, -0.02, 0.15],
        [-0.3, -0.1, -0.02, 0.15],
        [0.25, -0.2, -0.2, 0.15],
        [-0.25, -0.2, -0.2, 0.15],
        [0, -0.22, -0.3, 0.16],
        [0.17, 0.02, -0.28, 0.13],
        [-0.17, 0.02, -0.28, 0.13],
        [0, 0.19, -0.27, 0.12],
      ];
      const puffs: Shape[] = spots.map(([x, y, z, r], index: number) =>
        place(createBlob(1, 40 + index, 0.1), { pos: [x, y, z], scale: r }),
      );
      const loop: Shape = place(createEllipsoid([0.085, 0.06, 0.035], 0), {
        pos: [0.085, 0.33, 0.05],
        rot: [0, 0, 20],
      });
      return {
        hair: [
          ...createHairCap([58, 54, 61, 110, 120, 124, 124, 124, 124], 0.1),
          ...liftToHead(puffs),
        ],
        accent: liftToHead([
          ...pairWithMirror(loop),
          place(createEllipsoid([0.035, 0.04, 0.04], 0), {
            pos: [0, 0.325, 0.05],
          }),
        ]),
      };
    }
    default:
      return assertNever(style);
  }
}

/**
 * Defines the materials every humanoid face needs.
 *
 * @param {Model} model - The model.
 * @param {string} skin - The skin color as `#rrggbb`.
 */
export function setFaceMaterials(model: Model, skin: string): void {
  model.setMaterial('skin', skin);
  model.setMaterial(EYE_MATERIAL, '#231814', { roughness: 0.5 });
  model.setMaterial('white', '#ffffff', { roughness: 0.5 });
  model.setMaterial('blush', '#f08a84');
  model.setMaterial(MOUTH_MATERIAL, '#b9483f');
}

/**
 * Creates the shape of a foot or a blade from a side profile.
 *
 * @param {readonly Pair[]} profile - The [z, y] outline.
 * @param {number} width - The thickness along X.
 * @returns {Shape} The solid.
 */
export function createSideProfile(
  profile: readonly Pair[],
  width: number,
): Shape {
  return place(createExtrusion(profile, width), { rot: [0, -90, 0] });
}

/**
 * Adds the skeleton of a humanoid: the hips, the chest and the head, and
 * the arms and the legs, if any, of either side.
 *
 * @param {Model} model - The model, without bones yet.
 * @param {Skeleton} [skeleton] - Where the joints are; those of a grown-up
 *   NPC by default.
 */
export function addHumanoidBones(
  model: Model,
  skeleton: Skeleton = GROWN_UP,
): void {
  const { arm, leg } = skeleton;
  model.addBone(HIPS_BONE, null, [0, skeleton.hips, 0]);
  model.addBone('Chest', HIPS_BONE, [0, skeleton.chest, 0]);
  model.addBone(HEAD_BONE, 'Chest', [0, skeleton.neck, 0]);
  for (const [side, x] of SIDES) {
    model.addBone(`UpperArm${side}`, 'Chest', [arm.x * x, arm.shoulder, 0]);
    model.addBone(`ForeArm${side}`, `UpperArm${side}`, [
      arm.x * x,
      arm.elbow,
      0,
    ]);
    model.addBone(`${HAND_BONE_PREFIX}${side}`, `ForeArm${side}`, [
      arm.x * x,
      arm.wrist,
      0,
    ]);
    if (leg !== null) {
      model.addBone(`Thigh${side}`, HIPS_BONE, [leg.x * x, leg.hip, 0]);
      model.addBone(`Shin${side}`, `Thigh${side}`, [leg.x * x, leg.knee, 0]);
      model.addBone(`${FOOT_BONE_PREFIX}${side}`, `Shin${side}`, [
        leg.x * x,
        leg.ankle,
        0,
      ]);
    }
  }
}

/**
 * Adds the legs of a grown-up NPC on either side: pants over the thigh,
 * the given layers over the shin, and a boot on the foot.
 *
 * @param {Model} model - The model, with the bones of a grown-up NPC from
 *   {@link addHumanoidBones} and the materials `pants` and `boot` defined,
 *   and those of the layers.
 * @param {readonly ShinLayer[]} shin - What covers the shin, from the
 *   first layer added to the last.
 */
export function addNpcLegs(model: Model, shin: readonly ShinLayer[]): void {
  for (const [side, x] of SIDES) {
    const moveAside = (shape: Shape): Shape =>
      place(shape, { pos: [GROWN_UP_LEG.x * x, 0, 0] });
    model.add(
      'pants',
      moveAside(
        createLathe(
          [
            [0, 0.6],
            [0.095, 0.575],
            [0.085, 0.3],
            [0, 0.285],
          ],
          6,
        ),
      ),
      `Thigh${side}`,
    );
    for (const { material, profile } of shin) {
      model.add(material, moveAside(createLathe(profile, 6)), `Shin${side}`);
    }
    model.add(
      'boot',
      moveAside(
        createSideProfile(
          [
            [-0.095, 0],
            [0.175, 0],
            [0.185, 0.045],
            [0.135, 0.09],
            [0.03, 0.11],
            [-0.095, 0.11],
          ],
          0.165,
        ),
      ),
      `${FOOT_BONE_PREFIX}${side}`,
    );
  }
}
