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
 * @module scripts/models/characters The eight player and bot characters.
 */

import { DIE_CLIP, IDLE_CLIP, SLASH_CLIP, WALK_CLIP } from '@clovervale/models';

import {
  createBox,
  createEllipsoid,
  createExtrusion,
  createLathe,
  place,
} from './geometry.ts';
import type { Placement, Shape, Triple } from './geometry.ts';
import {
  GROWN_UP,
  GROWN_UP_ARM,
  GROWN_UP_LEG,
  LEGS,
  SKINS,
  addHead,
  addHumanoidBones,
  createHair,
  createSideProfile,
  setFaceMaterials,
} from './humanoid.ts';
import type { Hair, HairStyle } from './humanoid.ts';
import { getItem } from './items.ts';
import { Model } from './model.ts';
import type { Clip } from './model.ts';
import { Rig, SIDES, computeStep, easeProgress } from './rig.ts';
import type {
  BuiltModel,
  ClipReport,
  Gait,
  Pose,
  PoseKey,
  PoseSample,
  PoseSpec,
  Step,
} from './rig.ts';

/** The look of a character. */
interface Look {
  /** The hairstyle. */
  readonly style: HairStyle;
  /** The hair color as `#rrggbb`. */
  readonly hair: string;
  /** The ribbon color as `#rrggbb`. */
  readonly accent: string;
  /** The skin tone. */
  readonly skin: keyof typeof SKINS;
  /** The tunic color as `#rrggbb`. */
  readonly tunic: string;
  /** The trim color as `#rrggbb`. */
  readonly trim: string;
}

/** The clips every character shares. */
interface SharedClips {
  /** The clips. */
  readonly animations: Clip[];
  /** The measurements of the baked clips, by clip name. */
  readonly report: ReadonlyMap<string, ClipReport>;
}

/** The looks of the eight characters. */
export const VARIANTS: readonly Look[] = [
  {
    style: 'bob',
    hair: '#6e3f22',
    accent: '#f2c12e',
    skin: 'light',
    tunic: '#3f7fd6',
    trim: '#f4ead2',
  },
  {
    style: 'ponytail',
    hair: '#f3c93f',
    accent: '#e8473f',
    skin: 'light',
    tunic: '#ee8a2c',
    trim: '#fbe9c8',
  },
  {
    style: 'twintails',
    hair: '#2b2a33',
    accent: '#fff3f6',
    skin: 'tan',
    tunic: '#ec6fa2',
    trim: '#fff3f6',
  },
  {
    style: 'buns',
    hair: '#d9502a',
    accent: '#f6e27a',
    skin: 'light',
    tunic: '#2aa79b',
    trim: '#f4ead2',
  },
  {
    style: 'long',
    hair: '#3a4f9e',
    accent: '#ffffff',
    skin: 'brown',
    tunic: '#f2c230',
    trim: '#7a4a25',
  },
  {
    style: 'braid',
    hair: '#5fc9a0',
    accent: '#e8473f',
    skin: 'tan',
    tunic: '#f3efe2',
    trim: '#3f7fd6',
  },
  {
    style: 'spiky',
    hair: '#eceff4',
    accent: '#e8473f',
    skin: 'brown',
    tunic: '#3b8a4c',
    trim: '#f2c12e',
  },
  {
    style: 'puffs',
    hair: '#f08fc0',
    accent: '#8fe0f0',
    skin: 'light',
    tunic: '#4a4f66',
    trim: '#e8473f',
  },
];

/**
 * Builds the mesh and the skeleton of a character.
 *
 * @param {string} name - The name of the root node.
 * @param {Look} look - The look of the character.
 * @returns {Model} The model without animations.
 */
