import { frogCageClosed, tilesTouching } from "./level.js?v=262";

const BUG_WIDTH = 22;
const BUG_HEIGHT = 16;
const BUG_SPEED = 90;
const BOUNCE_SPEED = 280;
const BOUNCE_TIME = 0.2;

export function createBug(startX, feetY) {
  return {
    x: startX,
    y: feetY - BUG_HEIGHT,
    homeX: startX,
    homeY: feetY - BUG_HEIGHT,
    vx: BUG_SPEED,
    facing: 1,
    bounceTimer: 0,
    health: 4,
    maxHealth: 4,
    // 1 walks right. -1 walks left. Respawn uses the same direction.
    homeFacing: 1,
  };
}

export function respawnEnemy(enemy) {
  enemy.x = enemy.homeX;
  enemy.y = enemy.homeY;
  enemy.health = enemy.maxHealth;
  const face = enemy.homeFacing || 1;
  enemy.vx = enemy.kind === "flyer" || enemy.kind === "hopper" || enemy.kind === "boss" ? 0 : face * BUG_SPEED;
  enemy.facing = face;
  enemy.bounceTimer = 0;
  enemy.hitTimer = 0;
  enemy.returning = false;
  if (enemy.kind === "boss") {
    enemy.standing = false;
    enemy.rise = 0;
    enemy.pacing = false;
    enemy.walkTime = 0;
    enemy.shuffleTimer = 0;
    enemy.swingTimer = 0;
    enemy.swingCooldown = 0;
    enemy.swingHasHit = false;
    enemy.swingUp = false;
    enemy.chargeTimer = 0;
    enemy.shotCooldown = 0;
    enemy.shots = [];
    enemy.throwTimer = 0;
    enemy.healing = false;
    enemy.healHold = 0;
    enemy.healCount = 0;
    enemy.angry = false;
    // Q puts the first six-pip bar back.
    enemy.secondBar = false;
    enemy.maxHealth = 6;
    enemy.health = 6;
    enemy.vx = 0;
    enemy.x = enemy.seatX;
    enemy.y = enemy.seatY - enemy.height;
  }
  if (enemy.kind === "hopper") {
    enemy.vy = 0;
    enemy.onGround = true;
    enemy.wait = 0.35;
  }
}

export function bounceBug(bug, direction) {
  // Push him away, but keep the direction he was already walking.
  bug.vx = direction * BOUNCE_SPEED;
  bug.bounceTimer = BOUNCE_TIME;
}

export function updateBug(bug, level, canvasWidth, deltaTime) {
  if (bug.bounceTimer > 0) {
    bug.bounceTimer -= deltaTime;
    if (bug.bounceTimer <= 0) {
      bug.vx = bug.facing * BUG_SPEED;
    }
  }

  bug.x += bug.vx * deltaTime;

  // The left edge of the screen sends the bug back toward the stone.
  if (bug.x <= 0) {
    bug.x = 0;
    if (bug.bounceTimer > 0) {
      bug.vx = 0;
    } else {
      turn(bug, 1);
    }
  }

  // The right edge of the screen sends the bug back toward the stone.
  if (bug.x + BUG_WIDTH >= canvasWidth) {
    bug.x = canvasWidth - BUG_WIDTH;
    if (bug.bounceTimer > 0) {
      bug.vx = 0;
    } else {
      turn(bug, -1);
    }
  }

  // The body box stays above the floor, so only a wall can turn the bug.
  const body = {
    x: bug.x,
    y: bug.y + 2,
    width: BUG_WIDTH,
    height: BUG_HEIGHT - 6,
  };

  for (const tile of tilesTouching(level, body)) {
    if (!overlaps(body, tile)) {
      continue;
    }
    if (bug.vx > 0) {
      bug.x = tile.x - BUG_WIDTH;
      stopOrTurn(bug, -1);
    } else if (bug.vx < 0) {
      bug.x = tile.x + tile.width;
      stopOrTurn(bug, 1);
    }
    body.x = bug.x;
  }

  // A bug on a pillar turns around at the edge, so he does not walk off into the air.
  if (!bugOnGround(bug, level)) {
    bug.x -= (bug.vx || bug.facing) * deltaTime;
    turn(bug, -(bug.facing || 1));
  }
}

function bugOnGround(bug, level) {
  const feet = {
    x: bug.x + 2,
    y: bug.y + BUG_HEIGHT,
    width: BUG_WIDTH - 4,
    height: 2,
  };
  for (const tile of tilesTouching(level, feet)) {
    if (overlaps(feet, tile)) {
      return true;
    }
  }
  return false;
}

function stopOrTurn(bug, direction) {
  // A bounce only stops him at the stone. He turns when he walks into it.
  if (bug.bounceTimer > 0) {
    bug.vx = 0;
    return;
  }
  turn(bug, direction);
}

function turn(bug, direction) {
  bug.facing = direction;
  bug.vx = direction * BUG_SPEED;
}

export function bugTouches(bug, playerBox) {
  return overlaps(
    {
      x: bug.x,
      y: bug.y,
      width: bug.width || BUG_WIDTH,
      height: bug.height || BUG_HEIGHT,
    },
    playerBox
  );
}

function overlaps(a, b) {
  return a.x < b.x + b.width
    && a.x + a.width > b.x
    && a.y < b.y + b.height
    && a.y + a.height > b.y;
}

const HOVER_BOB = 8;
const POP_HEIGHT = 40;
const POP_TIME = 0.2;
const RETURN_SPEED = 70;
// After the frog-room cage drops, flyers chase the knight.
const CHASE_SPEED = 60;

function flyerBox(flyer) {
  return {
    x: flyer.x,
    y: flyer.y,
    width: BUG_WIDTH,
    height: BUG_HEIGHT,
  };
}

