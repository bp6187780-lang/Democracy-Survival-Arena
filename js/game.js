/* ============================================================
   DEMOCRACY SURVIVAL ARENA — Main Game Engine
   ============================================================ */

'use strict';

/* ── CONSTANTS & CONFIG ──────────────────────────────────── */
const PLAYER_COLORS   = ['#00d4ff', '#ff4466', '#00ff88', '#ffd700'];
const PLAYER_COLORS_D = ['rgba(0,212,255,0.35)', 'rgba(255,68,102,0.35)', 'rgba(0,255,136,0.35)', 'rgba(255,215,0,0.35)'];
const PLAYER_GLOW     = ['#00d4ff', '#ff4466', '#00ff88', '#ffd700'];

const SAFE_ZONES = [
  { name: 'Liberty',  icon: '🗽', color: '#4488ff', glow: '#4488ff' },
  { name: 'Election', icon: '🗳️', color: '#aa44ff', glow: '#aa44ff' },
  { name: 'Media',    icon: '📡', color: '#ff8800', glow: '#ff8800' },
  { name: 'Policy',   icon: '📜', color: '#00ccaa', glow: '#00ccaa' },
  { name: 'Scandal',  icon: '💥', color: '#ff4466', glow: '#ff4466' },
  { name: 'Court',    icon: '⚖️', color: '#8888ff', glow: '#8888ff' },
  { name: 'Protest',  icon: '✊', color: '#ff6600', glow: '#ff6600' },
  { name: 'Equality', icon: '🤝', color: '#00cc66', glow: '#00cc66' },
  { name: 'Justice',  icon: '🔱', color: '#ffcc00', glow: '#ffcc00' },
];

/* ── STATE ────────────────────────────────────────────────── */
let state = {
  players: [],
  currentTurn: 0,
  board: [],        // array of hex cell objects
  phase: 'register', // register | playing | won
  rolling: false,
  animating: false,
  lastDice: null,
};

let canvas, ctx, W, H;
let hexes = [];          // rendered hex data
let boardPath = [];      // ordered path of hex indices (spiral)
let cellParticles = [];  // glowing particles per cell
let playerAnims = [];    // smooth movement animations
let raf;
let frameTime = 0;
let glowPhase = 0;

/* ── DOM REFS ─────────────────────────────────────────────── */
const $ = id => document.getElementById(id);
const regScreen  = $('registrationScreen');
const gameScreen = $('gameScreen');
const winScreen  = $('winScreen');
const gameCanvas = $('gameCanvas');
const diceEl     = $('dice');
const diceResult = $('diceResult');
const rollBtn    = $('rollBtn');
const playerScoresEl = $('playerScores');
const gameLogEl  = $('gameLog');
const turnBanner = $('turnBanner');

/* ════════════════════════════════════════════════════════════
   REGISTRATION SCREEN
   ════════════════════════════════════════════════════════════ */
let selectedCount = 2;

function buildPlayerInputs(count) {
  const container = $('playerInputs');
  container.innerHTML = '';
  for (let i = 0; i < count; i++) {
    const row = document.createElement('div');
    row.className = 'player-input-row';
    row.style.animationDelay = `${i * 0.08}s`;
    row.innerHTML = `
      <div class="player-color-dot" style="background:${PLAYER_COLORS[i]};color:${PLAYER_COLORS[i]};"></div>
      <input class="player-name-input" type="text" placeholder="Player ${i + 1}" maxlength="16" data-idx="${i}" />
    `;
    container.appendChild(row);
  }
}

document.querySelectorAll('.count-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.count-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedCount = parseInt(btn.dataset.count);
    buildPlayerInputs(selectedCount);
    Audio.click();
  });
});

buildPlayerInputs(2);

$('startBtn').addEventListener('click', () => {
  const inputs = document.querySelectorAll('.player-name-input');
  const names  = [];
  inputs.forEach((inp, i) => {
    names.push(inp.value.trim() || `Player ${i + 1}`);
  });
  Audio.click();
  startGame(names);
});

$('restartGameBtn').addEventListener('click', () => {
  Audio.click();
  showScreen('register');
});

$('muteBtn').addEventListener('click', () => {
  const isMuted = Audio.toggleMute();
  $('muteBtn').style.opacity = isMuted ? '0.35' : '1';
  Audio.click();
});

$('playAgainBtn').addEventListener('click', () => {
  Audio.click();
  WinParticles.stop();
  showScreen('register');
});

function showScreen(name) {
  regScreen.classList.remove('active');
  gameScreen.classList.remove('active');
  winScreen.classList.remove('active');
  if (name === 'register') { regScreen.classList.add('active'); buildPlayerInputs(selectedCount); }
  else if (name === 'game')     gameScreen.classList.add('active');
  else if (name === 'win')      winScreen.classList.add('active');
}

