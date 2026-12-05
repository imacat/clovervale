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
//   imacat@mail.imacat.idv.tw (imacat), 2026/11/23
// AI assistance: Claude Code (Anthropic)

/**
 * @module client/app/frame-presenter What the page shows at every frame, and
 *   how it words what it shows.
 */

import type { Object3D } from 'three';

import { NOON, STEP_MILLISECONDS, areMonstersPaused } from '@clovervale/shared';
import type {
  GroundVector,
  MapId,
  MonsterState,
  PlayerMotion,
  PlayerState,
} from '@clovervale/shared';

import type { Viewport } from '../camera/viewport.ts';
import type { PanelReadouts } from '../debug/panel-readouts.ts';
import type { FigureFrame, RadarMark } from '../figures/figure-set.ts';
import type { SpaceAction } from '../input/space-action.ts';
import type { MapScene } from '../maps/map-scene.ts';
import type { DrawnPusherStep } from '../netcode/drawn-pusher-step.ts';
import type { WorldNews } from '../netcode/item-forecast.ts';
import type { OwnPlayer } from '../netcode/own-player.ts';
import type { PlayerRecord } from '../netcode/player-record.ts';
import { placeOwnPlayer } from '../netcode/prediction.ts';
import type { PlayerPrediction } from '../netcode/prediction.ts';
import type { PlayersView } from '../netcode/snapshot-timeline.ts';
import type { BackgroundMusic } from '../page/background-music.ts';
import type { Radar } from '../radar/radar.ts';
import { findShownTime } from '../scenery/day-clock.ts';
import type { DayClock } from '../scenery/day-clock.ts';
import type { ClientSettings } from '../settings.ts';
import { describePrompt } from '../words/space-words.ts';
import type { Translator } from '../words/translator.ts';
import type { PlayControls } from './play-controls.ts';

/** What a frame has the input of the player of the page do. */
export interface FrameInput {
  /**
   * Sends the server the next line the player of the page is yet to say,
   * if its turn has come.
   */
  sendDueSay(): void;
  /**
   * Finds what the space bar would have the player of the page do, as the
   * page knows it now.
   *
   * @param {PlayerMotion} motion - The motion of the player as predicted.
   * @param {number} step - The step an interaction would start at.
   * @returns {SpaceAction} What the space bar would have it do.
   */
  findSpaceAction(motion: PlayerMotion, step: number): SpaceAction;
}

/** What a frame shows of what stands wherever the player of the page is. */
export interface FrameStage {
  /** The map the player of the page is in, as the page shows it. */
  readonly map: MapId;
  /** The players in the latest snapshot, or `null` before the first one. */
  readonly latestPlayers: readonly PlayerState[] | null;
  /** The monsters in the latest snapshot, or `null` before the first one. */
  readonly latestMonsters: readonly MonsterState[] | null;
  /**
   * Tells the players and the monsters as they were a while ago on the
   * clock of the server, or exactly as the latest snapshot tells them.
   *
   * @param {number} now - The time of the page, in milliseconds, which is
   *   no earlier than at the last reading.
   * @param {number | null} delay - How long ago, in milliseconds, or `null`
   *   for exactly as the latest snapshot tells them.
   * @returns {PlayersView} The players and the monsters, or nobody before
   *   the first snapshot.
   */
  readView(now: number, delay: number | null): PlayersView;
  /**
   * Shows every set of figures, the bubbles of what the players say and
   * the hits and the healing as things are at a frame.
   *
   * @param {FigureFrame} frame - How things are shown at the frame.
   */
  show(frame: FigureFrame): void;
  /**
   * Lists the marks of every set of figures on the radar, as they are
   * shown at a frame.
   *
   * @param {FigureFrame} frame - How things are shown at the frame.
   * @returns {readonly RadarMark[]} The marks.
   */
  listRadarMarks(frame: FigureFrame): readonly RadarMark[];
  /**
   * Moves the numbers, the bubbles and every set of figures on.
   *
   * @param {number} seconds - The time since the last frame, in seconds.
   * @param {FigureFrame} frame - How things are shown at the frame.
   */
  update(seconds: number, frame: FigureFrame): void;
  /** Shows the bubbles of what is said in the language of the page now. */
  relabel(): void;
}