// Push the flyer out of stone along one axis, the same way the knight stops at walls.
function pushFlyerOut(flyer, level, axis, previous) {
  const box = flyerBox(flyer);
  for (const tile of tilesTouching(level, box)) {
    if (!overlaps(box, tile)) {
      continue;
    }
    if (axis === "x") {
      if (flyer.x >= previous) {
        flyer.x = tile.x - BUG_WIDTH;
      } else {
        flyer.x = tile.x + tile.width;
      }
    } else if (flyer.y >= previous) {
      flyer.y = tile.y - BUG_HEIGHT;
    } else {
      flyer.y = tile.y + tile.height;
    }
    box.x = flyer.x;
    box.y = flyer.y;
  }
}

// Move first, then stop at any solid surface.
function placeFlyer(flyer, level, nextX, nextY) {
  const prevX = flyer.x;
  const prevY = flyer.y;
  flyer.x = nextX;
  pushFlyerOut(flyer, level, "x", prevX);
  flyer.y = nextY;
  pushFlyerOut(flyer, level, "y", prevY);
}

// If the flyer bumps the cage, drop him just under the stone and send him home.
function hitsCage(flyer, level) {
  const box = {
    x: flyer.x,
    y: flyer.y,
    width: BUG_WIDTH,
    height: BUG_HEIGHT,
  };
  const tiles = tilesTouching(level, box);
  if (tiles.length === 0) {
    return false;
  }
  let underside = flyer.y;
  for (const tile of tiles) {
    if (tile.y + tile.height > underside) {
      underside = tile.y + tile.height;
    }
  }
  flyer.y = underside;
  flyer.hitTimer = 0;
  flyer.returning = true;
  return true;
}

export function createFlyer(x, y) {
  return {
    kind: "flyer",
    x,
    y,
    homeX: x,
    homeY: y,
    time: 0,
    facing: 1,
    vx: 0,
    bounceTimer: 0,
    hitTimer: 0,
    returning: false,
    health: 3,
    maxHealth: 3,
  };
}

export function hitFlyer(flyer) {
  if (flyer.hitTimer > 0) {
    return;
  }
  flyer.hitTimer = POP_TIME;
  flyer.returning = false;
}

export function updateFlyer(flyer, level, deltaTime, playerX, playerY) {
  flyer.time += deltaTime;
  const chasing = frogCageClosed(level) && playerX !== undefined;
  const hoverY = flyer.homeY + Math.sin(flyer.time * 2) * HOVER_BOB;

  if (flyer.hitTimer > 0) {
    flyer.hitTimer -= deltaTime;
    // Pop upward and hang there for a moment.
    const gone = POP_TIME - Math.max(flyer.hitTimer, 0);
    const rise = Math.min(gone / 0.08, 1);
    flyer.y = flyer.homeY - POP_HEIGHT * rise;
    // The cage is solid. A hit sends him back down to his hover path.
    if (hitsCage(flyer, level)) {
      return;
    }
    if (flyer.hitTimer <= 0) {
      flyer.returning = true;
    }
    return;
  }

  if (flyer.returning) {
    // Float back down to the hover spot instead of jumping there.
    const dy = hoverY - flyer.y;
    const step = RETURN_SPEED * deltaTime;
    const nextY = Math.abs(dy) <= step ? hoverY : flyer.y + Math.sign(dy) * step;
    placeFlyer(flyer, level, chasing ? flyer.x : flyer.homeX, nextY);
    if (Math.abs(hoverY - flyer.y) <= 0.5) {
      flyer.returning = false;
    }
    return;
  }

  if (chasing) {
    // Fly toward the knight while the cage is shut.
    const dx = playerX - flyer.x;
    const dy = playerY - flyer.y;
    const dist = Math.hypot(dx, dy) || 1;
    const nextX = flyer.x + (dx / dist) * CHASE_SPEED * deltaTime;
    const nextY = flyer.y + (dy / dist) * CHASE_SPEED * deltaTime;
    placeFlyer(flyer, level, nextX, nextY);
    if (dx < 0) {
      flyer.facing = -1;
    } else if (dx > 0) {
      flyer.facing = 1;
    }
    if (flyer.x < 0) {
      flyer.x = 0;
    }
    if (flyer.y < 0) {
      flyer.y = 0;
    }
    return;
  }

  placeFlyer(flyer, level, flyer.homeX, hoverY);
}

