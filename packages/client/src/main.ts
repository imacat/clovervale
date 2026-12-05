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
 * @module client/main The entry point of the browser client.
 */

import { Group } from 'three';
import type { Object3D } from 'three';

import {
  HOME_MAP,
  WORLD_MAPS,
  createEndingSeenMessage,
  createLookMessage,
  createQuestReadMessage,
  findSpawnPoint,
  getVillager,
} from '@clovervale/shared';
import type {
  MapId,
  MonsterKindId,
  PlayerInput,
  PlayerState,
  QuestId,
  VillagerId,
  WorldMap,
} from '@clovervale/shared';

import { exposeDebugHook } from './app/debug-hook.ts';
import { FramePresenter } from './app/frame-presenter.ts';
import { InputSender } from './app/input-sender.ts';
import { MapStage } from './app/map-stage.ts';
import { MessageRouter } from './app/message-router.ts';
import { PlayControls } from './app/play-controls.ts';
import { prepareViewport } from './camera/viewport.ts';
import type { PreparedViewport } from './camera/viewport.ts';
import { createPanel } from './debug/panel.ts';
import type { Panel } from './debug/panel.ts';
import { PanelReadouts } from './debug/panel-readouts.ts';
import { EdwinFigure } from './figures/edwin-figure.ts';
import {
  createMonsterFigure,
  createPlayerFigure,
} from './figures/figure-copies.ts';
import { MarthaFigure } from './figures/martha-figure.ts';
import { StoryFigures } from './figures/story-figures.ts';
import type { VillagerFigures } from './figures/story-figures.ts';
import { TobyFigure } from './figures/toby-figure.ts';
import { StandingFigure } from './figures/villager-figure.ts';
import type { FigureContext } from './figures/villager-figure.ts';
import { createMapFade } from './maps/map-fade.ts';
import type { MapScene } from './maps/map-scene.ts';
import { ModelLibrary } from './models/model-library.ts';
import type { ModelProblem } from './models/model-report.ts';
import { OwnPlayer } from './netcode/own-player.ts';
import { PlayerRecord } from './netcode/player-record.ts';
import { Reconnection } from './netcode/reconnection.ts';
import type { NoticeReason } from './netcode/reconnection.ts';
import { ResumeTokenKeeper, findTabLocks } from './netcode/resume-token.ts';
import { ServerLink } from './netcode/server-link.ts';
import { resolveServerUrl } from './netcode/server-url.ts';
import { TOBY_FORECAST } from './netcode/toby-finds.ts';
import { createItemNotices } from './overlays/item-notices.ts';
import type { ItemNotices } from './overlays/item-notices.ts';
import {
  BackgroundMusic,
  MUSIC_FILE,
  listenForSoundGestures,
} from './page/background-music.ts';
import { fetchClientConfig } from './page/client-config.ts';
import type { ClientConfig } from './page/client-config.ts';
import { findPageStorage, findTabStorage } from './page/page-storage.ts';
import type { PageStorage } from './page/page-storage.ts';
import { Radar } from './radar/radar.ts';
import { createCaveScene } from './scenery/cave-scene.ts';
import type { CaveScene } from './scenery/cave-scene.ts';
import { DayClock } from './scenery/day-clock.ts';
import { createObstacleOutlines } from './scenery/obstacle-outlines.ts';
import { createVillageScene } from './scenery/village-scene.ts';
import type { VillageScene } from './scenery/village-scene.ts';
import { createSettings } from './settings.ts';
import type { ClientSettings } from './settings.ts';
import { SpeechBubble } from './speech/speech-bubble.ts';
import './style.css';
import {
  chooseLanguage,
  readSavedLanguage,
  saveLanguage,
} from './words/language.ts';
import type { LanguageCode } from './words/language.ts';
import { Translator } from './words/translator.ts';

/** The URL of the directory of the models, relative to the page. */
const MODELS_URL = `${import.meta.env.BASE_URL}models/`;
/** The URL of the music of the village, relative to the page. */
const MUSIC_URL = `${import.meta.env.BASE_URL}music/${MUSIC_FILE}`;

/**
 * Where the browser lets the page remember the language chosen, and whether
 * the help sheet has been opened before.
 */
const storage: PageStorage | null = findPageStorage();
/**
 * What keeps the token the page has its player back with, for as long as
 * its tab is open, through reloads, but not in a copy of the tab.
 */
const resumeTokens = new ResumeTokenKeeper(findTabStorage(), findTabLocks());
/** The translator of the text of the page into the language it speaks. */
const translator = new Translator();
// The page speaks English if the language chosen cannot be loaded.
await translator.choose(
  chooseLanguage(readSavedLanguage(storage), navigator.languages),
);