/* ════════════════════════════════════════════════════════════
   HEXAGONAL BOARD GENERATION
   ════════════════════════════════════════════════════════════ */

/*
  Triangle grid made of hexagons.
  For a triangle with N rings, row r has (N - r) hexes (r = 0..N-1).
  We'll use N=6 → rows 6,5,4,3,2,1 → total = 21 hexes.
  Center is a special "Democracy Core" hex.
*/

const GRID_SIZE = 5; // triangle rows: row 0 has GRID_SIZE+1 hexes, last row has 1

function buildTriangleGrid() {
  /*
    Flat-top hexagons.
    Offset coords for a triangle shape.
    Row r: starts at left offset, has (GRID_SIZE - r + 1) hexes.
  */
  const cells = [];
  let idx = 0;
  for (let r = 0; r <= GRID_SIZE; r++) {
    const cols = GRID_SIZE - r + 1;
    for (let c = 0; c < cols; c++) {
      cells.push({ row: r, col: c, idx: idx++ });
    }
  }
  return cells; // 6+5+4+3+2+1 = 21 hexes
}

function assignCellTypes(cells) {
  const total  = cells.length;        // 21
  const center = Math.floor(total / 2); // index 10 (approx middle)

  // Find the cell nearest to actual center for "Democracy Core"
  // The center of the triangle is around row 2, col 1 for GRID_SIZE=5
  // We'll pick index of row=2,col=1
  let coreIdx = 0;
  cells.forEach((cell, i) => {
    if (cell.row === 2 && cell.col === 1) coreIdx = i;
  });

  // Assign safe zone indices
  const safeIndices = new Set();
  // Distribute safe zones evenly, skipping core
  const step = Math.max(2, Math.floor((total - 1) / SAFE_ZONES.length));
  let pos = 1;
  let safety = 0;
  for (let s = 0; s < SAFE_ZONES.length && safety < total * 2; s++) {
    while ((pos === coreIdx || safeIndices.has(pos)) && safety < total * 2) {
      pos = (pos + 1) % total;
      safety++;
    }
    if (pos !== coreIdx && !safeIndices.has(pos)) {
      safeIndices.add(pos);
    }
    pos = (pos + step) % total;
  }

  const safeArr = Array.from(safeIndices);

  cells.forEach((cell, i) => {
    if (i === coreIdx) {
      cell.type = 'core';
    } else if (safeIndices.has(i)) {
      const szIdx = safeArr.indexOf(i);
      cell.type = 'safe';
      cell.safeZone = SAFE_ZONES[szIdx % SAFE_ZONES.length];
    } else {
      cell.type = 'normal';
    }
    cell.players = [];
  });

  return { cells, coreIdx };
}

/* ════════════════════════════════════════════════════════════
   GAME INITIALIZATION
   ════════════════════════════════════════════════════════════ */
function startGame(names) {
  // Build board
  const rawCells = buildTriangleGrid();
  const { cells, coreIdx } = assignCellTypes(rawCells);
  state.board = cells;
  state.coreIdx = coreIdx;

  // Build linear path: go through all cells in order, core is the last
  // Path: all non-core cells in order, then core
  state.path = [];
  cells.forEach((c, i) => { if (i !== coreIdx) state.path.push(i); });
  state.path.push(coreIdx); // core is the last/winning cell

  // Players
  state.players = names.map((name, i) => ({
    id: i,
    name,
    color: PLAYER_COLORS[i],
    colorDim: PLAYER_COLORS_D[i],
    glow: PLAYER_GLOW[i],
    score: 0,
    pathIdx: 0,         // position on the path (starts at index 0)
    cellIdx: state.path[0], // actual board cell index
    eliminated: false,
    won: false,
  }));

  // Place all players on start cell
  state.path[0] !== undefined && state.board[state.path[0]].players.push(...state.players.map(p => p.id));

  state.currentTurn = 0;
  state.phase = 'playing';
  state.rolling = false;
  state.animating = false;
  state.lastDice = null;

  cellParticles = [];
  playerAnims = state.players.map(() => ({ x: 0, y: 0, tx: 0, ty: 0, t: 1 }));

  showScreen('game');
  setupCanvas();
  // Delay buildHexLayout by one frame to ensure DOM has painted
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      buildHexLayout();
      renderUI();
      logEntry(`🎮 Game started with ${names.length} players!`, 'important');
      logEntry(`📍 Reach the <b style="color:#ffd700">Democracy Core</b> to win!`, 'important');
      showTurnBanner();
      rollBtn.disabled = false;
    });
  });
}

/* ════════════════════════════════════════════════════════════
   CANVAS & HEX LAYOUT
   ════════════════════════════════════════════════════════════ */