/** What the frames of the page are shown with. */
export interface PresenterParts {
  /** The translator of the text of the page. */
  readonly translator: Translator;
  /** The settings the client runs by. */
  readonly settings: ClientSettings;
  /** What the settings panel reads out of the play of the page. */
  readonly readouts: Pick<
    PanelReadouts,
    'showFrame' | 'relabel' | 'showSpaceKey' | 'showTimeOfDay'
  >;
  /** What the server has told the page of its player and of the world. */
  readonly record: Pick<
    PlayerRecord,
    | 'playerId'
    | 'isEndingReached'
    | 'isEndingSeen'
    | 'worldNews'
    | 'findWorldItems'
    | 'acquaintances'
  >;
  /** The player of the page as the page draws it. */
  readonly ownPlayer: Pick<
    OwnPlayer,
    'prediction' | 'pusherStep' | 'readDrawn'
  >;
  /** What stands wherever the player of the page is. */
  readonly stage: FrameStage;
  /** Each map, as it is shown whoever is connected. */
  readonly scenes: Readonly<
    Record<
      MapId,
      Pick<
        MapScene,
        'centerShadows' | 'update' | 'showTimeOfDay' | 'readLightLevel'
      >
    >
  >;
  /** The controls of play, and the sheets and the boxes over play. */
  readonly controls: Pick<
    PlayControls,
    | 'update'
    | 'showEnding'
    | 'isInDialogue'
    | 'isLookOpen'
    | 'dressPlayers'
    | 'prompt'
    | 'isTouch'
    | 'isPad'
  >;
  /** The music of the village. */
  readonly music: Pick<BackgroundMusic, 'update'>;
  /** The time of day of the world, as the page reckons it. */
  readonly dayClock: Pick<DayClock, 'read'>;
  /** The outlines of the obstacles of every map. */
  readonly outlines: readonly Pick<Object3D, 'visible'>[];
  /** The view the page shows. */
  readonly viewport: Pick<
    Viewport,
    'getFocus' | 'getHeading' | 'follow' | 'showCloseUp'
  >;
  /** The radar of the page. */
  readonly radar: Pick<Radar, 'show'>;
  /** What a frame has the input of the player of the page do. */
  readonly input: FrameInput;
}

/**
 * What the page shows at every frame, from before it connects until it is
 * cut off, and how it words what it shows.
 */
export class FramePresenter {
  /** What the frames are shown with. */
  readonly #parts: PresenterParts;
  /**
   * The time of day the page last showed, which it goes on showing while it
   * does not know the time of day of the world.
   */
  #shownTime: number = NOON;

  /**
   * Takes what the frames of the page are shown with.
   *
   * @param {PresenterParts} parts - What the frames are shown with.
   */
  constructor(parts: PresenterParts) {
    this.#parts = parts;
  }

  /**
   * The time of day the page shows.
   *
   * @returns {number} The time of day, from 0 up to 1.
   */
  get shownTime(): number {
    return this.#shownTime;
  }

