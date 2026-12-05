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
 * @module client/camera/viewport Showing a scene in the browser window.
 */

import {
  MathUtils,
  PCFShadowMap,
  PerspectiveCamera,
  WebGLRenderer,
} from 'three';
import type { Scene, Vector3 } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

import type { GroundVector } from '@clovervale/shared';

import type { CameraHold, CameraTurn } from '../input/camera-keys.ts';
import { CloseUp, findCloseUpOrbit } from './close-up.ts';
import type { Orbit } from './close-up.ts';
import { TrailingCamera } from './trailing-camera.ts';
import type { TrailingCameraSettings } from './trailing-camera.ts';

/** A view of a scene in the browser window. */
export interface Viewport {
  /**
   * Tells which way the camera looks along the ground.
   *
   * @returns {number} The turn around the Y axis, measured from looking
   *   along +Z and positive toward +X, in degrees.
   */
  readonly getHeading: () => number;
  /**
   * Tells where what the camera looks at stands.
   *
   * @returns {GroundVector} The point on the ground.
   */
  readonly getFocus: () => GroundVector;
  /**
   * Gives the camera the scene is shown through.
   *
   * @returns {PerspectiveCamera} The camera, as it stands for the frame
   *   last drawn.
   */
  readonly getCamera: () => PerspectiveCamera;
  /**
   * Moves the camera along with what it looks at, at once, keeping its
   * distance and its angles.
   *
   * @param {GroundVector} focus - Where what the camera looks at stands now.
   */
  readonly follow: (focus: GroundVector) => void;
  /**
   * Brings the camera close in front of what it looks at, or back to where
   * it stood around it, as {@link CloseUp} tells, from the next frame on.
   * While the camera comes close, stays close or goes back, the owner
   * cannot turn or zoom it, and the trailing camera does not turn it.
   *
   * @param {number | null} yaw - The way what the camera looks at faces,
   *   as the turn around the Y axis from +Z toward +X, in degrees, for the
   *   camera to come close in front of it, or `null` for the camera to go
   *   back.
   */
  readonly showCloseUp: (yaw: number | null) => void;
  /**
   * Moves the camera farther from what it looks at, or nearer, keeping its
   * angles, within the distances the wheel zooms within.
   *
   * @param {number} factor - How many times farther the camera is to be:
   *   above 1 to zoom out, and below 1 to zoom in.
   */
  readonly zoom: (factor: number) => void;
  /**
   * Shows another scene from now on, with the camera at once on what it
   * looks at there, looking along a heading, at the distance it had.  The
   * camera looks down on it at {@link SWITCH_ELEVATION} at least, so that
   * what stands around it seldom hides it.  The trailing camera starts afresh,
   * and the camera stops turning the way the owner last turned it, so that
   * nothing done in the scene before carries over.
   *
   * @param {Scene} scene - The scene to show.
   * @param {GroundVector} focus - Where what the camera looks at stands in
   *   that scene.
   * @param {number} heading - The way the camera is to look along the
   *   ground, as the turn around the Y axis from +Z toward +X, in degrees.
   * @param {number} leastElevation - The least angle the camera is to look
   *   down at what it looks at from then on, in degrees.
   */
  readonly switchScene: (
    scene: Scene,
    focus: GroundVector,
    heading: number,
    leastElevation: number,
  ) => void;
}

/** A view of a scene, set up to be shown in the browser window. */
export interface PreparedViewport extends Viewport {
  /**
   * Shows the scene in the browser window from now on, drawing a frame
   * whenever the browser is ready for one.
   *
   * @param {readonly CameraHold[]} holds - What the owner holds to turn the
   *   camera, the arrow keys among them, as they are at every frame.
   * @param {(seconds: number) => void} update - Called before every frame
   *   is drawn, with the time since the last one, in seconds.
   */
  readonly show: (
    holds: readonly CameraHold[],
    update: (seconds: number) => void,
  ) => void;
  /**
   * Gives what draws the scenes, to draw other pictures with between the
   * frames.
   *
   * @returns {WebGLRenderer} What draws the scenes.
   */
  readonly getRenderer: () => WebGLRenderer;
}

/**
 * How far at most the camera can be from what it looks at, zoomed out, in
 * meters.
 */
export const CAMERA_MAX_DISTANCE = 90;
/** The farthest from the camera anything is drawn, in meters. */
export const CAMERA_FAR = 600;

/**
 * The least angle the camera looks down at what it looks at in the village,
 * in degrees: barely above the ground, about 1.7 degrees, but never from
 * below it.
 */
