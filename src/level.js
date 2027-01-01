// Each character is one block you can edit.
// . = empty air
// # = solid stone
// P = where the knight starts (put P in the air, just above the floor)
// E = where a bug starts (put E in the air, just above the floor)
// F = a flying enemy (it hovers in that spot, it does not drop to the floor)
// H = a hopper (put H in the air, on the floor between two platforms)
// ^ = spikes (they hurt, but the knight can jump over them)
// s = a switch (not solid). S means that same switch is on.
// T = a closed trap door. t means that door is open.
// D = a big stone door. It is solid.
// After three chest-sword hits the door tiles become empty air, so the knight can walk through.
// c = a closed chest. C means that chest is open.
// R = a big throne. It is solid.
// G = cage bars. Solid. The frog room puts these over the left exit.

export const TILE_SIZE = 25;

const MAP = [
  "................................",
  "................................",
  ".............#...#..............",
  ".............#...#..............",
  ".............#.c.#..............",
  ".............#####..............",
  "................................",
  "...............F................",
  "................................",
  "................................",
  "................................",
  "................................",
  "................................",
  "............#######.............",
  "............#######.............",
  "..P.........#######.......E.....",
  "################################",
  "################################",
];

// A second screen. Empty air, with a floor so the knight can stand.
const BLANK = [
  "................................",
  "................................",
  "................................",
  "................................",
  "................................",
  "................................",
  "................................",
  ".............F..............F...",
  "................................",
  "................................",
  "................................",
  "................................",
  "................................",
  "............###............###..",
  "............###............###..",
  "............###.....H......###..",
  "################################",
  "################################",
];

export function createLevel() {
  return buildLevel(MAP);
}

export function createBlankRoom() {
  return buildLevel(BLANK);
}

// A third screen, to the left of the cave. Stairs go up to the left.
// The wall under the high platform stays closed. The stone door sits on the floor, against the left edge.
const CLIMB = [
  "................................",
  "................................",
  "................................",
  "................................",
  ".######.........................",
  ".######.........................",
  "................................",
  "..........####..................",
  "..........####..................",
  "................................",
  "####............####............",
  "DDD#............####............",
  "DDD#............................",
  "DDD#....................####....",
  "DDD#............................",
  "DDD#............................",
  "################################",
  "################################",
];

export function createClimbRoom() {
  return buildLevel(CLIMB);
}

// Behind the stone door. Jump at the open climb door to come here.
// A matching door on the right leads back after three chest-sword hits.
// A big throne sits on the left, across from the door.
const HALL = [
  "................................",
  "................................",
  "................................",
  "................................",
  "................................",
  "................................",
  "................................",
  "................................",
  "................................",
  "................................",
  "............................####",
  "RRRRR.......................#DDD",
  "RRRRR.......................#DDD",
  "RRRRR.......................#DDD",
  "RRRRR.......................#DDD",
  "RRRRR.......................#DDD",
  "################################",
  "################################",
];

export function createHallRoom() {
  const level = buildLevel(HALL);
  // Cloth banners hang on the hall walls. They are not solid.
  level.hallBanners = true;
  resetChandelier(level);
  return level;
}

// True after the chest sword has opened this room's stone door.
export function doorIsOpen(level) {
  return level.doorOpen === true;
}

// True when the knight's body overlaps the open door's own rectangle.
export function insideDoorHitbox(level, box) {
  if (!doorIsOpen(level) || !level.doorRect) {
    return false;
  }

  const door = level.doorRect;
  return box.x < door.x + door.width
    && box.x + box.width > door.x
    && box.y < door.y + door.height
    && box.y + box.height > door.y;
}

// Above the stairs. The hole on the left drops back onto the highest step.
// One floor wall stands before the spikes. Another stands after them.
const UPPER = [
  "...................##...........",
  "...................##...........",
  "...................##...........",
  "...................##...........",
  "...................##...........",
  "...................##...........",
  "...................##...........",
  "...................##...........",
  "...................##...........",
  "...................##...........",
  "...................##...........",
  "...........##......##.........##",
  "...........##......^^.........##",
  "...........##.................##",
  "...........##.................##",
  "...........##......^^.........##",
  "#......#########################",
  "#......#########################",
];

export function createUpperRoom() {
  return buildLevel(UPPER);
}

// The second upper room, to the right of the first one.
// Stepping stones lead to the switch. The safe patch is a trap door.
const RIGHT = [
  "................................",
  "................................",
  "................................",
  "................................",
  "................................",
  "................................",
  "................................",
  "................................",
  "................................",
  "................................",
  "..........##....................",
  "##........##....................",
  "##...##.........................",
  "##...##........##...............",
  "##.............##....##.........",
  "##^^^^^^^^^^^^^^^....^^^^^....s.",
  "#################TTTT###########",
  "#################TTTT###########",
];

export function createRightRoom() {
  return buildLevel(RIGHT);
}

