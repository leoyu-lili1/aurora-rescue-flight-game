// The game's state, with no drawing and no browser in it: the plane, the
// fjord, the missions, the score and the clock. The loop in main.js drives it;
// the renderer paints it.

import { HOME_STRIP, MISSIONS, PLANE } from './config.js';
import { createRandom } from './random.js';
import { createPlane } from './physics.js';
import { createWorld } from './world.js';

export const SCREEN = {
  TITLE: 'title',
  FLY: 'fly',
  PAUSED: 'paused',
  WIN: 'win',
  OVER: 'over',
};

/** A fresh run: plane on the home strip, missions untouched, clock at zero. */
export function createState(seed = 1) {
  const world = createWorld(createRandom(seed));
  const state = {
    world,
    plane: createPlane(),
    screen: SCREEN.TITLE,
    missionIndex: 0,
    missionTime: 0,
    totalTime: 0,
    time: 0,
    now: 0,
    score: 0,
    ringsHit: 0,
    campsSupplied: 0,
    fuelOut: false,
    stallWarn: false,
    landedOn: null,
    lastLanding: null,
    overReason: '',
    flash: null,
    muted: false,
  };
  return state;
}

/** Put the state back at the start of a run, keeping the same fjord. */
export function resetState(state) {
  const fresh = createState(1);
  state.plane = fresh.plane;
  state.world.camps.forEach((c) => { c.supplied = false; });
  state.world.rings.forEach((r) => { r.done = false; });
  state.world.crates.length = 0;
  state.missionIndex = 0;
  state.missionTime = 0;
  state.totalTime = 0;
  state.time = 0;
  state.score = 0;
  state.ringsHit = 0;
  state.campsSupplied = 0;
  state.fuelOut = false;
  state.stallWarn = false;
  state.landedOn = null;
  state.lastLanding = null;
  state.overReason = '';
  state.flash = null;
}

export { HOME_STRIP, MISSIONS, PLANE };