function buildBody(name: string, look: Look): Model {
  const model = new Model(name);
  setFaceMaterials(model, SKINS[look.skin]);
  model.setMaterial('hair', look.hair);
  model.setMaterial('accent', look.accent);
  model.setMaterial('tunic', look.tunic);
  model.setMaterial('trim', look.trim);
  model.setMaterial('leather', '#8a5a2e');
  model.setMaterial('boot', '#6a4226');
  model.setMaterial('legs', '#4b3a36');
  model.setMaterial('gold', '#f2c12e', { roughness: 0.5 });
  model.setMaterial('blade', '#e3e9f0', { roughness: 0.4 });

  // A little narrower at the shoulders and the hips than a grown-up NPC.
  addHumanoidBones(model, {
    ...GROWN_UP,
    arm: { ...GROWN_UP_ARM, x: 0.24 },
    leg: { ...GROWN_UP_LEG, x: 0.095 },
  });

  addHead(model);
  const hair: Hair = createHair(look.style);
  model.add('hair', hair.hair, 'Head');
  model.add('accent', hair.accent, 'Head');

  const flat: Placement = { scale: [1, 1, 0.8] };
  model.add(
    'skin',
    createLathe(
      [
        [0.062, 0.95],
        [0.062, 1.04],
      ],
      6,
    ),
    'Chest',
  );
  model.add(
    'tunic',
    place(
      createLathe(
        [
          [0, 0.63],
          [0.17, 0.64],
          [0.19, 0.76],
          [0.18, 0.87],
          [0.125, 0.95],
          [0, 0.96],
        ],
        8,
      ),
      flat,
    ),
    'Chest',
  );
  model.add(
    'trim',
    place(
      createLathe(
        [
          [0.13, 0.925],
          [0.148, 0.93],
          [0.11, 0.985],
          [0.07, 0.985],
        ],
        8,
      ),
      flat,
    ),
    'Chest',
  );
  model.add(
    'trim',
    place(
      createExtrusion(
        [
          [-0.05, 0.93],
          [0.05, 0.93],
          [0, 0.8],
        ],
        0.02,
      ),
      { pos: [0, 0, 0.146] },
    ),
    'Chest',
  );
  model.add(
    'tunic',
    place(
      createLathe(
        [
          [0, 0.45],
          [0.25, 0.44],
          [0.18, 0.67],
          [0, 0.68],
        ],
        8,
      ),
      flat,
    ),
    'Hips',
  );
  model.add(
    'trim',
    place(
      createLathe(
        [
          [0.243, 0.432],
          [0.268, 0.432],
          [0.258, 0.485],
          [0.236, 0.485],
        ],
        8,
      ),
      flat,
    ),
    'Hips',
  );
  model.add(
    'leather',
    place(
      createLathe(
        [
          [0.17, 0.62],
          [0.2, 0.62],
          [0.2, 0.68],
          [0.17, 0.68],
        ],
        8,
      ),
      flat,
    ),
    'Hips',
  );
  model.add(
    'gold',
    place(createBox(0.07, 0.07, 0.03), { pos: [0, 0.65, 0.16] }),
    'Hips',
  );
  model.add(
    'leather',
    place(createBox(0.1, 0.11, 0.07), {
      pos: [0.17, 0.6, -0.1],
      rot: [0, -30, 0],
    }),
    'Hips',
  );

  for (const [side, x] of SIDES) {
    const moveAside = (shape: Shape, px = 0.24): Shape =>
      place(shape, { pos: [px * x, 0, 0] });
    model.add(
      'tunic',
      moveAside(
        createLathe(
          [
            [0, 0.955],
            [0.065, 0.935],
            [0.082, 0.86],
            [0.078, 0.77],
            [0, 0.76],
          ],
          6,
        ),
      ),
      `UpperArm${side}`,
    );
    model.add(
      'trim',
      moveAside(
        createLathe(
          [
            [0.078, 0.76],
            [0.088, 0.76],
            [0.088, 0.79],
            [0.078, 0.79],
          ],
          6,
        ),
      ),
      `UpperArm${side}`,
    );
    model.add(
      'skin',
      moveAside(
        createLathe(
          [
            [0, 0.8],
            [0.052, 0.78],
            [0.048, 0.66],
            [0, 0.65],
          ],
          6,
        ),
      ),
      `ForeArm${side}`,
    );
    model.add(
      'leather',
      moveAside(
        createLathe(
          [
            [0, 0.69],
            [0.06, 0.68],
            [0.056, 0.585],
            [0, 0.575],
          ],
          6,
        ),
      ),
      `ForeArm${side}`,
    );
    model.add(
      'skin',
      place(createEllipsoid([0.058, 0.062, 0.062], 1), {
        pos: [0.24 * x, 0.555, 0],
      }),
      `Hand${side}`,
    );
    model.add(
      'legs',
      moveAside(
        createLathe(
          [
            [0, 0.59],
            [0.082, 0.57],
            [0.076, 0.3],
            [0, 0.285],
          ],
          6,
        ),
        0.095,
      ),
      `Thigh${side}`,
    );
    model.add(
      'boot',
      moveAside(
        createLathe(
          [
            [0, 0.335],
            [0.086, 0.325],
            [0.08, 0.07],
            [0, 0.06],
          ],
          6,
        ),
        0.095,
      ),
      `Shin${side}`,
    );
    model.add(
      'leather',
      moveAside(
        createLathe(
          [
            [0.084, 0.29],
            [0.1, 0.29],
            [0.1, 0.34],
            [0.084, 0.34],
          ],
          6,
        ),
        0.095,
      ),
      `Shin${side}`,
    );
    model.add(
      'boot',
      moveAside(
        createSideProfile(
          [
            [-0.09, 0],
            [0.165, 0],
            [0.175, 0.04],
            [0.13, 0.085],
            [0.03, 0.105],
            [-0.09, 0.105],
          ],
          0.155,
        ),
        0.095,
      ),
      `Foot${side}`,
    );
  }

  const sword: Triple = [-0.24, 0.555, 0];
  model.add(
    'leather',
    place(createBox(0.032, 0.032, 0.15), {
      pos: [sword[0], sword[1], 0.005],
    }),
    'HandR',
  );
  model.add(
    'gold',
    place(createEllipsoid([0.03, 0.03, 0.03], 0), {
      pos: [sword[0], sword[1], -0.085],
    }),
    'HandR',
  );
  model.add(
    'gold',
    place(createBox(0.045, 0.19, 0.04), {
      pos: [sword[0], sword[1], 0.095],
    }),
    'HandR',
  );
  model.add(
    'blade',
    place(
      createSideProfile(
        [
          [0.11, -0.042],
          [0.63, -0.042],
          [0.74, 0],
          [0.63, 0.042],
          [0.11, 0.042],
        ],
        0.024,
      ),
      { pos: [sword[0], sword[1], 0] },
    ),
    'HandR',
  );
  return model;
}

