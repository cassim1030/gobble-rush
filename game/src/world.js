// The world: the turkey, the farmer chasing it, and everything in its way.
// One fixed-step update per call; the world knows nothing about the screen, the
// canvas or the input device, only the numbers in `input`.

import {
  ESCAPE_DISTANCE, FARMER, FIELD, LIVES, SCORE, SPAWN, SPEED, STAGES,
  STAMINA, TURKEY, TURKEY_X,
} from './config.js';

export const EVENT_NONE = 0;
export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_WIN = 4;
export const EVENT_STAGE = 8;
export const EVENT_PICKUP = 16;
export const EVENT_HIDE = 32;

export const KIND_FENCE = 'fence';
export const KIND_BALE = 'bale';
export const KIND_PUMPKIN = 'pumpkin';
export const KIND_BEAM = 'beam';
export const KIND_KNIFE = 'knife';
export const KIND_VENT = 'vent';
export const KIND_FLYKNIFE = 'flyknife';
export const KIND_HAY = 'hay';

export const PICKUP_CORN = 'corn';
export const PICKUP_PIE = 'pie';
export const PICKUP_FEATHER = 'feather';

const GROUND_OBSTACLES = [KIND_FENCE, KIND_BALE, KIND_PUMPKIN, KIND_KNIFE];

/** Collision boxes shrink this much each side: near-misses stay fair. */
const FORGIVE = 0.82;

