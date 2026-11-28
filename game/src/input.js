// Keyboard, mouse and touch input, read once a frame. Actions are edge-triggered
// (a press counts once, even if the key is held), movement is level-triggered.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_RESTART = 8;

const JUMP_KEYS = new Set(['Space', 'ArrowUp', 'KeyW']);
const SLIDE_KEYS = new Set(['ArrowDown', 'KeyS']);
const SPRINT_KEYS = new Set(['ShiftLeft', 'ShiftRight']);

export function createInput(canvas) {
  let jumpHeld = false;
  let jumpQueued = false;
  let slideHeld = false;
  let sprintHeld = false;
  let actions = 0;
  let pointerX = 0;
  let pointerY = 0;
  let pointerPressed = false;

  function pressJump() {
    jumpHeld = true;
    jumpQueued = true;
  }

  function onKeyDown(event) {
    if (event.repeat) return;
    if (JUMP_KEYS.has(event.code)) {
      pressJump();
      event.preventDefault();
    } else if (SLIDE_KEYS.has(event.code)) {
      slideHeld = true;
      event.preventDefault();
    } else if (SPRINT_KEYS.has(event.code)) {
      sprintHeld = true;
    } else if (event.code === 'Enter' || event.code === 'KeyR') {
      actions |= ACTION_CONFIRM | ACTION_RESTART;
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyM') {
      actions |= ACTION_MUTE;
    }
  }

  function onKeyUp(event) {
    if (JUMP_KEYS.has(event.code)) jumpHeld = false;
    else if (SLIDE_KEYS.has(event.code)) slideHeld = false;
    else if (SPRINT_KEYS.has(event.code)) sprintHeld = false;
  }

  function onPointerDown(event) {
    const rect = canvas.getBoundingClientRect();
    pointerX = ((event.clientX - rect.left) / rect.width) * 1280;
    pointerY = ((event.clientY - rect.top) / rect.height) * 720;
    pointerPressed = true;
    pressJump();
    event.preventDefault();
  }

  function onPointerUp() {
    jumpHeld = false;
    pointerPressed = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    /** True while the jump control is held (for variable jump height). */
    get jumpHeld() {
      return jumpHeld;
    },
    get slideHeld() {
      return slideHeld;
    },
    get sprintHeld() {
      return sprintHeld;
    },
    /** True once for each press since the last read. */
    takeJumpPressed() {
      const pressed = jumpQueued;
      jumpQueued = false;
      return pressed;
    },
    /** Edge-triggered actions since the last read. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Where the last pointer press landed, in logical 1280x720 coordinates. */
    takePointer() {
      if (!pointerPressed) return null;
      pointerPressed = false;
      return { x: pointerX, y: pointerY };
    },
  };
}
