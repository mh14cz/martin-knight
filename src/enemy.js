import { tilesTouching } from "./level.js?v=177";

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
  };
}

export function respawnEnemy(enemy) {
  enemy.x = enemy.homeX;
  enemy.y = enemy.homeY;
  enemy.health = enemy.maxHealth;
  enemy.vx = enemy.kind === "flyer" || enemy.kind === "hopper" || enemy.kind === "boss" ? 0 : BUG_SPEED;
  enemy.facing = 1;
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
    enemy.chargeTimer = 0;
    enemy.shotCooldown = 0;
    enemy.shot = null;
    enemy.throwTimer = 0;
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

export function updateFlyer(flyer, level, deltaTime) {
  flyer.time += deltaTime;
  flyer.x = flyer.homeX;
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
    if (Math.abs(dy) <= step) {
      flyer.y = hoverY;
      flyer.returning = false;
    } else {
      flyer.y += Math.sign(dy) * step;
    }
    return;
  }

  flyer.y = hoverY;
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
  }
}

export function drawExplosions(ctx) {
  for (const bit of bits) {
    const size = bit.life > 0.15 ? 4 : 2;
    ctx.fillStyle = "#e6edf3";
    ctx.fillRect(bit.x, bit.y, size, size);
  }
}

const HOP_WIDTH = 22;
const HOP_HEIGHT = 16;
const HOP_GRAVITY = 1200;
const HOP_WAIT = 0.22;
const HOP_TIME = 0.42;
const HOP_STEP = 90;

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

function shortPlatforms(level) {
  const spots = [];
  const floorRow = level.rows.length - 2;
  for (let row = 0; row < floorRow; row += 1) {
    let col = 0;
    const line = level.rows[row];
    while (col < line.length) {
      const above = row > 0 ? level.rows[row - 1][col] : ".";
      if (line[col] !== "#" || above === "#") {
        col += 1;
        continue;
      }
      const start = col;
      while (col < line.length && line[col] === "#" && (row === 0 || level.rows[row - 1][col] !== "#")) {
        col += 1;
      }
      const width = (col - start) * 25;
      // Skip the long floor. Keep the short platforms he can hop between.
      if (width > 0 && width < 200) {
        spots.push({ x: start * 25, width, top: row * 25 });
      }
    }
  }
  return spots;
}

function gapBetweenPlatforms(level) {
  const spots = shortPlatforms(level);
  if (spots.length < 2) {
    return null;
  }
  spots.sort((a, b) => a.x - b.x);
  const left = spots[0];
  const right = spots[spots.length - 1];
  return { left: left.x + left.width, right: right.x };
}

function hopInGap(hopper, level) {
  const gap = gapBetweenPlatforms(level);
  if (!gap) {
    return;
  }

  const minX = gap.left;
  const maxX = gap.right - HOP_WIDTH;
  let landX = hopper.x + hopper.facing * HOP_STEP;
  const pastEdge = landX < minX || landX + HOP_WIDTH > gap.right;
  const atRight = hopper.x >= maxX - 4;
  const atLeft = hopper.x <= minX + 4;
  if (pastEdge && ((hopper.facing > 0 && atRight) || (hopper.facing < 0 && atLeft))) {
    hopper.facing *= -1;
    landX = hopper.x + hopper.facing * HOP_STEP;
  }
  landX = Math.min(maxX, Math.max(minX, landX));

  hopper.vx = (landX - hopper.x) / HOP_TIME;
  hopper.vy = -0.5 * HOP_GRAVITY * HOP_TIME;
  hopper.onGround = false;
}

export function updateHopper(hopper, level, canvasWidth, deltaTime) {
  if (hopper.onGround) {
    hopper.vx = 0;
    hopper.vy = 0;
    hopper.wait -= deltaTime;
    if (hopper.wait <= 0) {
      hopInGap(hopper, level);
    }
    return;
  }

  hopper.vy += HOP_GRAVITY * deltaTime;
  const yBefore = hopper.y;
  hopper.x += hopper.vx * deltaTime;
  hopper.y += hopper.vy * deltaTime;

  const gap = gapBetweenPlatforms(level);
  if (gap) {
    if (hopper.x < gap.left) {
      hopper.x = gap.left;
    }
    if (hopper.x + HOP_WIDTH > gap.right) {
      hopper.x = gap.right - HOP_WIDTH;
    }
  }

  const body = {
    x: hopper.x + 1,
    y: hopper.y,
    width: HOP_WIDTH - 2,
    height: HOP_HEIGHT,
  };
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
    health: 10,
    maxHealth: 10,
    hitTimer: 0,
    returning: false,
    standing: false,
    rise: 0,
    pacing: false,
    walkTime: 0,
    shuffleTimer: 0,
    swingTimer: 0,
    swingCooldown: 0,
    swingHasHit: false,
    chargeTimer: 0,
    shotCooldown: 0,
    shot: null,
    throwTimer: 0,
    seatX: startX,
    seatY: seatY,
  };
}