function buildLevel(source) {
  const rows = source.map((row) => row.split(""));
  let spawnX = 50;
  let spawnFeetY = 400;
  const enemies = [];

  for (let row = 0; row < rows.length; row += 1) {
    for (let col = 0; col < rows[row].length; col += 1) {
      const cell = rows[row][col];
      if (cell === "F") {
        enemies.push({
          kind: "flyer",
          x: col * TILE_SIZE,
          y: row * TILE_SIZE,
        });
        rows[row][col] = ".";
        continue;
      }
      if (cell !== "P" && cell !== "E" && cell !== "H") {
        continue;
      }

      // Stand on the first stone block below this marker.
      let feetRow = row + 1;
      while (feetRow < rows.length && rows[feetRow][col] !== "#") {
        feetRow += 1;
      }

      const spot = { x: col * TILE_SIZE, feetY: feetRow * TILE_SIZE };
      if (cell === "P") {
        spawnX = spot.x;
        spawnFeetY = spot.feetY;
      } else if (cell === "H") {
        enemies.push({ kind: "hopper", x: spot.x, feetY: spot.feetY });
      } else {
        enemies.push(spot);
      }
      rows[row][col] = ".";
    }
  }

  return {
    rows,
    spawnX,
    spawnFeetY,
    enemies,
    doorShake: 0,
    doorShakeAge: 0,
    // How many chest-sword hits the door has taken. Three hits open it.
    doorHits: 0,
    // True while this swing is still touching the door, so one swing counts once.
    doorAttackLatched: false,
    // After the door opens, its tiles are gone and only this rect is drawn.
    doorOpen: false,
    doorRect: null,
    // True while the boss fight keeps the door shut.
    doorLocked: false,
  };
}

// The chest and the stone cage above the first flyer. They vanish after the sword is taken and the knight leaves.
// A stone platform stays where the cage floor was.
// The frog room exit is the left edge. Cage bars fill that column above the floor.
const FROG_CAGE_COL = 0;
const FROG_CAGE_TOP = 0;
const FROG_CAGE_BOTTOM = 15;

export function closeFrogCage(level) {
  for (let row = FROG_CAGE_TOP; row <= FROG_CAGE_BOTTOM; row += 1) {
    level.rows[row][FROG_CAGE_COL] = "G";
  }
}

export function openFrogCage(level) {
  for (let row = FROG_CAGE_TOP; row <= FROG_CAGE_BOTTOM; row += 1) {
    if (level.rows[row][FROG_CAGE_COL] === "G") {
      level.rows[row][FROG_CAGE_COL] = ".";
    }
  }
}

export function frogCageClosed(level) {
  return level.rows[FROG_CAGE_TOP][FROG_CAGE_COL] === "G";
}

// The left stone block in the frog room. The cage waits until the knight lines up with it.
export function firstFrogPillar(level) {
  const row = level.rows.length - 3;
  const line = level.rows[row];
  for (let col = 0; col < line.length; col += 1) {
    if (line[col] !== "#") {
      continue;
    }
    let width = 0;
    while (col + width < line.length && line[col + width] === "#") {
      width += 1;
    }
    return { x: col * TILE_SIZE, width: width * TILE_SIZE };
  }
  return null;
}

export function removeChestCage(level) {
  for (let row = 2; row <= 5; row += 1) {
    for (let col = 13; col <= 17; col += 1) {
      const cell = level.rows[row][col];
      if (cell === "#" || cell === "c" || cell === "C") {
        level.rows[row][col] = ".";
      }
    }
  }
  for (let col = 13; col <= 17; col += 1) {
    level.rows[5][col] = "#";
  }
}

// The top of the tallest stone the knight can stand on.
export function findHighPlatform(level) {
  let top = null;
  let left = 0;
  let right = 0;

  for (let row = 0; row < level.rows.length; row += 1) {
    for (let col = 0; col < level.rows[row].length; col += 1) {
      if (!isSolid(level, col, row) || isSolid(level, col, row - 1)) {
        continue;
      }

      const y = row * TILE_SIZE;
      // A ceiling block is too high to stand on. Keep the floor as the respawn spot.
      if (y < 40) {
        continue;
      }
      const x = col * TILE_SIZE;
      if (top === null || y < top) {
        top = y;
        left = x;
        right = x + TILE_SIZE;
      } else if (y === top) {
        if (x < left) {
          left = x;
        }
        if (x + TILE_SIZE > right) {
          right = x + TILE_SIZE;
        }
      }
    }
  }

  return { top, centerX: (left + right) / 2 };
}

function isSolid(level, col, row) {
  if (row < 0 || col < 0 || row >= level.rows.length) {
    return false;
  }
  const line = level.rows[row];
  if (col >= line.length) {
    return false;
  }
  return line[col] === "#" || line[col] === "T" || line[col] === "D" || line[col] === "R" || line[col] === "G";
}

// The stone frame around a door is thinner than a whole block.
const FRAME = 8;

function cellAt(level, col, row) {
  if (row < 0 || col < 0 || row >= level.rows.length || col >= level.rows[row].length) {
    return "";
  }
  return level.rows[row][col];
}

function isDoorCell(cell) {
  return cell === "D";
}

// True for a closed door tile, or for the empty space where an open door used to be.
function isDoorSpace(level, col, row) {
  if (isDoorCell(cellAt(level, col, row))) {
    return true;
  }
  if (!level.doorOpen || !level.doorRect) {
    return false;
  }
  const x = col * TILE_SIZE + TILE_SIZE / 2;
  const y = row * TILE_SIZE + TILE_SIZE / 2;
  const door = level.doorRect;
  return x >= door.x
    && x < door.x + door.width
    && y >= door.y
    && y < door.y + door.height;
}