/** What the server has told the page of its player and of the world. */
const record = new PlayerRecord([TOBY_FORECAST]);
/** The models the page shows, once they have been loaded. */
const models = new ModelLibrary();
/** The time of day of the world, as the page reckons it. */
const dayClock = new DayClock();
/** The settings the client runs by. */
const settings: ClientSettings = createSettings();
const panel: Panel = createPanel(settings, translator, () => {
  controls.previewEnding();
});
/** The player of the page as the page draws it. */
const ownPlayer = new OwnPlayer(settings);
/** The connection to the game server, once the page has opened it. */
const link = new ServerLink(settings.network);
const music = new BackgroundMusic(new Audio(MUSIC_URL));
const village: VillageScene = createVillageScene();
const cave: CaveScene = createCaveScene();
/** Each map, as it is shown whoever is connected. */
const scenes: Readonly<Record<MapId, MapScene>> = { village, cave };
/** The view the page shows, once everything over it is on the page. */
const viewport: PreparedViewport = prepareViewport(
  scenes[HOME_MAP].scene,
  findSpawnPoint(0),
  settings.trailingCamera,
);
/**
 * The radar, hidden until shown, under the controls and the sheets and the
 * boxes over play on the page.
 */
const radar = new Radar(document.body, translator);
/** The controls of play, and the sheets and the boxes over play. */
const controls: PlayControls = new PlayControls(
  document.body,
  translator,
  storage,
  {
    // What the player sends reads the stage, which comes only after the
    // controls, so that the fade of the map lies over them on the page.
    sendInput: (input: PlayerInput): boolean => sender.sendInput(input),
    sayLine: (line: string) => {
      sender.sayLine(line);
    },
    noteEndingSeen: () => {
      link.send(createEndingSeenMessage());
    },
    noteQuestRead: (quest: QuestId) => {
      link.send(createQuestReadMessage(quest));
    },
    // The server lets the player go at once, and the page, which forgets
    // the token of the player, comes back reloaded with a new one.
    restart: () => {
      const left: Promise<void> = link.leave();
      resumeTokens.forget();
      void left.then(() => {
        window.location.reload();
      });
    },
    hasPlayer: () => record.playerId !== null,
    isPlayerDead: () => ownPlayer.prediction?.motion.action === 'Die',
    findSpaceInput: (): PlayerInput | null => sender.findSpaceInput(),
    allowMusic: () => {
      music.allow(settings.music);
    },
    music: settings.music,
    chooseLanguage: switchLanguage,
    readLook: () =>
      stage.latestPlayers?.find(
        (player: PlayerState) => player.id === record.playerId,
      )?.appearance ?? null,
    chooseLook: (appearance: number) => {
      link.send(createLookMessage(appearance));
    },
    readHeading: viewport.getHeading,
    zoom: viewport.zoom,
    toggleRadar: () => {
      radar.toggle();
    },
    isRadarOpen: () => radar.isOpen,
  },
);
/** The notices of the items and the silver coins the player gets. */
const itemNotices: ItemNotices = createItemNotices(document.body, translator);
/** What goes with the player of the page from map to map. */
const stageRoot = new Group();
/** The bubbles of what the villagers and the players say. */
const speech = new SpeechBubble(stageRoot, translator);
/** What the figures of the villagers are shown with. */
const figureContext: FigureContext = {
  models,
  speech,
  record,
  readViewport: () => viewport,
  isInDialogue: () => controls.isInDialogue,
};
/** Toby, as the page shows him. */
const toby = new TobyFigure(figureContext);
/** Martha, as the page shows her, with her pitchfork. */
const martha = new MarthaFigure(figureContext);
/**
 * Makes the figure of a villager who has nothing to show of its own.
 *
 * @param {VillagerId} id - The villager.
 * @returns {StandingFigure} Its figure.
 */
const createStandingFigure = (id: VillagerId): StandingFigure =>
  new StandingFigure(getVillager(id), figureContext);