const STAND_TIME = 0.45;
const PACE_SPEED = 70;
const PACE_LEFT = 132;
const PACE_RIGHT = 300;
const CLOSE_GAP = 80;
const PLAYER_WIDTH = 22;
const SWING_TIME = 0.28;
const SWING_COOLDOWN = 0.75;
const FAR_GAP = 150;
const CHARGE_TIME = 0.55;
const SHOT_SPEED = 300;
const SHOT_COOLDOWN = 1.1;
const THROW_TIME = 0.2;

// After the knight walks past the first third, the boss rises out of the chair.
export function updateBoss(boss, playerX, playerY, level, roomWidth, deltaTime) {
  if (boss.health <= 0) {
    boss.shot = null;
    boss.chargeTimer = 0;
    return;
  }
  // Always look toward the knight, even while sitting.
  facePlayer(boss, playerX);
  // The knight enters from the right door, so the first third is the right side.
  if (!boss.standing && playerX < roomWidth * 2 / 3) {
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
    pickShuffle(boss, playerX);
  }
  const close = playerIsClose(boss, playerX);
  const far = playerIsFar(boss, playerX);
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
        boss.shotCooldown = SHOT_COOLDOWN;
      }
    }
  } else if (far && boss.swingTimer <= 0 && boss.shotCooldown <= 0 && !boss.shot) {
    boss.chargeTimer = CHARGE_TIME;
    boss.vx = 0;
  }
  // Close to the knight, he swings. He stands still for that short swing.
  if (boss.swingTimer > 0) {
    boss.swingTimer -= deltaTime;
    boss.vx = 0;
    if (boss.swingTimer <= 0) {
      boss.swingTimer = 0;
      boss.swingCooldown = SWING_COOLDOWN;
    }
  } else if (close && boss.swingCooldown <= 0) {
    boss.swingTimer = SWING_TIME;
    boss.swingHasHit = false;
    boss.vx = 0;
  } else if (close && Math.sign(boss.vx) !== Math.sign(awayFromPlayer(boss, playerX))) {
    // As soon as the knight is close, start a step away from him.
    pickShuffle(boss, playerX);
  }
  boss.shuffleTimer -= deltaTime;
  if (boss.vx !== 0) {
    boss.walkTime += deltaTime;
  }
  boss.x += boss.vx * deltaTime;
  boss.y = 400 - boss.height;
  let hitEdge = false;
  if (boss.x > PACE_RIGHT) {
    boss.x = PACE_RIGHT;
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
    pickShuffle(boss, playerX);
  }
  if (boss.chargeTimer > 0) {
    boss.vx = 0;
  }
  facePlayer(boss, playerX);
  updateBossShot(boss, playerX, playerY, level, roomWidth, deltaTime);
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

function fireBossShot(boss, playerX, playerY) {
  const dir = boss.facing >= 0 ? 1 : -1;
  const startX = dir > 0 ? boss.x + boss.width : boss.x - 18;
  // Start low, then aim at the middle of the knight.
  const startY = 372;
  const targetX = playerX + PLAYER_WIDTH / 2;
  const targetY = playerY + 18;
  const dx = targetX - startX;
  const dy = targetY - startY;
  const dist = Math.hypot(dx, dy) || 1;
  boss.shot = {
    x: startX,
    y: startY,
    vx: (dx / dist) * SHOT_SPEED,
    vy: (dy / dist) * SHOT_SPEED,
    width: 34,
    height: 8,
    angle: Math.atan2(dy, dx),
  };
}

function updateBossShot(boss, playerX, playerY, level, roomWidth, deltaTime) {
  if (!boss.shot) {
    return;
  }
  const shot = boss.shot;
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
    boss.shot = null;
    return;
  }
  const gone = boss.shot.x + boss.shot.width < 0
    || boss.shot.x > roomWidth
    || boss.shot.y + boss.shot.height < 0
    || boss.shot.y > 450;
  if (gone) {
    boss.shot = null;
  }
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
  const shot = boss.shot;
  if (!shot) {
    return false;
  }
  const hit = shot.x < playerBox.x + playerBox.width
    && shot.x + shot.width > playerBox.x
    && shot.y < playerBox.y + playerBox.height
    && shot.y + shot.height > playerBox.y;
  if (hit) {
    boss.shot = null;
  }
  return hit;
}

function drawSpear(ctx) {
  // Brown shaft, gold collar, and a white point.
  ctx.fillStyle = "#8a5a2b";
  ctx.fillRect(-16, -2, 22, 4);
  ctx.fillStyle = "#e6c35c";
  ctx.fillRect(4, -3, 4, 6);
  ctx.fillStyle = "#e6edf3";
  ctx.beginPath();
  ctx.moveTo(8, -4);
  ctx.lineTo(18, 0);
  ctx.lineTo(8, 4);
  ctx.closePath();
  ctx.fill();
}