// Clears the door body and its posts. Safe to call again if the door is already open.
export function openStoneDoor(level) {
  if (level.doorOpen) {
    return;
  }

  let left = Infinity;
  let right = -Infinity;
  let top = Infinity;
  let bottom = -Infinity;
  const doorRows = [];

  for (let row = 0; row < level.rows.length; row += 1) {
    const mapRow = level.rows[row];
    let rowHasDoor = false;
    for (let col = 0; col < mapRow.length; col += 1) {
      if (mapRow[col] !== "D") {
        continue;
      }
      rowHasDoor = true;
      const x = col * TILE_SIZE;
      const y = row * TILE_SIZE;
      if (x < left) {
        left = x;
      }
      if (x + TILE_SIZE > right) {
        right = x + TILE_SIZE;
      }
      if (y < top) {
        top = y;
      }
      if (y + TILE_SIZE > bottom) {
        bottom = y + TILE_SIZE;
      }
      // Delete the door body hitbox.
      mapRow[col] = ".";
    }
    if (rowHasDoor) {
      doorRows.push(row);
    }
  }

  // Also delete the thin stone posts on the left or right of the door.
  // Those frames were still solid and blocked the opening.
  if (right > left) {
    const colStart = Math.floor(left / TILE_SIZE);
    const colEnd = Math.floor((right - 1) / TILE_SIZE);
    for (const row of doorRows) {
      const mapRow = level.rows[row];
      const leftPost = colStart - 1;
      const rightPost = colEnd + 1;
      if (leftPost >= 0 && mapRow[leftPost] === "#") {
        mapRow[leftPost] = ".";
      }
      if (rightPost < mapRow.length && mapRow[rightPost] === "#") {
        mapRow[rightPost] = ".";
      }
    }

    level.doorRect = {
      x: left,
      y: top,
      width: right - left,
      height: bottom - top,
    };
  }
  level.doorOpen = true;
  level.doorHits = DOOR_HITS_TO_OPEN;
  level.doorShake = 0;
  level.doorLocked = false;
}

// Put the stone door and its thin post back. Used when the boss fight starts.
export function closeStoneDoor(level) {
  if (!level.doorOpen || !level.doorRect) {
    return;
  }

  const door = level.doorRect;
  const colStart = Math.floor(door.x / TILE_SIZE);
  const colEnd = Math.floor((door.x + door.width - 1) / TILE_SIZE);
  const rowStart = Math.floor(door.y / TILE_SIZE);
  const rowEnd = Math.floor((door.y + door.height - 1) / TILE_SIZE);
  // The thin post sits on the inner side of the door.
  const postCol = door.x > 0 ? colStart - 1 : colEnd + 1;

  for (let row = rowStart; row <= rowEnd; row += 1) {
    const mapRow = level.rows[row];
    for (let col = colStart; col <= colEnd; col += 1) {
      mapRow[col] = "D";
    }
    if (postCol >= 0 && postCol < mapRow.length) {
      mapRow[postCol] = "#";
    }
  }

  level.doorOpen = false;
  level.doorHits = 0;
  level.doorShake = 0;
  level.doorLocked = true;
}

// A thin side post hugging the door. Stone above the door stays a full platform.
function doorFrameRect(level, col, row) {
  if (cellAt(level, col, row) !== "#") {
    return null;
  }

  const x = col * TILE_SIZE;
  const y = row * TILE_SIZE;
  const rightIsDoor = isDoorSpace(level, col + 1, row);
  const leftIsDoor = isDoorSpace(level, col - 1, row);

  if (rightIsDoor) {
    return { x: x + TILE_SIZE - FRAME, y, width: FRAME, height: TILE_SIZE };
  }
  if (leftIsDoor) {
    return { x, y, width: FRAME, height: TILE_SIZE };
  }
  return null;
}
export function tilesTouching(level, box) {
  const tiles = [];
  const colStart = Math.floor(box.x / TILE_SIZE);
  const colEnd = Math.floor((box.x + box.width - 0.01) / TILE_SIZE);
  const rowStart = Math.floor(box.y / TILE_SIZE);
  const rowEnd = Math.floor((box.y + box.height - 0.01) / TILE_SIZE);

  for (let row = rowStart; row <= rowEnd; row += 1) {
    for (let col = colStart; col <= colEnd; col += 1) {
      if (!isSolid(level, col, row)) {
        continue;
      }
      // The throne is only solid where the stone is drawn, so the knight can reach the seat.
      if (cellAt(level, col, row) === "R") {
        continue;
      }
      const frame = doorFrameRect(level, col, row);
      tiles.push(frame || {
        x: col * TILE_SIZE,
        y: row * TILE_SIZE,
        width: TILE_SIZE,
        height: TILE_SIZE,
      });
    }
  }

  const throne = throneCollision(level);
  if (throne) {
    for (const piece of throne) {
      if (overlapsBox(box, piece)) {
        tiles.push(piece);
      }
    }
  }

  // The hall chandelier is a thin iron bar the knight can stand on.
  // It only appears in the second part of the boss fight.
  if (level.hallBanners) {
    const bar = chandelierBar(level);
    if (level.chandelierVisible && overlapsBox(box, bar)) {
      tiles.push(bar);
    }
    // The empty seat is a place the knight can stand.
    const seat = throneSeat();
    if (overlapsBox(box, seat)) {
      tiles.push(seat);
    }
  }

  return tiles;
}

// Top of the iron arms. Higher in the hall, still a place the knight can stand.
function chandelierBar(level) {
  // oneWay lets the knight jump up through it and land on top.
  const y = level && level.chandelierY != null ? level.chandelierY : 200;
  return { x: 342, y, width: 116, height: 6, oneWay: true };
}

// Put the chandelier back on the ceiling.
export function resetChandelier(level) {
  level.chandelierY = 200;
  level.chandelierVy = 0;
  level.chandelierFalling = false;
  level.chandelierDown = false;
  level.chandelierJustLanded = false;
  level.chandelierAge = 0;
  // Hidden until the second health bar starts.
  level.chandelierVisible = false;
}

// The second boss bar makes the chandelier appear, hanging from the ceiling.
export function showChandelier(level) {
  resetChandelier(level);
  level.chandelierVisible = true;
}

