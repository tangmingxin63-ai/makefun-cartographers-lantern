// Heads-up display: the timed, counted run across the top, tools and the
// objective in the sidebar, plus title / pause / finish screens.
import { MAIN_RECT, PALETTE, SIDE_W, SIDE_X, VIEW, formatTime } from './config.js';

export const TOOL_BUTTONS = [
  { id: 'compass', label: '🧭 COMPASS', key: 'C', x: SIDE_X, y: 506, w: 172, h: 54 },
  { id: 'flare', label: '🔦 FLARE', key: 'F', x: SIDE_X + 180, y: 506, w: 172, h: 54 },
  { id: 'chalk', label: '✕ CHALK', key: 'X', x: SIDE_X, y: 568, w: 172, h: 54 },
  { id: 'pause', label: '⏸ PAUSE', key: 'P', x: SIDE_X + 180, y: 568, w: 172, h: 54 },
];

function panel(ctx, x, y, w, h, fill = PALETTE.panel) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.stroke();
}

function stat(ctx, x, label, value, color = PALETTE.parchment) {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = 'bold 13px Arial, sans-serif';
  ctx.fillText(label, x, 24);
  ctx.fillStyle = color;
  ctx.font = 'bold 32px "Courier New", monospace';
  ctx.fillText(value, x, 54);
}

export function drawTopBar(ctx, game) {
  panel(ctx, 20, 12, VIEW.width - 40, 68);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.brass;
  ctx.font = 'bold 21px Georgia, serif';
  ctx.fillText("🏮 The Cartographer's Lantern", 38, 34);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '15px Arial, sans-serif';
  ctx.fillText(game.spec.name, 38, 60);
  stat(ctx, 470, '⏱ TIME', formatTime(game.levelTime), PALETTE.mint);
  stat(ctx, 650, '👣 STEPS', String(game.levelSteps));
  stat(ctx, 800, '◆ SHARDS', `${game.levelShards}/3`, PALETTE.brass);
  stat(ctx, 930, 'PAR', formatTime(game.parTime), PALETTE.muted);
  stat(ctx, 1070, 'SCORE', String(game.score), PALETTE.brass);
}

export function drawSidebar(ctx, game, hoverButton = null) {
  // Objective card.
  panel(ctx, SIDE_X, 434, SIDE_W, 62);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.parchment;
  ctx.font = '15px Arial, sans-serif';
  wrapText(ctx, game.objectiveText(), SIDE_X + 16, 456, SIDE_W - 32, 20, 2);

  const charges = {
    compass: game.compassLeft,
    flare: game.flareLeft,
    chalk: game.chalkLeft,
    pause: null,
  };
  for (const button of TOOL_BUTTONS) {
    const left = charges[button.id];
    const empty = left !== null && left <= 0;
    const hovered = hoverButton === button.id;
    ctx.fillStyle = empty ? '#1a2b38' : hovered ? '#1d4256' : '#17374a';
    ctx.strokeStyle = empty ? '#2b4a5c' : PALETTE.brass;
    ctx.lineWidth = hovered ? 3 : 2;
    ctx.beginPath();
    ctx.roundRect(button.x, button.y, button.w, button.h, 12);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = empty ? PALETTE.muted : PALETTE.parchment;
    ctx.font = 'bold 17px Arial, sans-serif';
    ctx.fillText(button.label, button.x + 14, button.y + 20);
    ctx.font = '13px Arial, sans-serif';
    ctx.fillStyle = PALETTE.muted;
    const sub = button.id === 'compass' ? 'brass dots to goal'
      : button.id === 'flare' ? 'reveal map nearby'
        : button.id === 'chalk' ? 'mark this junction'
          : 'take a breath';
    ctx.fillText(sub, button.x + 14, button.y + 41);
    ctx.textAlign = 'right';
    ctx.fillStyle = empty ? PALETTE.thorn : PALETTE.brass;
    ctx.font = 'bold 19px Arial, sans-serif';
    ctx.fillText(left === null ? button.key : `×${left}`, button.x + button.w - 14, button.y + 20);
    ctx.font = '12px Arial, sans-serif';
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`[${button.key}]`, button.x + button.w - 14, button.y + 41);
  }

  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '14.5px Arial, sans-serif';
  ctx.fillText('WASD / arrows move · click mapped tile to walk', SIDE_X + 2, 646);
  ctx.fillText('Right-click a tile to chalk it · H help · M mute', SIDE_X + 2, 670);
  ctx.fillStyle = '#e8a0a8';
  ctx.fillText('⚠ Dead-end thorns +5s · shade catch +10s', SIDE_X + 2, 694);
}