export function drawBossShot(ctx, boss) {
  if (!boss.shot) {
    return;
  }
  const shot = boss.shot;
  ctx.save();
  ctx.translate(shot.x + shot.width / 2, shot.y + shot.height / 2);
  ctx.rotate(shot.angle || 0);
  drawSpear(ctx);
  ctx.restore();
}

// The blade reaches in front of him during the middle of the swing.
export function bossSwingHits(boss, playerBox) {
  if (boss.swingTimer <= 0 || boss.swingHasHit) {
    return false;
  }
  const swung = 1 - boss.swingTimer / SWING_TIME;
  if (swung < 0.28 || swung > 0.82) {
    return false;
  }
  const width = 74;
  const height = 52;
  const box = {
    x: boss.facing > 0 ? boss.x + boss.width - 10 : boss.x - width + 10,
    y: boss.y + 14,
    width,
    height,
  };
  const hit = box.x < playerBox.x + playerBox.width
    && box.x + box.width > playerBox.x
    && box.y < playerBox.y + playerBox.height
    && box.y + box.height > playerBox.y;
  if (hit) {
    boss.swingHasHit = true;
  }
  return hit;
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

// Pick a short step. If the knight is close, the step goes away from him.
function pickShuffle(boss, playerX) {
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
  ctx.fillStyle = "#3d4652";
  ctx.fillRect(backX, -22, 10, 22);
  ctx.fillRect(frontX, -22, 10, 22);
  ctx.fillStyle = "#8b949e";
  ctx.fillRect(backX, -4, 10, 3);
  ctx.fillRect(frontX, -4, 10, 3);

  // Steel breastplate with gold edges.
  ctx.fillStyle = "#484f58";
  ctx.fillRect(-14, -44, 28, 28);
  ctx.fillStyle = "#6e7681";
  ctx.fillRect(-11, -41, 22, 18);
  ctx.fillStyle = "#e6c35c";
  ctx.fillRect(-14, -44, 28, 3);
  ctx.fillRect(-14, -20, 28, 3);
  ctx.fillRect(-2, -40, 4, 18);

  // Wide shoulder plates.
  ctx.fillStyle = "#3d4652";
  ctx.fillRect(-20, -46, 10, 10);
  ctx.fillRect(10, -46, 12, 10);
  ctx.fillStyle = "#e6c35c";
  ctx.fillRect(-20, -46, 10, 2);
  ctx.fillRect(10, -46, 12, 2);

  // Knight helmet with a visor slit.
  ctx.fillStyle = "#6e7681";
  ctx.fillRect(-10, -60, 20, 18);
  ctx.fillStyle = "#8b949e";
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
  const swing = boss.swingTimer > 0 ? 1 - boss.swingTimer / SWING_TIME : 0;
  const swingAngle = boss.swingTimer > 0 ? -0.55 + swing * 2.6 : 0;
  const throwing = boss.chargeTimer > 0 || boss.throwTimer > 0;
  ctx.fillStyle = "#6e7681";
  ctx.fillRect(13, -26, 11, 8);
  ctx.fillStyle = "#8b949e";
  ctx.fillRect(13, -26, 11, 2);
  if (throwing) {
    // Pull the spear back while charging, then thrust it forward.
    const charged = boss.chargeTimer > 0 ? 1 - boss.chargeTimer / CHARGE_TIME : 1;
    const thrust = boss.throwTimer > 0 ? 1 - boss.throwTimer / THROW_TIME : 1;
    const spearAngle = boss.chargeTimer > 0 ? -1.15 + charged * 0.35 : -0.8 + thrust * 1.15;
    ctx.save();
    ctx.translate(16, -24);
    ctx.rotate(spearAngle);
    drawSpear(ctx);
    ctx.restore();
  } else {
    // The swing uses a longer blade, so the attack reads as bigger.
    const blade = boss.swingTimer > 0 ? 40 : 24;
    ctx.save();
    ctx.translate(18, -22);
    ctx.rotate(swingAngle);
    ctx.fillStyle = "#e6edf3";
    ctx.fillRect(-1, -8 - blade, 4, blade);
    ctx.fillStyle = "#e6c35c";
    ctx.fillRect(-6, -9, 13, 3);
    ctx.fillStyle = "#8a5a2b";
    ctx.fillRect(-2, -6, 5, 12);
    ctx.restore();
  }

  ctx.restore();

  ctx.fillStyle = "#e6edf3";
  ctx.font = "11px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Sir Ironcrest", boss.x + boss.width / 2, boss.y - 48);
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
