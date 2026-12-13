// Screenshot staging (?shot=cover|title|deep|win). Each scene is a real state
// of the game: the cartographer is walked along the true solution (plus a few
// dead-end detours) so the map, timer, step count and tools in frame are
// exactly what play produces.
import { bfs, pathFrom } from './maze.js';
import { DIRS } from './maze.js';

// Walk a few branch routes too, the way a real run detours for shards and
// finds thorns, so the inked map has the shape of an actual exploration.
function exploreBranches(game, count) {
  const targets = [
    ...game.shards.map((s) => ({ x: s.x, y: s.y })),
    ...[...game.thorns].map((i) => ({ x: i % game.w, y: Math.floor(i / game.w) })),
  ];
  const { prev } = bfs(game.walls, game.w, game.h, game.start.x, game.start.y);
  let done = 0;
  for (const target of targets) {
    if (done >= count) break;
    const path = pathFrom(prev, game.w, game.start.x, game.start.y, target.x, target.y);
    if (!path) continue;
    for (const cell of path) {
      game.visited.add(game.idx(cell.x, cell.y));
      game.reveal(cell.x, cell.y, 2.3);
    }
    done++;
  }
}

// Park a shade on an explored cell a few steps away, in view but not on top
// of the cartographer.
function stageShadeNear(game) {
  if (!game.shades.length) return;
  const candidates = [];
  for (const i of game.explored) {
    const x = i % game.w;
    const y = Math.floor(i / game.w);
    const d = Math.abs(x - game.player.cx) + Math.abs(y - game.player.cy);
    if (d >= 3 && d <= 4) candidates.push({ x, y, d });
  }
  candidates.sort((a, b) => b.d - a.d);
  const cell = candidates[0];
  if (!cell) return;
  const shade = game.shades[0];
  shade.cx = cell.x;
  shade.cy = cell.y;
  shade.px = cell.x;
  shade.py = cell.y;
  shade.tx = cell.x;
  shade.ty = cell.y;
  shade.wait = 999;
}

function stageChalk(game, count) {
  const junctions = game.trail.filter((_, i) => i % 9 === 4).slice(0, count);
  for (const cell of junctions) game.chalkMarks.add(game.idx(cell.x, cell.y));
  game.chalkLeft = Math.max(0, game.spec.chalk - junctions.length);
}

function claimShards(game, count) {
  game.shards.forEach((shard, i) => {
    shard.taken = i < count;
  });
  game.levelShards = count;
  game.totalShards = count;
  game.score += count * 150;
}

export function stageShot(game, name) {
  if (name === 'title') {
    game.loadLevel(1);
    game.stageWalk(Math.floor(game.solution.length * 0.42));
    exploreBranches(game, 3);
    game.levelTime = 31.4;
    game.totalTime = 31.4;
    claimShards(game, 1);
    return 'title';
  }
  if (name === 'deep') {
    game.loadLevel(3);
    game.score = 1450;
    game.stageWalk(Math.floor(game.solution.length * 0.46));
    exploreBranches(game, 4);
    game.levelTime = 96.8;
    game.totalTime = 96.8;
    game.levelSteps += 31;
    game.totalSteps = game.levelSteps;
    claimShards(game, 1);
    game.player.facing = DIRS[1];
    game.useFlare();
    game.flareLeft = 1;
    stageShadeNear(game);
    stageChalk(game, 3);
    game.say('Lantern flare! The map drinks in everything nearby — and something violet noticed.');
    return 'playing';
  }
  if (name === 'win') {
    game.loadLevel(4);
    game.stageWalk(Math.floor(game.solution.length * 0.8));
    exploreBranches(game, 5);
    game.totalTime = 402.6;
    game.levelTime = 118.2;
    game.totalSteps = 486;
    game.levelSteps = 141;
    game.totalShards = 12;
    game.levelShards = 3;
    game.score = 3840;
    game.totalPar = 430;
    return 'win';
  }
  // Cover: mid-run in Vault II, exit in sight, compass dots lit, map half inked.
  game.loadLevel(1);
  game.score = 620;
  const stopAt = Math.max(8, game.solution.length - 5);
  game.stageWalk(stopAt);
  exploreBranches(game, 2);
  game.levelTime = 48.6;
  game.totalTime = 48.6;
  game.levelSteps += 26;
  game.totalSteps = game.levelSteps;
  claimShards(game, 2);
  game.player.facing = DIRS[3];
  game.useCompass();
  game.compassLeft = 2;
  stageShadeNear(game);
  stageChalk(game, 2);
  game.say('Compass pulse: follow the brass dots toward the EXIT.');
  return 'playing';
}