export function drawFlyer(ctx, flyer) {
  ctx.save();
  ctx.translate(flyer.x + BUG_WIDTH / 2, flyer.y + BUG_HEIGHT / 2);

  const flap = Math.sin(flyer.time * 10) * 4;
  ctx.fillStyle = "#9a8ad4";
  ctx.beginPath();
  ctx.ellipse(-9, flap, 8, 3, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(9, -flap, 8, 3, 0.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#d7ccf5";
  ctx.beginPath();
  ctx.ellipse(0, 0, 6, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#1a100c";
  ctx.fillRect(-3, -2, 2, 2);
  ctx.fillRect(2, -2, 2, 2);

  ctx.restore();
}

export function drawEnemyHealth(ctx, enemy) {
  if (enemy.health <= 0) {
    return;
  }

  const pip = 6;
  const gap = 2;
  const total = enemy.maxHealth * pip + (enemy.maxHealth - 1) * gap;
  const bodyWidth = enemy.width || BUG_WIDTH;
  let x = enemy.x + bodyWidth / 2 - total / 2;
  const y = enemy.y - 8;

  for (let i = 0; i < enemy.maxHealth; i += 1) {
    ctx.fillStyle = i < enemy.health ? "#e6edf3" : "#484f58";
    ctx.fillRect(x, y, pip, 4);
    x += pip + gap;
  }
}

export function drawBug(ctx, bug) {
  ctx.save();
  ctx.translate(bug.x + BUG_WIDTH / 2, bug.y + BUG_HEIGHT / 2);
  ctx.scale(bug.facing, 1);

  ctx.fillStyle = "#d06a32";
  ctx.beginPath();
  ctx.ellipse(0, 1, 10, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#e6a06a";
  ctx.fillRect(-4, 1, 8, 3);

  // A little antenna on the front.
  ctx.strokeStyle = "#d06a32";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(5, -2);
  ctx.lineTo(10, -8);
  ctx.stroke();

  ctx.fillStyle = "#1a100c";
  ctx.fillRect(4, -2, 3, 3);

  ctx.restore();
}

const bits = [];
const MAX_BITS = 25;

export function explodeAt(x, y) {
  const count = 6;
  for (let i = 0; i < count; i += 1) {
    if (bits.length >= MAX_BITS) {
      return;
    }
    const angle = (Math.PI * 2 * i) / count;
    bits.push({
      x,
      y,
      vx: Math.cos(angle) * 90,
      vy: Math.sin(angle) * 90,
      life: 0.3,
    });
  }
}

// A small gray puff when the chandelier hits the floor.
export function dustAt(x, y) {
  const count = 8;
  for (let i = 0; i < count; i += 1) {
    if (bits.length >= MAX_BITS) {
      return;
    }
    const side = i < 4 ? -1 : 1;
    bits.push({
      x: x + side * (10 + (i % 4) * 8),
      y,
      vx: side * (50 + (i % 4) * 18),
      vy: -40 - (i % 3) * 18,
      life: 0.35,
      dust: true,
    });
  }
}

export function updateExplosions(deltaTime) {
  for (let i = bits.length - 1; i >= 0; i -= 1) {
    const bit = bits[i];
    bit.life -= deltaTime;
    if (bit.life <= 0) {
      bits.splice(i, 1);
      continue;
    }
    bit.x += bit.vx * deltaTime;
    bit.y += bit.vy * deltaTime;
    // Dust falls back down after the puff.
    if (bit.dust) {
      bit.vy += 220 * deltaTime;
    }
  }
}

export function drawExplosions(ctx) {
  for (const bit of bits) {
    const size = bit.metal ? (bit.life > 0.15 ? 6 : 4) : (bit.life > 0.15 ? 4 : 2);
    // Metal sparks from a boss parry are bright white and gray.
    if (bit.dust) {
      ctx.fillStyle = bit.life > 0.18 ? "#8b949e" : "#484f58";
    } else {
      ctx.fillStyle = bit.metal ? (bit.life > 0.15 ? "#ffffff" : "#9aa0a6") : "#e6edf3";
    }
    ctx.fillRect(bit.x, bit.y, size, size);
  }
}

const parries = [];
const PARRY_TIME = 0.4;

// A metal clash where the knight's sword hits the boss.
export function parryAt(x, y) {
  parries.push({ x, y, life: PARRY_TIME });
  for (let i = 0; i < 8; i += 1) {
    if (bits.length >= MAX_BITS) {
      break;
    }
    const angle = (Math.PI * 2 * i) / 8;
    bits.push({
      x,
      y,
      vx: Math.cos(angle) * 180,
      vy: Math.sin(angle) * 180,
      life: 0.35,
      metal: true,
    });
  }
}

export function updateParries(deltaTime) {
  for (let i = parries.length - 1; i >= 0; i -= 1) {
    parries[i].life -= deltaTime;
    if (parries[i].life <= 0) {
      parries.splice(i, 1);
    }
  }
}

export function drawParries(ctx) {
  for (const parry of parries) {
    const reach = 14 + 16 * (parry.life / PARRY_TIME);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 4;
    ctx.beginPath();
    // Two crossed lines, like steel hitting steel.
    ctx.moveTo(parry.x - reach, parry.y - reach);
    ctx.lineTo(parry.x + reach, parry.y + reach);
    ctx.moveTo(parry.x + reach, parry.y - reach);
    ctx.lineTo(parry.x - reach, parry.y + reach);
    ctx.stroke();
    ctx.fillStyle = "#e6c35c";
    ctx.fillRect(parry.x - 4, parry.y - 4, 8, 8);
  }
}

const HOP_WIDTH = 22;
const HOP_HEIGHT = 16;
const HOP_GRAVITY = 1200;
const HOP_WAIT = 0.22;
// The two blocks are 75 pixels tall. The high jump clears them.
const HOP_VY = -700;
const HOP_VX = 250;
// Before the cage drops, this hop stays below the blocks.
const HOP_VY_LOW = -310;
const HOP_VX_LOW = 160;

export function createHopper(startX, feetY) {
  return {
    kind: "hopper",
    x: startX,
    y: feetY - HOP_HEIGHT,
    homeX: startX,
    homeY: feetY - HOP_HEIGHT,
    vx: 0,
    vy: 0,
    facing: 1,
    onGround: true,
    wait: 0.4,
    health: 2,
    maxHealth: 2,
    bounceTimer: 0,
    hitTimer: 0,
    returning: false,
  };
}

function startHop(hopper, level) {
  // The high jump starts only after the cage blocks the exit.
  const free = frogCageClosed(level);
  hopper.vx = hopper.facing * (free ? HOP_VX : HOP_VX_LOW);
  hopper.vy = free ? HOP_VY : HOP_VY_LOW;
  hopper.onGround = false;
}

function hopperBody(hopper) {
  return {
    x: hopper.x + 1,
    y: hopper.y,
    width: HOP_WIDTH - 2,
    height: HOP_HEIGHT,
  };
}

export function updateHopper(hopper, level, canvasWidth, deltaTime) {
  if (hopper.onGround) {
    hopper.vx = 0;
    hopper.vy = 0;
    hopper.wait -= deltaTime;
    if (hopper.wait <= 0) {
      startHop(hopper, level);
    }
    return;
  }

  hopper.vy += HOP_GRAVITY * deltaTime;

  hopper.x += hopper.vx * deltaTime;
  // The room edges and the cage turn the frog around.
  if (hopper.x < 0) {
    hopper.x = 0;
    hopper.facing = 1;
    hopper.vx = HOP_VX;
  }
  if (hopper.x + HOP_WIDTH > canvasWidth) {
    hopper.x = canvasWidth - HOP_WIDTH;
    hopper.facing = -1;
    hopper.vx = -HOP_VX;
  }

  let body = hopperBody(hopper);
  for (const tile of tilesTouching(level, body)) {
    if (!overlaps(body, tile)) {
      continue;
    }
    // A side hit means the jump was not high enough to clear the block.
    if (hopper.x + HOP_WIDTH / 2 < tile.x + tile.width / 2) {
      hopper.x = tile.x - HOP_WIDTH;
      hopper.facing = -1;
      hopper.vx = -HOP_VX;
    } else {
      hopper.x = tile.x + tile.width;
      hopper.facing = 1;
      hopper.vx = HOP_VX;
    }
    body = hopperBody(hopper);
  }

  const yBefore = hopper.y;
  hopper.y += hopper.vy * deltaTime;
  body = hopperBody(hopper);
  for (const tile of tilesTouching(level, body)) {
    if (!overlaps(body, tile)) {
      continue;
    }
    const wasAbove = yBefore + HOP_HEIGHT <= tile.y + 2;
    if (hopper.vy > 0 && wasAbove) {
      hopper.y = tile.y - HOP_HEIGHT;
      hopper.vy = 0;
      hopper.vx = 0;
      hopper.onGround = true;
      hopper.wait = HOP_WAIT;
      return;
    }
    const wasBelow = yBefore >= tile.y + tile.height - 2;
    if (hopper.vy < 0 && wasBelow) {
      hopper.y = tile.y + tile.height;
      hopper.vy = 0;
    }
  }
}

export function drawHopper(ctx, hopper) {
  ctx.save();
  ctx.translate(hopper.x + HOP_WIDTH / 2, hopper.y + HOP_HEIGHT / 2);
  ctx.scale(hopper.facing, 1);

  ctx.fillStyle = "#2f8f45";
  ctx.beginPath();
  ctx.ellipse(0, 1, 9, hopper.onGround ? 6 : 5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#8fd18a";
  ctx.fillRect(-4, 2, 8, 3);

  ctx.fillStyle = "#10210f";
  ctx.fillRect(3, -3, 3, 3);

  ctx.restore();
}

const BOSS_WIDTH = 60;
const BOSS_HEIGHT = 87;
const BOSS_SCALE = 1.5;

// Sir Ironcrest sits on the throne. He is bigger than the other enemies.
export function createBoss(startX, seatY) {
  return {
    kind: "boss",
    area: "hall",
    x: startX,
    y: seatY - BOSS_HEIGHT,
    homeX: startX,
    homeY: seatY - BOSS_HEIGHT,
    width: BOSS_WIDTH,
    height: BOSS_HEIGHT,
    facing: 1,
    vx: 0,
    bounceTimer: 0,
    health: 6,
    maxHealth: 6,
    // After the first bar is gone, a second bar of 12 appears.
    secondBar: false,
    hitTimer: 0,
    returning: false,
    standing: false,
    rise: 0,
    pacing: false,
    walkTime: 0,
    shuffleTimer: 0,
    swingTimer: 0,
    // How long the current swing lasts. The sword swing is slower than the spear jab.
    swingDuration: 0,
    swingCooldown: 0,
    swingHasHit: false,
    swingUp: false,
    chargeTimer: 0,
    shotCooldown: 0,
    shots: [],
    throwTimer: 0,
    // True while he stands still and puts health back.
    healing: false,
    healHold: 0,
    // How many times he has healed in this fight.
    healCount: 0,
    // True after the knight sits on his throne.
    angry: false,
    seatX: startX,
    seatY: seatY,
  };
}

const STAND_TIME = 0.45;
const PACE_SPEED = 70;
const PACE_LEFT = 132;
const PACE_RIGHT = 300;
// Far enough right that he can stand under the chandelier.
const PACE_UNDER = 400;
// The hall chandelier bar. The knight can stand on it.
const CHANDELIER_X = 342;
const CHANDELIER_Y = 200;
const CHANDELIER_W = 116;
const CLOSE_GAP = 80;
const PLAYER_WIDTH = 22;
const SWING_TIME = 0.28;
// The close sword swing takes longer, so the blade moves more slowly.
const SWORD_SWING_TIME = 0.5;
const SWING_COOLDOWN = 0.75;
const FAR_GAP = 150;
const CHARGE_TIME = 0.55;
const SHOT_SPEED = 300;
const SHOT_COOLDOWN = 1.1;
const THROW_TIME = 0.2;
// The lower his health, the more times he can heal back to full.
const HEAL_AT = 3;
const HEAL_FLASH = 0.4;

// When the first bar hits zero, give him the original twelve health.
export function trySecondBossBar(boss) {
  if (boss.secondBar || boss.health > 0) {
    return false;
  }
  boss.secondBar = true;
  boss.maxHealth = 12;
  boss.health = 12;
  boss.healCount = 0;
  boss.healing = false;
  boss.shots = [];
  return true;
}

// After the knight walks past the first third, the boss rises out of the chair.
export function updateBoss(boss, playerX, playerY, level, roomWidth, deltaTime) {
  if (boss.health <= 0) {
    boss.shots = [];
    boss.chargeTimer = 0;
    boss.healing = false;
    return;
  }
  // Always look toward the knight, even while sitting.
  facePlayer(boss, playerX);
  // The knight enters from the right door, so the first third is the right side.
  if (!boss.standing && (boss.angry || playerX < roomWidth * 2 / 3)) {
    boss.standing = true;
    boss.rise = 0;
  }
  if (!boss.standing) {
    return;
  }
  if (boss.rise < STAND_TIME) {
    boss.rise = Math.min(STAND_TIME, boss.rise + deltaTime);
    const t = boss.rise / STAND_TIME;
    const ease = t * t * (3 - 2 * t);
    const feet = boss.seatY + (400 - boss.seatY) * ease;
    boss.x = boss.seatX + (132 - boss.seatX) * ease;
    boss.y = feet - boss.height;
    facePlayer(boss, playerX);
    return;
  }

  // Once he is up, he shuffles in short random steps.
  if (!boss.pacing) {
    boss.pacing = true;
    pickShuffle(boss, playerX, playerY);
  }
  // The falling chandelier pins him. He tries to shuffle away, but he stays put.
  if (boss.secondBar && level.chandelierFalling && bossUnderChandelier(boss)) {
    boss.vx = awayFromPlayer(boss, playerX);
    boss.walkTime += deltaTime;
    boss.y = 400 - boss.height;
    facePlayer(boss, playerX);
    return;
  }
  // The plus stays up for a moment after the health jumps back to full.
  if (boss.healing) {
    boss.vx = 0;
    boss.healHold -= deltaTime;
    if (boss.healHold <= 0) {
      boss.healing = false;
    }
    facePlayer(boss, playerX);
    updateBossShot(boss, playerX, playerY, level, roomWidth, deltaTime);
    return;
  }
  if (boss.healCount < healLimit(boss)
    && boss.swingTimer <= 0 && boss.chargeTimer <= 0) {
    // One heal puts every health pip back.
    boss.health = boss.maxHealth;
    boss.healing = true;
    boss.healHold = HEAL_FLASH;
    boss.healCount += 1;
    boss.vx = 0;
    facePlayer(boss, playerX);
    return;
  }
  // Shuffle under the chandelier only when the knight is lined up with it and high enough.
  const onChandelier = boss.secondBar && playerHighAtChandelier(playerX, playerY);
  const close = !onChandelier && playerIsClose(boss, playerX);
  const far = !onChandelier && playerIsFar(boss, playerX);
  // Angry, he moves and attacks faster.
  const paceSpeed = boss.angry ? 110 : PACE_SPEED;
  const swingWait = boss.angry ? 0.4 : SWING_COOLDOWN;
  const shotWait = boss.angry ? 0.7 : SHOT_COOLDOWN;
  const chargeWait = boss.angry ? 0.35 : CHARGE_TIME;
  if (boss.swingCooldown > 0) {
    boss.swingCooldown -= deltaTime;
  }
  if (boss.shotCooldown > 0) {
    boss.shotCooldown -= deltaTime;
  }
  if (boss.throwTimer > 0) {
    boss.throwTimer -= deltaTime;
  }
  // Far away, he stands still and charges a long shot.
  if (boss.chargeTimer > 0) {
    boss.vx = 0;
    if (close) {
      boss.chargeTimer = 0;
    } else {
      boss.chargeTimer -= deltaTime;
      if (boss.chargeTimer <= 0) {
        boss.chargeTimer = 0;
        fireBossShot(boss, playerX, playerY);
        boss.throwTimer = THROW_TIME;
        boss.shotCooldown = shotWait;
      }
    }
  } else if (far && boss.swingTimer <= 0 && boss.shotCooldown <= 0 && boss.shots.length === 0) {
    boss.chargeTimer = chargeWait;
    boss.vx = 0;
  }
  // Close to the knight, he swings. He stands still for that short swing.
  if (boss.swingTimer > 0) {
    boss.swingTimer -= deltaTime;
    boss.vx = 0;
    if (boss.swingTimer <= 0) {
      boss.swingTimer = 0;
      boss.swingCooldown = swingWait;
    }
  } else if ((close || playerIsAbove(boss, playerX, playerY)) && boss.swingCooldown <= 0 && !far) {
    boss.swingHasHit = false;
    // Jab up only when the knight is directly above and the sword cannot reach him.
    boss.swingUp = playerIsAbove(boss, playerX, playerY) && !swordCanHit(boss, playerX, playerY);
    // The sword swing is slower. The upward spear jab keeps its quicker time.
    boss.swingDuration = boss.swingUp ? SWING_TIME : SWORD_SWING_TIME;
    boss.swingTimer = boss.swingDuration;
    boss.vx = 0;
  } else if (close && Math.sign(boss.vx) !== Math.sign(awayFromPlayer(boss, playerX))) {
    // As soon as the knight is close, start a step away from him.
    pickShuffle(boss, playerX, playerY);
  }
  boss.shuffleTimer -= deltaTime;
  if (boss.vx !== 0) {
    boss.walkTime += deltaTime;
  }
  // Angry steps use the faster pace. The shuffle still stores the normal sign.
  const stepSpeed = boss.vx === 0 ? 0 : Math.sign(boss.vx) * paceSpeed;
  boss.x += stepSpeed * deltaTime;
  boss.y = 400 - boss.height;
  let hitEdge = false;
  const rightEdge = onChandelier ? PACE_UNDER : PACE_RIGHT;
  if (boss.x > rightEdge) {
    boss.x = rightEdge;
    hitEdge = true;
  } else if (boss.x < PACE_LEFT) {
    boss.x = PACE_LEFT;
    hitEdge = true;
  }
  if (hitEdge && close) {
    // He cannot shuffle through the edge, so he stops there.
    boss.vx = 0;
    boss.shuffleTimer = 0.16;
  } else if (hitEdge) {
    // At the edge, step back toward the middle so he does not stick there.
    boss.vx = boss.x <= PACE_LEFT ? PACE_SPEED : -PACE_SPEED;
    boss.shuffleTimer = 0.22 + Math.random() * 0.4;
  } else if (boss.swingTimer <= 0 && boss.chargeTimer <= 0 && boss.shuffleTimer <= 0) {
    pickShuffle(boss, playerX, playerY);
  }
  if (boss.chargeTimer > 0) {
    boss.vx = 0;
  }
  facePlayer(boss, playerX);
  updateBossShot(boss, playerX, playerY, level, roomWidth, deltaTime);
}

// First bar: 3 health allows 1 heal, 2 allows 2, and 1 allows 3.
// Second bar uses the original twelve-health heal points.
// The red angry boss gets one extra heal at each step.
function healLimit(boss) {
  const extra = boss.angry ? 1 : 0;
  const health = boss.health;
  if (boss.maxHealth >= 12) {
    if (health <= 2) {
      return 3 + extra;
    }
    if (health <= 4) {
      return 2 + extra;
    }
    if (health <= 6) {
      return 1 + extra;
    }
    return 0;
  }
  if (health <= 1) {
    return 3 + extra;
  }
  if (health <= 2) {
    return 2 + extra;
  }
  if (health <= HEAL_AT) {
    return 1 + extra;
  }
  return 0;
}

function playerIsFar(boss, playerX) {
  const bossRight = boss.x + boss.width;
  const playerRight = playerX + PLAYER_WIDTH;
  let gap = 0;
  if (playerX >= bossRight) {
    gap = playerX - bossRight;
  } else if (playerRight <= boss.x) {
    gap = boss.x - playerRight;
  }
  return gap > FAR_GAP;
}

function makeBossShot(boss, playerX, playerY, angleOffset) {
  const dir = boss.facing >= 0 ? 1 : -1;
  const startX = dir > 0 ? boss.x + boss.width : boss.x - 18;
  // Start low, then aim at the middle of the knight.
  const startY = 372;
  const targetX = playerX + PLAYER_WIDTH / 2;
  const targetY = playerY + 18;
  const dx = targetX - startX;
  const dy = targetY - startY;
  const dist = Math.hypot(dx, dy) || 1;
  const angle = Math.atan2(dy, dx) + angleOffset;
  return {
    x: startX,
    y: startY,
    vx: Math.cos(angle) * SHOT_SPEED,
    vy: Math.sin(angle) * SHOT_SPEED,
    width: 34,
    height: 8,
    angle,
  };
}

function fireBossShot(boss, playerX, playerY) {
  // Angry, he throws a fan of three spears. Otherwise he throws one.
  const offsets = boss.angry ? [-0.32, 0, 0.32] : [0];
  boss.shots = offsets.map((offset) => makeBossShot(boss, playerX, playerY, offset));
}

function updateBossShot(boss, playerX, playerY, level, roomWidth, deltaTime) {
  if (boss.shots.length === 0) {
    return;
  }
  const kept = [];
  for (const shot of boss.shots) {
    // Bend a little toward the knight, so the path curves instead of staying straight.
    const targetX = playerX + PLAYER_WIDTH / 2;
    const targetY = playerY + 18;
    const dx = targetX - (shot.x + shot.width / 2);
    const dy = targetY - (shot.y + shot.height / 2);
    const dist = Math.hypot(dx, dy) || 1;
    const wantVx = (dx / dist) * SHOT_SPEED;
    const wantVy = (dy / dist) * SHOT_SPEED;
    const turn = Math.min(1, 1.6 * deltaTime);
    shot.vx += (wantVx - shot.vx) * turn;
    shot.vy += (wantVy - shot.vy) * turn;
    const speed = Math.hypot(shot.vx, shot.vy) || 1;
    shot.vx = (shot.vx / speed) * SHOT_SPEED;
    shot.vy = (shot.vy / speed) * SHOT_SPEED;
    shot.angle = Math.atan2(shot.vy, shot.vx);
    shot.x += shot.vx * deltaTime;
    shot.y += shot.vy * deltaTime;
    // A wall, the floor, the door, or the throne breaks the shot.
    if (level && shotHitsSurface(level, shot)) {
      explodeAt(shot.x + shot.width / 2, shot.y + shot.height / 2);
      continue;
    }
    const gone = shot.x + shot.width < 0
      || shot.x > roomWidth
      || shot.y + shot.height < 0
      || shot.y > 450;
    if (!gone) {
      kept.push(shot);
    }
  }
  boss.shots = kept;
}

function shotHitsSurface(level, shot) {
  const box = {
    x: shot.x,
    y: shot.y,
    width: shot.width,
    height: shot.height,
  };
  for (const tile of tilesTouching(level, box)) {
    if (overlaps(box, tile)) {
      return true;
    }
  }
  return false;
}

// The long shot hurts the knight once, then disappears.
export function bossShotHits(boss, playerBox) {
  let hitAny = false;
  const kept = [];
  for (const shot of boss.shots) {
    const hit = shot.x < playerBox.x + playerBox.width
      && shot.x + shot.width > playerBox.x
      && shot.y < playerBox.y + playerBox.height
      && shot.y + shot.height > playerBox.y;
    if (hit) {
      hitAny = true;
    } else {
      kept.push(shot);
    }
  }
  boss.shots = kept;
  return hitAny;
}

function drawSpear(ctx, angry) {
  // Brown shaft, gold collar, and a white point. Angry, the spear turns reddish.
  ctx.fillStyle = angry ? "#7a3030" : "#8a5a2b";
  ctx.fillRect(-16, -2, 22, 4);
  ctx.fillStyle = angry ? "#c45a4a" : "#e6c35c";
  ctx.fillRect(4, -3, 4, 6);
  ctx.fillStyle = angry ? "#e07070" : "#e6edf3";
  ctx.beginPath();
  ctx.moveTo(8, -4);
  ctx.lineTo(18, 0);
  ctx.lineTo(8, 4);
  ctx.closePath();
  ctx.fill();
}

export function drawBossShot(ctx, boss) {
  for (const shot of boss.shots) {
    ctx.save();
    ctx.translate(shot.x + shot.width / 2, shot.y + shot.height / 2);
    ctx.rotate(shot.angle || 0);
    drawSpear(ctx, boss.angry);
    ctx.restore();
  }
}

// The swing box, only while the blade can hurt the knight.
function bossSwingBox(boss) {
  if (boss.swingTimer <= 0 || boss.swingHasHit) {
    return null;
  }
  const swung = swingProgress(boss);
  if (swung < 0.28 || swung > 0.82) {
    return null;
  }
  if (boss.swingUp) {
    return {
      x: boss.x - 16,
      y: boss.y - 126,
      width: boss.width + 32,
      height: 146,
    };
  }
  return swordBox(boss);
}

// True when a player attack meets the boss attack on the frame it would hit.
export function bossAttackClash(boss, playerBox, attackBoxes) {
  const swingBox = bossSwingBox(boss);
  const swingWouldHit = swingBox
    && boxesOverlap(swingBox, playerBox)
    && !(boss.swingUp && boss.secondBar && playerOnChandelier(playerBox.x, playerBox.y));
  let swing = false;
  let shot = false;
  for (const attack of attackBoxes) {
    if (!attack) {
      continue;
    }
    if (swingWouldHit && boxesOverlap(attack, swingBox)) {
      swing = true;
    }
    for (const spear of boss.shots) {
      if (boxesOverlap(spear, playerBox) && boxesOverlap(attack, spear)) {
        shot = true;
      }
    }
  }
  if (!swing && !shot) {
    return null;
  }
  return { swing, shot };
}

export function cancelBossSwing(boss) {
  boss.swingTimer = 0;
  boss.swingHasHit = true;
}

// The blade reaches in front of him during the middle of the swing.
export function bossSwingHits(boss, playerBox) {
  if (boss.swingTimer <= 0 || boss.swingHasHit) {
    return false;
  }
  const swung = swingProgress(boss);
  if (swung < 0.28 || swung > 0.82) {
    return false;
  }
  // The upward jab cannot reach a knight standing on the chandelier.
  if (boss.swingUp && boss.secondBar && playerOnChandelier(playerBox.x, playerBox.y)) {
    return false;
  }
  const box = bossSwingBox(boss);
  if (!box) {
    return false;
  }
  const hit = boxesOverlap(box, playerBox);
  if (hit) {
    boss.swingHasHit = true;
  }
  return hit;
}

// 0 at the start of the swing, 1 when the swing is finished.
function swingProgress(boss) {
  const duration = boss.swingDuration || SWING_TIME;
  if (boss.swingTimer <= 0 || duration <= 0) {
    return 0;
  }
  return 1 - boss.swingTimer / duration;
}

// The forward sword swing. Same box the hit check uses.
function swordBox(boss) {
  return {
    x: boss.facing > 0 ? boss.x + boss.width - 10 : boss.x - 74 + 10,
    y: boss.y + 14,
    width: 74,
    height: 52,
  };
}

function boxesOverlap(a, b) {
  return a.x < b.x + b.width
    && a.x + a.width > b.x
    && a.y < b.y + b.height
    && a.y + a.height > b.y;
}

// True when the side sword swing would touch the knight.
function swordCanHit(boss, playerX, playerY) {
  const playerBox = {
    x: playerX,
    y: playerY,
    width: PLAYER_WIDTH,
    height: 36,
  };
  return boxesOverlap(swordBox(boss), playerBox);
}

function playerIsAbove(boss, playerX, playerY) {
  // The knight's feet are up near the boss's head.
  const above = playerY + 36 < boss.y + 36;
  // Directly above means the knight's body overlaps the boss from left to right.
  const playerRight = playerX + PLAYER_WIDTH;
  const bossRight = boss.x + boss.width;
  const overlaps = playerX < bossRight && playerRight > boss.x;
  return above && overlaps;
}

function facePlayer(boss, playerX) {
  const playerCenter = playerX + PLAYER_WIDTH / 2;
  const bossCenter = boss.x + boss.width / 2;
  if (playerCenter < bossCenter) {
    boss.facing = -1;
  } else if (playerCenter > bossCenter) {
    boss.facing = 1;
  }
}

function playerIsClose(boss, playerX) {
  const bossRight = boss.x + boss.width;
  const playerRight = playerX + PLAYER_WIDTH;
  let gap = 0;
  if (playerX >= bossRight) {
    gap = playerX - bossRight;
  } else if (playerRight <= boss.x) {
    gap = boss.x - playerRight;
  }
  return gap < CLOSE_GAP;
}

function awayFromPlayer(boss, playerX) {
  const playerCenter = playerX + PLAYER_WIDTH / 2;
  const bossCenter = boss.x + boss.width / 2;
  return playerCenter < bossCenter ? PACE_SPEED : -PACE_SPEED;
}

// True when the knight's feet are on the chandelier bar.
function playerOnChandelier(playerX, playerY) {
  const feet = playerY + 36;
  return Math.abs(feet - CHANDELIER_Y) <= 4 && playerAtChandelierX(playerX);
}

// Same x as the chandelier, and the same height or higher.
function playerHighAtChandelier(playerX, playerY) {
  const feet = playerY + 36;
  return playerAtChandelierX(playerX) && feet <= CHANDELIER_Y + 4;
}

function playerAtChandelierX(playerX) {
  const playerRight = playerX + PLAYER_WIDTH;
  return playerX < CHANDELIER_X + CHANDELIER_W && playerRight > CHANDELIER_X;
}

// True when the boss body is under the chandelier iron.
function bossUnderChandelier(boss) {
  return boss.x < CHANDELIER_X + CHANDELIER_W && boss.x + boss.width > CHANDELIER_X;
}

// Pick a short step. If the knight is close, the step goes away from him.
function pickShuffle(boss, playerX, playerY) {
  if (boss.secondBar && playerHighAtChandelier(playerX, playerY)) {
    const bossCenter = boss.x + boss.width / 2;
    // Walk under the chandelier, then keep shuffling there.
    if (bossCenter < 370 || bossCenter > 430) {
      boss.vx = bossCenter < 400 ? PACE_SPEED : -PACE_SPEED;
      boss.shuffleTimer = 0.28 + Math.random() * 0.2;
      return;
    }
    boss.vx = Math.random() < 0.5 ? PACE_SPEED : -PACE_SPEED;
    boss.shuffleTimer = 0.16 + Math.random() * 0.2;
    return;
  }
  if (playerIsClose(boss, playerX)) {
    boss.vx = awayFromPlayer(boss, playerX);
    boss.shuffleTimer = 0.16 + Math.random() * 0.18;
    return;
  }
  const roll = Math.random();
  if (roll < 0.22) {
    boss.vx = 0;
    boss.shuffleTimer = 0.18 + Math.random() * 0.28;
    return;
  }
  boss.vx = roll < 0.61 ? PACE_SPEED : -PACE_SPEED;
  boss.shuffleTimer = 0.22 + Math.random() * 0.4;
}

export function drawBoss(ctx, boss) {
  ctx.save();
  ctx.translate(boss.x + boss.width / 2, boss.y + boss.height);
  ctx.scale(boss.facing * BOSS_SCALE, BOSS_SCALE);
  // Lean forward at the start of the stand-up, then straighten.
  const rise = boss.standing ? Math.min(1, boss.rise / STAND_TIME) : 0;
  if (rise > 0 && rise < 1) {
    ctx.rotate((1 - rise) * 0.35);
  }

  // A long red cape, like a medieval lord.
  ctx.fillStyle = "#6e1b28";
  ctx.fillRect(-20, -48, 14, 40);
  ctx.fillStyle = "#a32030";
  ctx.fillRect(-18, -46, 4, 34);

  // Both legs reach the floor, and each one has a foot.
  const stand = boss.standing ? Math.min(1, boss.rise / STAND_TIME) : 0;
  const bend = 1 - stand;
  // While he paces, the legs swing so the walk is easy to see.
  const step = boss.pacing ? Math.sin(boss.walkTime * 10) * 3 : 0;
  const backX = -12 + bend * 6 - step;
  const frontX = 4 + bend * 10 + step;
  // Angry, the steel turns reddish.
  ctx.fillStyle = boss.angry ? "#6e2430" : "#3d4652";
  ctx.fillRect(backX, -22, 10, 22);
  ctx.fillRect(frontX, -22, 10, 22);
  ctx.fillStyle = boss.angry ? "#a34a52" : "#8b949e";
  ctx.fillRect(backX, -4, 10, 3);
  ctx.fillRect(frontX, -4, 10, 3);

  // Steel breastplate with gold edges.
  ctx.fillStyle = boss.angry ? "#8a2434" : "#484f58";
  ctx.fillRect(-14, -44, 28, 28);
  ctx.fillStyle = boss.angry ? "#a33a48" : "#6e7681";
  ctx.fillRect(-11, -41, 22, 18);
  ctx.fillStyle = "#e6c35c";
  ctx.fillRect(-14, -44, 28, 3);
  ctx.fillRect(-14, -20, 28, 3);
  ctx.fillRect(-2, -40, 4, 18);

  // Wide shoulder plates.
  ctx.fillStyle = boss.angry ? "#6e2430" : "#3d4652";
  ctx.fillRect(-20, -46, 10, 10);
  ctx.fillRect(10, -46, 12, 10);
  ctx.fillStyle = "#e6c35c";
  ctx.fillRect(-20, -46, 10, 2);
  ctx.fillRect(10, -46, 12, 2);

  // Knight helmet with a visor slit.
  ctx.fillStyle = boss.angry ? "#8a3040" : "#6e7681";
  ctx.fillRect(-10, -60, 20, 18);
  ctx.fillStyle = boss.angry ? "#b04a56" : "#8b949e";
  ctx.fillRect(-10, -60, 20, 3);
  ctx.fillStyle = "#1a100c";
  ctx.fillRect(-6, -52, 14, 3);
  ctx.fillStyle = "#c43b3b";
  ctx.fillRect(2, -52, 3, 3);

  // Red plume on top of the helmet.
  ctx.fillStyle = "#a32030";
  ctx.fillRect(-3, -68, 6, 9);
  ctx.fillRect(1, -72, 8, 6);

  // The hand holds the grip. During a swing the sword turns around the hand.
  const swing = swingProgress(boss);
  // An upward swing starts low and finishes with the blade pointing up.
  const swingAngle = boss.swingTimer > 0
    ? (boss.swingUp ? 0.7 - swing * 1.6 : -0.55 + swing * 2.6)
    : 0;
  const throwing = boss.chargeTimer > 0 || boss.throwTimer > 0;
  const spearUp = boss.swingTimer > 0 && boss.swingUp;
  ctx.fillStyle = boss.angry ? "#8a3040" : "#6e7681";
  ctx.fillRect(13, -26, 11, 8);
  ctx.fillStyle = boss.angry ? "#b04a56" : "#8b949e";
  ctx.fillRect(13, -26, 11, 2);
  if (spearUp) {
    // Jab the spear straight up, then pull it back.
    const jab = Math.sin(swing * Math.PI);
    ctx.save();
    ctx.translate(16, -28 - jab * 54);
    ctx.rotate(-Math.PI / 2);
    drawSpear(ctx, boss.angry);
    ctx.restore();
  } else if (throwing) {
    // Pull the spear back while charging, then thrust it forward.
    const charged = boss.chargeTimer > 0 ? 1 - boss.chargeTimer / CHARGE_TIME : 1;
    const thrust = boss.throwTimer > 0 ? 1 - boss.throwTimer / THROW_TIME : 1;
    const spearAngle = boss.chargeTimer > 0 ? -1.15 + charged * 0.35 : -0.8 + thrust * 1.15;
    ctx.save();
    ctx.translate(16, -24);
    ctx.rotate(spearAngle);
    drawSpear(ctx, boss.angry);
    ctx.restore();
  } else {
    // The swing uses a longer blade, so the attack reads as bigger.
    const blade = boss.swingTimer > 0 ? 40 : 24;
    ctx.save();
    ctx.translate(18, -22);
    ctx.rotate(swingAngle);
    ctx.fillStyle = boss.angry ? "#e07070" : "#e6edf3";
    ctx.fillRect(-1, -8 - blade, 4, blade);
    ctx.fillStyle = boss.angry ? "#c45a4a" : "#e6c35c";
    ctx.fillRect(-6, -9, 13, 3);
    ctx.fillStyle = boss.angry ? "#7a3030" : "#8a5a2b";
    ctx.fillRect(-2, -6, 5, 12);
    ctx.restore();
  }

  ctx.restore();

  ctx.fillStyle = "#e6edf3";
  ctx.font = "11px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Sir Ironcrest", boss.x + boss.width / 2, boss.y - 48);
  // A white plus shows while he is healing.
  if (boss.healing) {
    const px = boss.x + boss.width / 2;
    const py = boss.y - 62;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(px - 2, py - 7, 4, 14);
    ctx.fillRect(px - 7, py - 2, 14, 4);
  }
  ctx.textAlign = "left";
}

// How long a white ring sits on each enemy before the lightning hits.
export const LIGHTNING_MARK = 0.5;

// A ring tightens around one enemy. It is drawn fresh each frame.
export function drawLightningMark(ctx, x, y, timeLeft) {
  if (timeLeft <= 0) {
    return;
  }
  const t = 1 - timeLeft / LIGHTNING_MARK;
  ctx.save();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, 18 - t * 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 4, y - 16);
  ctx.lineTo(x, y - 22);
  ctx.lineTo(x + 4, y - 16);
  ctx.stroke();
  ctx.restore();
}
