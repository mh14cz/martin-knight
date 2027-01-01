import { bossAttackClash, bossShotHits, bossSwingHits, bounceBug, bugTouches, cancelBossSwing, createBoss, createBug, createFlyer, createHopper, dustAt, explodeAt, hitFlyer, parryAt, respawnEnemy, trySecondBossBar, updateBoss, updateBug, updateExplosions, updateFlyer, updateHopper, updateParries, drawBoss, drawBossShot, drawBug, drawExplosions, drawFlyer, drawHopper, drawEnemyHealth, drawLightningMark, drawParries, LIGHTNING_MARK } from "./enemy.js?v=262";
import { chandelierHitsBoss, closeFrogCage, closeStoneDoor, createBlankRoom, createClimbRoom, createHallRoom, createLevel, createRightRoom, createUpperRoom, doorIsOpen, drawLevel, dropChandelier, findHighPlatform, firstFrogPillar, frogCageClosed, hitChest, hitDoor, insideDoorHitbox, knightOnChandelier, knightOnThrone, openFrogCage, openStoneDoor, removeChestCage, resetChandelier, showChandelier, touchesSpike, updateChandelierFall, updateChandelierShake, updateDoorShake, useSwitch } from "./level.js?v=262";
import { BALL_CHARGE, bouncePlayer, cancelPlayerAttack, createPlayer, getAttackBox, getPlayerBox, getWaveBox, hurtPlayer, placePlayer, shovePlayer, updateHeal, updatePlayer, drawBallCharge, drawHeal, drawIronCrest, drawPlayer, drawSlash, drawSwordCharge, drawSwordItem, drawWave } from "./player.js?v=262";
import { ballKeyJustPressed, betterSwordJustPressed, isLeftMouseHeld, isQuickClick, jumpJustPressed, lightningJustPressed, lightningKeyJustPressed, respawnJustPressed } from "./input.js?v=262";
import { chargeSpecial, drawFps, drawHealth, drawSpecial, SPECIAL_MAX } from "./ui.js?v=262";

const canvas = document.getElementById("game");
// alpha: false keeps the canvas opaque, which is faster on this laptop.
const ctx = canvas.getContext("2d", { alpha: false });

let lastTime = 0;
const cave = createLevel();
const blankRoom = createBlankRoom();
const climbRoom = createClimbRoom();
const hallRoom = createHallRoom();
const upperRoom = createUpperRoom();
const rightRoom = createRightRoom();
let room = cave;
let enteredRoom = cave;
const player = createPlayer(cave.spawnX, cave.spawnFeetY);
const bugs = [];
const flyers = [];
const hoppers = [];
const blankFlyers = [];
for (const spot of cave.enemies) {
  if (spot.kind === "flyer") {
    flyers.push(createFlyer(spot.x, spot.y));
  } else {
    bugs.push(createBug(spot.x, spot.feetY));
  }
}
for (const spot of blankRoom.enemies) {
  if (spot.kind === "hopper") {
    const hopper = createHopper(spot.x, spot.feetY);
    hopper.area = "blank";
    hoppers.push(hopper);
  } else if (spot.kind === "flyer") {
    const flyer = createFlyer(spot.x, spot.y);
    flyer.area = "blank";
    blankFlyers.push(flyer);
  }
}
// Sir Ironcrest sits in the throne, against the tall back.
const boss = createBoss(28, 378);
// True after the boss stands up and the hall door shuts.
let bossDoorsLocked = false;
const foes = bugs.concat(flyers, hoppers, blankFlyers, [boss]);
// Second frog-room wave: two orange bugs and two green hoppers.
const waveBugs = [];
const waveHoppers = [];
let frogWave = 1;
// After the frog room is cleared once, the cage stays open, even after a reload.
const SAVE_KEY = "martinKnightSave";
let frogCageOpened = loadFrogCageSave();
let lightningBolts = [];
let lightningTimer = 0;
let lightningMark = null;
let soulBall = null;
let ballCharge = null;
let swordItem = null;
let crestItem = null;
let mouseHold = 0;
let sawMouseHold = false;
const BALL_SPEED = 480;