  /**
   * Shows a frame: the controls of play are read, as
   * {@link PlayControls.update} tells, and the lines due to be said are
   * sent; every set of figures is shown as things are at the frame, as the
   * settings have them shown, with what the panel reads of how the players
   * are shown, the prompt of the space bar, and the camera on the player
   * the settings have it follow, as it is shown, with the shadows cast
   * around what the camera looks at, and the radar around the player of
   * the page, as {@link Radar.show} tells; then the ending sheet, the
   * time of day, the outlines of the obstacles and the music, and last
   * everything moves on by the time since the last frame.
   *
   * @param {number} seconds - The time since the last frame, in seconds.
   */
  showFrame(seconds: number): void {
    const {
      settings,
      readouts,
      record,
      ownPlayer,
      stage,
      scenes,
      controls,
      music,
      outlines,
      viewport,
      input,
    } = this.#parts;
    controls.update(seconds);
    input.sendDueSay();
    const now: number = performance.now();
    const frame: FigureFrame = this.#readFrame(now);
    stage.show(frame);
    readouts.showFrame(frame, stage.latestPlayers, ownPlayer.prediction);
    this.#showPrompt(frame, now);
    this.#followCamera(frame);
    this.#showRadar(frame, seconds);
    const focus: GroundVector = viewport.getFocus();
    for (const scene of Object.values(scenes)) {
      scene.centerShadows(focus);
    }
    controls.showEnding(record.isEndingReached, record.isEndingSeen);
    this.#showTimeOfDay();
    for (const outline of outlines) {
      outline.visible = settings.obstacles.isShown;
    }
    music.update(settings.music);
    for (const scene of Object.values(scenes)) {
      scene.update(seconds);
    }
    stage.update(seconds, frame);
  }

  /**
   * Words everything the page shows in the language it speaks now, outside
   * the names in the panel, which the panel words itself, and what the page
   * words afresh at every frame.
   */
  relabel(): void {
    const { translator, readouts, stage } = this.#parts;
    document.documentElement.lang = translator.language;
    document.title = translator.translate('title');
    readouts.relabel(stage.latestPlayers, stage.latestMonsters);
    stage.relabel();
  }

