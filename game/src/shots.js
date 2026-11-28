// The screenshot scenes behind ?shot=start|play|kitchen|end. Each one plays the
// real rules forward from a fresh world for a fixed stretch, steered by a simple
// autopilot (jump the ground hazards, slide under the high ones, hide when the
// farmer is close), so every frame is what a real game looks like and the same
// seed always gives the same frame.

import { ESCAPE_DISTANCE, FIELD, STEP, TURKEY_X } from './config.js';
import {
  EVENT_OVER, EVENT_WIN, KIND_BEAM, KIND_FENCE, KIND_BALE, KIND_FLYKNIFE,
  KIND_HAY, KIND_KNIFE, KIND_PUMPKIN, KIND_VENT,
} from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 26;
const KITCHEN_EXTRA_SECONDS = 6;
const LIMIT_SECONDS = 320;
const SAMPLE = 1 / 30;

const GROUND_KINDS = new Set([KIND_FENCE, KIND_BALE, KIND_PUMPKIN, KIND_KNIFE, KIND_VENT]);
const HIGH_KINDS = new Set([KIND_BEAM, KIND_FLYKNIFE]);

function ahead(state, kinds, maxDist) {
  let best = null;
  for (const ob of state.obstacles) {
    if (!kinds.has(ob.kind)) continue;
    if (ob.kind === KIND_KNIFE && !ob.stuck) continue;
    // A vent is jumped over whether it is flaming or not: the jump clears
    // the flame too, and guessing its cycle is a losing game.
    const dist = ob.x - TURKEY_X;
    if (dist > -20 && dist < maxDist && (best === null || dist < best.dist)) {
      best = { ob, dist };
    }
  }
  return best;
}

/** The autopilot's input for one step: jump, slide, sprint, or run clean. */
function autopilot(state) {
  const t = state.turkey;
  const input = { jumpPressed: false, jumpHeld: false, slideHeld: false, sprintHeld: false };
  const ground = ahead(state, GROUND_KINDS, 320);
  const high = ahead(state, HIGH_KINDS, 300);
  const hay = ahead(state, new Set([KIND_HAY]), 140);

  // Slide under a beam or a flying knife before it reaches the turkey.
  if (high && high.dist < 260 && t.onGround) {
    input.slideHeld = true;
    return input;
  }
  // Hide in a haystack when the farmer is breathing down the turkey's neck.
  if (hay && state.farmerGap < 160 && t.onGround) {
    input.slideHeld = true;
    return input;
  }
  // Jump a ground hazard once it is close enough to clear in one arc.
  if (ground && ground.dist < 140 && t.onGround) {
    // Never jump into a flying knife.
    if (!high || high.dist > 300) {
      input.jumpPressed = true;
      input.jumpHeld = true;
      return input;
    }
  }
  // Hold jump through the rise for a higher arc.
  if (!t.onGround && t.vy > 0) input.jumpHeld = true;
  // Sprint on open ground with stamina to spare — never while closing on a hazard.
  const closing = state.obstacles.some((ob) => ob.x - TURKEY_X > -20 && ob.x - TURKEY_X < 420);
  if (!closing && state.stamina > 40) input.sprintHeld = true;
  return input;
}

function runFor(world, seconds, stopAt) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const events = world.step(STEP, autopilot(world.state), false);
    if (stopAt && stopAt(world.state, events)) return events;
    if (events & (EVENT_OVER | EVENT_WIN)) return events;
  }
  return EVENT_OVER;
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the
 * best score to show. Unknown names stage the title screen.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    runFor(world, PLAY_SECONDS);
    return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: Math.floor(world.state.score) };
  }
  if (name === 'kitchen') {
    runFor(world, LIMIT_SECONDS, (state) => state.stage >= 2 && state.distance > 730);
    if (world.state.stage >= 2) runFor(world, KITCHEN_EXTRA_SECONDS);
    return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: Math.floor(world.state.score) };
  }
  if (name === 'end') {
    runFor(world, LIMIT_SECONDS, (state, events) => Boolean(events & (EVENT_OVER | EVENT_WIN)));
    const won = world.state.won;
    return { screen: won ? SCREEN_WIN : SCREEN_OVER, best: Math.floor(world.state.score) };
  }
  // Title: let the farm scroll behind the menu for a few seconds.
  for (let i = 0; i < START_SECONDS / STEP; i += 1) {
    world.step(STEP, { jumpPressed: false, jumpHeld: false, slideHeld: false, sprintHeld: false }, true);
  }
  return { screen: SCREEN_TITLE, best: 0 };
}