// Read the save file. A missing or broken file means a fresh start.
function loadFrogCageSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) {
      return false;
    }
    const save = JSON.parse(raw);
    return save.frogCageOpened === true;
  } catch (error) {
    return false;
  }
}

// Write the cage unlock into the save file.
function saveFrogCage() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ frogCageOpened: true }));
  } catch (error) {
    // The game still runs if the browser blocks saving.
  }
}

function knightAtFirstPillar() {
  const pillar = firstFrogPillar(blankRoom);
  if (!pillar) {
    return false;
  }
  // Touching the pillar counts. Collision stops him just before he overlaps it.
  return player.x + 22 >= pillar.x - 2 && player.x < pillar.x + pillar.width;
}

function firstFrogWaveCleared() {
  for (const hopper of hoppers) {
    if (hopper.health > 0) {
      return false;
    }
  }
  for (const flyer of blankFlyers) {
    if (flyer.health > 0) {
      return false;
    }
  }
  return true;
}

function frogRoomCleared() {
  if (!firstFrogWaveCleared()) {
    return false;
  }
  if (frogWave < 2) {
    return false;
  }
  for (const bug of waveBugs) {
    if (bug.health > 0) {
      return false;
    }
  }
  for (const hopper of waveHoppers) {
    if (hopper.health > 0) {
      return false;
    }
  }
  return true;
}

function spawnFrogWave2() {
  if (frogWave === 2) {
    return;
  }
  frogWave = 2;
  if (waveBugs.length === 0) {
    const spots = [
      // The left bug starts on the right pillar, facing left.
      { x: 702, feetY: 325, facing: -1 },
      { x: 560, feetY: 400 },
    ];
    for (const spot of spots) {
      const bug = createBug(spot.x, spot.feetY);
      bug.area = "blank";
      if (spot.facing) {
        bug.facing = spot.facing;
        bug.homeFacing = spot.facing;
        bug.vx = spot.facing * 90;
      }
      waveBugs.push(bug);
      foes.push(bug);
    }
    const hopperSpots = [
      { x: 400, feetY: 400 },
      { x: 640, feetY: 400 },
    ];
    for (const spot of hopperSpots) {
      const hopper = createHopper(spot.x, spot.feetY);
      hopper.area = "blank";
      waveHoppers.push(hopper);
      foes.push(hopper);
    }
    return;
  }
  for (const bug of waveBugs) {
    respawnEnemy(bug);
  }
  for (const hopper of waveHoppers) {
    respawnEnemy(hopper);
  }
}

function resetFrogWave() {
  frogWave = 1;
  for (const bug of waveBugs) {
    bug.health = 0;
  }
  for (const hopper of waveHoppers) {
    hopper.health = 0;
  }
}

function isFrogWaveEnemy(foe) {
  return waveBugs.includes(foe) || waveHoppers.includes(foe);
}

// Coming back into the frog room brings only the first enemies.
function respawnFirstFrogWave() {
  for (const hopper of hoppers) {
    respawnEnemy(hopper);
  }
  for (const flyer of blankFlyers) {
    respawnEnemy(flyer);
  }
  resetFrogWave();
}

function foeIsHere(bug) {
  if (bug.area === "blank") {
    return room === blankRoom;
  }
  if (bug.area === "hall") {
    return room === hallRoom;
  }
  return room === cave;
}

function foeCenter(bug) {
  return {
    x: bug.x + (bug.width || 22) / 2,
    y: bug.y + (bug.height || 16) / 2,
  };
}

// Push the knight away from the boss after a landed hit.
function shoveFromBoss(player, boss) {
  const playerCenter = player.x + 11;
  const bossCenter = boss.x + (boss.width || 22) / 2;
  const away = playerCenter < bossCenter ? -1 : 1;
  shovePlayer(player, away);
}

function foesHere() {
  return foes.filter((bug) => foeIsHere(bug) && bug.health > 0);
}