export function drawMessage(ctx, game) {
  if (game.elapsed > game.messageUntil || !game.message) return;
  ctx.font = 'bold 17px Arial, sans-serif';
  const tw = Math.min(MAIN_RECT.w - 48, ctx.measureText(game.message).width + 36);
  const x = MAIN_RECT.x + (MAIN_RECT.w - tw) / 2;
  const y = MAIN_RECT.y + MAIN_RECT.h - 52;
  ctx.fillStyle = 'rgba(8,22,34,0.92)';
  ctx.strokeStyle = PALETTE.brass;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, tw, 38, 19);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.parchment;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(game.message, MAIN_RECT.x + MAIN_RECT.w / 2, y + 20);
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  const words = text.split(' ');
  let line = '';
  let lines = 0;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines++;
      if (lines >= maxLines) return;
      line = word;
    } else {
      line = trial;
    }
  }
  if (line && lines < maxLines) ctx.fillText(line, x, y + lines * lineHeight);
}

function dimScreen(ctx, alpha = 0.66) {
  ctx.fillStyle = `rgba(4,11,19,${alpha})`;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

export function drawTitle(ctx, time) {
  dimScreen(ctx, 0.58);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.brass;
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText('🏮', VIEW.width / 2, 92);
  ctx.fillStyle = PALETTE.parchment;
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText("The Cartographer's Lantern", VIEW.width / 2, 152);
  ctx.fillStyle = PALETTE.mint;
  ctx.font = 'italic 23px Georgia, serif';
  ctx.fillText('Five sunken vaults. One lantern. A map that only exists where you have walked.', VIEW.width / 2, 202);

  const cards = [
    ['🗺  EXPLORE', 'Your map fills in as you go.\nEXIT marked — route is not.'],
    ['🧭  USE TOOLS', 'Compass, flares and chalk\nare limited. Spend them well.'],
    ['⚠  WRONG TURNS COST', 'Thorn snares in dead ends add +5s.\nShades send you back, +10s.'],
    ['◆  RISK THE DARK', 'Sun shards (+150) hide off-route.\nFrom Vault III, find the brass key.'],
  ];
  cards.forEach(([title, body], i) => {
    const x = 92 + i * 282;
    panel(ctx, x, 252, 262, 132, 'rgba(18,38,54,0.94)');
    ctx.fillStyle = PALETTE.brass;
    ctx.font = 'bold 19px Arial, sans-serif';
    ctx.fillText(title, x + 131, 288);
    ctx.fillStyle = PALETTE.parchment;
    ctx.font = '15.5px Arial, sans-serif';
    body.split('\n').forEach((line, j) => ctx.fillText(line, x + 131, 326 + j * 25));
  });

  ctx.fillStyle = PALETTE.parchment;
  ctx.font = '19px Arial, sans-serif';
  ctx.fillText('Move: WASD / arrow keys, or click a mapped tile to walk there', VIEW.width / 2, 438);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '17px Arial, sans-serif';
  ctx.fillText('C compass · F flare · X chalk · P pause · H help · M mute — every run is timed and step-counted', VIEW.width / 2, 472);

  const pulse = 0.75 + 0.25 * Math.sin(time * 3.4);
  ctx.fillStyle = `rgba(242,184,75,${pulse})`;
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.fillText('▶  Press ENTER or click to enter Vault I', VIEW.width / 2, 548);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '15px Arial, sans-serif';
  ctx.fillText('Beat par, hoard shards, ink the whole map — then do it again in a bigger, darker vault.', VIEW.width / 2, 596);
}

export function drawHelp(ctx) {
  dimScreen(ctx, 0.72);
  panel(ctx, 340, 110, 600, 500, 'rgba(18,38,54,0.97)');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.brass;
  ctx.font = 'bold 34px Georgia, serif';
  ctx.fillText('How to read the dark', VIEW.width / 2, 162);
  const rows = [
    ['WASD / ←↑↓→', 'walk (hold to keep going)'],
    ['Click mapped tile', 'walk your inked route there'],
    ['Right-click tile / X', 'chalk an ✕ (shows on the map)'],
    ['C — Compass pulse', 'brass dots toward key or EXIT'],
    ['F — Lantern flare', 'ink a wide circle of map at once'],
    ['P / H / M', 'pause / this help / mute'],
    ['R', 'restart the current vault'],
  ];
  ctx.font = '19px Arial, sans-serif';
  rows.forEach(([key, what], i) => {
    const y = 224 + i * 42;
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.mint;
    ctx.fillText(key, 620, y);
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.parchment;
    ctx.fillText(what, 648, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8a0a8';
  ctx.font = '17px Arial, sans-serif';
  ctx.fillText('Thorn snares +5s · shade catch +10s and back to the last junction', VIEW.width / 2, 540);
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('Press H or click to return', VIEW.width / 2, 576);
}

export function drawPause(ctx) {
  dimScreen(ctx, 0.55);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.parchment;
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText('⏸  Paused', VIEW.width / 2, 320);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '20px Arial, sans-serif';
  ctx.fillText('The lantern waits. Press P or click to keep exploring.', VIEW.width / 2, 382);
}

function statRows(ctx, rows, cx, startY) {
  ctx.font = '21px Arial, sans-serif';
  ctx.textBaseline = 'middle';
  rows.forEach(([label, value], i) => {
    const y = startY + i * 40;
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(label, cx - 18, y);
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.parchment;
    ctx.font = 'bold 23px "Courier New", monospace';
    ctx.fillText(value, cx + 18, y);
    ctx.font = '21px Arial, sans-serif';
  });
}

export function drawLevelComplete(ctx, game, time) {
  dimScreen(ctx, 0.5);
  panel(ctx, 390, 128, 500, 464, 'rgba(14,42,44,0.96)');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.mint;
  ctx.font = 'bold 44px Georgia, serif';
  ctx.fillText('★ Vault cleared!', VIEW.width / 2, 188);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '18px Arial, sans-serif';
  ctx.fillText(game.spec.name, VIEW.width / 2, 232);
  statRows(ctx, [
    ['Time (par ' + formatTime(game.parTime) + ')', formatTime(game.levelTime)],
    ['Steps', String(game.levelSteps)],
    ['Sun shards', `${game.levelShards}/3`],
    ['Map inked', `${Math.round(game.exploredFraction() * 100)}%`],
    ['Penalties', String(game.penalties)],
    ['Vault bonus', `+${game.levelBonus || 0}`],
    ['Score', String(game.score)],
  ], VIEW.width / 2, 282);
  const pulse = 0.75 + 0.25 * Math.sin(time * 3.4);
  ctx.fillStyle = `rgba(242,184,75,${pulse})`;
  ctx.font = 'bold 24px Arial, sans-serif';
  ctx.fillText(game.levelIndex >= 4 ? '▶ ENTER — see your legend' : '▶ ENTER or click — next vault, darker still', VIEW.width / 2, 556);
}

export function campaignGrade(game) {
  const ratio = game.totalPar > 0 ? game.totalTime / game.totalPar : 2;
  if (ratio <= 0.85 && game.totalShards >= 10) return 'S · Master Cartographer';
  if (ratio <= 1.15) return 'A · Lantern-bearer';
  if (ratio <= 1.6) return 'B · Steady explorer';
  return 'C · Out, eventually';
}

export function drawWin(ctx, game, time) {
  dimScreen(ctx, 0.6);
  panel(ctx, 320, 96, 640, 528, 'rgba(14,42,44,0.96)');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '44px Arial, sans-serif';
  ctx.fillText('🏮', VIEW.width / 2, 152);
  ctx.fillStyle = PALETTE.brass;
  ctx.font = 'bold 46px Georgia, serif';
  ctx.fillText('The map is complete!', VIEW.width / 2, 208);
  ctx.fillStyle = PALETTE.mint;
  ctx.font = 'italic 21px Georgia, serif';
  ctx.fillText('All five vaults inked, every exit found by lantern-light.', VIEW.width / 2, 252);
  statRows(ctx, [
    ['Total time', formatTime(game.totalTime)],
    ['Total steps', String(game.totalSteps)],
    ['Sun shards', `${game.totalShards}/15`],
    ['Final score', String(game.score)],
    ['Grade', campaignGrade(game)],
  ], VIEW.width / 2, 316);
  const pulse = 0.75 + 0.25 * Math.sin(time * 3.4);
  ctx.fillStyle = `rgba(242,184,75,${pulse})`;
  ctx.font = 'bold 24px Arial, sans-serif';
  ctx.fillText('▶ ENTER — endless vaults (bigger, darker)', VIEW.width / 2, 540);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '17px Arial, sans-serif';
  ctx.fillText('R — a fresh campaign from Vault I', VIEW.width / 2, 580);
}
