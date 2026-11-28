// Everything on screen: the scrolling farm, barn and kitchen, the turkey, the
// farmer on its heels, every hazard and pickup, the HUD and the four screens.
// The renderer only reads `state`; it never changes it.

import { COLORS, ESCAPE_DISTANCE, FIELD, FONT, PALETTES, STAGES, TURKEY_X } from './config.js';
import {
  KIND_BALE, KIND_BEAM, KIND_FENCE, KIND_FLYKNIFE, KIND_HAY, KIND_KNIFE,
  KIND_PUMPKIN, KIND_VENT, PICKUP_CORN, PICKUP_FEATHER, PICKUP_PIE,
} from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

/** Clickable HUD buttons, in logical 1280x720 coordinates. */
export const BUTTONS = {
  pause: { x: 1236, y: 34, r: 20 },
  mute: { x: 1188, y: 34, r: 20 },
};

function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function text(str, x, y, size, color, weight = 700, align = 'left') {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  function drawSky(state) {
    const pal = PALETTES[state.stage];
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD.groundY);
    grad.addColorStop(0, pal.skyTop);
    grad.addColorStop(1, pal.skyBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.groundY + 2);
    if (state.stage === 2) {
      // The kitchen is indoors: a round window with the sunset outside, and a
      // hanging lamp, instead of open sky.
      ctx.fillStyle = '#2a1c22';
      ctx.beginPath();
      ctx.arc(1080, 120, 72, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffcf7a';
      ctx.beginPath();
      ctx.arc(1080, 120, 58, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e07b24';
      ctx.beginPath();
      ctx.arc(1062, 138, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#2a1c22';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(1080, 62);
      ctx.lineTo(1080, 178);
      ctx.moveTo(1022, 120);
      ctx.lineTo(1138, 120);
      ctx.stroke();
      ctx.strokeStyle = '#3a2415';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(400, 0);
      ctx.lineTo(400, 96);
      ctx.stroke();
      ctx.fillStyle = '#ffcf5e';
      ctx.beginPath();
      ctx.arc(400, 116, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 207, 94, 0.25)';
      ctx.beginPath();
      ctx.arc(400, 116, 52, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    // Sun.
    ctx.fillStyle = pal.sun;
    ctx.beginPath();
    ctx.arc(1080, 110, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 243, 176, 0.35)';
    ctx.beginPath();
    ctx.arc(1080, 110, 64, 0, Math.PI * 2);
    ctx.fill();
    // Clouds drift with the scroll, slower than the ground.
    ctx.fillStyle = 'rgba(255, 250, 235, 0.85)';
    for (let i = 0; i < 5; i += 1) {
      const cx = ((i * 317 - state.scroll * 0.12) % 1500 + 1500) % 1500 - 110;
      const cy = 70 + i * 34;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 62, 20, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 44, cy + 6, 44, 16, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawHills(state) {
    const pal = PALETTES[state.stage];
    if (state.stage === 2) {
      // Kitchen wainscot: a dark band along the wall's foot, no hills indoors.
      ctx.fillStyle = '#4a2c28';
      ctx.fillRect(0, FIELD.groundY - 60, FIELD.width, 60);
      ctx.fillStyle = '#5d3a30';
      ctx.fillRect(0, FIELD.groundY - 66, FIELD.width, 6);
      return;
    }
    ctx.beginPath();
    ctx.moveTo(0, FIELD.groundY);
    for (let x = 0; x <= FIELD.width; x += 80) {
      const h = 60 + 46 * Math.sin((x + state.scroll * 0.25) * 0.004);
      ctx.lineTo(x, FIELD.groundY - h);
    }
    ctx.lineTo(FIELD.width, FIELD.groundY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = pal.hills;
    ctx.beginPath();
    ctx.moveTo(0, FIELD.groundY);
    for (let x = 0; x <= FIELD.width; x += 80) {
      const h = 26 + 22 * Math.sin((x + state.scroll * 0.5) * 0.007 + 2);
      ctx.lineTo(x, FIELD.groundY - h);
    }
    ctx.lineTo(FIELD.width, FIELD.groundY);
    ctx.closePath();
    ctx.fill();
  }

  function drawProps(state) {
    // One prop per 300 px of world, chosen by a hash of its slot: fences, trees,
    // pumpkins and barns on the farm; hay bales and lanterns in the barn; ovens,
    // tables and hanging pans in the kitchen.
    const pal = PALETTES[state.stage];
    const slotW = 300;
    const first = Math.floor(state.scroll / slotW);
    for (let slot = first; slot < first + 6; slot += 1) {
      const x = slot * slotW - state.scroll + 140;
      if (x < -160 || x > FIELD.width + 160) continue;
      const r = hash(slot);
      const gy = FIELD.groundY;
      if (state.stage === 2) {
        if (r < 0.3) drawOven(x, gy, pal);
        else if (r < 0.55) drawTable(x, gy);
        else if (r < 0.8) drawPanRack(x, gy);
        else drawPumpkinProp(x, gy);
      } else if (state.stage === 1) {
        if (r < 0.35) drawBarnWall(x, gy, pal);
        else if (r < 0.6) drawHayProp(x, gy);
        else if (r < 0.85) drawLantern(x, gy);
        else drawTree(x, gy, state.stage);
      } else if (r < 0.3) {
        drawFenceProp(x, gy, pal);
      } else if (r < 0.55) {
        drawTree(x, gy, state.stage);
      } else if (r < 0.75) {
        drawPumpkinProp(x, gy);
      } else if (r < 0.9) {
        drawBarnProp(x, gy, pal);
      } else {
        drawHayProp(x, gy);
      }
    }
  }

  function drawFenceProp(x, gy, pal) {
    ctx.strokeStyle = pal.fence;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(x, gy - 58);
    ctx.lineTo(x + 130, gy - 58);
    ctx.moveTo(x, gy - 30);
    ctx.lineTo(x + 130, gy - 30);
    ctx.stroke();
    ctx.lineWidth = 6;
    for (const px of [x + 8, x + 65, x + 122]) {
      ctx.beginPath();
      ctx.moveTo(px, gy - 66);
      ctx.lineTo(px, gy);
      ctx.stroke();
    }
  }

  function drawTree(x, gy, stage) {
    ctx.fillStyle = '#7a4a26';
    ctx.fillRect(x - 7, gy - 92, 14, 92);
    ctx.fillStyle = stage === 0 ? '#c96a1e' : '#a85a20';
    ctx.beginPath();
    ctx.arc(x, gy - 118, 46, 0, Math.PI * 2);
    ctx.arc(x - 34, gy - 92, 30, 0, Math.PI * 2);
    ctx.arc(x + 34, gy - 92, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8a33c';
    for (let i = 0; i < 5; i += 1) {
      ctx.beginPath();
      ctx.arc(x - 30 + hash(i + x) * 60, gy - 140 + hash(i * 3 + x) * 50, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPumpkinProp(x, gy) {
    ctx.fillStyle = '#e07b24';
    ctx.beginPath();
    ctx.ellipse(x, gy - 20, 30, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b85c14';
    ctx.lineWidth = 3;
    for (const off of [-14, 0, 14]) {
      ctx.beginPath();
      ctx.ellipse(x + off, gy - 20, 10, 22, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#4a7d3a';
    ctx.fillRect(x - 3, gy - 48, 6, 10);
  }

  function drawBarnProp(x, gy, pal) {
    ctx.fillStyle = '#9a4a2a';
    ctx.fillRect(x, gy - 150, 150, 150);
    ctx.fillStyle = '#7a3a20';
    ctx.beginPath();
    ctx.moveTo(x - 12, gy - 150);
    ctx.lineTo(x + 75, gy - 205);
    ctx.lineTo(x + 162, gy - 150);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5d2a14';
    ctx.fillRect(x + 55, gy - 84, 40, 84);
    ctx.fillStyle = '#f7b733';
    ctx.fillRect(x + 20, gy - 130, 26, 26);
    ctx.fillRect(x + 104, gy - 130, 26, 26);
  }

  function drawHayProp(x, gy) {
    ctx.fillStyle = '#d9a83c';
    ctx.beginPath();
    ctx.arc(x, gy - 34, 44, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#b8862a';
    ctx.lineWidth = 3;
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x + i * 16, gy - 70 + Math.abs(i) * 8);
      ctx.lineTo(x + i * 16, gy - 10);
      ctx.stroke();
    }
  }

  function drawBarnWall(x, gy, pal) {
    ctx.fillStyle = '#6e4522';
    ctx.fillRect(x, gy - 210, 170, 210);
    ctx.strokeStyle = '#54331a';
    ctx.lineWidth = 4;
    for (let i = 0; i < 5; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x + i * 42, gy - 210);
      ctx.lineTo(x + i * 42, gy);
      ctx.stroke();
    }
  }

  function drawLantern(x, gy) {
    ctx.strokeStyle = '#3a2415';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x, gy - 190);
    ctx.lineTo(x, gy - 150);
    ctx.stroke();
    ctx.fillStyle = '#ffcf5e';
    roundRect(x - 14, gy - 150, 28, 34, 6);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 207, 94, 0.25)';
    ctx.beginPath();
    ctx.arc(x, gy - 133, 34, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawOven(x, gy, pal) {
    ctx.fillStyle = '#4a4a52';
    roundRect(x, gy - 190, 150, 190, 10);
    ctx.fill();
    ctx.fillStyle = '#22222a';
    roundRect(x + 16, gy - 120, 118, 84, 8);
    ctx.fill();
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath();
    ctx.ellipse(x + 75, gy - 78, 40, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe066';
    ctx.beginPath();
    ctx.ellipse(x + 75, gy - 70, 22, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c9ced6';
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(x + 34 + i * 40, gy - 160, 8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawTable(x, gy) {
    ctx.fillStyle = '#7a4a26';
    ctx.fillRect(x, gy - 84, 150, 14);
    ctx.fillRect(x + 10, gy - 70, 12, 70);
    ctx.fillRect(x + 128, gy - 70, 12, 70);
    ctx.fillStyle = '#fff8ec';
    ctx.beginPath();
    ctx.ellipse(x + 75, gy - 92, 34, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e88ca0';
    ctx.beginPath();
    ctx.ellipse(x + 75, gy - 98, 22, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPanRack(x, gy) {
    ctx.strokeStyle = '#3a2415';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x, gy - 200);
    ctx.lineTo(x + 120, gy - 200);
    ctx.stroke();
    ctx.fillStyle = '#2a2a30';
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(x + 20 + i * 40, gy - 168, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(x + 18 + i * 40, gy - 200, 4, 18);
    }
  }

  function drawGround(state) {
    const pal = PALETTES[state.stage];
    ctx.fillStyle = pal.ground;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    ctx.fillStyle = pal.groundTop;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, 10);
    // Dashes and pebbles scroll with the world so speed reads at a glance.
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    const step = 90;
    const first = Math.floor(state.scroll / step);
    for (let i = first; i < first + 16; i += 1) {
      const x = i * step - state.scroll;
      ctx.fillRect(x, FIELD.groundY + 34, 34, 6);
      ctx.beginPath();
      ctx.arc(x + 60, FIELD.groundY + 68, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawTurkey(state) {
    const t = state.turkey;
    if (t.hiding) {
      // Only the tip of the tail pokes out of the haystack.
      ctx.fillStyle = COLORS.tail[1];
      ctx.beginPath();
      ctx.ellipse(TURKEY_X + 52, FIELD.groundY - 78, 16, 8, -0.5, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    if (t.invulnerable > 0 && Math.floor(state.time * 12) % 2 === 0) return; // Blink while hurt.
    const x = TURKEY_X;
    const ground = FIELD.groundY - t.heightAbove;
    const sliding = t.sliding;
    const run = t.runCycle;
    ctx.save();
    ctx.translate(x, ground);
    if (sliding) ctx.scale(1.25, 0.55);
    // Fanned tail.
    for (let i = 0; i < 5; i += 1) {
      const angle = -0.9 + i * 0.45;
      ctx.save();
      ctx.translate(-26, -34);
      ctx.rotate(angle);
      ctx.fillStyle = COLORS.tail[i % COLORS.tail.length];
      ctx.beginPath();
      ctx.ellipse(0, -26, 11, 30, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff8ec';
      ctx.beginPath();
      ctx.arc(0, -50, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // Body.
    ctx.fillStyle = COLORS.turkeyBody;
    ctx.beginPath();
    ctx.ellipse(0, -30, 34, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.turkeyDark;
    ctx.beginPath();
    ctx.ellipse(-6, -22, 22, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    // Wing.
    ctx.fillStyle = COLORS.turkeyDark;
    ctx.beginPath();
    ctx.ellipse(-4, -30, 18, 12, -0.4, 0, Math.PI * 2);
    ctx.fill();
    // Head.
    ctx.fillStyle = COLORS.head;
    ctx.beginPath();
    ctx.arc(26, -58, 15, 0, Math.PI * 2);
    ctx.fill();
    // Beak.
    ctx.fillStyle = COLORS.beak;
    ctx.beginPath();
    ctx.moveTo(38, -60);
    ctx.lineTo(52, -55);
    ctx.lineTo(38, -50);
    ctx.closePath();
    ctx.fill();
    // Wattle.
    ctx.fillStyle = COLORS.wattle;
    ctx.beginPath();
    ctx.ellipse(36, -46, 5, 8, 0.2, 0, Math.PI * 2);
    ctx.fill();
    // Eye: wide when the farmer is close, calm otherwise.
    ctx.fillStyle = '#1c1c22';
    ctx.beginPath();
    ctx.arc(30, -62, state.farmerGap < 90 ? 4.5 : 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(31, -63, 1.4, 0, Math.PI * 2);
    ctx.fill();
    // Legs: two-step run, tucked while airborne.
    ctx.strokeStyle = '#e8a33c';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    const legSwing = t.onGround ? Math.sin(run * 6) * 10 : 6;
    ctx.beginPath();
    ctx.moveTo(-8, -8);
    ctx.lineTo(-8 + legSwing, 0);
    ctx.moveTo(8, -8);
    ctx.lineTo(8 - legSwing, 0);
    ctx.stroke();
    ctx.restore();
  }

  function drawFarmer(state) {
    const gap = state.farmerGap;
    const x = TURKEY_X - gap - 40;
    if (x < -140) return;
    const run = state.time * 9;
    const gy = FIELD.groundY;
    ctx.save();
    ctx.translate(x, gy);
    // Legs pumping.
    ctx.strokeStyle = COLORS.farmerOveralls;
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    const swing = Math.sin(run) * 14;
    ctx.beginPath();
    ctx.moveTo(-6, -52);
    ctx.lineTo(-6 + swing, 0);
    ctx.moveTo(6, -52);
    ctx.lineTo(6 - swing, 0);
    ctx.stroke();
    // Body: overalls over a shirt.
    ctx.fillStyle = COLORS.farmerShirt;
    roundRect(-22, -108, 44, 60, 10);
    ctx.fill();
    ctx.fillStyle = COLORS.farmerOveralls;
    ctx.fillRect(-18, -78, 36, 30);
    ctx.fillStyle = COLORS.farmerOveralls;
    ctx.fillRect(-18, -108, 8, 34);
    ctx.fillRect(10, -108, 8, 34);
    // Head, beard and hat.
    ctx.fillStyle = COLORS.farmerSkin;
    ctx.beginPath();
    ctx.arc(0, -126, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff8ec';
    ctx.beginPath();
    ctx.ellipse(0, -112, 13, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1c1c22';
    ctx.beginPath();
    ctx.arc(6, -130, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.farmerHat;
    ctx.beginPath();
    ctx.ellipse(0, -140, 26, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-13, -160, 26, 20);
    // Pitchfork, raised and waving.
    ctx.save();
    ctx.translate(24, -80);
    ctx.rotate(-0.5 + Math.sin(run) * 0.12);
    ctx.strokeStyle = '#8a6a3a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 60);
    ctx.lineTo(0, -64);
    ctx.stroke();
    ctx.strokeStyle = '#c9ced6';
    ctx.lineWidth = 4;
    for (const off of [-9, 0, 9]) {
      ctx.beginPath();
      ctx.moveTo(off, -64);
      ctx.lineTo(off, -84);
      ctx.stroke();
    }
    ctx.restore();
    ctx.restore();
    // "!" when he is about to grab the turkey.
    if (gap < 95) {
      ctx.fillStyle = '#e5534b';
      ctx.beginPath();
      ctx.arc(x + 30, gy - 190, 20, 0, Math.PI * 2);
      ctx.fill();
      text('!', x + 30, gy - 178, 30, '#fff', 900, 'center');
    }
  }

  function drawObstacle(ob, state) {
    const gy = FIELD.groundY;
    switch (ob.kind) {
      case KIND_FENCE: {
        // A picket fence: three planks and two rails, not a solid crate.
        ctx.fillStyle = '#8a5a30';
        for (const px of [ob.x, ob.x + 16, ob.x + 32]) {
          ctx.fillRect(px, gy - 78, 12, 78);
          ctx.beginPath();
          ctx.moveTo(px, gy - 78);
          ctx.lineTo(px + 6, gy - 88);
          ctx.lineTo(px + 12, gy - 78);
          ctx.closePath();
          ctx.fill();
        }
        ctx.fillStyle = '#6e4522';
        ctx.fillRect(ob.x - 4, gy - 62, 54, 8);
        ctx.fillRect(ob.x - 4, gy - 32, 54, 8);
        ctx.fillStyle = '#fff8ec';
        text('!', ob.x + 23, gy - 96, 22, '#e5534b', 900, 'center');
        break;
      }
      case KIND_BALE: {
        ctx.fillStyle = '#d9a83c';
        ctx.beginPath();
        ctx.arc(ob.x + 46, gy - 31, 31, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#b8862a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(ob.x + 46, gy - 31, 20, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }
      case KIND_PUMPKIN: {
        ctx.fillStyle = '#e07b24';
        ctx.beginPath();
        ctx.ellipse(ob.x + 27, gy - 22, 27, 22, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#b85c14';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(ob.x + 27, gy - 22, 12, 22, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#4a7d3a';
        ctx.fillRect(ob.x + 24, gy - 50, 6, 10);
        break;
      }
      case KIND_BEAM: {
        ctx.strokeStyle = '#5d3a1e';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(ob.x + 8, gy - 190);
        ctx.lineTo(ob.x + 8, gy - 40);
        ctx.moveTo(ob.x + 26, gy - 190);
        ctx.lineTo(ob.x + 26, gy - 40);
        ctx.stroke();
        ctx.fillStyle = '#7a4a26';
        ctx.fillRect(ob.x - 8, gy - 52, 50, 16);
        ctx.fillStyle = '#e5534b';
        text('DUCK!', ob.x + 17, gy - 62, 15, '#e5534b', 900, 'center');
        break;
      }
      case KIND_KNIFE: {
        if (!ob.stuck) {
          // Falling: a growing shadow warns where it will land.
          ctx.fillStyle = 'rgba(0,0,0,0.3)';
          ctx.beginPath();
          ctx.ellipse(ob.x + 15, gy + 2, 26, 7, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.save();
          ctx.translate(ob.x + 15, ob.y + 32);
          ctx.rotate(0.5);
          ctx.fillStyle = COLORS.knifeBlade;
          ctx.beginPath();
          ctx.moveTo(0, -32);
          ctx.lineTo(10, 10);
          ctx.lineTo(0, 26);
          ctx.lineTo(-10, 10);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = COLORS.knifeHandle;
          ctx.fillRect(-6, 22, 12, 18);
          ctx.restore();
        } else {
          ctx.fillStyle = COLORS.knifeBlade;
          ctx.beginPath();
          ctx.moveTo(ob.x + 4, gy);
          ctx.lineTo(ob.x + 17, gy - 56);
          ctx.lineTo(ob.x + 30, gy);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.fillRect(ob.x + 13, gy - 48, 3, 26);
        }
        break;
      }
      case KIND_VENT: {
        ctx.fillStyle = '#3a3a42';
        roundRect(ob.x, gy - 18, 70, 18, 4);
        ctx.fill();
        ctx.strokeStyle = '#c9ced6';
        ctx.lineWidth = 3;
        for (let i = 0; i < 4; i += 1) {
          ctx.beginPath();
          ctx.moveTo(ob.x + 12 + i * 15, gy - 14);
          ctx.lineTo(ob.x + 12 + i * 15, gy - 4);
          ctx.stroke();
        }
        if (ob.warned) {
          ctx.fillStyle = 'rgba(255, 157, 46, 0.45)';
          ctx.beginPath();
          ctx.ellipse(ob.x + 35, gy - 30, 34, 14, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        if (ob.flaming) drawFlame(ob.x + 35, gy, 46, 112, state.time);
        break;
      }
      case KIND_FLYKNIFE: {
        ctx.save();
        ctx.translate(ob.x + 42, gy - 100);
        ctx.rotate(Math.sin(state.time * 14) * 0.12);
        ctx.fillStyle = COLORS.knifeBlade;
        ctx.beginPath();
        ctx.moveTo(-42, 0);
        ctx.lineTo(28, -12);
        ctx.lineTo(42, 0);
        ctx.lineTo(28, 12);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = COLORS.knifeHandle;
        ctx.fillRect(-42, -7, 16, 14);
        ctx.restore();
        break;
      }
      case KIND_HAY: {
        ctx.fillStyle = '#d9a83c';
        ctx.beginPath();
        ctx.arc(ob.x + 56, gy - 40, 52, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#b8862a';
        ctx.lineWidth = 3;
        for (let i = -3; i <= 3; i += 1) {
          ctx.beginPath();
          ctx.moveTo(ob.x + 56 + i * 15, gy - 84 + Math.abs(i) * 7);
          ctx.lineTo(ob.x + 56 + i * 15, gy - 6);
          ctx.stroke();
        }
        if (state.farmerGap < 170) {
          ctx.fillStyle = COLORS.hudPanel;
          roundRect(ob.x + 6, gy - 128, 100, 30, 8);
          ctx.fill();
          text('HIDE! ↓', ob.x + 56, gy - 107, 16, COLORS.text, 800, 'center');
        }
        break;
      }
      default:
        break;
    }
  }

  function drawFlame(x, baseY, w, h, time) {
    const flick = Math.sin(time * 11) * 6;
    ctx.fillStyle = COLORS.flame;
    ctx.beginPath();
    ctx.moveTo(x - w / 2, baseY);
    ctx.quadraticCurveTo(x - w / 2, baseY - h * 0.7, x + flick, baseY - h);
    ctx.quadraticCurveTo(x + w / 2, baseY - h * 0.7, x + w / 2, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.flameCore;
    ctx.beginPath();
    ctx.moveTo(x - w / 4, baseY);
    ctx.quadraticCurveTo(x - w / 4, baseY - h * 0.45, x, baseY - h * 0.6);
    ctx.quadraticCurveTo(x + w / 4, baseY - h * 0.45, x + w / 4, baseY);
    ctx.closePath();
    ctx.fill();
  }

  function drawPickup(p, state) {
    const bobY = Math.sin(state.time * 5 + p.bob) * 4;
    const y = p.y + bobY;
    if (p.kind === PICKUP_CORN) {
      ctx.fillStyle = '#4a7d3a';
      ctx.beginPath();
      ctx.ellipse(p.x, y, 12, 16, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = COLORS.corn;
      ctx.beginPath();
      ctx.ellipse(p.x, y - 4, 10, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#d9a83c';
      ctx.lineWidth = 2;
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.moveTo(p.x + i * 5, y - 16);
        ctx.lineTo(p.x + i * 5, y + 8);
        ctx.stroke();
      }
    } else if (p.kind === PICKUP_PIE) {
      ctx.fillStyle = '#c98a3d';
      ctx.beginPath();
      ctx.moveTo(p.x - 18, y + 10);
      ctx.lineTo(p.x + 18, y + 10);
      ctx.lineTo(p.x, y - 16);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = COLORS.pie;
      ctx.beginPath();
      ctx.moveTo(p.x - 13, y + 6);
      ctx.lineTo(p.x + 13, y + 6);
      ctx.lineTo(p.x, y - 11);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#e5534b';
      ctx.beginPath();
      ctx.arc(p.x, y - 2, 4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.save();
      ctx.translate(p.x, y);
      ctx.rotate(Math.sin(state.time * 4) * 0.3);
      ctx.fillStyle = COLORS.featherGold;
      ctx.beginPath();
      ctx.ellipse(0, 0, 8, 18, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#c9a227';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 18);
      ctx.lineTo(0, -18);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = 'rgba(255, 217, 74, 0.3)';
      ctx.beginPath();
      ctx.arc(p.x, y, 24, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawParticles(state) {
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawHud(state, best, muted) {
    // Top bar.
    ctx.fillStyle = COLORS.hudPanel;
    roundRect(12, 12, 1256, 64, 12);
    ctx.fill();
    text(`SCORE ${Math.floor(state.score)}`, 30, 42, 26, COLORS.text, 800);
    text(`BEST ${Math.floor(best)}`, 30, 66, 14, COLORS.muted, 600);
    // Distance progress: farmyard, barn, kitchen, freedom.
    const px = 300;
    const pw = 560;
    const progress = Math.min(1, state.distance / ESCAPE_DISTANCE);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    roundRect(px, 30, pw, 16, 8);
    ctx.fill();
    ctx.fillStyle = '#7ddb6a';
    roundRect(px, 30, pw * progress, 16, 8);
    ctx.fill();
    for (let i = 1; i < STAGES.length; i += 1) {
      const tx = px + (STAGES[i].at / ESCAPE_DISTANCE) * pw;
      ctx.fillStyle = COLORS.text;
      ctx.fillRect(tx - 1, 26, 2, 24);
    }
    text(`${Math.floor(state.distance)}m / ${ESCAPE_DISTANCE}m`, px + pw / 2, 66, 14, COLORS.text, 700, 'center');
    text('▶', px + pw * progress - 8, 22, 18, COLORS.text, 700, 'center');
    // Stage name.
    text(STAGES[state.stage].name, px + pw + 24, 42, 22, COLORS.text, 800);
    text(STAGES[state.stage].sub, px + pw + 24, 64, 12, COLORS.muted, 600);
    // Lives as feathers.
    for (let i = 0; i < 3; i += 1) {
      const lx = 1080 + i * 30;
      ctx.fillStyle = i < state.lives ? COLORS.featherGold : 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.ellipse(lx, 40, 7, 13, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    // Stamina bar.
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    roundRect(1080, 58, 90, 8, 4);
    ctx.fill();
    ctx.fillStyle = state.sprinting ? '#ffcf5e' : '#7ddb6a';
    roundRect(1080, 58, 90 * (state.stamina / 100), 8, 4);
    ctx.fill();
    // Buttons.
    for (const [name, b] of Object.entries(BUTTONS)) {
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 2;
      ctx.stroke();
      text(name === 'pause' ? 'II' : muted ? '✕' : '♪', b.x, b.y + 6, 16, COLORS.text, 800, 'center');
    }
    // Stage-change banner.
    if (state.stageFlash > 0) {
      ctx.globalAlpha = Math.min(1, state.stageFlash);
      ctx.fillStyle = 'rgba(20, 14, 8, 0.55)';
      ctx.fillRect(0, 300, FIELD.width, 84);
      text(STAGES[state.stage].name, FIELD.width / 2, 344, 44, COLORS.text, 900, 'center');
      text(STAGES[state.stage].sub, FIELD.width / 2, 372, 20, COLORS.muted, 600, 'center');
      ctx.globalAlpha = 1;
    }
    // Farmer-distance warning.
    if (state.farmerGap < 95 && !state.over) {
      text('HE’S RIGHT BEHIND YOU!', FIELD.width / 2, 120, 26, '#ff6b5e', 900, 'center');
    }
  }

  function overlay(alpha) {
    ctx.fillStyle = `rgba(16, 10, 6, ${alpha})`;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  function drawTitle(state, best) {
    overlay(0.45);
    // The turkey, big, centre stage, with the farmer looming behind.
    ctx.save();
    ctx.translate(640, 470);
    ctx.scale(2.1, 2.1);
    ctx.fillStyle = COLORS.tail[1];
    for (let i = 0; i < 5; i += 1) {
      const angle = -0.9 + i * 0.45;
      ctx.save();
      ctx.translate(-26, -34);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.ellipse(0, -26, 11, 30, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = COLORS.turkeyBody;
    ctx.beginPath();
    ctx.ellipse(0, -30, 34, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.head;
    ctx.beginPath();
    ctx.arc(26, -58, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.beak;
    ctx.beginPath();
    ctx.moveTo(38, -60);
    ctx.lineTo(52, -55);
    ctx.lineTo(38, -50);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.wattle;
    ctx.beginPath();
    ctx.ellipse(36, -46, 5, 8, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1c1c22';
    ctx.beginPath();
    ctx.arc(30, -62, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    text('GOBBLE RUSH', 640, 150, 84, '#fff8ec', 900, 'center');
    text('Escape the Thanksgiving Table', 640, 196, 30, '#ffcf5e', 700, 'center');
    text('The farmer is coming. The oven is hot. Run 1000m — farmyard, barn, kitchen — and live.', 640, 250, 20, COLORS.muted, 600, 'center');
    text('SPACE / CLICK — jump (hold = higher)      ↓ — slide & hide in haystacks', 640, 560, 20, COLORS.text, 700, 'center');
    text('SHIFT — sprint (stamina)      P — pause      M — mute', 640, 590, 20, COLORS.text, 700, 'center');
    text('Grab corn, pie and golden feathers. Stumble and the farmer gains on you — 3 stumbles and dinner is served.', 640, 620, 18, COLORS.muted, 600, 'center');
    text('PRESS SPACE OR CLICK TO START', 640, 668, 26, '#7ddb6a', 900, 'center');
    if (best > 0) text(`BEST SCORE ${Math.floor(best)}`, 640, 96, 18, COLORS.muted, 700, 'center');
  }

  function drawEnd(state, best, won) {
    overlay(0.55);
    // A panel behind the middle lines so background props never strike through the text.
    ctx.fillStyle = 'rgba(12, 8, 5, 0.5)';
    roundRect(280, 340, 720, 220, 16);
    ctx.fill();
    if (won) {
      text('ESCAPED!', 640, 220, 72, '#7ddb6a', 900, 'center');
      text('You outran the farmer, the knives and the oven.', 640, 272, 26, COLORS.text, 700, 'center');
      text('Free at last — no turkey dinner tonight!', 640, 306, 22, COLORS.muted, 600, 'center');
    } else {
      text('CAUGHT!', 640, 220, 72, '#ff6b5e', 900, 'center');
      text('The farmer got you. Dinner is served…', 640, 272, 26, COLORS.text, 700, 'center');
      text('The oven was already hot. Gobble one last time.', 640, 306, 22, COLORS.muted, 600, 'center');
    }
    text(`SCORE  ${Math.floor(state.score)}`, 640, 380, 34, COLORS.text, 800, 'center');
    text(`DISTANCE  ${Math.floor(state.distance)}m / ${ESCAPE_DISTANCE}m      BEST  ${Math.floor(best)}`, 640, 424, 20, COLORS.muted, 700, 'center');
    text('PRESS SPACE OR CLICK TO RUN AGAIN', 640, 500, 26, '#7ddb6a', 900, 'center');
    text('R — restart      M — mute', 640, 540, 18, COLORS.muted, 600, 'center');
  }

  function drawPaused() {
    overlay(0.55);
    text('PAUSED', 640, 330, 64, COLORS.text, 900, 'center');
    text('P or click to keep running', 640, 380, 22, COLORS.muted, 600, 'center');
  }

  function draw(state, screen, best, muted) {
    drawSky(state);
    drawHills(state);
    drawProps(state);
    drawGround(state);
    for (const ob of state.obstacles) drawObstacle(ob, state);
    for (const p of state.pickups) drawPickup(p, state);
    drawParticles(state);
    drawFarmer(state);
    drawTurkey(state);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(state, best, muted);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_OVER) drawEnd(state, best, false);
    else if (screen === SCREEN_WIN) drawEnd(state, best, true);
    else if (screen === SCREEN_PAUSED) drawPaused();
  }

  return { draw };
}
