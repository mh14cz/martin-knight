# AGENTS_LEVELS.md - Level Design & Tilemaps

When building levels, platforms, or hazards:
1. **Simple 2D Grid System:**
   - Represent levels using simple 2D arrays or strings in `src/level.js` so the developer can visually edit the map himself!
   - Legend example:
     - `.` = Empty air
     - `#` = Solid stone wall/floor
     - `^` = Spikes (hazard)
     - `s` = Switch, off. `S` = that switch turned on. Not solid.
     - `T` = Closed trap door. `t` = that door open. Not solid while open.
     - `D` = Big stone door. Solid. After three chest-sword hits its tiles become empty air so the knight can walk through. In the hall, the door closes again when the boss stands up.
     - `c` = Closed chest. `C` = that chest opened by a hit. Not solid.
     - `R` = Big throne. Solid.
     - `G` = Cage bars. Solid. In the frog room they block the left exit after the knight enters. The second enemy wave appears only while this cage is shut. After the room is cleared, the cage opens and the save file keeps it open.
     - `E` = Enemy spawn point
     - `P` = Player start
2. **Collision Detection:**
   - Use simple Axis-Aligned Bounding Box (AABB) collision (`x, y, width, height`).
   - Keep collision math easy to read and separate horizontal collisions from vertical collisions so the player never gets stuck inside walls.