  /**
   * Reads how things are to be shown at a frame, as the settings have them
   * shown, once the prediction of the player of the page has gone on to
   * now.  The player of the page is shown as predicted, gliding over its
   * corrections and, while it rests, pushed out of the way of the pushers
   * as foreseen, if the settings have it so, or like the others.  The others
   * and the monsters are shown either smoothly, as they were a while ago,
   * or exactly as the latest snapshot tells them, and so are the hits among
   * them.  The step of the server shown is the one the player of the page
   * is shown at as it walks, running on evenly whether it walks or rests,
   * while the player of the page is shown as predicted, and that of the
   * others otherwise; the patches of clover are shown with their clovers as
   * they are at that step, as far as those Toby takes go.  The monsters
   * stand still as the server holds them.  The player of the page is shown
   * in the look being chosen for it, if any, as
   * {@link PlayControls.dressPlayers} tells.
   *
   * @param {number} now - The time of the page, in milliseconds.
   * @returns {FigureFrame} How things are to be shown.
   */
  #readFrame(now: number): FigureFrame {
    const { settings, record, ownPlayer, stage, controls } = this.#parts;
    const ownId: number | null = record.playerId;
    const prediction: PlayerPrediction | null = ownPlayer.prediction;
    const { isEnabled, delay } = settings.interpolation;
    let view: PlayersView = stage.readView(now, isEnabled ? delay : null);
    const isOwn = (player: PlayerState): boolean => player.id === ownId;
    const latest: PlayerState | undefined = stage.latestPlayers?.find(isOwn);
    prediction?.advance(now);
    const pusherStep: DrawnPusherStep | null = ownPlayer.pusherStep;
    let shownStep: number | null = null;
    if (settings.prediction.isEnabled && pusherStep !== null) {
      shownStep = pusherStep.read(now);
    } else if (view.time !== null) {
      shownStep = view.time / STEP_MILLISECONDS;
    }
    // The smoothing and the forecast are told of every frame, so that a glide
    // or a push ends as soon as prediction is switched off.
    const drawn: PlayerMotion | null = ownPlayer.readDrawn(
      now,
      stage.map,
      shownStep,
    );
    if (
      settings.prediction.isEnabled &&
      drawn !== null &&
      latest !== undefined
    ) {
      const players: PlayerState[] = placeOwnPlayer(
        view.players,
        latest,
        drawn,
      );
      view = { ...view, players };
    }
    view = {
      ...view,
      players: controls.dressPlayers(view.players, ownId, now),
    };
    const news: WorldNews | null = record.worldNews;
    return {
      map: stage.map,
      ownId,
      view,
      latestMonsters: stage.latestMonsters,
      shownStep,
      items:
        news === null
          ? null
          : record.findWorldItems(shownStep ?? news.step),
      ownMotion: prediction?.motion ?? null,
      ownStep: prediction?.step ?? 0,
      areMonstersPaused: areMonstersPaused(stage.map, controls.isInDialogue),
    };
  }

  /**
   * Has the camera follow the player the settings have it follow, the
   * player of the page by default, as it is shown at a frame; while the
   * look of the player of the page is being chosen, the camera follows that
   * player, close in front of it, as {@link Viewport.showCloseUp} tells,
   * and goes back once it is not.
   *
   * @param {FigureFrame} frame - How things are shown at the frame.
   */
  #followCamera(frame: FigureFrame): void {
    const { settings, controls, viewport } = this.#parts;
    const isLookOpen: boolean = controls.isLookOpen;
    const followedId: number | null = isLookOpen
      ? frame.ownId
      : (settings.camera.followedId ?? frame.ownId);
    const followed: PlayerState | undefined = frame.view.players.find(
      (player: PlayerState) => player.id === followedId,
    );
    if (followed !== undefined) {
      viewport.follow(followed);
    }
    viewport.showCloseUp(
      isLookOpen && followed !== undefined ? followed.yaw : null,
    );
  }

  /**
   * Shows the radar as things are at a frame: around the player of the
   * page as it is shown, with the way the camera looks up, the marks of
   * every set of figures, and the base dimmed to the light of the map.
   *
   * @param {FigureFrame} frame - How things are shown at the frame.
   * @param {number} seconds - The time since the last frame, in seconds.
   */
  #showRadar(frame: FigureFrame, seconds: number): void {
    const { stage, scenes, viewport, radar } = this.#parts;
    const own: PlayerState | undefined = frame.view.players.find(
      (player: PlayerState) => player.id === frame.ownId,
    );
    radar.show(
      {
        map: frame.map,
        own: own ?? null,
        focus: viewport.getFocus(),
        heading: viewport.getHeading(),
        marks: stage.listRadarMarks(frame),
        lightLevel: scenes[frame.map].readLightLevel(),
      },
      seconds,
    );
  }

  /**
   * Shows what the space bar has the player of the page do at a frame, as
   * the player is predicted and would start an interaction at its next
   * step, in the prompt, hidden while the player is in a dialogue or its
   * look is being chosen, and in the panel.
   *
   * @param {FigureFrame} frame - How things are shown at the frame.
   * @param {number} now - The time of the page, in milliseconds.
   */
  #showPrompt(frame: FigureFrame, now: number): void {
    const { translator, readouts, record, ownPlayer, controls, input } =
      this.#parts;
    const nextStep: number = ownPlayer.prediction?.readNextStep(now) ?? 0;
    const action: SpaceAction | null =
      frame.ownMotion === null
        ? null
        : input.findSpaceAction(frame.ownMotion, nextStep);
    const { acquaintances } = record;
    controls.prompt.show(
      controls.isInDialogue || controls.isLookOpen
        ? null
        : describePrompt(
            translator,
            action,
            acquaintances,
            controls.isTouch(),
            controls.isPad(),
          ),
    );
    readouts.showSpaceKey(action);
  }

  /**
   * Shows every map as it looks at the time of day the settings preview,
   * or else at the time of day of the world, as
   * {@link MapScene.showTimeOfDay} tells, and tells the time of day of the
   * world in the panel.  The preview is the page's alone: the server is
   * never told of it.
   */
  #showTimeOfDay(): void {
    const { settings, readouts, dayClock, scenes } = this.#parts;
    const worldTime: number | null = dayClock.read(performance.now());
    readouts.showTimeOfDay(worldTime);
    this.#shownTime =
      findShownTime(worldTime, settings.timePreview) ?? this.#shownTime;
    for (const scene of Object.values(scenes)) {
      scene.showTimeOfDay(this.#shownTime);
    }
  }
}