function nearestFoe(fromX, fromY) {
  let nearest = null;
  let best = Infinity;
  for (const bug of foesHere()) {
    const center = foeCenter(bug);
    const dx = center.x - fromX;
    const dy = center.y - fromY;
    const dist = dx * dx + dy * dy;
    if (dist < best) {
      best = dist;
      nearest = bug;
    }
  }
  return nearest;
}

// A short white zigzag from the top of the screen down to one enemy.
function makeLightning(targetX, targetY) {
  const points = [{ x: targetX, y: 0 }];
  const steps = 5;
  for (let step = 1; step <= steps; step += 1) {
    const y = (targetY * step) / steps;
    const zigzag = step === steps ? 0 : (step % 2 === 0 ? 14 : -14);
    points.push({ x: targetX + zigzag, y });
  }
  return points;
}

function drawLightning() {
  if (lightningMark) {
    for (const bug of lightningMark.targets) {
      if (bug.health <= 0) {
        continue;
      }
      const center = foeCenter(bug);
      drawLightningMark(ctx, center.x, center.y, lightningMark.time);
    }
  }
  if (lightningTimer <= 0) {
    return;
  }
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  for (const bolt of lightningBolts) {
    ctx.beginPath();
    ctx.moveTo(bolt[0].x, bolt[0].y);
    for (let i = 1; i < bolt.length; i += 1) {
      ctx.lineTo(bolt[i].x, bolt[i].y);
    }
    ctx.stroke();
  }
}

function drawSoulBall() {
  if (ballCharge) {
    drawBallCharge(ctx, ballCharge.x, ballCharge.y, ballCharge.time);
  }
  if (!soulBall) {
    return;
  }
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(soulBall.x, soulBall.y, 8, 0, Math.PI * 2);
  ctx.fill();
}

function drawCave() {
  ctx.fillStyle = "#0d1117";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // The first room has a lighter wall. The blank room stays empty.
  if (room !== cave) {
    return;
  }
  ctx.fillStyle = "#161b22";
  ctx.fillRect(36, 70, 728, 250);
}

// Shut both linked doors and keep them shut for the boss fight.
function lockBossDoors() {
  closeStoneDoor(hallRoom);
  closeStoneDoor(climbRoom);
  bossDoorsLocked = true;
  const door = hallRoom.doorRect;
  // If the knight is still in the doorway, step him back into the room.
  if (door && player.x + 22 > door.x && player.x < door.x + door.width) {
    player.x = door.x - 22;
    player.vx = 0;
  }
}

// Open the doors again after the fight, or after the boss sits back down.
function unlockBossDoors() {
  hallRoom.doorLocked = false;
  climbRoom.doorLocked = false;
  openStoneDoor(hallRoom);
  openStoneDoor(climbRoom);
  bossDoorsLocked = false;
}

// Put the knight in the middle of an open doorway.
function placeInsideDoor(player, level) {
  if (!level.doorRect) {
    placePlayer(player, level.spawnX, level.spawnFeetY);
    return;
  }
  const door = level.doorRect;
  placePlayer(player, door.x + door.width / 2, level.spawnFeetY);
}