function overlaps(a, b) {
  const aw = a.w * FORGIVE;
  const ah = a.h * FORGIVE;
  const bw = b.w * FORGIVE;
  const bh = b.h * FORGIVE;
  const ax = a.x + (a.w - aw) / 2;
  const ay = a.y + (a.h - ah) / 2;
  const bx = b.x + (b.w - bw) / 2;
  const by = b.y + (b.h - bh) / 2;
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function turkeyBox(state) {
  const t = state.turkey;
  const height = t.sliding ? TURKEY.slideHeight : TURKEY.height;
  return { x: TURKEY_X, y: FIELD.groundY - t.heightAbove - height, w: TURKEY.width, h: height };
}

function obstacleBox(ob) {
  switch (ob.kind) {
    case KIND_FENCE: return { x: ob.x, y: FIELD.groundY - 78, w: 46, h: 78 };
    case KIND_BALE: return { x: ob.x + 10, y: FIELD.groundY - 62, w: 72, h: 62 };
    case KIND_PUMPKIN: return { x: ob.x, y: FIELD.groundY - 44, w: 54, h: 44 };
    case KIND_KNIFE: return ob.stuck
      ? { x: ob.x + 6, y: FIELD.groundY - 56, w: 22, h: 56 }
      : { x: ob.x, y: ob.y, w: 30, h: 64 };
    case KIND_BEAM: return { x: ob.x, y: FIELD.groundY - 190, w: 34, h: 150 };
    case KIND_VENT: return ob.flaming
      ? { x: ob.x, y: FIELD.groundY - 112, w: 70, h: 112 }
      : { x: ob.x, y: FIELD.groundY - 18, w: 70, h: 18 };
    case KIND_FLYKNIFE: return { x: ob.x, y: FIELD.groundY - 118, w: 84, h: 34 };
    case KIND_HAY: return { x: ob.x, y: FIELD.groundY - 84, w: 112, h: 84 };
    default: return { x: ob.x, y: FIELD.groundY - 40, w: 40, h: 40 };
  }
}

export function createWorld(random) {
  const state = {
    time: 0,
    distance: 0,
    scroll: 0,
    score: 0,
    lives: LIVES,
    stage: 0,
    stamina: STAMINA.max,
    sprinting: false,
    farmerGap: FARMER.startGap,
    over: false,
    won: false,
    lastPickup: null,
    stageFlash: 0,
    turkey: {
      heightAbove: 0, vy: 0, onGround: true, sliding: false,
      hiding: false, hideTimer: 0, invulnerable: 0, stumbleTimer: 0,
      jumpHold: 0, jumpBuffer: 0, coyote: 0, runCycle: 0, wasAirborne: false,
    },
    obstacles: [],
    pickups: [],
    particles: [],
    obstacleTimer: 1.1,
    pickupTimer: 0.6,
    dustTimer: 0,
  };

  function reset() {
    state.time = 0;
    state.distance = 0;
    state.scroll = 0;
    state.score = 0;
    state.lives = LIVES;
    state.stage = 0;
    state.stamina = STAMINA.max;
    state.sprinting = false;
    state.farmerGap = FARMER.startGap;
    state.over = false;
    state.won = false;
    state.lastPickup = null;
    state.stageFlash = 0;
    Object.assign(state.turkey, {
      heightAbove: 0, vy: 0, onGround: true, sliding: false,
      hiding: false, hideTimer: 0, invulnerable: 0, stumbleTimer: 0,
      jumpHold: 0, jumpBuffer: 0, coyote: 0, runCycle: 0, wasAirborne: false,
    });
    state.obstacles.length = 0;
    state.pickups.length = 0;
    state.particles.length = 0;
    state.obstacleTimer = 1.1;
    state.pickupTimer = 0.6;
    state.dustTimer = 0;
  }

  function speed() {
    let s = SPEED.base + SPEED.perStage * state.stage;
    if (state.sprinting) s *= SPEED.sprint;
    if (state.turkey.stumbleTimer > 0) s *= TURKEY.stumbleSlow;
    return s;
  }

  function burst(x, y, color, count, power) {
    for (let i = 0; i < count; i += 1) {
      state.particles.push({
        x, y,
        vx: random.range(-power, power),
        vy: random.range(-power * 1.4, -20),
        life: random.range(0.35, 0.8),
        maxLife: 0.8,
        color,
        size: random.range(3, 7),
      });
    }
  }

  function spawnObstacle() {
    const stage = state.stage;
    const roll = random.next();
    let kind;
    if (stage === 0) {
      kind = roll < 0.3 ? KIND_FENCE : roll < 0.55 ? KIND_BALE : roll < 0.75 ? KIND_PUMPKIN
        : roll < 0.88 ? KIND_KNIFE : KIND_HAY;
    } else if (stage === 1) {
      kind = roll < 0.22 ? KIND_FENCE : roll < 0.4 ? KIND_BALE : roll < 0.55 ? KIND_PUMPKIN
        : roll < 0.68 ? KIND_BEAM : roll < 0.82 ? KIND_KNIFE : roll < 0.92 ? KIND_FLYKNIFE : KIND_HAY;
    } else {
      kind = roll < 0.16 ? KIND_FENCE : roll < 0.3 ? KIND_BALE : roll < 0.42 ? KIND_VENT
        : roll < 0.56 ? KIND_FLYKNIFE : roll < 0.72 ? KIND_KNIFE : roll < 0.84 ? KIND_BEAM
        : roll < 0.93 ? KIND_PUMPKIN : KIND_HAY;
    }
    const x = FIELD.width + 90;
    const ob = { kind, x, y: -60, vy: 0, stuck: false, phase: random.range(0, 2), warned: false };
    state.obstacles.push(ob);
    // Sometimes a second, smaller hazard trails the first: jump, land, jump.
    // It sits far enough behind that the turkey lands clear of it first.
    if ((kind === KIND_FENCE || kind === KIND_BALE) && random.next() < 0.4) {
      state.obstacles.push({ kind: KIND_PUMPKIN, x: x + 320, y: -60, vy: 0, stuck: false, phase: 0, warned: false });
    }
  }

  function spawnPickup() {
    const roll = random.next();
    const kind = roll < 0.6 ? PICKUP_CORN : roll < 0.85 ? PICKUP_PIE : PICKUP_FEATHER;
    const baseX = FIELD.width + 90;
    const y = kind === PICKUP_CORN
      ? FIELD.groundY - 46
      : kind === PICKUP_PIE ? FIELD.groundY - 150 : FIELD.groundY - 210;
    const count = kind === PICKUP_CORN ? 3 : 1;
    for (let i = 0; i < count; i += 1) {
      state.pickups.push({ kind, x: baseX + i * 52, y, taken: false, bob: random.range(0, 6) });
    }
  }

  function hit(events) {
    const t = state.turkey;
    if (t.invulnerable > 0 || state.over) return events;
    state.lives -= 1;
    state.farmerGap -= FARMER.gainOnHit;
    t.invulnerable = TURKEY.invulnerable;
    t.stumbleTimer = 0.55;
    burst(TURKEY_X + 30, FIELD.groundY - 40, '#ffffff', 12, 180);
    burst(TURKEY_X + 30, FIELD.groundY - 30, '#d2691e', 8, 140);
    let out = events | EVENT_HIT;
    if (state.lives <= 0 || state.farmerGap <= 0) {
      state.over = true;
      state.won = false;
      out |= EVENT_OVER;
    }
    return out;
  }

  function step(dt, input, attract) {
    const t = state.turkey;
    let events = EVENT_NONE;
    state.time += dt;

    // Timers always tick down.
    t.invulnerable = Math.max(0, t.invulnerable - dt);
    t.stumbleTimer = Math.max(0, t.stumbleTimer - dt);
    state.stageFlash = Math.max(0, state.stageFlash - dt);

    // Sprint: faster, but it burns stamina.
    const wantSprint = input.sprintHeld && state.stamina > 1 && !t.hiding;
    if (wantSprint) state.stamina = Math.max(0, state.stamina - STAMINA.drain * dt);
    else state.stamina = Math.min(STAMINA.max, state.stamina + STAMINA.regen * dt);
    state.sprinting = wantSprint && state.stamina > 0;

    const spd = attract ? 170 : speed();
    const dx = spd * dt;
    state.scroll += dx;
    const metres = dx / 48;
    if (!attract) {
      state.distance += metres;
      state.score += metres * SCORE.perMetre * (state.sprinting ? 1.5 : 1);
    }

    // Stage changes: harder, faster, and a bonus for surviving the last one.
    for (let i = state.stage + 1; i < STAGES.length; i += 1) {
      if (state.distance >= STAGES[i].at) {
        state.stage = i;
        state.stageFlash = 2.2;
        if (!attract) {
          state.score += SCORE.stageBonus;
          events |= EVENT_STAGE;
        }
      }
    }
    if (state.distance >= ESCAPE_DISTANCE && !state.over && !attract) {
      state.over = true;
      state.won = true;
      return events | EVENT_WIN;
    }

    // The farmer gains on stumbles, loses ground on clean running.
    if (!attract && !state.over) {
      state.farmerGap = Math.min(FARMER.startGap, state.farmerGap + FARMER.recoverPerSecond * dt);
      if (state.farmerGap <= 0) {
        state.over = true;
        state.won = false;
        return events | EVENT_OVER;
      }
    }

    // Jump: buffered presses, coyote time, hold for a higher jump.
    if (input.jumpPressed) t.jumpBuffer = TURKEY.jumpBuffer;
    else t.jumpBuffer = Math.max(0, t.jumpBuffer - dt);
    if (t.onGround) t.coyote = TURKEY.coyoteTime;
    else t.coyote = Math.max(0, t.coyote - dt);
    if (t.jumpBuffer > 0 && (t.onGround || t.coyote > 0) && !t.hiding) {
      t.vy = TURKEY.jumpSpeed;
      t.onGround = false;
      t.coyote = 0;
      t.jumpBuffer = 0;
      t.jumpHold = TURKEY.jumpHoldTime;
      t.sliding = false;
      if (!attract) burst(TURKEY_X + 30, FIELD.groundY - 4, '#d9c49a', 5, 90);
    }
    if (t.jumpHold > 0 && input.jumpHeld && t.vy > 0) {
      t.jumpHold -= dt;
    } else {
      t.jumpHold = 0;
    }
    const gravity = t.jumpHold > 0 ? TURKEY.gravity * 0.45 : TURKEY.gravity;
    t.vy -= gravity * dt;
    t.heightAbove += t.vy * dt;
    if (t.heightAbove <= 0) {
      if (t.wasAirborne && !attract) burst(TURKEY_X + 30, FIELD.groundY - 4, '#d9c49a', 4, 70);
      t.heightAbove = 0;
      t.vy = 0;
      t.onGround = true;
    } else {
      t.onGround = false;
    }
    t.wasAirborne = !t.onGround;

    // Slide: only on the ground, and it cancels a jump's rise.
    t.sliding = input.slideHeld && t.onGround && !t.hiding;

    // Hiding: hold slide inside a haystack while the farmer is close.
    if (t.hiding) {
      t.hideTimer -= dt;
      const hay = state.obstacles.find((o) => o.kind === KIND_HAY && TURKEY_X + TURKEY.width > o.x && TURKEY_X < o.x + 112);
      if (t.hideTimer <= 0 || !hay) t.hiding = false;
    } else if (input.slideHeld && t.onGround && state.farmerGap < 170) {
      const hay = state.obstacles.find((o) => o.kind === KIND_HAY && TURKEY_X + TURKEY.width > o.x && TURKEY_X < o.x + 112);
      if (hay) {
        t.hiding = true;
        t.hideTimer = 1.1;
        t.sliding = false;
        state.farmerGap = Math.min(FARMER.startGap, state.farmerGap + FARMER.hidePushback);
        state.score += SCORE.hide;
        events |= EVENT_HIDE;
      }
    }

    // Running dust and the run cycle that drives the legs.
    t.runCycle += dt * (t.onGround ? spd / 34 : 0);
    if (t.onGround && !t.hiding) {
      state.dustTimer -= dt;
      if (state.dustTimer <= 0) {
        state.dustTimer = 0.16;
        state.particles.push({
          x: TURKEY_X + 8, y: FIELD.groundY - 4,
          vx: random.range(-60, -20), vy: random.range(-40, -8),
          life: 0.5, maxLife: 0.5, color: '#d9c49a', size: random.range(3, 5),
        });
      }
    }

    // Spawn.
    if (!attract) {
      state.obstacleTimer -= dt;
      if (state.obstacleTimer <= 0) {
        spawnObstacle();
        const gap = Math.max(SPAWN.minGap, SPAWN.gap + SPAWN.gapPerStage * state.stage);
        state.obstacleTimer = gap * random.range(0.95, 1.2);
      }
      state.pickupTimer -= dt;
      if (state.pickupTimer <= 0) {
        spawnPickup();
        state.pickupTimer = SPAWN.pickupGap * random.range(0.8, 1.4);
      }
    }

    // Move everything left; knives fall; vents cycle.
    const box = turkeyBox(state);
    for (const ob of state.obstacles) {
      if (ob.kind === KIND_KNIFE && !ob.stuck) {
        ob.vy += 2600 * dt;
        ob.y += ob.vy * dt;
        if (ob.y >= FIELD.groundY - 64) {
          ob.y = FIELD.groundY - 64;
          ob.stuck = true;
          burst(ob.x + 15, FIELD.groundY - 6, '#c9ced6', 6, 120);
        }
      } else if (ob.kind === KIND_FLYKNIFE) {
        ob.x -= spd * 0.45 * dt;
      } else if (ob.kind === KIND_VENT) {
        ob.phase += dt;
        const cycle = ob.phase % 2.6;
        ob.flaming = cycle > 1.8;
        ob.warned = cycle > 1.2 && cycle <= 1.8;
      }
      if (ob.kind !== KIND_FLYKNIFE) ob.x -= dx;
    }
    for (const p of state.pickups) p.x -= dx;

    // Collisions: pickups first, then hazards (never while hiding or invulnerable).
    for (const p of state.pickups) {
      if (p.taken) continue;
      const pb = { x: p.x - 16, y: p.y - 16, w: 32, h: 32 };
      if (overlaps(box, pb)) {
        p.taken = true;
        state.lastPickup = p.kind;
        state.score += p.kind === PICKUP_CORN ? SCORE.corn : p.kind === PICKUP_PIE ? SCORE.pie : SCORE.feather;
        if (p.kind === PICKUP_FEATHER) state.lives = Math.min(LIVES, state.lives + 1);
        burst(p.x, p.y, p.kind === PICKUP_CORN ? '#f2c94c' : p.kind === PICKUP_PIE ? '#e88ca0' : '#ffd94a', 8, 130);
        events |= EVENT_PICKUP;
      }
    }
    if (!t.hiding && t.invulnerable <= 0 && !state.over) {
      for (const ob of state.obstacles) {
        if (ob.kind === KIND_HAY) continue;
        if (ob.kind === KIND_KNIFE && !ob.stuck) continue;
        if (ob.kind === KIND_VENT && !ob.flaming) continue;
        if (overlaps(box, obstacleBox(ob))) {
          events = hit(events);
          break;
        }
      }
    }

    // Particles and cleanup.
    for (const pt of state.particles) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 500 * dt;
      pt.life -= dt;
    }
    state.particles = state.particles.filter((pt) => pt.life > 0);
    state.obstacles = state.obstacles.filter((o) => o.x > -260);
    state.pickups = state.pickups.filter((p) => p.x > -80 && !p.taken);

    return events;
  }

  return { state, reset, step, speed };
}

export { GROUND_OBSTACLES };
