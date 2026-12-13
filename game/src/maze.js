// Maze generation (recursive backtracker + braiding) and pathfinding.
// A cell's walls are a bitmask: N=1, E=2, S=4, W=8.
import { randInt, shuffle } from './random.js';

export const DIRS = [
  { name: 'north', dx: 0, dy: -1, bit: 1, opposite: 4 },
  { name: 'east', dx: 1, dy: 0, bit: 2, opposite: 8 },
  { name: 'south', dx: 0, dy: 1, bit: 4, opposite: 1 },
  { name: 'west', dx: -1, dy: 0, bit: 8, opposite: 2 },
];

export function generateMaze(w, h, rng, braid) {
  const walls = new Uint8Array(w * h).fill(15);
  const seen = new Uint8Array(w * h);
  const stack = [[0, h - 1]];
  seen[(h - 1) * w] = 1;
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const nx = x + d.dx;
      const ny = y + d.dy;
      return nx >= 0 && ny >= 0 && nx < w && ny < h && !seen[ny * w + nx];
    });
    if (!options.length) {
      stack.pop();
      continue;
    }
    const d = options[randInt(rng, options.length)];
    const nx = x + d.dx;
    const ny = y + d.dy;
    walls[y * w + x] &= ~d.bit;
    walls[ny * w + nx] &= ~d.opposite;
    seen[ny * w + nx] = 1;
    stack.push([nx, ny]);
  }
  // Braiding knocks out extra walls so there are loops to shortcut through;
  // later vaults braid less, so a wrong turn there really costs the walk back.
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (rng() > braid) continue;
      const closed = DIRS.filter((d) => {
        const nx = x + d.dx;
        const ny = y + d.dy;
        return nx >= 0 && ny >= 0 && nx < w && ny < h && (walls[y * w + x] & d.bit);
      });
      if (!closed.length) continue;
      const d = closed[randInt(rng, closed.length)];
      walls[y * w + x] &= ~d.bit;
      walls[(y + d.dy) * w + (x + d.dx)] &= ~d.opposite;
    }
  }
  return walls;
}

export function openNeighbors(walls, w, h, x, y) {
  const out = [];
  for (const d of DIRS) {
    if (walls[y * w + x] & d.bit) continue;
    const nx = x + d.dx;
    const ny = y + d.dy;
    if (nx >= 0 && ny >= 0 && nx < w && ny < h) out.push({ x: nx, y: ny, dir: d });
  }
  return out;
}

export function cellDegree(walls, w, h, x, y) {
  return openNeighbors(walls, w, h, x, y).length;
}

// Breadth-first distances (and optionally the path) from one cell.
export function bfs(walls, w, h, sx, sy, passable = null) {
  const dist = new Int32Array(w * h).fill(-1);
  const prev = new Int32Array(w * h).fill(-1);
  const queue = [sy * w + sx];
  dist[sy * w + sx] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const cx = cur % w;
    const cy = Math.floor(cur / w);
    for (const n of openNeighbors(walls, w, h, cx, cy)) {
      const ni = n.y * w + n.x;
      if (dist[ni] !== -1) continue;
      if (passable && !passable(n.x, n.y)) continue;
      dist[ni] = dist[cur] + 1;
      prev[ni] = cur;
      queue.push(ni);
    }
  }
  return { dist, prev };
}

export function pathFrom(prev, w, sx, sy, tx, ty) {
  const target = ty * w + tx;
  if (prev[target] === -1 && !(sx === tx && sy === ty)) return null;
  const cells = [];
  let cur = target;
  while (cur !== -1) {
    cells.push({ x: cur % w, y: Math.floor(cur / w) });
    if (cur === sy * w + sx) break;
    cur = prev[cur];
  }
  return cells.reverse();
}

export function farthestCell(dist, w, h) {
  let best = 0;
  for (let i = 0; i < w * h; i++) if (dist[i] > dist[best]) best = i;
  return { x: best % w, y: Math.floor(best / w), dist: dist[best] };
}

export function shuffledCells(rng, w, h) {
  const cells = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) cells.push({ x, y });
  return shuffle(rng, cells);
}