export const VILLAGE_LEAST_ELEVATION: number = (0.03 * 180) / Math.PI;

/**
 * The least angle the camera looks down at what it looks at right after it
 * is moved into another scene, in degrees.
 */
export const SWITCH_ELEVATION = 45;

/** The height above the ground the camera looks at, in meters. */
const FOCUS_HEIGHT = 1.2;

/**
 * Sets up a view of a scene for the owner to look around in, which is
 * shown in the browser window once {@link PreparedViewport.show} is called.
 *
 * Dragging with the left mouse button orbits around what the camera looks
 * at, as do the arrow keys held and the other holds of the camera, within
 * the same limits, and the wheel zooms.  While the trailing camera is
 * switched on, the camera also turns softly around behind the way what it
 * looks at goes forward, while the owner leaves it alone, neither
 * dragging it nor holding it otherwise.  While the camera is brought close
 * in front of what it looks at, as {@link Viewport.showCloseUp} tells,
 * none of these move it.  Moved into another scene, the camera is back at
 * once where it stood before it came close.
 *
 * @param {Scene} scene - The scene to show at first.
 * @param {GroundVector} focus - Where what the camera looks at stands at
 *   first.
 * @param {Readonly<TrailingCameraSettings>} trailing - How the owner has
 *   the camera turn after what it looks at, as set at every frame.
 * @returns {PreparedViewport} The view.
 */