const GAIT: Gait = {
  duty: 0.37,
  stride: 1.5,
  lift: 0.1,
  ankle: 0.08,
  heel: 0.09,
  toe: 0.17,
  strike: 14,
  push: 32,
  center: 0.02,
};
const STANCE = { x: 0.105, yaw: 9 };
const IDLE: PoseSpec = {
  ForeArmL: [-18, 0, 0],
  UpperArmR: [-12, 0, -14],
  HandR: [24, -16, 0],
};

/**
 * Plants both feet on the ground under a pose.
 *
 * @param {Rig} rig - The rig.
 * @param {Pose} pose - The pose to change.
 * @returns {Pose} The same pose.
 */
function plantFeet(rig: Rig, pose: Pose): Pose {
  rig.reachLeg(pose, LEGS.L, [STANCE.x, 0.08, 0], { yaw: STANCE.yaw });
  rig.reachLeg(pose, LEGS.R, [-STANCE.x, 0.08, 0], { yaw: -STANCE.yaw });
  return pose;
}

/**
 * Adds the four animation clips to a character.
 *
 * @param {Model} model - The character.
 * @returns {ReadonlyMap<string, ClipReport>} The measurements of the baked
 *   clips, by clip name.
 */
function animateBody(model: Model): ReadonlyMap<string, ClipReport> {
  const rig = new Rig(model);
  const poseIdle = (breath: number, sway: number): Pose =>
    plantFeet(
      rig,
      rig.createPose({
        ...IDLE,
        offset: [0, -0.012 - 0.014 * breath, 0],
        Chest: [2 + 2 * breath, 0, 0],
        Head: [-1.5 * breath, 4 * sway, 1.5 * sway],
        UpperArmL: [6, 0, 9 + 3 * breath],
        ForeArmR: [-58 - 5 * breath, 0, 0],
      }),
    );
  const idleStart: Pose = poseIdle(0, 0);

  rig.bake(
    IDLE_CLIP,
    2.4,
    (t: number): PoseSample => {
      const angle: number = (2 * Math.PI * t) / 2.4;
      return { pose: poseIdle((1 - Math.cos(angle)) / 2, Math.sin(angle)) };
    },
    { loop: true },
  );

  let overreach = 0;
  rig.bake(
    WALK_CLIP,
    1,
    (t: number): PoseSample => {
      const c: number = Math.cos(2 * Math.PI * t);
      const s: number = Math.sin(2 * Math.PI * t);
      const pose: Pose = rig.createPose({
        offset: [0, -0.12 - 0.02 * Math.cos(4 * Math.PI * (t - 0.2)), 0],
        Hips: [5, -8 * c, 0],
        Chest: [7, 15 * c, 0],
        Head: [-6, -7 * c, 0],
        UpperArmL: [34 * c - 4, 0, 10],
        ForeArmL: [-42 + 22 * c, 0, 0],
        UpperArmR: [-12 - 16 * c, 0, -14],
        ForeArmR: [-62 - 6 * s, 0, 0],
        HandR: [24, -16, 0],
      });
      const left: Step = computeStep(t, GAIT);
      const right: Step = computeStep(t + 0.5, GAIT);
      overreach = Math.max(
        overreach,
        rig.reachLeg(pose, LEGS.L, [STANCE.x, left.y, left.z], {
          pitch: left.pitch,
          yaw: 3,
        }),
        rig.reachLeg(pose, LEGS.R, [-STANCE.x, right.y, right.z], {
          pitch: right.pitch,
          yaw: -3,
        }),
      );
      return { pose };
    },
    { loop: true },
  );
  rig.noteOverreach(WALK_CLIP, overreach);

  const slashKeys: PoseKey[] = [
    { t: 0, pose: idleStart },
    {
      t: 0.15,
      ease: 'out',
      pose: rig.createPose({
        offset: [0, -0.03, -0.05],
        Hips: [-4, -14, 0],
        Chest: [-10, -38, 0],
        Head: [4, 30, 0],
        UpperArmL: [-30, 0, 30],
        ForeArmL: [-50, 0, 0],
        UpperArmR: [-125, 0, -25],
        ForeArmR: [-45, 0, 0],
        HandR: [25, 0, 0],
      }),
    },
    {
      t: 0.27,
      ease: 'in',
      pose: rig.createPose({
        offset: [0, -0.1, 0.12],
        Hips: [10, 14, 0],
        Chest: [20, 38, 0],
        Head: [-12, -30, 0],
        UpperArmL: [45, 0, 25],
        ForeArmL: [-30, 0, 0],
        UpperArmR: [-60, 0, 25],
        ForeArmR: [-8, 0, 0],
        HandR: [30, 0, 0],
      }),
    },
    {
      t: 0.38,
      ease: 'out',
      pose: rig.createPose({
        offset: [0, -0.11, 0.13],
        Hips: [12, 18, 0],
        Chest: [24, 46, 0],
        Head: [-14, -36, 0],
        UpperArmL: [50, 0, 25],
        ForeArmL: [-30, 0, 0],
        UpperArmR: [-28, 0, 40],
        ForeArmR: [-5, 0, 0],
        HandR: [22, 10, 0],
      }),
    },
    { t: 0.6, pose: idleStart },
  ];
  rig.bake(
    SLASH_CLIP,
    0.6,
    (t: number): PoseSample => {
      const pose: Pose = rig.interpolate(slashKeys, t);
      const step: number =
        0.16 * easeProgress(Math.min(t / 0.27, (0.6 - t) / 0.2));
      rig.reachLeg(pose, LEGS.L, [STANCE.x, 0.08, 0], { yaw: STANCE.yaw });
      rig.reachLeg(
        pose,
        LEGS.R,
        [
          -STANCE.x,
          0.08 + 0.05 * Math.sin(Math.PI * Math.min(t / 0.27, 1)),
          step,
        ],
        { yaw: -STANCE.yaw },
      );
      return { pose };
    },
    { settle: true },
  );

  const lying: PoseSpec = {
    offset: [0, -0.38, 0.55],
    Hips: [90, 0, 0],
    Chest: [-4, 0, 0],
    Head: [-38, 0, 0],
    UpperArmL: [0, 0, 128],
    ForeArmL: [0, 0, -30],
    UpperArmR: [0, 0, -112],
    ForeArmR: [0, 0, 20],
    HandR: [0, -90, 0],
    ThighL: [0, 0, 12],
    FootL: [72, 0, 0],
    ThighR: [0, 0, -9],
    FootR: [72, 0, 0],
  };
  const dieKeys: PoseKey[] = [
    { t: 0, pose: idleStart },
    {
      t: 0.14,
      ease: 'out',
      pose: rig.createPose({
        offset: [0, -0.02, -0.06],
        Hips: [-10, 0, 0],
        Chest: [-18, 0, 0],
        Head: [-24, 0, 0],
        UpperArmL: [-60, 0, 55],
        ForeArmL: [-30, 0, 0],
        UpperArmR: [-70, 0, -55],
        ForeArmR: [-30, 0, 0],
        HandR: [0, -20, 0],
      }),
    },
    {
      t: 0.38,
      pose: rig.createPose({
        offset: [0, -0.2, 0.06],
        Hips: [22, 0, 0],
        Chest: [22, 0, 0],
        Head: [14, 0, 0],
        UpperArmL: [-20, 0, 40],
        ForeArmL: [-40, 0, 0],
        UpperArmR: [-30, 0, -40],
        ForeArmR: [-40, 0, 0],
        HandR: [0, -50, 0],
        ThighL: [-60, 0, 8],
        ShinL: [100, 0, 0],
        FootL: [30, 0, 0],
        ThighR: [-60, 0, -8],
        ShinR: [100, 0, 0],
        FootR: [30, 0, 0],
      }),
    },
    { t: 0.62, ease: 'in', pose: rig.createPose(lying) },
    {
      t: 0.74,
      ease: 'out',
      pose: rig.createPose({
        ...lying,
        Hips: [84, 0, 0],
        Head: [-50, 0, 0],
        ThighL: [14, 0, 12],
        ShinL: [35, 0, 0],
        ThighR: [10, 0, -9],
        ShinR: [28, 0, 0],
      }),
    },
    { t: 0.92, ease: 'in', pose: rig.createPose(lying) },
    { t: 1.3, pose: rig.createPose(lying) },
  ];
  rig.bake(DIE_CLIP, 1.3, (t: number): PoseSample => {
    const free: Pose = rig.interpolate(dieKeys, t);
    const planted: Pose = plantFeet(rig, free.clone());
    return {
      pose: planted.blend(free, easeProgress((t - 0.3) / 0.16)),
      snap: easeProgress((t - 0.45) / 0.17),
    };
  });
  return rig.report;
}

