// The cartographer's map: blank where you have never been, inked in as you
// explore. The exit star is always marked; the route to it is your problem.
import { PALETTE, SIDE_W, SIDE_X } from './config.js';

export const MINIMAP_PANEL = { x: SIDE_X, y: 92, w: SIDE_W, h: 332 };

export function drawMinimap(ctx, game, time) {
  const p = MINIMAP_PANEL;
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(p.x, p.y, p.w, p.h, 14);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.parchment;
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.fillText('🗺 MAP FILLS AS YOU EXPLORE', p.x + 16, p.y + 24);
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.brass;
  ctx.font = 'bold 17px Arial, sans-serif';
  ctx.fillText(`${Math.round(game.exploredFraction() * 100)}%`, p.x + p.w - 16, p.y + 24);

  const mapX = p.x + 16;
  const mapY = p.y + 46;
  const mapW = p.w - 32;
  const mapH = p.h - 92;
  const cell = Math.min(mapW / game.w, mapH / game.h);
  const ox = mapX + (mapW - cell * game.w) / 2;
  const oy = mapY + (mapH - cell * game.h) / 2;
  ctx.fillStyle = '#0a1a28';
  ctx.beginPath();
  ctx.roundRect(mapX, mapY, mapW, mapH, 9);
  ctx.fill();

  for (let y = 0; y < game.h; y++) {
    for (let x = 0; x < game.w; x++) {
      const sx = ox + x * cell;
      const sy = oy + y * cell;
      if (!game.isExplored(x, y)) {
        ctx.fillStyle = 'rgba(75,147,163,0.13)';
        ctx.fillRect(sx + cell * 0.42, sy + cell * 0.42, Math.max(1.4, cell * 0.16), Math.max(1.4, cell * 0.16));
        continue;
      }
      const visited = game.visited.has(game.idx(x, y));
      ctx.fillStyle = visited ? '#3d7f83' : '#26525e';
      ctx.fillRect(sx, sy, cell + 0.6, cell + 0.6);
      const walls = game.walls[game.idx(x, y)];
      ctx.strokeStyle = '#cfe3d8';
      ctx.lineWidth = Math.max(1.3, cell * 0.13);
      ctx.lineCap = 'round';
      ctx.beginPath();
      if (walls & 1) { ctx.moveTo(sx, sy); ctx.lineTo(sx + cell, sy); }
      if (walls & 8) { ctx.moveTo(sx, sy); ctx.lineTo(sx, sy + cell); }
      if (x === game.w - 1 && (walls & 2)) { ctx.moveTo(sx + cell, sy); ctx.lineTo(sx + cell, sy + cell); }
      if (y === game.h - 1 && (walls & 4)) { ctx.moveTo(sx, sy + cell); ctx.lineTo(sx + cell, sy + cell); }
      ctx.stroke();
    }
  }

  const dot = (x, y, r, fill) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(ox + (x + 0.5) * cell, oy + (y + 0.5) * cell, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const shard of game.shards) {
    if (!shard.taken && game.isExplored(shard.x, shard.y)) dot(shard.x, shard.y, Math.max(2.6, cell * 0.2), PALETTE.brass);
  }
  if (game.keyCell && !game.keyCell.taken && game.isExplored(game.keyCell.x, game.keyCell.y)) {
    dot(game.keyCell.x, game.keyCell.y, Math.max(3.4, cell * 0.26), '#ffe1a0');
  }
  ctx.strokeStyle = 'rgba(244,232,207,0.95)';
  ctx.lineWidth = 1.8;
  for (const i of game.chalkMarks) {
    const x = i % game.w;
    const y = Math.floor(i / game.w);
    const cx = ox + (x + 0.5) * cell;
    const cy = oy + (y + 0.5) * cell;
    const r = Math.max(3, cell * 0.26);
    ctx.beginPath();
    ctx.moveTo(cx - r, cy - r);
    ctx.lineTo(cx + r, cy + r);
    ctx.moveTo(cx + r, cy - r);
    ctx.lineTo(cx - r, cy + r);
    ctx.stroke();
  }
  for (const shade of game.shades) {
    if (game.isExplored(shade.cx, shade.cy)) dot(shade.cx, shade.cy, Math.max(3, cell * 0.24), PALETTE.violet);
  }
  // Exit star, always marked.
  const ex = ox + (game.exit.x + 0.5) * cell;
  const ey = oy + (game.exit.y + 0.5) * cell;
  const pulse = 1 + 0.18 * Math.sin(time * 4);
  ctx.fillStyle = game.hasKey ? PALETTE.mint : PALETTE.brass;
  ctx.font = `bold ${Math.max(15, cell * 1.15) * pulse}px Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('★', ex, ey + 1);
  ctx.font = 'bold 11px Arial, sans-serif';
  ctx.fillStyle = game.hasKey ? '#c9ffe9' : '#ffe1a0';
  ctx.fillText('EXIT', ex, ey - Math.max(13, cell * 0.85));
  // Player.
  const px = ox + (game.player.px + 0.5) * cell;
  const py = oy + (game.player.py + 0.5) * cell;
  ctx.fillStyle = PALETTE.coral;
  ctx.strokeStyle = '#fff3e2';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(px, py, Math.max(4.4, cell * 0.34), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.font = '13px Arial, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.textAlign = 'left';
  ctx.fillText('● you    ★ exit    ◆ sun shard    ● shade    ✕ chalk', p.x + 16, p.y + p.h - 20);
}
