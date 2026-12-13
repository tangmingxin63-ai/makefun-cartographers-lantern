// Keyboard and mouse: WASD/arrows to walk, click a mapped tile to pathfind
// there, right-click to chalk, tool buttons in the sidebar.
import { DIRS } from './maze.js';

const KEY_DIRS = {
  ArrowUp: DIRS[0], KeyW: DIRS[0],
  ArrowRight: DIRS[1], KeyD: DIRS[1],
  ArrowDown: DIRS[2], KeyS: DIRS[2],
  ArrowLeft: DIRS[3], KeyA: DIRS[3],
};

export function attachInput(canvas, handlers) {
  const held = new Set();
  const toCanvas = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  };

  window.addEventListener('keydown', (event) => {
    const dir = KEY_DIRS[event.code];
    if (dir) {
      event.preventDefault();
      if (!held.has(event.code)) {
        held.add(event.code);
        handlers.onDir(dir);
      }
      handlers.onHeld(dir);
      return;
    }
    if (['Space', 'Enter'].includes(event.code)) event.preventDefault();
    handlers.onKey(event.code);
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
    if (held.size === 0) handlers.onHeld(null);
    else {
      const last = [...held].pop();
      handlers.onHeld(KEY_DIRS[last] || null);
    }
  });
  canvas.addEventListener('pointermove', (event) => {
    const pos = toCanvas(event);
    handlers.onHover(pos.x, pos.y);
  });
  canvas.addEventListener('pointerdown', (event) => {
    const pos = toCanvas(event);
    handlers.onClick(pos.x, pos.y, event.button);
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
}