/** The clips every character shares, once they are baked. */
let sharedClips: SharedClips | null = null;

/**
 * Bakes the clips every character shares.
 *
 * The clips keep every character above the ground, whatever its hairstyle.
 *
 * @returns {SharedClips} The clips and the measurements taken while baking.
 */
function bakeSharedClips(): SharedClips {
  if (sharedClips === null) {
    const union: Model = buildBody('Union', getItem(VARIANTS, 0));
    for (const look of VARIANTS.slice(1)) {
      const hair: Hair = createHair(look.style);
      union.add('hair', hair.hair, 'Head');
      union.add('accent', hair.accent, 'Head');
    }
    const report: ReadonlyMap<string, ClipReport> = animateBody(union);
    sharedClips = { animations: union.animations, report };
  }
  return sharedClips;
}

/**
 * Builds one of the eight characters.
 *
 * @param {number} index - The index of the look in {@link VARIANTS}.
 * @returns {BuiltModel} The animated model and the measurements taken while
 *   baking.
 * @throws {RangeError} If there is no such look.
 */
export function buildCharacter(index: number): BuiltModel {
  const model: Model = buildBody(
    `Character0${String(index + 1)}`,
    getItem(VARIANTS, index),
  );
  const { animations, report } = bakeSharedClips();
  model.animations = animations;
  model.centerOn(['FootL', 'FootR']);
  return { model, report };
}
