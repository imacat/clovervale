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
//   imacat@mail.imacat.idv.tw (imacat), 2026/11/29
// AI assistance: Claude Code (Anthropic)

/**
 * @module models/index The public interface of the models package.
 */

export {
  FOOT_BONE_PREFIX,
  HAND_BONE_PREFIX,
  HEAD_BONE,
  HIPS_BONE,
  PITCHFORK_BONE,
  RIGHT_HAND_BONE,
} from './bones.ts';
export {
  ARMED_CLIP_SUFFIX,
  ATTACK_CLIP,
  DIE_CLIP,
  FIND_CLIP,
  IDLE_CLIP,
  PICK_CLIP,
  RISE_CLIP,
  RUN_CLIP,
  SIT_CLIP,
  SLASH_CLIP,
  SQUAT_CLIP,
  TURN_CLIP,
  WALK_CLIP,
  WORK_CLIP,
  nameArmedClip,
} from './clips.ts';
export {
  BAR_MATERIAL,
  DOOR_MATERIAL,
  EMBERS_MATERIAL,
  EYE_MATERIAL,
  FIRE_MATERIAL,
  FLAME_CORE_MATERIAL,
  FLAME_MATERIAL,
  GLASS_MATERIAL,
  GLOW_MATERIAL,
  HAMMER_HEAD_MATERIAL,
  HAND_MATERIAL,
  HOT_IRON_MATERIAL,
  MOUTH_MATERIAL,
  POST_MATERIAL,
  PUPIL_MATERIAL,
  RAIL_MATERIAL,
} from './materials.ts';
export {
  CHARACTER_FILES,
  LYING_CLOVER_MODEL,
  LYING_ITEM_MODELS,
  LYING_PITCHFORK_FILE,
  MODEL_FILES,
  MONSTER_FILE,
  REQUIRED_MODEL_FILES,
  isModelUsed,
} from './model-files.ts';