function frame(now) {
  if (lastTime === 0) {
    lastTime = now;
  }

  // Seconds since the last frame. Never bigger than 0.05, so a slow frame
  // cannot fling the hero through the floor later.
  const deltaTime = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  if (respawnJustPressed()) {
    for (const foe of foes) {
      respawnEnemy(foe);
    }
    // Q starts the frog room over, so the second wave waits again.
    resetFrogWave();
    // If he is lined up with the first pillar, the cage shuts again.
    // After the cage has opened from a clear, it never shuts again.
    if (room === blankRoom && knightAtFirstPillar() && !frogRoomCleared() && !frogCageOpened) {
      closeFrogCage(blankRoom);
    }
  }

  // A shortcut for testing: 1 gives the chest sword right away.
  if (betterSwordJustPressed()) {
    player.goldSword = true;
  }

  // Touching an open door and pressing jump enters the linked room.
  // Read the jump here first so updatePlayer does not also make him hop.
  const touchingClimbDoor = room === climbRoom
    && doorIsOpen(climbRoom)
    && insideDoorHitbox(climbRoom, getPlayerBox(player));
  const touchingHallDoor = room === hallRoom
    && doorIsOpen(hallRoom)
    && insideDoorHitbox(hallRoom, getPlayerBox(player));
  if (player.onGround && (touchingClimbDoor || touchingHallDoor) && jumpJustPressed()) {
    if (touchingClimbDoor) {
      room = hallRoom;
      // Appear inside the matching open doorway.
      placeInsideDoor(player, hallRoom);
    } else {
      room = climbRoom;
      placeInsideDoor(player, climbRoom);
    }
  }

  updatePlayer(player, room, canvas.width, deltaTime);

  const atRight = player.x + 22 >= canvas.width && player.vx > 0;
  const atLeft = player.x <= 0 && player.vx < 0;
  if (room === cave && atRight) {
    room = blankRoom;
    player.x = 0;
  } else if (room === cave && atLeft) {
    room = climbRoom;
    player.x = canvas.width - 22;
  } else if (room === blankRoom && atLeft) {
    room = cave;
    player.x = canvas.width - 22;
  } else if (room === climbRoom && atRight) {
    room = cave;
    player.x = 0;
  } else if (room === climbRoom && player.y < 0 && player.vy < 0) {
    room = upperRoom;
    // Middle of the hole, already in the air, hopping toward the right edge.
    player.x = 89;
    player.y = 354;
    player.vx = 160;
    player.vy = -280;
    player.facing = 1;
    player.onGround = false;
    player.hopTimer = 0.8;
    player.dashTimer = 0;
  } else if (room === upperRoom && atRight) {
    room = rightRoom;
    player.x = 0;
  } else if (room === rightRoom && atLeft) {
    room = upperRoom;
    // The right edge is a wall. Come back standing on top of it.
    placePlayer(player, 775, 275);
  } else if (room === upperRoom && player.y + 36 > canvas.height) {
    room = climbRoom;
    player.y = 4;
    player.vy = 80;
    player.hopTimer = 0;
  } else if (room === rightRoom && player.y + 36 > canvas.height) {
    room = cave;
    // Drop into the box above the first flyer.
    player.x = 376;
    player.y = 4;
    player.vx = 0;
    player.vy = 80;
    player.hopTimer = 0;
  }

  // Coming back into a room puts its enemies back at full health.
  if (room !== enteredRoom) {
    // The chest and cage stay until the sword is taken and the knight leaves.
    if (enteredRoom === cave && player.goldSword) {
      removeChestCage(cave);
    }
    for (const foe of foes) {
      // Wave 2 stays hidden until the first frog-room enemies are gone again.
      if (foeIsHere(foe) && !isFrogWaveEnemy(foe)) {
        respawnEnemy(foe);
      }
    }
    soulBall = null;
    ballCharge = null;
    lightningMark = null;
    lightningBolts = [];
    lightningTimer = 0;
    enteredRoom = room;
    // The exit stays open until the knight lines up with the first pillar.
    if (room === blankRoom) {
      respawnFirstFrogWave();
      openFrogCage(blankRoom);
    }
    // A new visit hangs the chandelier back on the ceiling.
    if (room === hallRoom) {
      resetChandelier(hallRoom);
    }
  }

  // The cage drops when the knight has the same x as the first pillar.
  if (room === blankRoom && knightAtFirstPillar() && !frogRoomCleared() && !frogCageOpened) {
    closeFrogCage(blankRoom);
  }
  // The second wave appears only while the cage is shut.
  if (room === blankRoom && firstFrogWaveCleared() && frogWave === 1 && frogCageClosed(blankRoom)) {
    spawnFrogWave2();
  }
  if (room === blankRoom && frogCageClosed(blankRoom) && frogRoomCleared()) {
    openFrogCage(blankRoom);
    // Remember that this cage has opened, so a later visit or reload leaves it open.
    frogCageOpened = true;
    saveFrogCage();
  }
  if (frogCageOpened && frogCageClosed(blankRoom)) {
    openFrogCage(blankRoom);
  }

  if (room === cave) {
    for (const bug of bugs) {
      if (bug.health > 0) {
        updateBug(bug, cave, canvas.width, deltaTime);
      }
    }
    for (const flyer of flyers) {
      if (flyer.health > 0) {
        updateFlyer(flyer, cave, deltaTime);
      }
    }
  }
  if (room === blankRoom) {
    for (const hopper of hoppers) {
      if (hopper.health > 0) {
        updateHopper(hopper, blankRoom, canvas.width, deltaTime);
      }
    }
    for (const hopper of waveHoppers) {
      if (hopper.health > 0) {
        updateHopper(hopper, blankRoom, canvas.width, deltaTime);
      }
    }
    for (const bug of waveBugs) {
      if (bug.health > 0) {
        updateBug(bug, blankRoom, canvas.width, deltaTime);
      }
    }
    for (const flyer of blankFlyers) {
      if (flyer.health > 0) {
        updateFlyer(flyer, blankRoom, deltaTime, player.x, player.y);
      }
    }
  }
  if (room === hallRoom && boss.health > 0) {
    const wasStanding = boss.standing;
    // Sitting on his throne makes him angry for the rest of the fight.
    if (knightOnThrone(getPlayerBox(player))) {
      boss.angry = true;
    }
    updateBoss(boss, player.x, player.y, hallRoom, canvas.width, deltaTime);
    // The fight starts when he stands, and the door shuts behind the knight.
    if (!wasStanding && boss.standing) {
      lockBossDoors();
    }
  }
  // After the boss falls, or after Q puts him back in the chair, the door opens again.
  if (bossDoorsLocked && (boss.health <= 0 || !boss.standing)) {
    unlockBossDoors();
  }
  updateExplosions(deltaTime);
  updateParries(deltaTime);

  if (lightningTimer > 0) {
    lightningTimer -= deltaTime;
  }
  // Right mouse needs a full meter. The 2 key starts lightning with any magic.
  const mouseStrike = lightningJustPressed();
  const keyStrike = lightningKeyJustPressed();
  if (!lightningMark && (keyStrike || (mouseStrike && player.special >= SPECIAL_MAX))) {
    const targets = foesHere();
    if (targets.length > 0) {
      lightningMark = { targets, time: LIGHTNING_MARK, spendMeter: !keyStrike };
    }
  }
  if (lightningMark) {
    lightningMark.time -= deltaTime;
    if (lightningMark.time <= 0) {
      if (lightningMark.spendMeter) {
        player.special = 0;
      }
      lightningBolts = [];
      lightningTimer = 0.16;
      for (const bug of lightningMark.targets) {
        const stillHere = bug.health > 0 && foeIsHere(bug);
        if (!stillHere) {
          continue;
        }
        // Lightning is the full-meter spell, so it takes three health.
        bug.health -= 3;
        if (bug.kind === "flyer" && bug.health > 0) {
          hitFlyer(bug);
        }
        const center = foeCenter(bug);
        lightningBolts.push(makeLightning(center.x, center.y));
        if (bug.health <= 0) {
          explodeAt(center.x, center.y);
        }
      }
      lightningMark = null;
    }
  }

  // A quick click starts the ball. Holding the button heals, so a long press does not shoot.
  const holdingMouse = isLeftMouseHeld();
  if (holdingMouse) {
    mouseHold += deltaTime;
    sawMouseHold = true;
  }
  const quickClick = !holdingMouse && isQuickClick(sawMouseHold ? mouseHold : 0);
  if (!holdingMouse) {
    mouseHold = 0;
    sawMouseHold = false;
  }
  // Left click needs 5 magic. The 3 key starts the ball with any magic.
  const ballKey = ballKeyJustPressed();
  const clickBall = quickClick && player.special >= 5;
  if ((ballKey || clickBall) && !soulBall && !ballCharge) {
    const fromX = player.x + 11;
    const fromY = player.y - 14;
    const target = nearestFoe(fromX, fromY);
    if (target) {
      if (!ballKey) {
        player.special -= 5;
      }
      ballCharge = { x: fromX, y: fromY, target, time: BALL_CHARGE };
    }
  }
  if (ballCharge) {
    ballCharge.x = player.x + 11;
    ballCharge.y = player.y - 14;
    ballCharge.time -= deltaTime;
    if (ballCharge.time <= 0) {
      const target = ballCharge.target;
      const stillHere = target.health > 0 && foeIsHere(target);
      if (stillHere) {
        soulBall = { x: ballCharge.x, y: ballCharge.y, target };
      }
      ballCharge = null;
    }
  }
  if (soulBall) {
    const target = soulBall.target;
    const stillHere = target.health > 0 && foeIsHere(target);
    if (!stillHere) {
      soulBall = null;
    } else {
      const center = foeCenter(target);
      const tx = center.x;
      const ty = center.y;
      const dx = tx - soulBall.x;
      const dy = ty - soulBall.y;
      const dist = Math.hypot(dx, dy);
      const step = BALL_SPEED * deltaTime;
      if (dist <= step || dist < 8) {
        // The soul ball is the first spell. It always takes two, even if the boss would parry.
        target.health -= 2;
        if (target.kind === "flyer" && target.health > 0) {
          hitFlyer(target);
        }
        if (target.health <= 0) {
          explodeAt(tx, ty);
        }
        soulBall = null;
      } else {
        soulBall.x += (dx / dist) * step;
        soulBall.y += (dy / dist) * step;
      }
    }
  }

  // Holding the left mouse heals one heart at a time. Each heart spends 1 point.
  updateHeal(player, isLeftMouseHeld(), deltaTime);

  const playerBox = getPlayerBox(player);
  // In the hall, standing on the chandelier makes every attack miss.
  player.onChandelier = room === hallRoom && knightOnChandelier(playerBox, hallRoom);
  if (room === hallRoom) {
    // Attacking while standing on the chandelier knocks it down.
    if (player.onChandelier && (player.slashTimer > 0 || player.waveTimer > 0)) {
      dropChandelier(hallRoom);
    }
    updateChandelierFall(hallRoom, player, deltaTime);
    // A small dust puff when the iron hits the floor.
    if (hallRoom.chandelierJustLanded) {
      dustAt(400, 400);
    }
    updateChandelierShake(hallRoom, player.onChandelier && !hallRoom.chandelierFalling && !hallRoom.chandelierDown, deltaTime);
    // The chandelier defeats the boss only if it falls on him.
    if (boss.health > 0 && chandelierHitsBoss(hallRoom, boss)) {
      boss.health = 0;
      boss.shots = [];
      // The first empty bar starts the second bar. Only the second empty bar ends the fight.
      if (trySecondBossBar(boss)) {
        showChandelier(hallRoom);
      } else if (bossDoorsLocked) {
        unlockBossDoors();
      }
    }
  }
  useSwitch(room, playerBox);
  if (touchesSpike(room, playerBox)) {
    hurtPlayer(player);
  }
  const slashBox = getAttackBox(player);
  const waveBox = getWaveBox(player);
  const waveTouch = getWaveBox(player, true);
  // The sword from the chest only appears in the cave, so only that chest can open.
  const popped = room === cave ? hitChest(room, [slashBox, waveBox]) : null;
  // Breaking either linked door opens both, so the path stays clear both ways.
  if (hitDoor(room, [slashBox, waveTouch], playerBox, player.goldSword)) {
    if (room === climbRoom) {
      openStoneDoor(hallRoom);
    } else if (room === hallRoom) {
      openStoneDoor(climbRoom);
    }
  }
  updateDoorShake(room, deltaTime);
  if (popped) {
    swordItem = { x: popped.x, y: popped.y, restY: popped.restY, vy: -360, age: 0 };
  }
  if (swordItem) {
    swordItem.age += deltaTime;
    if (swordItem.vy !== 0 || swordItem.y < swordItem.restY) {
      swordItem.vy += 900 * deltaTime;
      swordItem.y += swordItem.vy * deltaTime;
      if (swordItem.y >= swordItem.restY && swordItem.vy > 0) {
        swordItem.y = swordItem.restY;
        swordItem.vy = 0;
      }
    }
    // Wait until the pop finishes, so the sword stays visible above the chest.
    const swordBox = { x: swordItem.x - 10, y: swordItem.y - 26, width: 20, height: 44 };
    const touchingSword = playerBox.x < swordBox.x + swordBox.width
      && playerBox.x + playerBox.width > swordBox.x
      && playerBox.y < swordBox.y + swordBox.height
      && playerBox.y + playerBox.height > swordBox.y;
    if (room === cave && swordItem.vy === 0 && touchingSword) {
      player.goldSword = true;
      swordItem = null;
    }
  }
  for (const bug of foes) {
    if (!foeIsHere(bug) || bug.health <= 0) {
      continue;
    }

    // Same frame the boss attack would hit: if the knight's attack meets it, both stop.
    let clashed = false;
    if (bug.kind === "boss" && bug.health > 0) {
      const clash = bossAttackClash(bug, playerBox, [slashBox, waveBox]);
      if (clash) {
        clashed = true;
        cancelPlayerAttack(player);
        if (clash.swing) {
          cancelBossSwing(bug);
        }
        if (clash.shot) {
          bug.shots = [];
        }
      }
    }

    const slashHit = !clashed && slashBox && !player.slashHasHit && bugTouches(bug, slashBox);
    const waveHit = !clashed && waveBox && !player.waveHasHit && bugTouches(bug, waveBox);
    const downSlashHit = player.slashDown && slashHit;
    const downWaveHit = player.waveDown && waveHit;

    if (downSlashHit || downWaveHit) {
      bouncePlayer(player);
    }
    if (slashHit || waveHit) {
      // Steel on armor: a metal parry flash, about 2 hits in 5.
      const parried = bug.kind === "boss" && Math.random() < 0.4;
      // A parry blocks one point, so the chest sword takes only one.
      // The charged slash takes one extra health, unless the boss parries.
      const base = player.goldSword ? 2 : 1;
      const charged = slashHit && player.slashCharged ? base + 1 : base;
      const damage = parried ? 1 : charged;
      bug.health -= damage;
      chargeSpecial(player);
      if (parried) {
        const center = foeCenter(bug);
        parryAt(center.x, center.y);
      }
      if (bug.health <= 0) {
        const center = foeCenter(bug);
        explodeAt(center.x, center.y);
      }
    }
    if (slashHit) {
      player.slashHasHit = true;
    }
    if (waveHit) {
      player.waveHasHit = true;
      // A side attack still pushes the walking bug. A downward hit only bounces the knight.
      if (!player.waveDown && bug.kind !== "flyer" && bug.kind !== "hopper" && bug.kind !== "boss" && bug.health > 0) {
        bounceBug(bug, player.facing);
      }
    }
    if (bug.kind === "flyer" && (slashHit || waveHit) && bug.health > 0) {
      hitFlyer(bug);
    }
    if (bug.health > 0 && bugTouches(bug, playerBox) && !downSlashHit && !downWaveHit) {
      if (hurtPlayer(player) && bug.kind === "boss") {
        shoveFromBoss(player, bug);
      }
    }
    // A boss swing can reach the knight even before their bodies touch.
    if (!clashed && bug.kind === "boss" && bug.health > 0 && bossSwingHits(bug, playerBox)) {
      // The angry red sword takes two hearts. A spear still takes one.
      const damage = bug.angry && !bug.swingUp ? 2 : 1;
      if (hurtPlayer(player, damage)) {
        shoveFromBoss(player, bug);
      }
    }
    if (!clashed && bug.kind === "boss" && bug.health > 0 && bossShotHits(bug, playerBox)) {
      if (hurtPlayer(player)) {
        shoveFromBoss(player, bug);
      }
    }
  }

  // The first empty bar becomes a new bar of twelve. The crest waits until that bar is gone too.
  if (trySecondBossBar(boss)) {
    showChandelier(hallRoom);
  }

  // The fallen boss drops his iron crest. Q or a new visit puts him back, so an unclaimed crest waits.
  if (boss.health <= 0 && !player.ironCrest) {
    if (!crestItem) {
      const x = boss.x + boss.width / 2;
      crestItem = { x, y: boss.y + 20, restY: boss.y - 16, vy: -280, age: 0 };
    }
  } else if (boss.health > 0) {
    crestItem = null;
  }
  if (crestItem) {
    crestItem.age += deltaTime;
    if (crestItem.vy !== 0 || crestItem.y < crestItem.restY) {
      crestItem.vy += 900 * deltaTime;
      crestItem.y += crestItem.vy * deltaTime;
      if (crestItem.y >= crestItem.restY && crestItem.vy > 0) {
        crestItem.y = crestItem.restY;
        crestItem.vy = 0;
      }
    }
    if (room === hallRoom && crestItem.vy === 0) {
      const crestBox = { x: crestItem.x - 12, y: crestItem.y - 16, width: 24, height: 28 };
      const touchingCrest = playerBox.x < crestBox.x + crestBox.width
        && playerBox.x + playerBox.width > crestBox.x
        && playerBox.y < crestBox.y + crestBox.height
        && playerBox.y + playerBox.height > crestBox.y;
      if (touchingCrest) {
        player.ironCrest = true;
        crestItem = null;
      }
    }
  }

  // No circles left: stand on the tall stone and fill all 8 circles again.
  if (player.health === 0) {
    const spot = findHighPlatform(room);
    placePlayer(player, spot.centerX, spot.top);
    player.health = 8;
    player.hurtTimer = 0;
    // Dying calms the boss, so his armor and weapons go back to normal.
    boss.angry = false;
  }

  drawCave();
  // Sitting, the boss is behind the chair. Standing, he is drawn later, in front.
  if (room === hallRoom && boss.health > 0 && !boss.standing) {
    drawBoss(ctx, boss);
  }
  drawLevel(ctx, room);
  if (room === cave) {
    for (const bug of bugs) {
      if (bug.health <= 0) {
        continue;
      }
      drawBug(ctx, bug);
      drawEnemyHealth(ctx, bug);
    }
    for (const flyer of flyers) {
      if (flyer.health <= 0) {
        continue;
      }
      drawFlyer(ctx, flyer);
      drawEnemyHealth(ctx, flyer);
    }
  }
  if (room === blankRoom) {
    for (const hopper of hoppers) {
      if (hopper.health <= 0) {
        continue;
      }
      drawHopper(ctx, hopper);
      drawEnemyHealth(ctx, hopper);
    }
    for (const hopper of waveHoppers) {
      if (hopper.health <= 0) {
        continue;
      }
      drawHopper(ctx, hopper);
      drawEnemyHealth(ctx, hopper);
    }
    for (const bug of waveBugs) {
      if (bug.health <= 0) {
        continue;
      }
      drawBug(ctx, bug);
      drawEnemyHealth(ctx, bug);
    }
    for (const flyer of blankFlyers) {
      if (flyer.health <= 0) {
        continue;
      }
      drawFlyer(ctx, flyer);
      drawEnemyHealth(ctx, flyer);
    }
  }
  if (room === hallRoom && boss.health > 0) {
    if (boss.standing) {
      drawBoss(ctx, boss);
    }
    drawBossShot(ctx, boss);
    drawEnemyHealth(ctx, boss);
  }
  // Blink for a moment after a hit so the touch is easy to see.
  const blinking = player.hurtTimer > 0 && Math.floor(player.hurtTimer * 10) % 2 === 0;
  if (!blinking) {
    drawPlayer(ctx, player);
    drawSlash(ctx, player);
    drawSwordCharge(ctx, player);
  }
  drawExplosions(ctx);
  drawParries(ctx);
  drawWave(ctx, player);
  drawLightning();
  drawSoulBall();
  if (room === cave && swordItem) {
    drawSwordItem(ctx, swordItem);
  }
  if (room === hallRoom && crestItem) {
    drawIronCrest(ctx, crestItem);
  }
  drawHeal(ctx, player);
  drawHealth(ctx, canvas.width, player.health);
  drawSpecial(ctx, canvas.width, player.special);
  drawFps(ctx, deltaTime);

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