// An attack on the chandelier knocks it loose.
export function dropChandelier(level) {
  if (level.chandelierFalling || level.chandelierDown) {
    return;
  }
  level.chandelierFalling = true;
  level.chandelierVy = 40;
  level.chandelierAge = 0;
}

// The loose chandelier falls, and the knight rides it down if he is standing on it.
export function updateChandelierFall(level, player, deltaTime) {
  // The crush only lasts for the landing frame, not after the iron is on the floor.
  level.chandelierJustLanded = false;
  if (!level.chandelierFalling) {
    return;
  }
  const before = level.chandelierY;
  level.chandelierVy += 1300 * deltaTime;
  level.chandelierY += level.chandelierVy * deltaTime;
  const floorY = 400 - 6;
  if (level.chandelierY >= floorY) {
    level.chandelierY = floorY;
    level.chandelierVy = 0;
    level.chandelierFalling = false;
    level.chandelierDown = true;
    level.chandelierJustLanded = true;
  }
  const bar = chandelierBar(level);
  const feet = player.y + 36;
  const sameX = player.x < bar.x + bar.width && player.x + 22 > bar.x;
  if (sameX && Math.abs(feet - before) <= 8) {
    player.y += level.chandelierY - before;
    player.vy = 0;
    player.onGround = true;
  }
}

// True only while the chandelier is falling onto the boss.
export function chandelierHitsBoss(level, boss) {
  if (!level.chandelierVisible) {
    return false;
  }
  if (!level.chandelierFalling && !level.chandelierJustLanded) {
    return false;
  }
  const bar = chandelierBar(level);
  const sameX = boss.x < bar.x + bar.width && boss.x + boss.width > bar.x;
  if (!sameX) {
    return false;
  }
  // Wait until the iron reaches the boss.
  return bar.y + bar.height >= boss.y && bar.y <= boss.y + boss.height;
}

// True when the knight's feet are standing on the hall chandelier.
export function knightOnChandelier(box, level) {
  if (!level.chandelierVisible) {
    return false;
  }
  const bar = chandelierBar(level);
  const feet = box.y + box.height;
  const sameX = box.x < bar.x + bar.width && box.x + box.width > bar.x;
  return sameX && Math.abs(feet - bar.y) <= 4;
}

// The throne seat, to the right of the tall back. oneWay lets him jump up onto it.
function throneSeat() {
  return { x: 48, y: 353, width: 70, height: 8, oneWay: true };
}

// True when the knight is sitting on the throne seat.
export function knightOnThrone(box) {
  const seat = throneSeat();
  const feet = box.y + box.height;
  const sameX = box.x < seat.x + seat.width && box.x + box.width > seat.x;
  return sameX && Math.abs(feet - seat.y) <= 4;
}

// Solid parts of the throne: the tall back and the base. The seat stays open.
function throneCollision(level) {
  for (let row = 0; row < level.rows.length; row += 1) {
    for (let col = 0; col < level.rows[row].length; col += 1) {
      if (level.rows[row][col] !== "R") {
        continue;
      }
      const above = row > 0 && level.rows[row - 1][col] === "R";
      const left = col > 0 && level.rows[row][col - 1] === "R";
      if (above || left) {
        continue;
      }
      const x = col * TILE_SIZE;
      const y = row * TILE_SIZE;
      return [
        { x: x + 6, y, width: 42, height: 105 },
        { x, y: y + 105, width: 125, height: 20 },
      ];
    }
  }
  return null;
}

export function touchesSpike(level, box) {
  const colStart = Math.floor(box.x / TILE_SIZE);
  const colEnd = Math.floor((box.x + box.width - 0.01) / TILE_SIZE);
  const rowStart = Math.floor(box.y / TILE_SIZE);
  const rowEnd = Math.floor((box.y + box.height - 0.01) / TILE_SIZE);

  for (let row = rowStart; row <= rowEnd; row += 1) {
    if (row < 0 || row >= level.rows.length) {
      continue;
    }
    const line = level.rows[row];
    for (let col = colStart; col <= colEnd; col += 1) {
      if (col < 0 || col >= line.length || line[col] !== "^") {
        continue;
      }
      // Floor tips start a little above the ground. Ceiling tips stop a little below the stone.
      const pointingDown = isSolid(level, col, row - 1);
      const tooth = {
        x: col * TILE_SIZE + 3,
        y: row * TILE_SIZE + (pointingDown ? 0 : 8),
        width: TILE_SIZE - 6,
        height: TILE_SIZE - 8,
      };
      const hit = box.x < tooth.x + tooth.width
        && box.x + box.width > tooth.x
        && box.y < tooth.y + tooth.height
        && box.y + box.height > tooth.y;
      if (hit) {
        return true;
      }
    }
  }
  return false;
}

// The lever the knight is touching, so walking through it flips only once.
let heldSwitch = null;

// A switch tile under the knight, or null if he is not on one.
export function switchAt(level, box) {
  const colStart = Math.floor(box.x / TILE_SIZE);
  const colEnd = Math.floor((box.x + box.width - 0.01) / TILE_SIZE);
  const rowStart = Math.floor(box.y / TILE_SIZE);
  const rowEnd = Math.floor((box.y + box.height - 0.01) / TILE_SIZE);

  for (let row = rowStart; row <= rowEnd; row += 1) {
    if (row < 0 || row >= level.rows.length) {
      continue;
    }
    const line = level.rows[row];
    for (let col = colStart; col <= colEnd; col += 1) {
      if (col < 0 || col >= line.length) {
        continue;
      }
      if (line[col] === "s" || line[col] === "S") {
        return { col, row };
      }
    }
  }
  return null;
}