function setupCanvas() {
  canvas = gameCanvas;
  ctx    = canvas.getContext('2d', { alpha: true });
  resizeCanvas();
  // Remove previous resize listener to avoid stacking
  if (setupCanvas._resizeHandler) window.removeEventListener('resize', setupCanvas._resizeHandler);
  setupCanvas._resizeHandler = () => { resizeCanvas(); buildHexLayout(); };
  window.addEventListener('resize', setupCanvas._resizeHandler);
}

function resizeCanvas() {
  const wrap = canvas.parentElement;
  const rect  = wrap.getBoundingClientRect();
  const cw = Math.floor(rect.width)  || wrap.offsetWidth  || 600;
  const ch = Math.floor(rect.height) || wrap.offsetHeight || 500;
  const dpr = Math.min(window.devicePixelRatio || 1, 2); // cap at 2x

  canvas.width  = Math.floor(cw * dpr);
  canvas.height = Math.floor(ch * dpr);
  canvas.style.width  = cw + 'px';
  canvas.style.height = ch + 'px';
  ctx = canvas.getContext('2d', { alpha: true });
  ctx.scale(dpr, dpr);
  W = cw;
  H = ch;
}

// Flat-top hex: width = size*2, height = sqrt(3)*size
// For triangle grid rendering
function buildHexLayout() {
  const cells = state.board;
  const total = cells.length;
  if (!total) return;

  // Calculate hex size to fit
  const margin = 40;
  const availW = W - margin * 2;
  const availH = H - margin * 2;

  // Triangle: bottom row has (GRID_SIZE+1) hexes
  // Using pointy-top hexagons for honeycomb look
  // pointy-top: h = size*2, w = sqrt(3)*size
  // For GRID_SIZE rows: triangle with base GRID_SIZE+1

  const maxCols = GRID_SIZE + 1;
  const rows    = GRID_SIZE + 1;

  const hW = availW / (maxCols + 0.5);
  const hH = availH / (rows * 0.75 + 0.25);
  const hexR = Math.min(hW / Math.sqrt(3), hH / 2) * 0.92;

  const hexW = Math.sqrt(3) * hexR;
  const hexH = 2 * hexR;

  // Total grid width at bottom row
  const totalW = maxCols * hexW + hexW * 0.5;
  const totalH = rows * hexH * 0.75 + hexH * 0.25;

  const startX = (W - totalW) / 2 + hexW;
  const startY = (H - totalH) / 2 + hexR;

  hexes = [];

  cells.forEach((cell, i) => {
    const r = cell.row;
    const c = cell.col;
    const cols = GRID_SIZE - r + 1;

    // Center the row horizontally
    const rowOffset = (maxCols - cols) * hexW / 2;

    const x = startX + rowOffset + c * hexW;
    const y = startY + r * hexH * 0.75;

    hexes[i] = { x, y, r: hexR, cell };
  });

  // Initialize player anim positions
  state.players.forEach((p, i) => {
    if (hexes[p.cellIdx]) {
      const h = hexes[p.cellIdx];
      playerAnims[i].x = h.x + getTokenOffset(p.cellIdx, i).dx;
      playerAnims[i].y = h.y + getTokenOffset(p.cellIdx, i).dy;
      playerAnims[i].tx = playerAnims[i].x;
      playerAnims[i].ty = playerAnims[i].y;
      playerAnims[i].t  = 1;
    }
  });

  // Spawn cell particles for safe + core
  cellParticles = [];
  hexes.forEach((h, i) => {
    if (h.cell.type === 'safe' || h.cell.type === 'core') {
      for (let p = 0; p < 8; p++) {
        cellParticles.push({
          cellIdx: i,
          angle: Math.random() * Math.PI * 2,
          speed: Math.random() * 0.015 + 0.008,
          orbit: h.r * (0.9 + Math.random() * 0.4),
          size: Math.random() * 2.5 + 1,
          alpha: Math.random(),
          color: h.cell.type === 'core' ? '#ffd700' : h.cell.safeZone.color,
        });
      }
    }
  });

  if (raf) cancelAnimationFrame(raf);
  raf = null;
  frameTime = 0;
  gameLoop();
}

function getTokenOffset(cellIdx, playerCount) {
  // Offset tokens so multiple players on same cell don't overlap
  const offsets = [
    { dx: 0,   dy: 0   },
    { dx: 8,   dy: -6  },
    { dx: -8,  dy: -6  },
    { dx: 0,   dy: 8   },
  ];
  return offsets[playerCount % offsets.length] || { dx: 0, dy: 0 };
}

/* ════════════════════════════════════════════════════════════
   GAME LOOP — 60 FPS RENDER
   ════════════════════════════════════════════════════════════ */
function gameLoop(ts = 0) {
  const dt = Math.min((ts - frameTime) / 16.67, 3);
  frameTime = ts;
  glowPhase += 0.03;

  ctx.clearRect(0, 0, W, H);

  // Draw board background glow
  drawBoardBg();

  // Draw subtle connectors
  drawGridConnectors();

  // Draw hexagons
  hexes.forEach((h, i) => drawHex(h, i, dt));

  // Draw cell particles (safe zones + core)
  drawCellParticles(dt);

  // Draw player tokens
  drawPlayers(dt);

  raf = requestAnimationFrame(gameLoop);
}

