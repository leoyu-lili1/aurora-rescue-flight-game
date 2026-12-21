// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between five screens: title,
// flying, paused, rescue complete and mission failed.
//
// ?seed=N fixes the fjord. ?shot=start|play|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { BEST_KEY, LAKE_STRIP, MISSIONS, SCORE, STEP } from './config.js';
import { createAudio } from './audio.js';
import { ACTION_CONFIRM, ACTION_DROP, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { landingQuality, missionTimeBonus, stepFlight } from './physics.js';
import { createRenderer, SCREEN_FLY, SCREEN_OVER, SCREEN_PAUSED, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { shotFromUrl, stagedState } from './shots.js';
import { SCREEN, createState, resetState } from './state.js';
import { dropCrate, nextCamp, nextRing, stepCrates } from './world.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = shotFromUrl();
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const state = createState(seed);
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const staged = stagedState(name);
  Object.assign(state, staged);
  state.screen = staged.screen;
  // The win shot shows the run's own score as the best, as a real win would.
  const best = staged.screen === SCREEN_WIN ? staged.score : 0;
  let painted = 0;
  function paint() {
    renderer.draw(state, state.screen, best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each event.
  function announce(message) {
    status.textContent = message;
  }

  function flash(text, color) {
    state.flash = { text, color, until: state.time + 2.2 };
  }

  function startGame() {
    resetState(state);
    accumulator = 0;
    screen = SCREEN_FLY;
    announce('飞行中。任务一：为空投补给。');
  }

  function endGame(reason) {
    state.overReason = reason;
    screen = SCREEN_OVER;
    audio.crash();
    if (state.score > best) {
      best = state.score;
      saveBest(best);
    }
    announce(`任务失败：${reason} 总分 ${state.score}。`);
  }

  function winGame() {
    screen = SCREEN_WIN;
    audio.win();
    if (state.score > best) {
      best = state.score;
      saveBest(best);
    }
    announce(`救援完成！总分 ${state.score}。`);
  }

  /** Advance to the next mission, paying the time bonus for the one finished. */
  function advanceMission() {
    const bonus = missionTimeBonus(state.missionIndex, state.missionTime);
    state.score += bonus;
    flash(`任务完成 +${bonus} 时间奖励`, '#58d68d');
    state.missionIndex += 1;
    state.missionTime = 0;
    if (state.missionIndex >= MISSIONS.length) {
      winGame();
      return;
    }
    announce(`任务 ${state.missionIndex + 1}：${MISSIONS[state.missionIndex].name}。`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      state.muted = !state.muted;
      audio.setMuted(state.muted);
    }
    if (actions & ACTION_RESTART && (screen === SCREEN_FLY || screen === SCREEN_PAUSED || screen === SCREEN_OVER || screen === SCREEN_WIN)) {
      startGame();
      return;
    }
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (screen === SCREEN_TITLE) startGame();
      else if (screen === SCREEN_OVER || screen === SCREEN_WIN) screen = SCREEN_TITLE;
      else if (screen === SCREEN_PAUSED) screen = SCREEN_FLY;
    } else if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_FLY) {
        screen = SCREEN_PAUSED;
        announce('已暂停。');
      } else if (screen === SCREEN_PAUSED) screen = SCREEN_FLY;
    }
    if (actions & ACTION_DROP && screen === SCREEN_FLY) {
      audio.unlock();
      const p = state.plane;
      if (state.missionIndex === 0) {
        if (p.crates <= 0) {
          flash('补给箱已用完！', '#ff5a4e');
        } else if (!p.airborne) {
          flash('起飞后才能空投！', '#ffcf3f');
        } else {
          p.crates -= 1;
          dropCrate(state.world, p);
          audio.drop();
        }
      }
    }
  }

  function step() {
    const p = state.plane;
    state.time += STEP;
    state.totalTime += STEP;
    state.missionTime += STEP;
    const events = stepFlight(state, input.control(), STEP);
    state.stallWarn = events.includes('stall');
    // Crates fall and may supply a camp.
    const supplied = stepCrates(state.world, STEP);
    for (const camp of supplied) {
      state.campsSupplied += 1;
      state.score += SCORE.crate;
      audio.crateGood();
      flash(`补给送达 +${SCORE.crate}  SUPPLY +${SCORE.crate}`, '#58d68d');
      announce(`补给送达营地。已补给 ${state.campsSupplied} 个。`);
    }
    for (const event of events) {
      if (event === 'ring') {
        audio.ring();
        flash(`极光之环 +${SCORE.ring}  RING +${SCORE.ring}`, '#39f2a8');
        announce(`穿过极光之环。已穿 ${state.ringsHit} 个。`);
      } else if (event === 'fuelOut') {
        flash('燃油耗尽 — 滑翔迫降！', '#ff5a4e');
        announce('燃油耗尽。');
      } else if (event === 'stall') {
        announce('失速！推油门，压杆。');
      } else if (event === 'hardLanding') {
        audio.hardLanding();
        flash('重着陆！机体受损 +30', '#ffcf3f');
        announce('重着陆，机体受损。');
      } else if (event === 'landed') {
        const strip = state.landedOn;
        if (state.missionIndex === 2 && strip === 'lake') {
          const quality = landingQuality(p, LAKE_STRIP);
          const points = SCORE.landingBase + Math.round(quality * SCORE.landingQualityMax);
          state.score += points;
          state.lastLanding = { quality, points, timeBonus: 0 };
          audio.thud();
          flash(`平稳降落 +${points}  LANDING +${points}`, '#58d68d');
          advanceMission();
        } else {
          audio.thud();
          flash('已着陆 — 重新起飞', '#eaf6ff');
          announce('已着陆。');
          if (strip === 'home' && state.missionIndex === 0) {
            // Touch-and-go on the home strip refuels a little.
            p.fuel = Math.min(100, p.fuel + 20);
          }
        }
      } else if (event === 'crash') {
        const reason = event === 'spire' || events.includes('spire')
          ? '撞上了冰刺。'
          : p.fuel <= 0 ? '燃油耗尽，迫降失败。'
            : p.damage >= 100 ? '机体损坏过重。'
              : '坠毁在雪原上。';
        endGame(reason);
        return;
      }
    }
    // Mission 1 ends when every camp is supplied, or the crates run out.
    if (state.missionIndex === 0) {
      const allSupplied = nextCamp(state.world) === null;
      const outOfCrates = p.crates <= 0 && state.world.crates.every((c) => c.landed);
      if (allSupplied || outOfCrates) advanceMission();
    }
    // Mission 2 ends when every ring is flown.
    if (state.missionIndex === 1 && nextRing(state.world) === null) advanceMission();
    audio.setFlight(p.throttle, p.speed, p.airborne);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const frameDt = Math.min((now - last) / 1000, MAX_FRAME);
    accumulator += frameDt;
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE) {
      // The title screen's backdrop: the plane idles on the strip, aurora moving.
      state.time += frameDt;
      accumulator = 0;
    } else if (screen === SCREEN_FLY) {
      while (accumulator >= STEP && screen === SCREEN_FLY) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the plane fly unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_FLY) {
      screen = SCREEN_PAUSED;
      announce('已暂停。');
    }
  });

  announce('极光救援。按 Enter 开始飞行。');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
