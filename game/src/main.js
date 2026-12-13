// Boot and state machine: title -> playing -> vault cleared -> ... -> win,
// with pause/help overlays. Rendering is split across render/minimap/hud.
import { SoundKit } from './audio.js';
import { PALETTE, VIEW } from './config.js';
import {
  TOOL_BUTTONS, drawHelp, drawLevelComplete, drawMessage, drawPause,
  drawSidebar, drawTitle, drawTopBar, drawWin,
} from './hud.js';
import { attachInput } from './input.js';
import { drawMinimap } from './minimap.js';
import { drawWorld, screenToCell } from './render.js';
import { stageShot } from './shots.js';
import { Game } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const sound = new SoundKit();
const game = new Game();

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
let mode = 'title';
if (shot) mode = stageShot(game, shot);

let hoverCell = null;
let hoverButton = null;
let lastStatus = '';

function announce(text) {
  if (text !== lastStatus) {
    lastStatus = text;
    status.textContent = text;
  }
}

function startCampaign() {
  game.resetCampaign();
  mode = 'playing';
  announce('Vault I. Reach the glowing exit; your map fills as you explore.');
}

function nextLevel() {
  if (game.levelIndex >= 4 && mode === 'levelComplete') {
    mode = 'win';
    announce('The map is complete. All five vaults cleared.');
    return;
  }
  game.loadLevel(game.levelIndex + 1);
  mode = 'playing';
  announce(`${game.spec.name}. ${game.objectiveText()}`);
}

function useTool(id) {
  if (mode !== 'playing') return;
  if (id === 'compass') game.useCompass();
  else if (id === 'flare') game.useFlare();
  else if (id === 'chalk') game.useChalk();
  else if (id === 'pause') mode = 'paused';
}

function onKey(code) {
  sound.ensure();
  if (mode === 'title') {
    if (code === 'Enter' || code === 'Space') startCampaign();
    return;
  }
  if (mode === 'win') {
    if (code === 'Enter' || code === 'Space') {
      game.loadLevel(5);
      mode = 'playing';
    } else if (code === 'KeyR') startCampaign();
    return;
  }
  if (mode === 'levelComplete') {
    if (code === 'Enter' || code === 'Space') nextLevel();
    return;
  }
  if (mode === 'paused' || mode === 'help') {
    if (code === 'KeyP' || code === 'KeyH' || code === 'Escape' || code === 'Enter') mode = 'playing';
    return;
  }
  // playing
  if (code === 'KeyC') game.useCompass();
  else if (code === 'KeyF') game.useFlare();
  else if (code === 'KeyX') game.useChalk();
  else if (code === 'KeyP' || code === 'Escape') mode = 'paused';
  else if (code === 'KeyH') mode = 'help';
  else if (code === 'KeyM') game.say(sound.toggleMute() ? 'Sound off.' : 'Sound on.');
  else if (code === 'KeyR') {
    const index = game.levelIndex;
    game.loadLevel(index);
    game.say('Vault restarted. The map is blank again — ink it faster this time.');
  }
}

attachInput(canvas, {
  onDir(dir) {
    sound.ensure();
    if (mode === 'playing') game.requestDir(dir);
  },
  onHeld(dir) {
    game.heldDir = mode === 'playing' ? dir : null;
  },
  onKey,
  onHover(x, y) {
    hoverCell = mode === 'playing' ? screenToCell(game, x, y) : null;
    const button = TOOL_BUTTONS.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
    hoverButton = button ? button.id : null;
    canvas.style.cursor = hoverButton || hoverCell ? 'pointer' : 'default';
  },
  onClick(x, y, button) {
    sound.ensure();
    if (mode === 'title') return startCampaign();
    if (mode === 'levelComplete') return nextLevel();
    if (mode === 'win') {
      game.loadLevel(5);
      mode = 'playing';
      return;
    }
    if (mode === 'paused' || mode === 'help') {
      mode = 'playing';
      return;
    }
    const tool = TOOL_BUTTONS.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
    if (tool && button === 0) return useTool(tool.id);
    const cell = screenToCell(game, x, y);
    if (!cell) return;
    if (button === 2) {
      if (game.isExplored(cell.x, cell.y)) game.useChalk(cell.x, cell.y);
    } else {
      game.walkTo(cell.x, cell.y);
    }
  },
});

function drainEvents() {
  for (const event of game.events.splice(0)) {
    if (sound[event]) sound[event]();
    if (event === 'win' && mode === 'playing') {
      mode = 'levelComplete';
      announce(`Vault cleared in ${Math.round(game.levelTime)} seconds and ${game.levelSteps} steps.`);
    }
    if (event === 'thorn') announce('Thorn snare: plus five seconds.');
    if (event === 'shade') announce('A shade caught you: plus ten seconds, back to the last junction.');
    if (event === 'key') announce('Brass key found. The exit will open now.');
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const time = now / 1000;
  if (mode === 'playing' && !shot) {
    game.update(dt);
    drainEvents();
  } else if (mode === 'levelComplete' || mode === 'win' || mode === 'title') {
    // Keep particles and the lantern alive behind overlays.
    game.elapsed += dt;
    for (const particle of game.particles) {
      particle.age += dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 2.4 * dt;
    }
    game.particles = game.particles.filter((p) => p.age < p.life);
  }

  ctx.fillStyle = PALETTE.ink;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawTopBar(ctx, game);
  drawWorld(ctx, game, time, hoverCell);
  drawMinimap(ctx, game, time);
  drawSidebar(ctx, game, hoverButton);
  if (mode === 'playing') drawMessage(ctx, game);
  if (mode === 'title') drawTitle(ctx, time);
  else if (mode === 'help') drawHelp(ctx);
  else if (mode === 'paused') drawPause(ctx);
  else if (mode === 'levelComplete') drawLevelComplete(ctx, game, time);
  else if (mode === 'win') drawWin(ctx, game, time);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
