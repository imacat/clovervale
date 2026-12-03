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
 * @module shared/index The public interface of the shared package.
 */

export type { ActionState, MonsterAction } from './actions.ts';
export { assertNever } from './assert.ts';
export {
  AuthoritativePlayer,
  INPUT_WAIT_LIMIT,
} from './authoritative-player.ts';
export type { InputProgress, StampedInput } from './authoritative-player.ts';
export {
  SAY_INTERVAL,
  SAY_LENGTH_LIMIT,
  SAY_RANGE,
  cleanSayText,
  isPhraseCode,
} from './chat.ts';
export type { PhraseCode } from './chat.ts';
export {
  DEATH_DURATION,
  MONSTER_KINDS,
  PLAYER_HEALTH,
  SLASH_DAMAGE,
  SLASH_REACH,
  isFighting,
  isWithinStrike,
} from './combat.ts';
export type {
  BeastMode,
  EntityRef,
  GameEvent,
  HealEvent,
  HitEvent,
  MonsterAttitude,
  MonsterKind,
  MonsterKindId,
  MonsterMode,
  MonsterState,
  MonsterWander,
  SlashJudgment,
} from './combat.ts';
export { compareCodeUnits } from './compare.ts';
export { blendCurve } from './curves.ts';
export {
  DEFAULT_DAY_LENGTH,
  DEFAULT_DAY_ORIGIN,
  NOON,
  findDayPhase,
  findPhaseTime,
  findTimeOfDay,
} from './day-cycle.ts';
export type { DayCycle, DayPhase } from './day-cycle.ts';
export {
  CAVE_CELLS,
  CAVE_CHAMBER_DEPTH,
  CAVE_CONTAINERS,
  CAVE_CONTAINER_MODELS,
  CAVE_DOG_HOMES,
  CAVE_EDWIN_BEHIND_BARS,
  CAVE_FIXTURE_FOOTPRINTS,
  CAVE_FLAMES,
  CAVE_FLAME_AHEAD,
  CAVE_FLAME_HEIGHT,
  CAVE_LANDING,
  CAVE_MODEL_CENTER,
  CAVE_MOUTH,
  CAVE_MOUTH_OUTLINE,
  CAVE_PASSAGE,
  CAVE_PASSAGE_HALF_WIDTH,
  CAVE_PLACEMENTS,
  CAVE_ROPE,
  CAVE_SHAFT_RADIUS,
  CAVE_STORE_ROOMS,
  CAVE_TERRAIN,
  CAVE_TORCH_DEPTH,
} from './cave.ts';
export type { CaveContainer, CaveContainerModels } from './cave.ts';
export {
  FOUNTAIN_HEALING,
  TALK_REACH,
  findInteractable,
  findInteraction,
  findVillager,
} from './interaction.ts';
export type {
  ContainerTarget,
  Fountain,
  Interactable,
  InteractionInput,
  ItemTarget,
  Passage,
  PickTarget,
  Surroundings,
  Talkable,
} from './interaction.ts';
export {
  CLOVER_KIND,
  CLOVER_PATCHES,
  CLOVER_REGROW_DURATION,
  GROUND_ITEM_DURATION,
  HEALING_POTION_PRICE,
  INVENTORY_SIZE,
  NO_WORLD_ITEMS,
  canUseItem,
  findItemKind,
  hasRoom,
  isUsableItem,
} from './items.ts';
export type {
  GroundItem,
  ItemKind,
  ItemKindId,
  WorldItems,
} from './items.ts';
export { DIALOGUE_REPLY_LIMIT } from './dialogue.ts';
export type {
  DialogueView,
  JournalEntry,
  JournalLine,
  JournalReply,
} from './dialogue.ts';
export {
  ClovervaleQuest,
  QUEST_IDS,
  QUEST_TYPES,
  TobyQuest,
  findQuest,
  isSameCue,
} from './quests.ts';
export type {
  ClovervaleQuestJSON,
  ClovervaleStage,
  Quest,
  QuestId,
  QuestJSON,
  QuestOpening,
  QuestStage,
  QuestType,
  RequestOccasion,
  StoryCue,
  StoryEventType,
  StoryNeed,
  StoryRequest,
  TobyStage,
} from './quests.ts';
export { interpolatePlaced, interpolateYaw } from './interpolation.ts';
export type {
  CavePropId,
  FarmFieldId,
  ModelId,
  VillagePropId,
} from './models.ts';
export {
  SIMULATION_RATE,
  STEP_MILLISECONDS,
  WALK_SPEED,
  countSteps,
  findHeading,
  findYaw,
  measureDistance,
  movePosition,
} from './movement.ts';
export type { GroundVector } from './movement.ts';
export {
  WAYPOINT_CLEARANCE,
  findMapPath,
} from './navigation.ts';
export {
  APPEARANCE_COUNT,
  TALK_STEPS,
  applyInput,
  canInteract,
  createMotion,
  isResting,
  stepMotion,
} from './player-motion.ts';
export type {
  PlayerInput,
  PlayerMotion,
  PlayerState,
  ReplyInput,
} from './player-motion.ts';
export {
  DEFAULT_SERVER_PORT,
  PROTOCOL_VERSION,
  SERVER_FULL_CLOSE_CODE,
  SNAPSHOT_RATE,
  createEndingSeenMessage,
  createEventsMessage,
  createInteractMessage,
  createJournalMessage,
  createLookMessage,
  createMapMessage,
  createMoveMessage,
  createPhraseMessage,
  createPhrasedMessage,
  createQuestReadMessage,
  createQuitMessage,
  createResumeProtocol,
  createSaidMessage,
  createSayMessage,
  createSnapshotMessage,
  createSpeechMessage,
  createWelcomeMessage,
  decodeClientMessage,
  decodeServerMessage,
  encodeClientMessage,
  encodeServerMessage,
  findOwnHealth,
  isCurrentWelcome,
  readResumeProtocol,
} from './protocol.ts';
export type {
  ClientMessage,
  EndingSeenMessage,
  EventsMessage,
  JournalMessage,
  LookMessage,
  MapMessage,
  PhraseMessage,
  PhrasedMessage,
  PrivateView,
  QuestReadMessage,
  QuitMessage,
  SaidMessage,
  SayMessage,
  ServerMessage,
  SnapshotContents,
  SnapshotMessage,
} from './protocol.ts';
export type { Pusher } from './pusher.ts';
export { createBand, createShapeGeometry } from './shapes.ts';
export type { ShapeGeometry } from './shapes.ts';
export {
  OVERLAP_TOLERANCE,
  PLAYER_RADIUS,
  Terrain,
  findCorridorMouth,
  findTurn,
  isInsideOutline,
  measureBoundaryReach,
  placePoint,
  placeShape,
  turnVector,
} from './terrain.ts';
export type {
  BandPoint,
  BandShape,
  Boundary,
  BoundaryCorridor,
  Pose,
  Shape,
} from './terrain.ts';
export {
  TOBY_ACTIVITIES,
  TOBY_ACTIVITY_STEPS,
  TOBY_ENDS,
  TOBY_FOUND_LINE,
  TOBY_GRAB_STEPS,
  TOBY_LOOP_STEPS,
  TOBY_PATCHES,
  TOBY_RADIUS,
  TOBY_RUN_SPEED,
  TOBY_STOW_STEPS,
  findTobyGrab,
  findTobyPose,
  measurePushReach,
  pushAside,
} from './toby.ts';
export type { TobyActivity, TobyGrab, TobyPose } from './toby.ts';
export {
  FARM_FIELDS,
  FARM_FIELD_IDS,
  FIELD_BED_WIDTH,
  FIELD_FENCE_THICKNESS,
  FIELD_FLOOR_HEIGHT,
  FIELD_GATE_WIDTH,
  FOUNTAIN_RIM_RADIUS,
  GATE_INSIDE_STAND,
  GATE_OUTSIDE_STAND,
  MARTHA_POST,
  MOUNTAIN_LAKE_NEAR_SHORE,
  MOUNTAIN_ROAD_END,
  MOUNTAIN_ROAD_HALF_WIDTH,
  PALISADE_GATE_HALF_DEPTH,
  PALISADE_GATE_POSE,
  SPAWN_STONES_POSE,
  VALLEY_MOUTH_EAST_REACH,
  VALLEY_MOUTH_WEST_REACH,
  VILLAGE_BOUNDARY,
  VILLAGE_PLACEMENTS,
  VILLAGE_TERRAIN,
  PITCHFORK_STAND,
  WELL_STAND,
  findFootprints,
  findPlacement,
  isBeyondGate,
} from './village-layout.ts';
export type {
  FarmField,
  FieldBed,
  Placement,
} from './village-layout.ts';
export {
  BROOK,
  MAIN_STREAM,
  ROAD_BRIDGE,
  STREAM_FOOTPRINTS,
  STREAM_GAP,
  STREAM_SPRINGS,
  WADING_HALF_WIDTH,
} from './village-stream.ts';
export type { RoadBridge, StreamGap } from './village-stream.ts';
export {
  PLAZA_CENTER,
  SPAWN_POINT_COUNT,
  SPAWN_YAW,
  findSpawnPoint,
} from './village.ts';
export {
  VILLAGERS,
  findPusher,
  getVillager,
  hasServerWords,
  isVillagerFree,
  locateVillager,
} from './villagers.ts';
export {
  FOUNTAIN_REACH,
  HOME_MAP,
  WORLD_MAPS,
  areMonstersPaused,
} from './world-map.ts';
export type { MapId, WorldMap } from './world-map.ts';
export type { Villager, VillagerId } from './villagers.ts';