// Flip one switch. Off is "s". On is "S". The trap door follows the switch.
export function flipSwitch(level, col, row) {
  const line = level.rows[row];
  if (line[col] === "s") {
    line[col] = "S";
  } else if (line[col] === "S") {
    line[col] = "s";
  } else {
    return;
  }
  const open = line[col] === "S";
  for (const mapRow of level.rows) {
    for (let i = 0; i < mapRow.length; i += 1) {
      if (mapRow[i] === "T" || mapRow[i] === "t") {
        mapRow[i] = open ? "t" : "T";
      }
    }
  }
}

export function useSwitch(level, box) {
  const spot = switchAt(level, box);
  const key = spot ? spot.col + ":" + spot.row : null;
  if (spot && key !== heldSwitch) {
    flipSwitch(level, spot.col, spot.row);
  }
  heldSwitch = key;
}

function drawSwitch(ctx, x, y, on) {
  // A stone block on the floor, with a metal lever and a round handle.
  const floor = y + TILE_SIZE;
  const pivotX = x + 12;
  const pivotY = floor - 16;
  ctx.fillStyle = "#2d333b";
  ctx.fillRect(x - 2, pivotY, 29, 16);
  ctx.fillStyle = "#484f58";
  ctx.fillRect(x - 2, pivotY, 29, 3);

  const angle = on ? -0.85 : Math.PI + 0.85;
  const handleX = pivotX + Math.cos(angle) * 28;
  const handleY = pivotY + Math.sin(angle) * 28;
  const metal = on ? "#e6edf3" : "#9aa0a6";

  ctx.save();
  ctx.strokeStyle = metal;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(pivotX, pivotY);
  ctx.lineTo(handleX, handleY);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = metal;
  ctx.beginPath();
  ctx.arc(handleX, handleY, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#9aa0a6";
  ctx.beginPath();
  ctx.arc(pivotX, pivotY, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#2d333b";
  ctx.beginPath();
  ctx.arc(pivotX, pivotY, 2, 0, Math.PI * 2);
  ctx.fill();
}

function overlapsBox(a, b) {
  return a.x < b.x + b.width
    && a.x + a.width > b.x
    && a.y < b.y + b.height
    && a.y + a.height > b.y;
}

function chestBox(col, row) {
  return {
    x: col * TILE_SIZE - 8,
    y: row * TILE_SIZE + 2,
    width: 41,
    height: 23,
  };
}

// A sword or wave that touches a closed chest pops the lid open.
export function hitChest(level, attackBoxes) {
  for (let row = 0; row < level.rows.length; row += 1) {
    for (let col = 0; col < level.rows[row].length; col += 1) {
      if (level.rows[row][col] !== "c") {
        continue;
      }
      const chest = chestBox(col, row);
      for (const box of attackBoxes) {
        if (box && overlapsBox(chest, box)) {
          level.rows[row][col] = "C";
          return {
            x: col * TILE_SIZE + TILE_SIZE / 2,
            y: row * TILE_SIZE + 12,
            // Floats in the open top of the box, above the knight's head.
            restY: row * TILE_SIZE - 52,
          };
        }
      }
    }
  }
}

const DOOR_SHAKE = 0.45;
const DOOR_HITS_TO_OPEN = 3;

// True when this solid tile is the door or its thin frame.
// The slash uses this so the door does not bounce the knight away.
export function tileBelongsToDoor(level, tile) {
  const col = Math.floor((tile.x + 0.01) / TILE_SIZE);
  const row = Math.floor((tile.y + 0.01) / TILE_SIZE);
  if (cellAt(level, col, row) === "D") {
    return true;
  }
  return doorFrameRect(level, col, row) !== null;
}

function hitsDoor(level, box) {
  if (!box) {
    return false;
  }
  for (let row = 0; row < level.rows.length; row += 1) {
    for (let col = 0; col < level.rows[row].length; col += 1) {
      const cell = level.rows[row][col];
      if (cell === "D") {
        const doorTile = {
          x: col * TILE_SIZE,
          y: row * TILE_SIZE,
          width: TILE_SIZE,
          height: TILE_SIZE,
        };
        if (overlapsBox(doorTile, box)) {
          return true;
        }
      }
      const frame = doorFrameRect(level, col, row);
      if (frame && overlapsBox(frame, box)) {
        return true;
      }
    }
  }
  return false;
}

// A sword or wave that touches the door makes it rattle.
// Only the chest sword counts toward opening, and one swing counts as one hit.
export function hitDoor(level, attackBoxes, playerBox, goldSword) {
  const swinging = attackBoxes.some((box) => box);
  const attackTouching = attackBoxes.some((box) => hitsDoor(level, box));
  const playerTouching = playerBox && swinging && hitsDoor(level, playerBox);
  if (!attackTouching && !playerTouching) {
    level.doorAttackLatched = false;
    return false;
  }

  level.doorShake = DOOR_SHAKE;

  // During the boss fight the door can rattle, but it stays shut.
  if (level.doorLocked) {
    return false;
  }

  // The old sword can shake the door, but only the chest sword can open it.
  // Standing against the door while swinging also counts, so the hit is easy to land.
  if (!goldSword || (!attackTouching && !playerTouching)) {
    return false;
  }
  if (level.doorAttackLatched) {
    return false;
  }
  level.doorAttackLatched = true;
  level.doorHits += 1;
  if (level.doorHits >= DOOR_HITS_TO_OPEN) {
    openStoneDoor(level);
    return true;
  }
  return false;
}

export function updateDoorShake(level, deltaTime) {
  if (level.doorShake > 0) {
    level.doorShake = Math.max(0, level.doorShake - deltaTime);
    level.doorShakeAge += deltaTime;
  }
}

function drawChest(ctx, x, y, open) {
  const left = x - 8;
  const top = y + 2;
  const width = 41;
  const bodyTop = top + 10;
  ctx.fillStyle = "#6b4423";
  ctx.fillRect(left, bodyTop, width, 13);
  ctx.fillStyle = "#e6c35c";
  ctx.fillRect(left, bodyTop, 4, 4);
  ctx.fillRect(left + width - 4, bodyTop, 4, 4);
  ctx.fillRect(left, bodyTop + 9, 4, 4);
  ctx.fillRect(left + width - 4, bodyTop + 9, 4, 4);
  ctx.fillRect(left, bodyTop + 5, width, 3);
  ctx.fillStyle = "#fff1c2";
  ctx.fillRect(left + 10, bodyTop + 5, 3, 3);
  ctx.fillRect(left + width - 13, bodyTop + 5, 3, 3);
  if (open) {
    ctx.save();
    ctx.translate(left, bodyTop);
    ctx.rotate(-1.15);
    ctx.fillStyle = "#8a5a2b";
    ctx.fillRect(0, -10, width, 10);
    ctx.fillStyle = "#e6c35c";
    ctx.fillRect(0, -10, width, 3);
    ctx.fillRect(0, -4, width, 2);
    ctx.fillRect(6, -8, 3, 3);
    ctx.fillRect(width - 9, -8, 3, 3);
    ctx.restore();
    ctx.fillStyle = "#e6edf3";
    ctx.fillRect(left + 16, bodyTop + 4, 9, 5);
    return;
  }
  ctx.fillStyle = "#8a5a2b";
  ctx.fillRect(left, top, width, 10);
  ctx.fillStyle = "#e6c35c";
  ctx.fillRect(left, top, width, 3);
  ctx.fillRect(left, top + 7, width, 2);
  ctx.fillRect(left + 6, top + 3, 3, 3);
  ctx.fillRect(left + width - 9, top + 3, 3, 3);
  ctx.fillRect(left + 17, top + 8, 7, 6);
  ctx.fillStyle = "#1a100c";
  ctx.fillRect(left + 19, top + 10, 3, 3);
}

function drawDoorCracks(ctx, width, height, hits) {
  if (hits <= 0) {
    return;
  }
  // Bright cracks so each chest-sword hit is easy to see.
  ctx.strokeStyle = "#ffe14a";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(width * 0.35, height * 0.15);
  ctx.lineTo(width * 0.45, height * 0.45);
  ctx.lineTo(width * 0.3, height * 0.7);
  ctx.stroke();
  if (hits >= 2) {
    ctx.beginPath();
    ctx.moveTo(width * 0.65, height * 0.2);
    ctx.lineTo(width * 0.55, height * 0.5);
    ctx.lineTo(width * 0.7, height * 0.8);
    ctx.stroke();
  }
}

// The post sits on the inner side, so a left door and a right door match.
function doorPostOnLeft(level) {
  if (level.doorOpen && level.doorRect) {
    return level.doorRect.x > 0;
  }
  for (let row = 0; row < level.rows.length; row += 1) {
    for (let col = 0; col < level.rows[row].length; col += 1) {
      if (level.rows[row][col] === "D") {
        return col > 0;
      }
    }
  }
  return false;
}

function drawStoneDoor(ctx, x, y, width, height, open, hits, postOnLeft) {
  ctx.save();
  ctx.translate(x, y);

  // A thin post on the inner side. No block on top of the door.
  ctx.fillStyle = "#2d333b";
  if (postOnLeft) {
    ctx.fillRect(-FRAME, 0, FRAME, height);
  } else {
    ctx.fillRect(width, 0, FRAME, height);
  }

  if (open) {
    // A dark hole where the door used to be.
    ctx.fillStyle = "#010409";
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
    return;
  }

  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#161b22";
  ctx.fillRect(0, 0, width, 5);
  ctx.fillRect(0, height - 5, width, 5);
  ctx.fillRect(0, 0, 5, height);
  ctx.fillRect(width - 5, 0, 5, height);

  const innerX = 8;
  const innerY = 8;
  const innerW = width - 16;
  const innerH = height - 16;
  ctx.fillStyle = "#3d4652";
  ctx.fillRect(innerX, innerY, innerW, innerH);
  ctx.fillStyle = "#0d1117";
  ctx.fillRect(width / 2 - 2, innerY, 4, innerH);
  ctx.fillStyle = "#484f58";
  ctx.fillRect(innerX, innerY + 28, innerW, 5);
  ctx.fillRect(innerX, innerY + innerH - 36, innerW, 5);

  const cx = width / 2;
  const cy = height / 2;
  ctx.fillStyle = "#8b949e";
  ctx.beginPath();
  ctx.arc(cx, cy, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#1a100c";
  ctx.beginPath();
  ctx.arc(cx, cy, 3, 0, Math.PI * 2);
  ctx.fill();
  drawDoorCracks(ctx, width, height, hits);
  ctx.restore();
}

// A big stone throne. The knight cannot walk through it.
// The tall back is on the left, so the seat faces right.
function drawThrone(ctx, x, y, width, height) {
  const baseY = y + height - 20;

  // Wide base, so the solid throne matches the picture.
  ctx.fillStyle = "#161b22";
  ctx.fillRect(x, baseY, width, 20);
  ctx.fillStyle = "#2d333b";
  ctx.fillRect(x + 3, baseY + 3, width - 6, 14);

  // Tall back on the left, with a point on top. The boss sits against this.
  ctx.fillStyle = "#2d333b";
  ctx.fillRect(x + 4, y + 16, 40, baseY - y - 16);
  ctx.fillRect(x + 12, y + 4, 24, 16);
  ctx.fillRect(x + 18, y, 12, 10);
  ctx.fillStyle = "#e6c35c";
  ctx.fillRect(x + 4, y + 28, 40, 5);
  ctx.fillRect(x + 20, y + 8, 8, 8);

  // The seat is behind him. The near arm is drawn later, in front of his legs.
  ctx.fillStyle = "#3d4652";
  ctx.fillRect(x + 40, y + 78, 78, 22);
  ctx.fillStyle = "#484f58";
  ctx.fillRect(x + 40, y + 78, 78, 4);

  drawThroneSeat(ctx, x, y, width, height);
}

// The near arm and the front of the seat. Drawn after the boss so he sits inside the chair.
function drawThroneSeat(ctx, x, y, width, height) {
  const baseY = y + height - 20;
  // Thick arm across the front of his lap.
  ctx.fillStyle = "#2d333b";
  ctx.fillRect(x + 42, y + 62, 70, 18);
  ctx.fillStyle = "#e6c35c";
  ctx.fillRect(x + 42, y + 62, 70, 3);
  // Front corner of the chair, so his legs sit behind it.
  ctx.fillStyle = "#3d4652";
  ctx.fillRect(x + 96, y + 78, 22, baseY - y - 78);
  ctx.fillStyle = "#484f58";
  ctx.fillRect(x + 96, y + 78, 22, 3);
}

export function drawThroneFront(ctx, level) {
  for (let row = 0; row < level.rows.length; row += 1) {
    for (let col = 0; col < level.rows[row].length; col += 1) {
      if (level.rows[row][col] !== "R") {
        continue;
      }
      const above = row > 0 && level.rows[row - 1][col] === "R";
      const left = col > 0 && level.rows[row][col - 1] === "R";
      if (above || left) {
        continue;
      }
      let width = 0;
      while (col + width < level.rows[row].length && level.rows[row][col + width] === "R") {
        width += 1;
      }
      let height = 0;
      while (row + height < level.rows.length && level.rows[row + height][col] === "R") {
        height += 1;
      }
      drawThroneSeat(ctx, col * TILE_SIZE, row * TILE_SIZE, width * TILE_SIZE, height * TILE_SIZE);
      return;
    }
  }
}

function drawTrapDoor(ctx, x, y, open) {
  if (open) {
    ctx.fillStyle = "#010409";
    ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
    return;
  }
  ctx.fillStyle = "#2d333b";
  ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
  ctx.fillStyle = "#0d1117";
  ctx.fillRect(x + 11, y, 3, TILE_SIZE);
}

function drawSpike(ctx, x, y, pointingDown) {
  const base = pointingDown ? y : y + TILE_SIZE;
  const tip = pointingDown ? y + TILE_SIZE - 8 : y + 8;
  ctx.fillStyle = "#e6edf3";
  ctx.beginPath();
  ctx.moveTo(x + 4, base);
  ctx.lineTo(x + 8, tip);
  ctx.lineTo(x + 12, base);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + 13, base);
  ctx.lineTo(x + 17, tip);
  ctx.lineTo(x + 21, base);
  ctx.fill();
}

// A tall cloth banner with a stone rod and a pointed tip.
function drawBanner(ctx, x, y, cloth, stripe) {
  ctx.fillStyle = "#8b949e";
  ctx.fillRect(x - 4, y, 30, 4);
  ctx.fillStyle = cloth;
  ctx.fillRect(x, y + 4, 22, 78);
  ctx.beginPath();
  ctx.moveTo(x, y + 82);
  ctx.lineTo(x + 11, y + 98);
  ctx.lineTo(x + 22, y + 82);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = stripe;
  ctx.fillRect(x + 8, y + 18, 6, 42);
}

function drawHallBanners(ctx) {
  // Red on the left wall, gold on the right wall. Both sit above the throne and the door.
  drawBanner(ctx, 36, 56, "#a32030", "#e6c35c");
  drawBanner(ctx, 742, 56, "#e6c35c", "#a32030");
}

// An iron chandelier with three candles. It hangs in the middle of the hall.
function drawHallChandelier(ctx, level) {
  const cx = 400;
  const bar = chandelierBar(level);
  const hanging = !level.chandelierFalling && !level.chandelierDown;
  // A small sway while the knight stands on the hanging bar.
  const sway = hanging ? Math.sin((level.chandelierAge || 0) * 10) * 0.03 : 0;
  ctx.save();
  ctx.translate(cx, 36);
  ctx.rotate(sway);
  ctx.translate(-cx, -36);
  // The chain reaches the iron bar only while the chandelier is still hanging.
  ctx.fillStyle = "#8b949e";
  if (hanging) {
    ctx.fillRect(cx - 2, 36, 4, bar.y - 50);
  }
  ctx.fillRect(cx - 12, bar.y - 16, 24, 6);
  // Wider iron arms.
  ctx.fillRect(bar.x, bar.y, bar.width, bar.height);
  ctx.fillRect(cx - 36, bar.y - 8, 6, 18);
  ctx.fillRect(cx + 30, bar.y - 8, 6, 18);
  // The gold middle piece sits on the middle candle. Hide it when the flames go out,
  // otherwise that candle still looks lit.
  if (hanging) {
    ctx.fillStyle = "#e6c35c";
    ctx.fillRect(cx - 7, bar.y - 6, 14, 14);
  }

  const candles = [cx - 54, cx, cx + 54];
  for (const x of candles) {
    ctx.fillStyle = "#e6edf3";
    ctx.fillRect(x - 5, bar.y + 6, 10, 18);
    // The flames go out as soon as the chandelier starts to fall.
    if (hanging) {
      ctx.fillStyle = "#ffe14a";
      ctx.beginPath();
      ctx.moveTo(x, bar.y - 10);
      ctx.lineTo(x + 6, bar.y + 6);
      ctx.lineTo(x - 6, bar.y + 6);
      ctx.closePath();
      ctx.fill();
    } else {
      // A tiny dark wick stays on each blown-out candle.
      ctx.fillStyle = "#1a100c";
      ctx.fillRect(x - 1, bar.y + 2, 2, 4);
    }
  }
  ctx.restore();
}

// The chandelier only sways while the knight is standing on it.
export function updateChandelierShake(level, shaking, deltaTime) {
  if (!shaking) {
    level.chandelierAge = 0;
    return;
  }
  level.chandelierAge = (level.chandelierAge || 0) + deltaTime;
}

// Dark bars with a lighter metal edge, so the closed exit looks like a cage.
function drawCageBars(ctx, x, y) {
  ctx.fillStyle = "#161b22";
  ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
  ctx.fillStyle = "#8b949e";
  ctx.fillRect(x + 4, y, 3, TILE_SIZE);
  ctx.fillRect(x + 11, y, 3, TILE_SIZE);
  ctx.fillRect(x + 18, y, 3, TILE_SIZE);
  ctx.fillRect(x, y + 11, TILE_SIZE, 3);
}

export function drawLevel(ctx, level) {
  if (level.doorOpen && level.doorRect) {
    drawStoneDoor(
      ctx,
      level.doorRect.x,
      level.doorRect.y,
      level.doorRect.width,
      level.doorRect.height,
      true,
      level.doorHits,
      doorPostOnLeft(level),
    );
  }

  for (let row = 0; row < level.rows.length; row += 1) {
    for (let col = 0; col < level.rows[row].length; col += 1) {
      if (level.rows[row][col] === "^") {
        const pointingDown = isSolid(level, col, row - 1);
        drawSpike(ctx, col * TILE_SIZE, row * TILE_SIZE, pointingDown);
        continue;
      }
      if (level.rows[row][col] === "s" || level.rows[row][col] === "S") {
        drawSwitch(ctx, col * TILE_SIZE, row * TILE_SIZE, level.rows[row][col] === "S");
        continue;
      }
      if (level.rows[row][col] === "c" || level.rows[row][col] === "C") {
        drawChest(ctx, col * TILE_SIZE, row * TILE_SIZE, level.rows[row][col] === "C");
        continue;
      }
      if (level.rows[row][col] === "D") {
        const above = row > 0 && level.rows[row - 1][col] === "D";
        const left = col > 0 && level.rows[row][col - 1] === "D";
        if (!above && !left) {
          let width = 0;
          while (col + width < level.rows[row].length && level.rows[row][col + width] === "D") {
            width += 1;
          }
          let height = 0;
          while (row + height < level.rows.length && level.rows[row + height][col] === "D") {
            height += 1;
          }
          const wobble = level.doorShake > 0
            ? Math.sin(level.doorShakeAge * 50) * 6 * (level.doorShake / DOOR_SHAKE)
            : 0;
          drawStoneDoor(
            ctx,
            col * TILE_SIZE + wobble,
            row * TILE_SIZE,
            width * TILE_SIZE,
            height * TILE_SIZE,
            false,
            level.doorHits,
            doorPostOnLeft(level),
          );
        }
        continue;
      }
      if (level.rows[row][col] === "R") {
        const above = row > 0 && level.rows[row - 1][col] === "R";
        const left = col > 0 && level.rows[row][col - 1] === "R";
        if (!above && !left) {
          let width = 0;
          while (col + width < level.rows[row].length && level.rows[row][col + width] === "R") {
            width += 1;
          }
          let height = 0;
          while (row + height < level.rows.length && level.rows[row + height][col] === "R") {
            height += 1;
          }
          drawThrone(ctx, col * TILE_SIZE, row * TILE_SIZE, width * TILE_SIZE, height * TILE_SIZE);
        }
        continue;
      }
      if (level.rows[row][col] === "T" || level.rows[row][col] === "t") {
        const x = col * TILE_SIZE;
        const y = row * TILE_SIZE;
        drawTrapDoor(ctx, x, y, level.rows[row][col] === "t");
        if (level.rows[row][col] === "T" && !isSolid(level, col, row - 1)) {
          ctx.fillStyle = "#484f58";
          ctx.fillRect(x, y, TILE_SIZE, 4);
        }
        continue;
      }
      if (level.rows[row][col] === "G") {
        drawCageBars(ctx, col * TILE_SIZE, row * TILE_SIZE);
        continue;
      }
      if (level.rows[row][col] !== "#") {
        continue;
      }

      const x = col * TILE_SIZE;
      const y = row * TILE_SIZE;
      const frame = doorFrameRect(level, col, row);
      if (frame) {
        continue;
      }
      ctx.fillStyle = "#2d333b";
      ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);

      // A lighter top edge where the block meets open air.
      if (!isSolid(level, col, row - 1)) {
        ctx.fillStyle = "#484f58";
        ctx.fillRect(x, y, TILE_SIZE, 4);
      }
    }
  }

  if (level.hallBanners) {
    drawHallBanners(ctx);
    if (level.chandelierVisible) {
      drawHallChandelier(ctx, level);
    }
  }
}