/** The figure of every villager. */
const villagerFigures: VillagerFigures = {
  nancy: createStandingFigure('nancy'),
  emma: createStandingFigure('emma'),
  martha,
  toby,
  basil: createStandingFigure('basil'),
  guard: createStandingFigure('guard'),
  edwin: new EdwinFigure(figureContext),
};
/** The villagers as the story has them shown. */
const story = new StoryFigures(figureContext, translator, villagerFigures);
/** What stands wherever the player of the page is, and the map it is in. */
const stage = new MapStage({
  scenes,
  fade: createMapFade(document.body),
  root: stageRoot,
  speech,
  createPlayer: (appearance: number) =>
    createPlayerFigure(models.models, appearance),
  createMonster: (kind: MonsterKindId) =>
    createMonsterFigure(models.models, kind),
  others: [story],
  readViewport: () => viewport,
});
/** The outlines of the obstacles of every map, each standing in its map. */
const outlines: Object3D[] = Object.values(WORLD_MAPS).map(
  (map: WorldMap): Object3D => {
    const outline: Object3D = createObstacleOutlines(map.terrain);
    scenes[map.id].scene.add(outline);
    return outline;
  },
);
/** What the settings panel reads out of the play of the page. */
const readouts = new PanelReadouts(panel, translator, record);
/** What the player of the page sends the game server. */
const sender = new InputSender({ settings, record, ownPlayer, link, stage });
/** What the page shows at every frame. */
const presenter = new FramePresenter({
  translator,
  settings,
  readouts,
  record,
  ownPlayer,
  stage,
  scenes,
  controls,
  music,
  dayClock,
  outlines,
  viewport,
  radar,
  input: sender,
});
/** The connection to the game server, as it comes and goes. */
const reconnection = new Reconnection({
  showDisconnected: (reason: NoticeReason | null) => {
    router.showDisconnected(reason);
  },
  closeNotice: () => {
    controls.showNotice(null);
  },
  reload: () => {
    window.location.reload();
  },
  closeConnection: () => {
    link.close();
  },
});
/** What the page does with every message from the game server. */
const router = new MessageRouter({
  translator,
  settings,
  readouts,
  record,
  ownPlayer,
  link,
  stage,
  story,
  controls,
  itemNotices,
  dayClock,
  scenes,
  reconnection,
  resumeTokens,
});
viewport.show(controls.cameraHolds, (seconds: number) => {
  presenter.showFrame(seconds);
});

/** Draws the bubbles above the villagers at the size for the view. */
const fitSpeechToView = (): void => {
  speech.fitView(
    window.innerWidth,
    window.innerHeight,
    viewport.getCamera().fov,
  );
};
window.addEventListener('resize', fitSpeechToView);
fitSpeechToView();

exposeDebugHook({
  viewport,
  stage,
  cave,
  controls,
  toby,
  martha,
  radar,
  dayClock,
  panel,
  readShownTime: () => presenter.shownTime,
  switchLanguage,
  readLanguage: () => translator.language,
});

/**
 * Shows the available models in every map, draws the base of the radar of
 * every map with them, and reports those that cannot be shown in the
 * panel.
 *
 * @returns {Promise<void>} A promise settled once the models are shown.
 */
async function showModels(): Promise<void> {
  const problems: ModelProblem[] = await models.load(MODELS_URL);
  for (const scene of Object.values(scenes)) {
    scene.populate(models.models);
  }
  radar.drawBases(viewport.getRenderer(), scenes);
  stage.useItemModels(models.models);
  story.useModels(scenes);
  readouts.showModels(models.models.length, problems);
}

// The page goes on setting up while the models load, and waits for them
// only at the end.
const modelsShown: Promise<void> = showModels();

/**
 * Has the page speak a language chosen in the settings menu, and remembers
 * the choice, once the page speaks it.
 *
 * @param {LanguageCode} code - The language.
 * @returns {Promise<void>} A promise settled once the page speaks it, or
 *   once it cannot.
 */
async function switchLanguage(code: LanguageCode): Promise<void> {
  if (await translator.choose(code)) {
    saveLanguage(storage, code);
  }
}

/**
 * Pauses the music if the page is hidden, or resumes it as the settings
 * have it if the page is shown.
 */
function followPageVisibility(): void {
  if (document.visibilityState === 'hidden') {
    music.hide();
  } else {
    music.show(settings.music);
  }
}

/**
 * Connects to the game server of the page, which the settings of the site
 * may name, and connects to it again whenever the page loses the
 * connection, as {@link Reconnection} tells.  Every time, the page hands
 * back the token it was last welcomed with in its tab, if any, for the
 * server to give it its player back.  It does not when the page is a copy
 * of a tab still open, as {@link ResumeTokenKeeper} tells.  Settings that
 * name no server a page can connect to leave the page disconnected for
 * good.
 *
 * @returns {Promise<void>} A promise settled once the page is connecting,
 *   or is disconnected.
 */
async function connectToServer(): Promise<void> {
  const tokenClaimed: Promise<void> = resumeTokens.start();
  const config: ClientConfig = await fetchClientConfig(
    import.meta.env.BASE_URL,
  );
  await tokenClaimed;
  const url: string = resolveServerUrl(
    new URL(window.location.href),
    config.serverUrl,
  );
  reconnection.start(() => {
    link.connect(
      url,
      resumeTokens.read(),
      (data: string) => {
        router.receiveMessage(data);
      },
      (isFull: boolean) => {
        reconnection.noticeClose(isFull);
      },
    );
  });
}

// The page goes on setting up while it connects, and waits for that only
// at the end.
const serverConnected: Promise<void> = connectToServer();

presenter.relabel();
translator.addListener(() => {
  presenter.relabel();
});

controls.listen(window);
// The browser lets the page make sound only once the user has pressed
// something on it.
listenForSoundGestures(window, () => {
  music.allow(settings.music);
});
followPageVisibility();
document.addEventListener('visibilitychange', followPageVisibility);

await Promise.all([modelsShown, serverConnected]);
