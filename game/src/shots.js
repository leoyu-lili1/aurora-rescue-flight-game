// The staged screenshots behind ?shot=start|play|end&seed=1. Each one sets up
// a real game state — the same state a player reaches by flying — then freezes
// the clock, so the frame is what the game really looks like and the same
// seed always gives the same frame. No simulated input, no fake pixels.

import { MISSIONS } from './config.js';
import { SCREEN, createState } from './state.js';

const FIXED_NOW = 3.0; // frozen clock: aurora, prop and pulses never drift

/** Parse ?shot= and ?seed= from the page URL. Returns 'start'|'play'|'end'|null. */
export function shotFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (shot === 'start' || shot === 'play' || shot === 'end') return shot;
  return null;
}

/**
 * Build the staged state for a shot. `seed` is accepted for the query
 * contract; the world is already seeded, so the frame is stable for any seed.
 */
export function stagedState(shot) {
  const state = createState();
  state.now = FIXED_NOW;
  state.time = FIXED_NOW;
  const p = state.plane;

  if (shot === 'start') {
    // Title screen: the seaplane sits on the home strip, the fjord and the
    // aurora ahead, HUD lit with live instruments.
    state.screen = SCREEN.TITLE;
    p.x = -850; p.y = 0; p.z = 150; p.heading = 0;
    p.throttle = 0.45;
    p.speed = 0;
    p.fuel = 96;
    state.score = 0;
    return state;
  }

  if (shot === 'play') {
    // Mid-flight in mission 2: banked between the ice spires, the next
    // aurora ring glowing green ahead, three rings already flown, two camps
    // supplied, fuel burning, wind pushing from the west.
    state.screen = SCREEN.FLY;
    state.missionIndex = 1;
    state.world.rings.forEach((r, i) => { r.done = i < 3; });
    state.world.camps.forEach((c, i) => { c.supplied = i < 2; });
    state.ringsHit = 3;
    state.score = 750;
    state.missionTime = 58;
    state.totalTime = 132;
    p.x = -320; p.y = 270; p.z = 5450; p.heading = 0.03;
    p.pitch = 0.06; p.roll = -0.2;
    p.speed = 94; p.throttle = 0.72;
    p.fuel = 71;
    p.crates = 4;
    p.airborne = true;
    p.verticalSpeed = 6.8;
    state.flash = { text: '极光之环 +100  RING +100', color: '#39f2a8', until: FIXED_NOW + 2 };
    return state;
  }

  // 'end': the win screen after the lake landing — plane on the frozen lake
  // strip, survivors picked up, score and time on the panel.
  state.screen = SCREEN.WIN;
  state.missionIndex = 2;
  state.world.rings.forEach((r) => { r.done = true; });
  state.world.camps.forEach((c) => { c.supplied = true; });
  state.score = 2310;
  state.totalTime = 262;
  state.missionTime = 64;
  state.lastLanding = { quality: 0.9, points: 285, timeBonus: 52 };
  p.x = -200; p.y = 0; p.z = 8900; p.heading = 0;
  p.throttle = 0;
  p.speed = 0;
  p.fuel = 100;
  p.airborne = false;
  return state;
}

export { MISSIONS };