export function prepareViewport(
  scene: Scene,
  focus: GroundVector,
  trailing: Readonly<TrailingCameraSettings>,
): PreparedViewport {
  const renderer = new WebGLRenderer({ antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const camera = new PerspectiveCamera(40, 1, 0.5, CAMERA_FAR);
  camera.position.set(focus.x, 7.5, focus.z + 13);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(focus.x, FOCUS_HEIGHT, focus.z);
  controls.enableDamping = true;
  controls.minDistance = 2;
  controls.maxDistance = CAMERA_MAX_DISTANCE;
  // The camera stays on what it follows, and never looks up from below it.
  controls.enablePan = false;
  controls.maxPolarAngle =
    Math.PI / 2 - MathUtils.degToRad(VILLAGE_LEAST_ELEVATION);
  controls.update();

  const fitViewToWindow = (): void => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight);
  };
  window.addEventListener('resize', fitViewToWindow);
  fitViewToWindow();

  const readHeading = (): number => {
    const x: number = controls.target.x - camera.position.x;
    const z: number = controls.target.z - camera.position.z;
    return (Math.atan2(x, z) * 180) / Math.PI;
  };
  const trailingCamera = new TrailingCamera();
  // Whether the owner holds the camera now, and whether the owner has
  // handled it since the last frame, as a turn of the wheel does at once.
  let isHeld = false;
  let isTouched = false;
  controls.addEventListener('start', () => {
    isHeld = true;
    isTouched = true;
  });
  controls.addEventListener('end', () => {
    isHeld = false;
  });
  const steerCamera = (
    seconds: number,
    holds: readonly CameraHold[],
  ): void => {
    // The arrow keys held, and the other holds, turn the camera as a drag
    // does.
    for (const hold of holds) {
      const turn: CameraTurn = hold.resolveTurn(seconds);
      if (turn.orbit !== 0) {
        controls.rotateLeft(MathUtils.degToRad(turn.orbit));
      }
      if (turn.tilt !== 0) {
        controls.rotateUp(MathUtils.degToRad(turn.tilt));
      }
    }
    const heading: number = readHeading();
    const steered: number = trailingCamera.steer(
      heading,
      { x: controls.target.x, z: controls.target.z },
      seconds,
      trailing,
      isHeld || isTouched || holds.some((hold: CameraHold) => hold.isHeld),
    );
    isTouched = false;
    if (steered === heading) {
      return;
    }
    // The camera swings around what it looks at, keeping its distance and
    // its height.
    const turn: number = ((steered - heading) * Math.PI) / 180;
    const x: number = camera.position.x - controls.target.x;
    const z: number = camera.position.z - controls.target.z;
    const cos: number = Math.cos(turn);
    const sin: number = Math.sin(turn);
    camera.position.x = controls.target.x + x * cos + z * sin;
    camera.position.z = controls.target.z - x * sin + z * cos;
  };

  let shown: Scene = scene;
  // The least angle the camera looks down at what it looks at in the scene
  // shown, in degrees.
  let shownLeastElevation: number = VILLAGE_LEAST_ELEVATION;
  const closeUp = new CloseUp();
  // The way what the camera looks at faces, for the camera to come close
  // in front of it, or null for the camera to stand where the owner has it.
  let closeUpYaw: number | null = null;
  const readOrbit = (): Orbit => {
    const ground: number = Math.hypot(
      camera.position.x - controls.target.x,
      camera.position.z - controls.target.z,
    );
    return {
      distance: camera.position.distanceTo(controls.target),
      heading: readHeading(),
      elevation: MathUtils.radToDeg(
        Math.atan2(camera.position.y - controls.target.y, ground),
      ),
    };
  };
  const placeCamera = ({ distance, heading, elevation }: Orbit): void => {
    const tilt: number = MathUtils.degToRad(elevation);
    const turn: number = MathUtils.degToRad(heading);
    const reach: number = distance * Math.cos(tilt);
    camera.position.set(
      controls.target.x - reach * Math.sin(turn),
      controls.target.y + distance * Math.sin(tilt),
      controls.target.z - reach * Math.cos(turn),
    );
    camera.lookAt(controls.target);
  };
  const moveCamera = (
    seconds: number,
    holds: readonly CameraHold[],
  ): void => {
    const target: Orbit | null =
      closeUpYaw === null
        ? null
        : findCloseUpOrbit(closeUpYaw, shownLeastElevation);
    const orbit: Orbit | null = closeUp.steer(seconds, readOrbit(), target);
    // The owner has the camera back once it has gone back.
    controls.enabled = !closeUp.isActive;
    if (orbit === null) {
      steerCamera(seconds, holds);
      controls.update();
      return;
    }
    trailingCamera.stop();
    placeCamera(orbit);
  };

  return {
    show: (
      holds: readonly CameraHold[],
      update: (seconds: number) => void,
    ): void => {
      document.body.append(renderer.domElement);
      let lastTime: number = performance.now();
      renderer.setAnimationLoop((time: number) => {
        // A page left in the background must not leap ahead when it comes
        // back.
        const seconds: number = Math.min((time - lastTime) / 1000, 0.1);
        lastTime = time;
        update(seconds);
        moveCamera(seconds, holds);
        renderer.render(shown, camera);
      });
    },
    getRenderer: (): WebGLRenderer => renderer,
    getHeading: readHeading,
    getFocus: (): GroundVector => ({
      x: controls.target.x,
      z: controls.target.z,
    }),
    getCamera: (): PerspectiveCamera => camera,
    follow: (next: GroundVector): void => {
      camera.position.x += next.x - controls.target.x;
      camera.position.z += next.z - controls.target.z;
      controls.target.x = next.x;
      controls.target.z = next.z;
    },
    showCloseUp: (yaw: number | null): void => {
      closeUpYaw = yaw;
    },
    zoom: (factor: number): void => {
      if (factor === 1) {
        return;
      }
      const offset: Vector3 = camera.position.clone().sub(controls.target);
      const distance: number = MathUtils.clamp(
        offset.length() * factor,
        controls.minDistance,
        controls.maxDistance,
      );
      camera.position.copy(controls.target).add(offset.setLength(distance));
    },
    switchScene: (
      next: Scene,
      focus: GroundVector,
      heading: number,
      leastElevation: number,
    ): void => {
      // What is left of the owner's last camera turn is spent at
      // once, before the camera is placed, so that it turns it no more.
      controls.enableDamping = false;
      controls.update();
      controls.enableDamping = true;
      shown = next;
      shownLeastElevation = leastElevation;
      // The camera goes into the scene as the owner had it.
      const home: Orbit | null = closeUp.steer(Infinity, readOrbit(), null);
      if (home !== null) {
        placeCamera(home);
      }
      controls.maxPolarAngle =
        Math.PI / 2 - MathUtils.degToRad(leastElevation);
      const distance: number = camera.position.distanceTo(controls.target);
      const ground: number = Math.hypot(
        camera.position.x - controls.target.x,
        camera.position.z - controls.target.z,
      );
      const elevation: number = Math.max(
        Math.atan2(camera.position.y - controls.target.y, ground),
        MathUtils.degToRad(Math.max(SWITCH_ELEVATION, leastElevation)),
      );
      const reach: number = distance * Math.cos(elevation);
      const turn: number = MathUtils.degToRad(heading);
      controls.target.set(focus.x, FOCUS_HEIGHT, focus.z);
      camera.position.set(
        focus.x - reach * Math.sin(turn),
        FOCUS_HEIGHT + distance * Math.sin(elevation),
        focus.z - reach * Math.cos(turn),
      );
      trailingCamera.stop();
      controls.update();
    },
  };
}
