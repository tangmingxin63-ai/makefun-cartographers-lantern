// Drawing the vault itself: stone floors, raised walls, fog over the
// unmapped dark, the lantern-lit cartographer and the glowing exit.
import { MAIN_RECT, PALETTE } from './config.js';

// One readable zoom for every vault: about fifteen columns on screen, the
// rest found by walking (and by the map filling in beside it).
export function tileFor(game) {
  void game;
  return Math.min(MAIN_RECT.w / 15.2, MAIN_RECT.h / 10.6);
}
import { hash2 } from './random.js';

export function cameraFor(game) {
  const tile = tileFor(game);
  const cols = MAIN_RECT.w / tile;
  const rows = MAIN_RECT.h / tile;
  const clampCam = (focus, size, view) => {
    if (size <= view) return (size - view) / 2;
    return Math.max(0, Math.min(size - view, focus - view / 2));
  };
  return {
    x: clampCam(game.player.px + 0.5, game.w, cols),
    y: clampCam(game.player.py + 0.5, game.h, rows),
    cols,
    rows,
    tile,
  };
}

export function screenToCell(game, mx, my) {
  if (mx < MAIN_RECT.x || my < MAIN_RECT.y || mx > MAIN_RECT.x + MAIN_RECT.w || my > MAIN_RECT.y + MAIN_RECT.h) return null;
  const cam = cameraFor(game);
  const x = Math.floor(cam.x + (mx - MAIN_RECT.x) / cam.tile);
  const y = Math.floor(cam.y + (my - MAIN_RECT.y) / cam.tile);
  if (x < 0 || y < 0 || x >= game.w || y >= game.h) return null;
  return { x, y };
}

function toScreen(cam, x, y) {
  return [MAIN_RECT.x + (x - cam.x) * cam.tile, MAIN_RECT.y + (y - cam.y) * cam.tile];
}

function drawFloor(ctx, game, cam, time) {
  const TILE = cam.tile;
  const x0 = Math.max(0, Math.floor(cam.x) - 1);
  const y0 = Math.max(0, Math.floor(cam.y) - 1);
  const x1 = Math.min(game.w - 1, Math.ceil(cam.x + cam.cols) + 1);
  const y1 = Math.min(game.h - 1, Math.ceil(cam.y + cam.rows) + 1);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const [sx, sy] = toScreen(cam, x, y);
      const explored = game.isExplored(x, y);
      const visited = game.visited.has(game.idx(x, y));
      ctx.fillStyle = visited ? PALETTE.floorSeen : (x + y) % 2 ? PALETTE.floorA : PALETTE.floorB;
      ctx.fillRect(sx, sy, TILE + 1, TILE + 1);
      // Deterministic stone speckle and the odd crack.
      ctx.fillStyle = 'rgba(244,232,207,0.10)';
      for (let i = 0; i < 3; i++) {
        const px = sx + 6 + hash2(x, y, i) * (TILE - 12);
        const py = sy + 6 + hash2(y, x, i + 9) * (TILE - 12);
        ctx.fillRect(px, py, 2.5, 2.5);
      }
      if (hash2(x, y, 31) > 0.82) {
        ctx.strokeStyle = 'rgba(6,18,28,0.35)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(sx + 8, sy + TILE - 10);
        ctx.lineTo(sx + TILE * 0.45, sy + TILE * 0.55);
        ctx.lineTo(sx + TILE - 9, sy + TILE * 0.62);
        ctx.stroke();
      }
      if (!explored) {
        ctx.fillStyle = PALETTE.fog;
        ctx.fillRect(sx, sy, TILE + 1, TILE + 1);
      }
    }
  }
  // Breadcrumb trail: where your boots have already been.
  ctx.fillStyle = 'rgba(244,232,207,0.30)';
  for (const cell of game.trail) {
    const [sx, sy] = toScreen(cam, cell.x + 0.5, cell.y + 0.5);
    ctx.beginPath();
    ctx.arc(sx, sy, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  void time;
}

function wallSegment(ctx, x1, y1, x2, y2, explored) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = explored ? PALETTE.wall : 'rgba(30,62,80,0.85)';
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.strokeStyle = explored ? PALETTE.wallEdge : 'rgba(75,147,163,0.40)';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(x1, y1 - 2.5);
  ctx.lineTo(x2, y2 - 2.5);
  ctx.stroke();
  ctx.strokeStyle = explored ? 'rgba(121,194,201,0.55)' : 'rgba(121,194,201,0.18)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x1, y1 - 4.5);
  ctx.lineTo(x2, y2 - 4.5);
  ctx.stroke();
}

