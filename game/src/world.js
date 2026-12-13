// Game state and rules: one run through the vaults. Movement is cell-to-cell
// with a smooth tween; the map, thorns, shades, key and tools all live here.
import { levelSpec } from './config.js';
import { DIRS, bfs, cellDegree, farthestCell, generateMaze, openNeighbors, pathFrom, shuffledCells } from './maze.js';
import { makeRng, randInt } from './random.js';

const MOVE_SPEED = 7.5; // cells per second
const THORN_PENALTY = 5; // seconds added by a dead-end thorn snare
const SHADE_PENALTY = 10; // seconds added when a shade catches you

export class Game {
  constructor(seedBase = 20261213) {
    this.seedBase = seedBase;
    this.resetCampaign();
  }

  resetCampaign() {
    this.levelIndex = 0;
    this.score = 0;
    this.totalTime = 0;
    this.totalSteps = 0;
    this.totalShards = 0;
    this.totalPar = 0;
    this.loadLevel(0);
  }

  loadLevel(index) {
    this.levelIndex = index;
    const spec = levelSpec(index);
    this.spec = spec;
    const rng = makeRng(this.seedBase + index * 7919);
    this.rng = rng;
    this.w = spec.w;
    this.h = spec.h;
    this.walls = generateMaze(spec.w, spec.h, rng, spec.braid);
    this.start = { x: 0, y: spec.h - 1 };
    const fromStart = bfs(this.walls, this.w, this.h, this.start.x, this.start.y);
    const far = farthestCell(fromStart.dist, this.w, this.h);
    this.exit = { x: far.x, y: far.y };
    this.solution = pathFrom(fromStart.prev, this.w, this.start.x, this.start.y, far.x, far.y);
    this.parTime = Math.max(18, Math.round(far.dist * 0.62));
    this.totalPar += this.parTime;
    const fromExit = bfs(this.walls, this.w, this.h, this.exit.x, this.exit.y).dist;

    // Detour score: how far off the direct route a cell sits. Keys and shards
    // hide where the detour is worth arguing about; thorns wait in dead ends.
    const detour = (x, y) => fromStart.dist[y * this.w + x] + fromExit[y * this.w + x] - far.dist;
    const deadEnds = [];
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (cellDegree(this.walls, this.w, this.h, x, y) === 1) deadEnds.push({ x, y });
      }
    }
    const isSpecial = (c) =>
      (c.x === this.start.x && c.y === this.start.y) || (c.x === this.exit.x && c.y === this.exit.y);
    const ranked = deadEnds.filter((c) => !isSpecial(c)).sort((a, b) => detour(b.x, b.y) - detour(a.x, a.y));

    this.keyCell = null;
    this.hasKey = !spec.key;
    if (spec.key) {
      const pick = ranked.find((c) => fromStart.dist[c.y * this.w + c.x] > far.dist * 0.35) || ranked[0];
      this.keyCell = pick ? { x: pick.x, y: pick.y, taken: false } : null;
      if (!this.keyCell) this.hasKey = true;
    }
    this.shards = [];
    for (const c of ranked) {
      if (this.shards.length >= 3) break;
      if (this.keyCell && c.x === this.keyCell.x && c.y === this.keyCell.y) continue;
      if (this.shards.some((s) => Math.abs(s.x - c.x) + Math.abs(s.y - c.y) < 5)) continue;
      this.shards.push({ x: c.x, y: c.y, taken: false });
    }
    this.thorns = new Set();
    for (const c of ranked) {
      if (this.shards.some((s) => s.x === c.x && s.y === c.y)) continue;
      if (this.keyCell && c.x === this.keyCell.x && c.y === this.keyCell.y) continue;
      if (rng() < 0.55) this.thorns.add(c.y * this.w + c.x);
    }

    this.player = {
      cx: this.start.x, cy: this.start.y,
      px: this.start.x, py: this.start.y,
      tx: this.start.x, ty: this.start.y,
      facing: DIRS[1], moving: false,
    };
    this.heldDir = null;
    this.bufferedDir = null;
    this.pathQueue = [];
    this.explored = new Set();
    this.visited = new Set();
    this.trail = [];
    this.chalkMarks = new Set();
    this.chalkLeft = spec.chalk;
    this.compassLeft = spec.compass;
    this.flareLeft = spec.flare;
    this.hintPath = null;
    this.hintUntil = 0;
    this.flareUntil = 0;
    this.levelTime = 0;
    this.levelSteps = 0;
    this.levelShards = 0;
    this.penalties = 0;
    this.started = false;
    this.finished = false;
    this.message = spec.key
      ? 'The exit is chained. Find the brass key, then get out.'
      : 'Reach the glowing EXIT. Your map fills as you explore.';
    this.messageUntil = 6;
    this.elapsed = 0;
    this.shake = 0;
    this.flash = 0;
    this.particles = [];
    this.floaters = [];
    this.events = [];
    this.lastJunction = { ...this.start };

    this.shades = [];
    const spawnCells = shuffledCells(rng, this.w, this.h).filter(
      (c) => fromStart.dist[c.y * this.w + c.x] > far.dist * 0.45 && !isSpecial(c),
    );
    for (let i = 0; i < spec.shades && i < spawnCells.length; i++) {
      const c = spawnCells[i * 7 % spawnCells.length];
      this.shades.push({ cx: c.x, cy: c.y, px: c.x, py: c.y, tx: c.x, ty: c.y, wait: rng() * 0.6 });
    }
    this.reveal(this.player.cx, this.player.cy, 2.3);
    this.visited.add(this.player.cy * this.w + this.player.cx);
  }

  idx(x, y) { return y * this.w + x; }
  isExplored(x, y) { return this.explored.has(this.idx(x, y)); }
  exploredFraction() { return this.explored.size / (this.w * this.h); }
  objectiveCell() {
    if (this.spec.key && !this.hasKey && this.keyCell) return this.keyCell;
    return this.exit;
  }
  objectiveText() {
    if (this.spec.key && !this.hasKey) return 'Objective: find the brass key (gold dot on your map once seen), then reach the EXIT.';
    return 'Objective: reach the glowing EXIT. Sun shards in dead ends are worth +150.';
  }

  reveal(cx, cy, radius) {
    const r = Math.ceil(radius);
    for (let y = Math.max(0, cy - r); y <= Math.min(this.h - 1, cy + r); y++) {
      for (let x = Math.max(0, cx - r); x <= Math.min(this.w - 1, cx + r); x++) {
        if ((x - cx) ** 2 + (y - cy) ** 2 <= radius * radius) this.explored.add(this.idx(x, y));
      }
    }
  }

  say(text, seconds = 3.5) {
    this.message = text;
    this.messageUntil = this.elapsed + seconds;
  }

  burst(x, y, color, count = 16, speed = 2.2) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      this.particles.push({
        x, y, vx: Math.cos(a) * speed * (0.4 + Math.random() * 0.8),
        vy: Math.sin(a) * speed * (0.4 + Math.random() * 0.8) - 0.6,
        life: 0.7 + Math.random() * 0.5, age: 0, color, size: 0.05 + Math.random() * 0.07,
      });
    }
  }

  floater(x, y, text, color) {
    this.floaters.push({ x, y, text, color, age: 0, life: 1.6 });
  }

  // --- tools -------------------------------------------------------------
  useCompass() {
    if (this.finished) return;
    if (this.compassLeft <= 0) {
      this.say('No compass pulses left in this vault.');
      this.events.push('bump');
      return;
    }
    const target = this.objectiveCell();
    const { prev } = bfs(this.walls, this.w, this.h, this.player.cx, this.player.cy);
    const path = pathFrom(prev, this.w, this.player.cx, this.player.cy, target.x, target.y);
    if (!path || path.length < 2) return;
    this.compassLeft--;
    this.hintPath = path.slice(1, 9);
    this.hintUntil = this.elapsed + 5;
    this.say(this.spec.key && !this.hasKey
      ? 'Compass pulse: follow the brass dots toward the key.'
      : 'Compass pulse: follow the brass dots toward the EXIT.');
    this.events.push('compass');
  }

  useFlare() {
    if (this.finished) return;
    if (this.flareLeft <= 0) {
      this.say('No lantern flares left in this vault.');
      this.events.push('bump');
      return;
    }
    this.flareLeft--;
    this.flareUntil = this.elapsed + 6;
    this.reveal(this.player.cx, this.player.cy, 5.2);
    this.burst(this.player.px, this.player.py, '#ffd98a', 26, 3.4);
    this.say('Lantern flare! The map drinks in everything nearby.');
    this.events.push('flare');
  }

  useChalk(x = this.player.cx, y = this.player.cy) {
    const i = this.idx(x, y);
    if (this.chalkMarks.has(i)) {
      this.chalkMarks.delete(i);
      this.chalkLeft++;
      this.say('Chalk mark wiped away.');
      return;
    }
    if (this.chalkLeft <= 0) {
      this.say('Out of chalk. Wipe an old mark to reuse it.');
      this.events.push('bump');
      return;
    }
    this.chalkLeft--;
    this.chalkMarks.add(i);
    this.say('Chalk X marked — it shows on your map too.');
    this.events.push('chalk');
  }

  // --- movement ----------------------------------------------------------
  requestDir(dir) {
    this.pathQueue = [];
    if (this.player.moving) this.bufferedDir = dir;
    else this.tryStep(dir);
  }

  walkTo(tx, ty) {
    if (!this.isExplored(tx, ty)) {
      this.say('That tile is not on your map yet — explore toward it first.');
      return;
    }
    const { prev } = bfs(this.walls, this.w, this.h, this.player.cx, this.player.cy,
      (x, y) => this.isExplored(x, y));
    const path = pathFrom(prev, this.w, this.player.cx, this.player.cy, tx, ty);
    if (!path || path.length < 2) return;
    this.pathQueue = path.slice(1);
    this.say('Walking your mapped route. Any arrow key takes back control.');
  }

  tryStep(dir) {
    const p = this.player;
    p.facing = dir;
    if (this.walls[this.idx(p.cx, p.cy)] & dir.bit) {
      this.events.push('bump');
      this.shake = Math.max(this.shake, 0.08);
      return false;
    }
    p.tx = p.cx + dir.dx;
    p.ty = p.cy + dir.dy;
    p.moving = true;
    this.started = true;
    return true;
  }

  arrive() {
    const p = this.player;
    p.cx = p.tx;
    p.cy = p.ty;
    p.px = p.cx;
    p.py = p.cy;
    p.moving = false;
    this.levelSteps++;
    this.totalSteps++;
    this.events.push('step');
    const i = this.idx(p.cx, p.cy);
    this.visited.add(i);
    this.trail.push({ x: p.cx, y: p.cy });
    if (this.trail.length > 90) this.trail.shift();
    this.reveal(p.cx, p.cy, this.elapsed < this.flareUntil ? 3.4 : 2.3);
    if (cellDegree(this.walls, this.w, this.h, p.cx, p.cy) >= 3) {
      this.lastJunction = { x: p.cx, y: p.cy };
    }

    for (const shard of this.shards) {
      if (!shard.taken && shard.x === p.cx && shard.y === p.cy) {
        shard.taken = true;
        this.levelShards++;
        this.totalShards++;
        this.score += 150;
        this.burst(p.cx, p.cy, '#f2b84b', 20);
        this.floater(p.cx, p.cy - 0.4, '+150 SUN SHARD', '#f2b84b');
        this.say(`Sun shard claimed (${this.levelShards}/3). Dead ends pay — when they are not thorns.`);
        this.events.push('shard');
      }
    }
    if (this.keyCell && !this.keyCell.taken && this.keyCell.x === p.cx && this.keyCell.y === p.cy) {
      this.keyCell.taken = true;
      this.hasKey = true;
      this.score += 100;
      this.burst(p.cx, p.cy, '#ffe1a0', 24);
      this.floater(p.cx, p.cy - 0.4, 'BRASS KEY!', '#ffe1a0');
      this.say('Brass key in hand. The chained EXIT will open now.');
      this.events.push('key');
    }
    if (this.thorns.has(i)) {
      this.thorns.delete(i);
      this.levelTime += THORN_PENALTY;
      this.totalTime += THORN_PENALTY;
      this.penalties++;
      this.score = Math.max(0, this.score - 50);
      this.shake = 0.35;
      this.flash = 0.35;
      this.burst(p.cx, p.cy, '#e05260', 18);
      this.floater(p.cx, p.cy - 0.5, `+${THORN_PENALTY}s THORN SNARE!`, '#ff8b96');
      this.say('Thorn snare in a dead end: +5 seconds. Wrong turns cost here.');
      this.events.push('thorn');
    }
    if (p.cx === this.exit.x && p.cy === this.exit.y) {
      if (!this.hasKey) {
        this.say('Chained shut. The brass key is still somewhere in the dark.');
        this.events.push('bump');
        this.shake = Math.max(this.shake, 0.15);
      } else {
        this.finishLevel();
        return;
      }
    }
    this.checkShadeCatch();
  }

  finishLevel() {
    this.finished = true;
    const timeBonus = Math.max(0, Math.round((this.parTime - this.levelTime) * 10));
    const mapBonus = Math.round(this.exploredFraction() * 100);
    this.levelBonus = 300 + timeBonus + mapBonus;
    this.score += this.levelBonus;
    this.burst(this.exit.x, this.exit.y, '#5ee8b5', 42, 3.6);
    this.burst(this.exit.x, this.exit.y, '#f2b84b', 30, 2.6);
    this.events.push('win');
  }

  checkShadeCatch() {
    for (const shade of this.shades) {
      if (shade.cx === this.player.cx && shade.cy === this.player.cy && !this.finished) {
        this.levelTime += SHADE_PENALTY;
        this.totalTime += SHADE_PENALTY;
        this.penalties++;
        this.shake = 0.45;
        this.flash = 0.45;
        this.burst(this.player.cx, this.player.cy, '#8b7cf0', 26, 3);
        this.floater(this.lastJunction.x, this.lastJunction.y - 0.5, `+${SHADE_PENALTY}s SHADE!`, '#b7aaff');
        this.player.cx = this.lastJunction.x;
        this.player.cy = this.lastJunction.y;
        this.player.px = this.player.cx;
        this.player.py = this.player.cy;
        this.player.tx = this.player.cx;
        this.player.ty = this.player.cy;
        this.player.moving = false;
        this.pathQueue = [];
        this.reveal(this.player.cx, this.player.cy, 2.3);
        this.say('A shade caught you: +10 seconds and back to the last junction.');
        this.events.push('shade');
        shade.wait = 1.2;
      }
    }
  }

  updateShades(dt) {
    for (const shade of this.shades) {
      const dx = shade.tx - shade.px;
      const dy = shade.ty - shade.py;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.001) {
        const step = Math.min(dist, dt * 2.6);
        shade.px += (dx / dist) * step;
        shade.py += (dy / dist) * step;
        if (step >= dist) {
          shade.cx = shade.tx;
          shade.cy = shade.ty;
          this.checkShadeCatch();
        }
        continue;
      }
      shade.wait -= dt;
      if (shade.wait > 0) continue;
      shade.wait = 0.32 + this.rng() * 0.25;
      const options = openNeighbors(this.walls, this.w, this.h, shade.cx, shade.cy);
      if (!options.length) continue;
      // Shades drift, but lean toward the lantern when it is close.
      const near = Math.abs(shade.cx - this.player.cx) + Math.abs(shade.cy - this.player.cy) <= 5;
      let pick = options[randInt(this.rng, options.length)];
      if (near && this.rng() < 0.65) {
        pick = options.sort((a, b) =>
          (Math.abs(a.x - this.player.cx) + Math.abs(a.y - this.player.cy)) -
          (Math.abs(b.x - this.player.cx) + Math.abs(b.y - this.player.cy)))[0];
      }
      shade.tx = pick.x;
      shade.ty = pick.y;
    }
  }

  update(dt) {
    this.elapsed += dt;
    if (this.started && !this.finished) {
      this.levelTime += dt;
      this.totalTime += dt;
    }
    this.shake = Math.max(0, this.shake - dt);
    this.flash = Math.max(0, this.flash - dt);
    for (const particle of this.particles) {
      particle.age += dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 2.4 * dt;
    }
    this.particles = this.particles.filter((p) => p.age < p.life);
    for (const floater of this.floaters) floater.age += dt;
    this.floaters = this.floaters.filter((f) => f.age < f.life);
    if (this.finished) return;

    const p = this.player;
    if (!p.moving) {
      if (this.pathQueue.length) {
        const next = this.pathQueue.shift();
        const dir = DIRS.find((d) => p.cx + d.dx === next.x && p.cy + d.dy === next.y);
        if (dir) this.tryStep(dir);
      } else if (this.bufferedDir) {
        const dir = this.bufferedDir;
        this.bufferedDir = null;
        this.tryStep(dir);
      } else if (this.heldDir) {
        this.tryStep(this.heldDir);
      }
    }
    if (p.moving) {
      const dx = p.tx - p.px;
      const dy = p.ty - p.py;
      const dist = Math.hypot(dx, dy);
      const step = dt * MOVE_SPEED;
      if (step >= dist) this.arrive();
      else {
        p.px += (dx / dist) * step;
        p.py += (dy / dist) * step;
      }
    }
    this.updateShades(dt);
  }

  // Screenshot staging: walk the true solution without triggering traps, so a
  // staged frame is a real mid-run state of this exact game.
  stageWalk(stepsAlongSolution) {
    const path = this.solution.slice(0, Math.max(1, stepsAlongSolution));
    for (const cell of path) {
      this.player.cx = cell.x;
      this.player.cy = cell.y;
      this.visited.add(this.idx(cell.x, cell.y));
      this.trail.push({ x: cell.x, y: cell.y });
      this.reveal(cell.x, cell.y, 2.3);
      if (cellDegree(this.walls, this.w, this.h, cell.x, cell.y) >= 3) {
        this.lastJunction = { x: cell.x, y: cell.y };
      }
    }
    const last = path[path.length - 1];
    const prevCell = path[path.length - 2] || last;
    this.player.px = last.x;
    this.player.py = last.y;
    this.player.tx = last.x;
    this.player.ty = last.y;
    this.player.facing = DIRS.find((d) => prevCell.x + d.dx === last.x && prevCell.y + d.dy === last.y) || DIRS[1];
    this.started = true;
    this.levelSteps = path.length - 1;
    this.totalSteps = this.levelSteps;
    return last;
  }
}
