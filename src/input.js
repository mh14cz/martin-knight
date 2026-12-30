// Remembers which keys are held down right now.

const held = new Set();
let jumpWasHeld = false;
let swordWasHeld = false;
let waveWasHeld = false;
let respawnWasHeld = false;
let dashWasHeld = false;
let betterSwordWasHeld = false;
let lightningKeyWasHeld = false;
let ballKeyWasHeld = false;
let mouseDown = false;
let rightMouseDown = false;
let rightMouseWasDown = false;

window.addEventListener("keydown", (event) => {
  held.add(event.code);

  // Space would scroll the page. Keep it for jumping instead.
  if (event.code === "Space" || event.code === "ArrowLeft" || event.code === "ArrowRight" || event.code === "ArrowDown") {
    event.preventDefault();
  }
});

window.addEventListener("keyup", (event) => {
  held.delete(event.code);
});

window.addEventListener("mousedown", (event) => {
  if (event.button === 0) {
    mouseDown = true;
  }
  if (event.button === 2) {
    rightMouseDown = true;
  }
});

window.addEventListener("mouseup", (event) => {
  if (event.button === 0) {
    mouseDown = false;
  }
  if (event.button === 2) {
    rightMouseDown = false;
  }
});

// A right click would open a menu on top of the game. Keep it for lightning.
window.addEventListener("contextmenu", (event) => {
  event.preventDefault();
});

// Switching windows can skip the key-up. Forget every held key and mouse button.
function releaseControls() {
  held.clear();
  mouseDown = false;
  rightMouseDown = false;
  jumpWasHeld = false;
  swordWasHeld = false;
  waveWasHeld = false;
  respawnWasHeld = false;
  dashWasHeld = false;
  betterSwordWasHeld = false;
  lightningKeyWasHeld = false;
  ballKeyWasHeld = false;
  rightMouseWasDown = false;
}

window.addEventListener("blur", releaseControls);

export function isLeftHeld() {
  return held.has("ArrowLeft") || held.has("KeyA");
}

export function isRightHeld() {
  return held.has("ArrowRight") || held.has("KeyD");
}

export function isJumpHeld() {
  return held.has("Space") || held.has("KeyW");
}

export function isDownHeld() {
  return held.has("KeyS") || held.has("ArrowDown");
}

export function isUpHeld() {
  return held.has("KeyW");
}

// True only on the frame the jump key goes down, so holding it does not bounce.
export function jumpJustPressed() {
  const heldNow = isJumpHeld();
  const pressed = heldNow && !jumpWasHeld;
  jumpWasHeld = heldNow;
  return pressed;
}

export function swordJustPressed() {
  const heldNow = isSwordHeld();
  const pressed = heldNow && !swordWasHeld;
  swordWasHeld = heldNow;
  return pressed;
}

// True the whole time X or Z is held down.
export function isSwordHeld() {
  return held.has("KeyX") || held.has("KeyZ");
}

export function waveJustPressed() {
  const heldNow = held.has("KeyE");
  const pressed = heldNow && !waveWasHeld;
  waveWasHeld = heldNow;
  return pressed;
}

export function dashJustPressed() {
  const heldNow = held.has("KeyF");
  const pressed = heldNow && !dashWasHeld;
  dashWasHeld = heldNow;
  return pressed;
}

export function respawnJustPressed() {
  const heldNow = held.has("KeyQ");
  const pressed = heldNow && !respawnWasHeld;
  respawnWasHeld = heldNow;
  return pressed;
}

// True only on the frame the 1 key goes down.
export function betterSwordJustPressed() {
  const heldNow = held.has("Digit1") || held.has("Numpad1");
  const pressed = heldNow && !betterSwordWasHeld;
  betterSwordWasHeld = heldNow;
  return pressed;
}

// True only on the frame the 2 key goes down.
export function lightningKeyJustPressed() {
  const heldNow = held.has("Digit2") || held.has("Numpad2");
  const pressed = heldNow && !lightningKeyWasHeld;
  lightningKeyWasHeld = heldNow;
  return pressed;
}

// True only on the frame the 3 key goes down.
export function ballKeyJustPressed() {
  const heldNow = held.has("Digit3") || held.has("Numpad3");
  const pressed = heldNow && !ballKeyWasHeld;
  ballKeyWasHeld = heldNow;
  return pressed;
}

// True only on the frame the right mouse button goes down.
export function lightningJustPressed() {
  const pressed = rightMouseDown && !rightMouseWasDown;
  rightMouseWasDown = rightMouseDown;
  return pressed;
}

// True the whole time the left mouse button is held down.
export function isLeftMouseHeld() {
  return mouseDown;
}

// A click is a short press. A longer hold is for healing, not the ball.
export const BALL_CLICK = 0.3;

export function isQuickClick(heldSeconds) {
  return heldSeconds > 0 && heldSeconds < BALL_CLICK;
}
