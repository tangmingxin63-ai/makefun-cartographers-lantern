// Palette, layout and the five vaults of the campaign.
export const VIEW = { width: 1280, height: 720 };
export const MAIN_RECT = { x: 20, y: 92, w: 868, h: 608 };
export const SIDE_X = 908;
export const SIDE_W = 352;
export const TILE = 46;

export const PALETTE = {
  ink: '#0b1620',
  panel: '#122636',
  panelEdge: '#2b4a5c',
  floorA: '#1e3d47',
  floorB: '#234550',
  floorSeen: '#2a5258',
  wall: '#0d2031',
  wallEdge: '#4b93a3',
  wallTop: '#79c2c9',
  parchment: '#f4e8cf',
  muted: '#9fb8bd',
  brass: '#f2b84b',
  brassDark: '#b57e24',
  mint: '#5ee8b5',
  coral: '#ff7a59',
  coralDark: '#d84f35',
  thorn: '#e05260',
  violet: '#8b7cf0',
  fog: 'rgba(5, 14, 24, 0.74)',
};

// Each vault is bigger, darker and less forgiving than the last: fewer loops
// to shortcut through, more shades patrolling, and from vault 3 the exit is
// chained until the brass key is found.
export const LEVELS = [
  { name: 'Vault I · The Sunken Steps', w: 15, h: 11, braid: 0.16, shades: 0, key: false, compass: 3, flare: 2, chalk: 12 },
  { name: 'Vault II · Thorn Gallery', w: 19, h: 13, braid: 0.12, shades: 1, key: false, compass: 3, flare: 2, chalk: 12 },
  { name: 'Vault III · The Chained Door', w: 23, h: 15, braid: 0.09, shades: 1, key: true, compass: 3, flare: 2, chalk: 14 },
  { name: 'Vault IV · Shadewater Deep', w: 27, h: 17, braid: 0.07, shades: 2, key: true, compass: 2, flare: 2, chalk: 14 },
  { name: 'Vault V · The Cartographer\'s Tomb', w: 31, h: 21, braid: 0.05, shades: 3, key: true, compass: 2, flare: 1, chalk: 16 },
];

export function levelSpec(index) {
  if (index < LEVELS.length) return LEVELS[index];
  const extra = index - LEVELS.length + 1;
  return {
    name: `Endless Vault ${extra}`,
    w: Math.min(39, 31 + extra * 2),
    h: Math.min(25, 21 + extra),
    braid: 0.04,
    shades: Math.min(5, 3 + extra),
    key: true,
    compass: 2,
    flare: 1,
    chalk: 16,
  };
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}