/* ── BOARD BACKGROUND ─────────────────────────────────────── */
function drawBoardBg() {
  // Radial gradient center glow
  const grd = ctx.createRadialGradient(W/2, H/2, 0, W/2, H/2, Math.max(W, H) * 0.55);
  grd.addColorStop(0, 'rgba(0,40,80,0.5)');
  grd.addColorStop(0.5, 'rgba(0,10,30,0.3)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, W, H);

  // Subtle dot grid
  ctx.save();
  ctx.fillStyle = 'rgba(0,180,255,0.07)';
  const spacing = 32;
  for (let gx = 0; gx < W; gx += spacing) {
    for (let gy = 0; gy < H; gy += spacing) {
      ctx.beginPath();
      ctx.arc(gx, gy, 1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/* ── DRAW SINGLE HEX ──────────────────────────────────────── */
function drawHex(h, idx, dt) {
  const { x, y, r, cell } = h;

  // ── Shadow / depth ────────────────────────────────────────
  ctx.save();
  ctx.shadowColor = getHexShadow(cell);
  ctx.shadowBlur  = (cell.type === 'core')  ? 30 + Math.sin(glowPhase) * 15
                  : (cell.type === 'safe')  ? 16 + Math.sin(glowPhase + idx) * 6
                  : 4;

  // ── Hex path ──────────────────────────────────────────────
  hexPath(ctx, x, y, r - 2);

  // ── Fill gradient ─────────────────────────────────────────
  const grd = ctx.createRadialGradient(x, y - r * 0.2, 0, x, y, r);

  if (cell.type === 'core') {
    const pulse = 0.5 + Math.sin(glowPhase * 1.5) * 0.3;
    grd.addColorStop(0, `rgba(255,200,0,${0.6 + pulse * 0.2})`);
    grd.addColorStop(0.5, `rgba(200,100,0,${0.5 + pulse * 0.15})`);
    grd.addColorStop(1, `rgba(80,30,0,0.9)`);
  } else if (cell.type === 'safe') {
    const [r1, g1, b1] = hexToRgb(cell.safeZone.color);
    const pulse = 0.5 + Math.sin(glowPhase * 0.8 + idx) * 0.2;
    grd.addColorStop(0, `rgba(${r1},${g1},${b1},${0.45 + pulse * 0.15})`);
    grd.addColorStop(0.6, `rgba(${r1},${g1},${b1},0.2)`);
    grd.addColorStop(1, 'rgba(5,12,28,0.95)');
  } else {
    grd.addColorStop(0, 'rgba(30,70,110,0.7)');
    grd.addColorStop(0.6, 'rgba(12,30,58,0.8)');
    grd.addColorStop(1, 'rgba(4,8,20,0.95)');
  }

  ctx.fillStyle = grd;
  ctx.fill();

  // ── Border ────────────────────────────────────────────────
  hexPath(ctx, x, y, r - 2);
  if (cell.type === 'core') {
    ctx.strokeStyle = `rgba(255,215,0,${0.7 + Math.sin(glowPhase) * 0.3})`;
    ctx.lineWidth = 2.5;
  } else if (cell.type === 'safe') {
    const [r1, g1, b1] = hexToRgb(cell.safeZone.color);
    ctx.strokeStyle = `rgba(${r1},${g1},${b1},${0.6 + Math.sin(glowPhase * 0.8 + idx) * 0.2})`;
    ctx.lineWidth = 1.8;
  } else {
    ctx.strokeStyle = 'rgba(0,130,180,0.3)';
    ctx.lineWidth = 1;
  }
  ctx.stroke();
  ctx.restore();

  // ── 3D bevel (top-left highlight) ─────────────────────────
  ctx.save();
  hexPath(ctx, x, y, r - 3);
  const bevel = ctx.createLinearGradient(x - r, y - r, x + r * 0.3, y + r * 0.5);
  bevel.addColorStop(0, 'rgba(255,255,255,0.12)');
  bevel.addColorStop(0.5, 'rgba(255,255,255,0.02)');
  bevel.addColorStop(1, 'rgba(0,0,0,0.2)');
  ctx.fillStyle = bevel;
  ctx.fill();
  ctx.restore();

  // ── Index number (small) ──────────────────────────────────
  ctx.save();
  ctx.font = `bold ${Math.max(8, r * 0.25)}px Orbitron, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (cell.type === 'core') {
    // "DEMOCRACY CORE" label
    ctx.shadowColor = '#ffd700';
    ctx.shadowBlur  = 16;
    ctx.fillStyle   = '#ffd700';
    ctx.font = `bold ${Math.max(7, r * 0.22)}px Orbitron, sans-serif`;
    ctx.fillText('DEMOCRACY', x, y - r * 0.18);
    ctx.fillText('CORE', x, y + r * 0.18);

    // Crown emoji
    ctx.font = `${Math.max(12, r * 0.42)}px serif`;
    ctx.shadowBlur = 10;
    ctx.fillText('👑', x, y - r * 0.52);

  } else if (cell.type === 'safe') {
    const [r1, g1, b1] = hexToRgb(cell.safeZone.color);
    ctx.shadowColor = `rgb(${r1},${g1},${b1})`;
    ctx.shadowBlur  = 10;
    // Icon
    ctx.font = `${Math.max(12, r * 0.4)}px serif`;
    ctx.fillText(cell.safeZone.icon, x, y - r * 0.22);
    // Name
    ctx.font = `600 ${Math.max(6, r * 0.18)}px Orbitron, sans-serif`;
    ctx.fillStyle = `rgb(${r1},${g1},${b1})`;
    ctx.fillText(cell.safeZone.name.toUpperCase(), x, y + r * 0.28);
  } else {
    // Normal: show path index
    const pIdx = state.path.indexOf(idx);
    ctx.fillStyle = 'rgba(100,160,200,0.5)';
    ctx.font = `bold ${Math.max(7, r * 0.22)}px Orbitron, sans-serif`;
    if (pIdx >= 0) ctx.fillText(pIdx + 1, x, y);
  }
  ctx.restore();
}

/* ── CELL PARTICLES ───────────────────────────────────────── */
function drawCellParticles(dt) {
  cellParticles.forEach(p => {
    p.angle += p.speed;
    const h = hexes[p.cellIdx];
    if (!h) return;
    const px = h.x + Math.cos(p.angle) * p.orbit;
    const py = h.y + Math.sin(p.angle) * p.orbit;
    p.alpha = 0.4 + Math.sin(p.angle * 3) * 0.3;

    ctx.save();
    ctx.globalAlpha = Math.max(0.1, p.alpha);
    ctx.fillStyle = p.color;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.arc(px, py, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
}

/* ── DRAW PLAYER TOKENS ───────────────────────────────────── */
function drawPlayers(dt) {
  state.players.forEach((player, i) => {
    if (player.eliminated) return;

    const anim = playerAnims[i];
    const h = hexes[player.cellIdx];
    if (!h) return;

    // Calculate token position with offset for multi-player cells
    const occupants = state.board[player.cellIdx].players.filter(id => !state.players[id].eliminated);
    const mySlot    = occupants.indexOf(i);
    const off       = getPlayerSlotOffset(occupants.length, mySlot, hexes[player.cellIdx].r);

    const tx = h.x + off.dx;
    const ty = h.y + off.dy;

    // Smooth interpolation
    if (anim.t < 1) {
      anim.t = Math.min(1, anim.t + 0.08 * dt);
      const ease = 1 - Math.pow(1 - anim.t, 3);
      anim.x = anim.sx + (anim.tx - anim.sx) * ease;
      anim.y = anim.sy + (anim.ty - anim.sy) * ease;
    } else {
      anim.x = tx;
      anim.y = ty;
      anim.tx = tx;
      anim.ty = ty;
    }

    // Always update target
    anim.tx = tx;
    anim.ty = ty;

    const isActive = (i === state.currentTurn && state.phase === 'playing');
    const tokenR   = Math.max(8, hexes[0]?.r * 0.28 || 12);
    const bounce   = isActive ? Math.sin(glowPhase * 2) * 2 : 0;
    const drawY    = anim.y + bounce;

    // ── Outer glow ──────────────────────────────────────────
    ctx.save();
    ctx.shadowColor = player.glow;
    ctx.shadowBlur  = isActive ? 22 + Math.sin(glowPhase) * 8 : 10;

    // ── Token ring ──────────────────────────────────────────
    ctx.beginPath();
    ctx.arc(anim.x, drawY, tokenR + 3, 0, Math.PI * 2);
    ctx.fillStyle = isActive ? player.color : 'rgba(0,0,0,0.5)';
    ctx.globalAlpha = 0.25;
    ctx.fill();
    ctx.globalAlpha = 1;

    // ── Token body ──────────────────────────────────────────
    const grad = ctx.createRadialGradient(
      anim.x - tokenR * 0.3, drawY - tokenR * 0.3, 1,
      anim.x, drawY, tokenR
    );
    grad.addColorStop(0, lighten(player.color, 0.6));
    grad.addColorStop(0.5, player.color);
    grad.addColorStop(1, darken(player.color, 0.5));

    ctx.beginPath();
    ctx.arc(anim.x, drawY, tokenR, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();

    // ── Token border ────────────────────────────────────────
    ctx.beginPath();
    ctx.arc(anim.x, drawY, tokenR, 0, Math.PI * 2);
    ctx.strokeStyle = isActive ? '#ffffff' : player.color;
    ctx.lineWidth = isActive ? 2 : 1.5;
    ctx.stroke();

    // ── Player initial ──────────────────────────────────────
    ctx.fillStyle = '#fff';
    ctx.font = `bold ${Math.max(8, tokenR * 0.72)}px Orbitron, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur  = 3;
    ctx.fillText(player.name.charAt(0).toUpperCase(), anim.x, drawY + 1);

    ctx.restore();

    // ── Active turn pulse ring ────────────────────────────────
    if (isActive) {
      const pulseR = tokenR + 6 + Math.sin(glowPhase * 2) * 4;
      ctx.save();
      ctx.beginPath();
      ctx.arc(anim.x, drawY, pulseR, 0, Math.PI * 2);
      ctx.strokeStyle = player.color;
      ctx.lineWidth = 1.5;
      ctx.globalAlpha = 0.5 + Math.sin(glowPhase * 2) * 0.3;
      ctx.stroke();
      ctx.restore();
    }
  });
}

/* ── SLOT OFFSETS FOR MULTIPLE TOKENS ─────────────────────── */
function getPlayerSlotOffset(total, slot, hexR) {
  const d = hexR * 0.32;
  const slots = [
    { dx: 0, dy: 0 },
    { dx: -d, dy: -d * 0.5 }, { dx: d, dy: -d * 0.5 },
    { dx: -d, dy: d * 0.5  }, { dx: d, dy: d * 0.5  },
  ];
  if (total === 1) return { dx: 0, dy: 0 };
  if (total === 2) return slot === 0 ? { dx: -d * 0.5, dy: 0 } : { dx: d * 0.5, dy: 0 };
  return slots[slot] || { dx: 0, dy: 0 };
}

/* ════════════════════════════════════════════════════════════
   DICE & MOVEMENT
   ════════════════════════════════════════════════════════════ */
rollBtn.addEventListener('click', () => {
  if (state.rolling || state.animating || state.phase !== 'playing') return;

  // Check if current player is eliminated
  if (state.players[state.currentTurn].eliminated) {
    nextTurn();
    return;
  }

  state.rolling = true;
  rollBtn.disabled = true;
  Audio.diceRoll();

  // Animate dice
  diceEl.classList.remove('rolling');
  void diceEl.offsetWidth; // reflow
  diceEl.classList.add('rolling');

  const result = Math.floor(Math.random() * 6) + 1;
  state.lastDice = result;

  setTimeout(() => {
    diceEl.classList.remove('rolling');
    setDiceFace(result);
    diceResult.textContent = result;
    diceResult.style.animation = 'none';
    void diceResult.offsetWidth;
    diceResult.style.animation = '';
    state.rolling = false;
    movePlayer(state.currentTurn, result);
  }, 1200);
});

function setDiceFace(n) {
  // Rotate the dice to show face n on front
  const rotations = {
    1: 'rotateX(0deg) rotateY(0deg)',
    2: 'rotateX(0deg) rotateY(-90deg)',
    3: 'rotateX(-90deg) rotateY(0deg)',
    4: 'rotateX(90deg) rotateY(0deg)',
    5: 'rotateX(0deg) rotateY(90deg)',
    6: 'rotateX(180deg) rotateY(0deg)',
  };
  diceEl.style.transition = 'transform 0.4s ease';
  diceEl.style.transform  = rotations[n] || rotations[1];
}

function movePlayer(playerIdx, steps) {
  const player = state.players[playerIdx];
  if (player.eliminated || player.won) { nextTurn(); return; }

  state.animating = true;

  const startPathIdx = player.pathIdx;
  const endPathIdx   = Math.min(startPathIdx + steps, state.path.length - 1);

  logEntry(`🎲 <b style="color:${player.color}">${player.name}</b> rolled <b>${steps}</b>`, 'normal');

  // Animate step by step
  animateSteps(playerIdx, startPathIdx, endPathIdx, 0, steps);
}

function animateSteps(playerIdx, startPath, endPath, stepDone, totalSteps) {
  const player  = state.players[playerIdx];
  const nextPos = startPath + stepDone + 1;

  if (nextPos > endPath) {
    // Arrived at destination
    landOnCell(playerIdx);
    return;
  }

  // Move one step
  const newCellIdx = state.path[nextPos];
  moveToken(playerIdx, newCellIdx, () => {
    Audio.move();
    animateSteps(playerIdx, startPath, endPath, stepDone + 1, totalSteps);
  });
}

function moveToken(playerIdx, newCellIdx, callback) {
  const player    = state.players[playerIdx];
  const oldCell   = player.cellIdx;

  // Remove from old cell
  const oldBoard = state.board[oldCell];
  const oi = oldBoard.players.indexOf(playerIdx);
  if (oi !== -1) oldBoard.players.splice(oi, 1);

  // Add to new cell
  state.board[newCellIdx].players.push(playerIdx);
  player.cellIdx = newCellIdx;

  // Update path idx
  player.pathIdx = state.path.indexOf(newCellIdx);

  // Set animation target
  const h = hexes[newCellIdx];
  if (h) {
    playerAnims[playerIdx].sx = playerAnims[playerIdx].x;
    playerAnims[playerIdx].sy = playerAnims[playerIdx].y;
    playerAnims[playerIdx].t  = 0;
  }

  setTimeout(callback, 180);
}

function landOnCell(playerIdx) {
  const player  = state.players[playerIdx];
  const cellIdx = player.cellIdx;
  const cell    = state.board[cellIdx];

  state.animating = false;
  Audio.land();

  // ── WINNING CELL ──────────────────────────────────────────
  if (cellIdx === state.coreIdx) {
    player.score += 10;
    player.won = true;
    state.phase = 'won';
    logEntry(`🏆 <b style="color:${player.color}">${player.name}</b> reached the Democracy Core! WINNER! 🎉`, 'win');
    rollBtn.disabled = true;
    Audio.win();
    setTimeout(() => showWinScreen(player), 1200);
    renderUI();
    return;
  }

  // ── SAFE ZONE ─────────────────────────────────────────────
  if (cell.type === 'safe') {
    player.score += 1;
    logEntry(`🛡️ <b style="color:${player.color}">${player.name}</b> is on <b>${cell.safeZone.name}</b> (Safe Zone) +1 pt`, 'safe');
    showToast(`🛡️ Safe Zone: ${cell.safeZone.name}!`, 'success');
    Audio.safeLand();
    renderUI();
    nextTurn();
    return;
  }

  // ── NORMAL CELL ───────────────────────────────────────────
  if (cell.type === 'normal') {
    player.score += 1;
    logEntry(`📍 <b style="color:${player.color}">${player.name}</b> landed on tile ${player.pathIdx + 1} +1 pt`, 'normal');

    // Check for other players on this cell
    const others = cell.players.filter(id => id !== playerIdx && !state.players[id].eliminated);

    let eliminated = [];
    others.forEach(otherId => {
      const other = state.players[otherId];
      const otherCell = state.board[other.cellIdx];

      // Safe zone protection
      if (other.cellIdx !== cellIdx) return; // shouldn't happen, but guard
      if (otherCell.type === 'safe') {
        logEntry(`🛡️ <b style="color:${other.color}">${other.name}</b> is protected by the safe zone!`, 'safe');
        return;
      }
      eliminated.push(otherId);
    });

    if (eliminated.length > 0) {
      eliminated.forEach(otherId => {
        restartPlayer(otherId);
      });
    }

    renderUI();
    nextTurn();
    return;
  }

  renderUI();
  nextTurn();
}

function restartPlayer(playerIdx) {
  const player = state.players[playerIdx];
  Audio.eliminate();

  // Remove from current cell
  const oldBoard = state.board[player.cellIdx];
  const oi = oldBoard.players.indexOf(playerIdx);
  if (oi !== -1) oldBoard.players.splice(oi, 1);

  // Move back to start
  const startCellIdx = state.path[0];
  player.pathIdx = 0;
  player.cellIdx = startCellIdx;
  state.board[startCellIdx].players.push(playerIdx);

  // Reset animation
  const h = hexes[startCellIdx];
  if (h) {
    playerAnims[playerIdx].sx = playerAnims[playerIdx].x;
    playerAnims[playerIdx].sy = playerAnims[playerIdx].y;
    playerAnims[playerIdx].tx = h.x;
    playerAnims[playerIdx].ty = h.y;
    playerAnims[playerIdx].t  = 0;
  }

  logEntry(`💥 <b style="color:${player.color}">${player.name}</b> was sent back to the start!`, 'danger');
  showToast(`💥 ${player.name} restarted!`, 'danger');
}

function nextTurn() {
  if (state.phase !== 'playing') return;

  // Advance to next non-won player
  let next = (state.currentTurn + 1) % state.players.length;
  let tries = 0;
  while (state.players[next].won && tries < state.players.length) {
    next = (next + 1) % state.players.length;
    tries++;
  }
  state.currentTurn = next;
  rollBtn.disabled = false;
  renderUI();
  showTurnBanner();
}

/* ════════════════════════════════════════════════════════════
   WIN SCREEN
   ════════════════════════════════════════════════════════════ */
function showWinScreen(player) {
  $('winPlayerName').textContent = player.name;
  $('winPlayerName').style.color = player.color;
  $('winScore').textContent = `Score: ${player.score} pts`;
  showScreen('win');
  WinParticles.start();
}

/* ════════════════════════════════════════════════════════════
   UI RENDERING
   ════════════════════════════════════════════════════════════ */
function renderUI() {
  // Player cards
  playerScoresEl.innerHTML = '';
  state.players.forEach((p, i) => {
    const isActive = (i === state.currentTurn && state.phase === 'playing' && !p.won);
    const cell = state.board[p.cellIdx];
    const isSafe = cell && cell.type === 'safe';
    const isCore = cell && cell.type === 'core';

    let statusText = '';
    let statusClass = '';
    if (p.won) { statusText = '🏆 Winner!'; statusClass = 'safe'; }
    else if (p.eliminated) { statusText = '💀 Eliminated'; statusClass = ''; }
    else if (isCore) { statusText = '🏆 Democracy Core'; statusClass = 'safe'; }
    else if (isSafe) { statusText = `🛡️ ${cell.safeZone.name}`; statusClass = 'safe'; }
    else if (isActive) { statusText = '▶ Your turn'; statusClass = 'active'; }
    else { statusText = `Tile ${p.pathIdx + 1} / ${state.path.length}`; }

    const card = document.createElement('div');
    card.className = `player-card${isActive ? ' active-turn' : ''}${p.eliminated ? ' eliminated' : ''}`;
    card.innerHTML = `
      <div class="pc-header">
        <div class="pc-dot" style="background:${p.color};color:${p.color};box-shadow:0 0 8px ${p.color}"></div>
        <div class="pc-name">${escHtml(p.name)}</div>
      </div>
      <div class="pc-score">${p.score}<span class="pc-score-label"> PTS</span></div>
      <div class="pc-status ${statusClass}">${statusText}</div>
    `;
    playerScoresEl.appendChild(card);
  });
}

function showTurnBanner() {
  const p = state.players[state.currentTurn];
  if (!p || state.phase !== 'playing') return;
  turnBanner.textContent = `${p.name.toUpperCase()}'S TURN`;
  turnBanner.style.borderColor = p.color;
  turnBanner.style.color = p.color;
  turnBanner.style.boxShadow = `0 0 12px ${p.color}44`;
  turnBanner.classList.add('show');
  setTimeout(() => turnBanner.classList.remove('show'), 2200);
}

/* ── TOAST NOTIFICATIONS ─────────────────────────────────── */
let toastTimeout;
function showToast(msg, type = '') {
  let toast = document.querySelector('.toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.className = 'toast';
    document.body.appendChild(toast);
  }
  toast.className = `toast ${type}`;
  toast.innerHTML = msg;
  toast.classList.add('show');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.remove('show'), 2500);
}

/* ── LOG ─────────────────────────────────────────────────── */
function logEntry(msg, type = 'normal') {
  const entry = document.createElement('div');
  entry.className = `log-entry ${type}`;
  entry.innerHTML = msg;
  gameLogEl.appendChild(entry);
  gameLogEl.scrollTop = gameLogEl.scrollHeight;
  // Keep max 60 entries
  while (gameLogEl.children.length > 60) gameLogEl.removeChild(gameLogEl.firstChild);
}

/* ════════════════════════════════════════════════════════════
   UTILITIES
   ════════════════════════════════════════════════════════════ */

/* Pointy-top hexagon path */
function hexPath(ctx, cx, cy, r) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i - Math.PI / 6;
    const x = cx + r * Math.cos(a);
    const y = cy + r * Math.sin(a);
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.closePath();
}

/* Draw subtle grid lines between hexes */
function drawGridConnectors() {
  if (!hexes.length) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(0,100,160,0.08)';
  ctx.lineWidth = 1;
  hexes.forEach((h, i) => {
    hexes.forEach((h2, j) => {
      if (j <= i) return;
      const dx = h.x - h2.x;
      const dy = h.y - h2.y;
      const dist = Math.sqrt(dx*dx + dy*dy);
      if (dist < h.r * 2.2 && dist > h.r * 1.5) {
        ctx.beginPath();
        ctx.moveTo(h.x, h.y);
        ctx.lineTo(h2.x, h2.y);
        ctx.stroke();
      }
    });
  });
  ctx.restore();
}

function getHexShadow(cell) {
  if (cell.type === 'core') return '#ffd700';
  if (cell.type === 'safe') return cell.safeZone.color;
  return 'rgba(0,100,180,0.5)';
}

function hexToRgb(hex) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return [r, g, b];
}

function lighten(hex, amount) {
  const [r, g, b] = hexToRgb(hex);
  return `rgb(${Math.min(255, r + 255 * amount)},${Math.min(255, g + 255 * amount)},${Math.min(255, b + 255 * amount)})`;
}

function darken(hex, amount) {
  const [r, g, b] = hexToRgb(hex);
  return `rgb(${Math.max(0, r - 255 * amount)},${Math.max(0, g - 255 * amount)},${Math.max(0, b - 255 * amount)})`;
}

function escHtml(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}