function drawWalls(ctx, game, cam) {
  const TILE = cam.tile;
  const x0 = Math.max(0, Math.floor(cam.x) - 1);
  const y0 = Math.max(0, Math.floor(cam.y) - 1);
  const x1 = Math.min(game.w - 1, Math.ceil(cam.x + cam.cols) + 1);
  const y1 = Math.min(game.h - 1, Math.ceil(cam.y + cam.rows) + 1);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const walls = game.walls[game.idx(x, y)];
      const explored = game.isExplored(x, y);
      const [sx, sy] = toScreen(cam, x, y);
      if (walls & 1) wallSegment(ctx, sx, sy, sx + TILE, sy, explored);
      if (walls & 8) wallSegment(ctx, sx, sy, sx, sy + TILE, explored);
      if (x === game.w - 1 && (walls & 2)) wallSegment(ctx, sx + TILE, sy, sx + TILE, sy + TILE, explored);
      if (y === game.h - 1 && (walls & 4)) wallSegment(ctx, sx, sy + TILE, sx + TILE, sy + TILE, explored);
    }
  }
  // Stone pillars where walls meet.
  for (let y = y0; y <= y1 + 1; y++) {
    for (let x = x0; x <= x1 + 1; x++) {
      const [sx, sy] = toScreen(cam, x, y);
      ctx.fillStyle = '#17374a';
      ctx.beginPath();
      ctx.arc(sx, sy, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(121,194,201,0.65)';
      ctx.beginPath();
      ctx.arc(sx - 1.5, sy - 2, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawExit(ctx, game, cam, time) {
  const [cx, cy] = toScreen(cam, game.exit.x + 0.5, game.exit.y + 0.5);
  if (cx < MAIN_RECT.x - 80 || cy < MAIN_RECT.y - 80 || cx > MAIN_RECT.x + MAIN_RECT.w + 80 || cy > MAIN_RECT.y + MAIN_RECT.h + 80) return;
  const pulse = 0.5 + 0.5 * Math.sin(time * 3.2);
  const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 62 + pulse * 14);
  glow.addColorStop(0, 'rgba(94,232,181,0.55)');
  glow.addColorStop(1, 'rgba(94,232,181,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, 76, 0, Math.PI * 2);
  ctx.fill();
  // Portal ring and arch stones.
  ctx.strokeStyle = PALETTE.mint;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy + 2, 17 + pulse * 2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = PALETTE.brass;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy + 2, 11, time * 1.4, time * 1.4 + Math.PI * 1.5);
  ctx.stroke();
  ctx.fillStyle = '#d9fff0';
  ctx.beginPath();
  ctx.arc(cx, cy + 2, 5.5, 0, Math.PI * 2);
  ctx.fill();
  // EXIT label pill: the way out is always marked, even through fog.
  ctx.font = 'bold 15px Arial, sans-serif';
  const label = game.hasKey ? '★ EXIT' : '🔒 EXIT — CHAINED';
  const tw = ctx.measureText(label).width + 20;
  ctx.fillStyle = game.hasKey ? 'rgba(10,54,42,0.92)' : 'rgba(66,42,8,0.94)';
  ctx.strokeStyle = game.hasKey ? PALETTE.mint : PALETTE.brass;
  ctx.lineWidth = 2;
  const labelX = Math.max(MAIN_RECT.x + tw / 2 + 6, Math.min(MAIN_RECT.x + MAIN_RECT.w - tw / 2 - 6, cx));
  const labelY = Math.max(MAIN_RECT.y + 16, cy - 46);
  ctx.beginPath();
  ctx.roundRect(labelX - tw / 2, labelY, tw, 24, 12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = game.hasKey ? '#c9ffe9' : '#ffe1a0';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, labelX, labelY + 13);
  if (!game.hasKey) {
    ctx.strokeStyle = '#c8ccd4';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(cx - 18, cy - 12);
    ctx.lineTo(cx + 18, cy + 16);
    ctx.moveTo(cx + 18, cy - 12);
    ctx.lineTo(cx - 18, cy + 16);
    ctx.stroke();
  }
}

function drawItems(ctx, game, cam, time) {
  const cellCenter = (x, y) => toScreen(cam, x + 0.5, y + 0.5);
  for (const shard of game.shards) {
    if (shard.taken || !game.isExplored(shard.x, shard.y)) continue;
    const [cx, cy] = cellCenter(shard.x, shard.y);
    const bob = Math.sin(time * 3 + shard.x) * 3;
    const glow = ctx.createRadialGradient(cx, cy + bob, 2, cx, cy + bob, 30);
    glow.addColorStop(0, 'rgba(242,184,75,0.55)');
    glow.addColorStop(1, 'rgba(242,184,75,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy + bob, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.brass;
    ctx.strokeStyle = '#ffe1a0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy + bob - 13);
    ctx.lineTo(cx + 9, cy + bob);
    ctx.lineTo(cx, cy + bob + 13);
    ctx.lineTo(cx - 9, cy + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  if (game.keyCell && !game.keyCell.taken && game.isExplored(game.keyCell.x, game.keyCell.y)) {
    const [cx, cy] = cellCenter(game.keyCell.x, game.keyCell.y);
    const bob = Math.sin(time * 2.6) * 3;
    ctx.strokeStyle = PALETTE.brass;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(cx - 8, cy + bob, 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 2, cy + bob);
    ctx.lineTo(cx + 15, cy + bob);
    ctx.moveTo(cx + 9, cy + bob);
    ctx.lineTo(cx + 9, cy + bob + 7);
    ctx.moveTo(cx + 15, cy + bob);
    ctx.lineTo(cx + 15, cy + bob + 8);
    ctx.stroke();
    ctx.font = 'bold 11px Arial, sans-serif';
    ctx.fillStyle = '#ffe1a0';
    ctx.textAlign = 'center';
    ctx.fillText('KEY', cx, cy + bob + 24);
  }
  // Thorn snares in dead ends: visible once mapped, so the cost is a choice.
  for (const i of game.thorns) {
    const x = i % game.w;
    const y = Math.floor(i / game.w);
    if (!game.isExplored(x, y)) continue;
    const [cx, cy] = cellCenter(x, y);
    ctx.strokeStyle = PALETTE.thorn;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2 + hash2(x, y, k) * 0.5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 4, cy + Math.sin(a) * 4);
      ctx.lineTo(cx + Math.cos(a) * 15, cy + Math.sin(a) * 15);
      ctx.stroke();
    }
    ctx.fillStyle = '#7e2430';
    ctx.beginPath();
    ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Chalk marks.
  ctx.strokeStyle = 'rgba(244,232,207,0.92)';
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  for (const i of game.chalkMarks) {
    const x = i % game.w;
    const y = Math.floor(i / game.w);
    const [cx, cy] = cellCenter(x, y);
    ctx.beginPath();
    ctx.moveTo(cx - 9, cy - 9);
    ctx.lineTo(cx + 9, cy + 9);
    ctx.moveTo(cx + 9, cy - 9);
    ctx.lineTo(cx - 9, cy + 9);
    ctx.stroke();
  }
  // Start marker.
  const [sx, sy] = cellCenter(game.start.x, game.start.y);
  ctx.font = 'bold 11px Arial, sans-serif';
  ctx.fillStyle = 'rgba(159,184,189,0.9)';
  ctx.textAlign = 'center';
  ctx.fillText('START', sx, sy + 19);
}

function drawShades(ctx, game, cam, time) {
  for (const shade of game.shades) {
    const near = Math.abs(shade.cx - game.player.cx) + Math.abs(shade.cy - game.player.cy) <= 4;
    if (!game.isExplored(shade.cx, shade.cy) && !near) continue;
    const [cx, cy] = toScreen(cam, shade.px + 0.5, shade.py + 0.5);
    const wobble = Math.sin(time * 4 + shade.cx * 2) * 2.5;
    const glow = ctx.createRadialGradient(cx, cy, 3, cx, cy, 38);
    glow.addColorStop(0, 'rgba(139,124,240,0.45)');
    glow.addColorStop(1, 'rgba(139,124,240,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(46,36,96,0.94)';
    ctx.beginPath();
    ctx.moveTo(cx - 14, cy + 15 + wobble * 0.3);
    ctx.quadraticCurveTo(cx - 16, cy - 16, cx, cy - 19 + wobble * 0.4);
    ctx.quadraticCurveTo(cx + 16, cy - 16, cx + 14, cy + 15 + wobble * 0.3);
    ctx.quadraticCurveTo(cx + 7, cy + 9, cx, cy + 15);
    ctx.quadraticCurveTo(cx - 7, cy + 9, cx - 14, cy + 15 + wobble * 0.3);
    ctx.fill();
    ctx.fillStyle = '#cfc6ff';
    ctx.beginPath();
    ctx.arc(cx - 5.5, cy - 5, 2.8, 0, Math.PI * 2);
    ctx.arc(cx + 5.5, cy - 5, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHint(ctx, game, cam, time) {
  if (!game.hintPath || game.elapsed > game.hintUntil) return;
  game.hintPath.forEach((cell, i) => {
    const [cx, cy] = toScreen(cam, cell.x + 0.5, cell.y + 0.5);
    const pulse = 0.65 + 0.35 * Math.sin(time * 6 - i * 0.9);
    ctx.fillStyle = `rgba(242,184,75,${pulse})`;
    ctx.beginPath();
    ctx.arc(cx, cy, 7 - i * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffe1a0';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  });
}

function drawPlayer(ctx, game, cam, time) {
  const p = game.player;
  const [cx, cy] = toScreen(cam, p.px + 0.5, p.py + 0.5);
  const bob = p.moving ? Math.abs(Math.sin(time * 16)) * 2.4 : Math.sin(time * 2.4) * 1.1;
  const lx = cx + p.facing.dx * 17;
  const ly = cy + p.facing.dy * 17 - 4 - bob;
  const flare = game.elapsed < game.flareUntil;
  const glowR = flare ? 150 : 92;
  const glow = ctx.createRadialGradient(lx, ly, 4, lx, ly, glowR);
  glow.addColorStop(0, flare ? 'rgba(255,217,138,0.60)' : 'rgba(255,205,110,0.42)');
  glow.addColorStop(1, 'rgba(255,205,110,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(lx, ly, glowR, 0, Math.PI * 2);
  ctx.fill();
  // Shadow, cloak, hood, face.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 16, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.coral;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 16 - bob);
  ctx.quadraticCurveTo(cx + 16, cy - 4 - bob, cx + 13, cy + 16);
  ctx.quadraticCurveTo(cx, cy + 20, cx - 13, cy + 16);
  ctx.quadraticCurveTo(cx - 16, cy - 4 - bob, cx, cy - 16 - bob);
  ctx.fill();
  ctx.fillStyle = PALETTE.coralDark;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 16 - bob);
  ctx.quadraticCurveTo(cx + 16, cy - 4 - bob, cx + 13, cy + 16);
  ctx.quadraticCurveTo(cx + 5, cy + 17, cx + 4, cy - 6 - bob);
  ctx.quadraticCurveTo(cx + 3, cy - 13 - bob, cx, cy - 16 - bob);
  ctx.fill();
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath();
  ctx.arc(cx + p.facing.dx * 2.5, cy - 9 - bob, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8a3324';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.arc(cx, cy - 9 - bob, 9.5, Math.PI * 1.05, Math.PI * 1.95);
  ctx.stroke();
  ctx.fillStyle = '#26313a';
  ctx.beginPath();
  ctx.arc(cx + p.facing.dx * 4 - 2.6, cy - 9 - bob, 1.4, 0, Math.PI * 2);
  ctx.arc(cx + p.facing.dx * 4 + 2.6, cy - 9 - bob, 1.4, 0, Math.PI * 2);
  ctx.fill();
  // The lantern itself.
  ctx.strokeStyle = '#5c4312';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(cx + p.facing.dx * 8, cy + 2 - bob);
  ctx.lineTo(lx, ly - 7);
  ctx.stroke();
  ctx.fillStyle = '#3a2c10';
  ctx.beginPath();
  ctx.roundRect(lx - 6, ly - 8, 12, 15, 3);
  ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.roundRect(lx - 3.6, ly - 5, 7.2, 9, 2);
  ctx.fill();
  // You-are-here ring.
  ctx.strokeStyle = 'rgba(244,232,207,0.75)';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 5]);
  ctx.lineDashOffset = -time * 14;
  ctx.beginPath();
  ctx.arc(cx, cy + 2, 21, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
}

export function drawWorld(ctx, game, time, hover = null) {
  const cam = cameraFor(game);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(MAIN_RECT.x, MAIN_RECT.y, MAIN_RECT.w, MAIN_RECT.h, 14);
  ctx.clip();
  ctx.fillStyle = '#08131e';
  ctx.fillRect(MAIN_RECT.x, MAIN_RECT.y, MAIN_RECT.w, MAIN_RECT.h);
  if (game.shake > 0) {
    ctx.translate((Math.random() - 0.5) * game.shake * 16, (Math.random() - 0.5) * game.shake * 16);
  }
  drawFloor(ctx, game, cam, time);
  drawItems(ctx, game, cam, time);
  drawHint(ctx, game, cam, time);
  drawWalls(ctx, game, cam);
  drawExit(ctx, game, cam, time);
  drawShades(ctx, game, cam, time);
  drawPlayer(ctx, game, cam, time);
  // Particles and floating score text.
  for (const particle of game.particles) {
    const [sx, sy] = toScreen(cam, particle.x + 0.5, particle.y + 0.5);
    ctx.globalAlpha = Math.max(0, 1 - particle.age / particle.life);
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(sx, sy, particle.size * cam.tile, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = 'bold 17px Arial, sans-serif';
  ctx.textAlign = 'center';
  for (const floater of game.floaters) {
    const [sx, sy] = toScreen(cam, floater.x + 0.5, floater.y + 0.5 - floater.age * 0.55);
    ctx.globalAlpha = Math.max(0, 1 - floater.age / floater.life);
    ctx.fillStyle = floater.color;
    ctx.strokeStyle = 'rgba(5,12,20,0.85)';
    ctx.lineWidth = 4;
    ctx.strokeText(floater.text, sx, sy);
    ctx.fillText(floater.text, sx, sy);
  }
  ctx.globalAlpha = 1;
  // Lantern vignette: the dark presses in at the edges of sight.
  const [pcx, pcy] = toScreen(cam, game.player.px + 0.5, game.player.py + 0.5);
  const flare = game.elapsed < game.flareUntil;
  const vignette = ctx.createRadialGradient(pcx, pcy, flare ? 330 : 240, pcx, pcy, 640);
  vignette.addColorStop(0, 'rgba(3,9,16,0)');
  vignette.addColorStop(1, 'rgba(3,9,16,0.52)');
  ctx.fillStyle = vignette;
  ctx.fillRect(MAIN_RECT.x, MAIN_RECT.y, MAIN_RECT.w, MAIN_RECT.h);
  if (hover && game.isExplored(hover.x, hover.y)) {
    const [hx, hy] = toScreen(cam, hover.x, hover.y);
    ctx.strokeStyle = 'rgba(244,232,207,0.85)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(hx + 3, hy + 3, cam.tile - 6, cam.tile - 6, 7);
    ctx.stroke();
  }
  if (game.flash > 0) {
    ctx.fillStyle = `rgba(224,82,96,${game.flash * 0.38})`;
    ctx.fillRect(MAIN_RECT.x, MAIN_RECT.y, MAIN_RECT.w, MAIN_RECT.h);
  }
  ctx.restore();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(MAIN_RECT.x, MAIN_RECT.y, MAIN_RECT.w, MAIN_RECT.h, 14);
  ctx.stroke();
}
