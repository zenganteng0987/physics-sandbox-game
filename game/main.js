// main.js — boots Tumbleworks: builds the scene from the URL, runs the
// physics loop, scores the two challenges and keeps the HUD honest.

import { createWorld, countToppled, stepWorld } from './physics.js';
import { buildScene } from './scenes.js';
import { drawWorld, makeDust, updateDust } from './render.js';
import { attachMouse, buildToolbar, refreshToolbar, updateChallengePanel } from './ui.js';

const WIDTH = 1280;
const HEIGHT = 720;
const GROUND_Y = 640;

const params = new URLSearchParams(window.location.search);
const sceneName = params.get('scene') || 'tower';
const autoSeconds = parseFloat(params.get('t') || '0');
const showGhost = params.get('ghost') === 'beam';

const canvas = document.getElementById('game-canvas');
canvas.width = WIDTH;
canvas.height = HEIGHT;
const ctx = canvas.getContext('2d');

const state = {
  tool: 'beam',
  angle: 0,
  running: true,
  mode: sceneName === 'basket' ? 'Basket Shot' : sceneName === 'bridge' ? 'Bridge Run' : sceneName === 'build' ? 'Build Mode' : 'Topple the Tower',
  placed: 0,
  scored: false,
  score: 0,
};

const world = createWorld(WIDTH, HEIGHT, GROUND_Y);
const scene = buildScene(world, sceneName);
document.getElementById('scene-title').textContent = scene.title;
document.getElementById('scene-hint').textContent = scene.hint;

let dust = [];
world.onImpact = (x, y, strength) => {
  dust.push(...makeDust(x, y, strength));
};

const toolbarEl = document.getElementById('toolbar');
buildToolbar(toolbarEl, state, (tool) => {
  state.tool = tool;
  refreshToolbar(toolbarEl, tool);
});

const panelEl = document.getElementById('challenge-panel');
const { ghost } = attachMouse(canvas, world, state, () => { state.placed++; });
if (showGhost) {
  ghost.visible = true;
  ghost.x = 760;
  ghost.y = 300;
  ghost.angle = 0.3;
  ghost.shape = 'box';
  ghost.w = 120;
  ghost.h = 16;
}

function scoreText() {
  if (state.mode === 'Build Mode') return `PLACED ${state.placed} parts  •  build something tall!`;
  if (state.mode === 'Basket Shot') return `SCORE ${state.score}  •  balls sunk: ${state.score}`;
  if (state.mode === 'Bridge Run') {
    const car = world.bodies.find((b) => b.label === 'car');
    const crossed = car && car.x > 900 ? ' — CAR CROSSED! 🎉' : '';
    return `CAR x=${car ? Math.round(car.x) : 0}${crossed}`;
  }
  const toppled = countToppled(world.bodies, 40);
  return `TOPPLED ${toppled} / 15 blocks  •  placed ${state.placed}`;
}

function challengeMessage() {
  if (state.mode === 'Build Mode') {
    return 'Pick a part from the toolbar, drag it into place.';
  }
  if (state.mode === 'Basket Shot') {
    return state.scored ? '🎉 BALL IN THE BASKET! Nice arc!' : 'Sink the ball in the red basket.';
  }
  if (state.mode === 'Bridge Run') {
    const car = world.bodies.find((b) => b.label === 'car');
    if (car && car.x > 900) return '🎉 The car made it across the bridge!';
    return 'The car is driving — will the bridge hold?';
  }
  const toppled = countToppled(world.bodies, 40);
  if (toppled >= 12) return '🎉 THE TOWER IS DOWN! Rebuild it taller!';
  if (toppled >= 5) return 'It is falling — keep pushing!';
  return 'Build, then press DEMOLISH to bring it down.';
}

/** The basket zone: a ball resting between the basket walls scores. */
function checkBasket() {
  if (state.mode !== 'Basket Shot' || state.scored) return;
  for (const b of world.bodies) {
    if (b.label === 'ball' && b.x > 1000 && b.x < 1100 && b.y > GROUND_Y - 160 && b.y < GROUND_Y - 20) {
      state.scored = true;
      state.score = 1;
      dust.push(...makeDust(b.x, b.y - 20, 400));
      // Freeze on the score so the celebration frame holds still.
      state.running = false;
      document.getElementById('btn-play').textContent = '▶ Run';
    }
  }
}

/** Demolish: a shockwave that shoves every loose part outward. */
function demolish() {
  for (const b of world.bodies) {
    if (b.invMass === 0) continue;
    const dx = b.x - 640;
    const dy = b.y - (GROUND_Y - 160);
    const dist = Math.hypot(dx, dy) || 1;
    const push = 420 * (1 - Math.min(1, dist / 700));
    b.vx += (dx / dist) * push;
    b.vy += (dy / dist) * push - 160;
    b.va += (Math.random() - 0.5) * 6;
  }
  dust.push(...makeDust(640, GROUND_Y - 160, 500));
}

document.getElementById('btn-play').addEventListener('click', () => {
  state.running = !state.running;
  document.getElementById('btn-play').textContent = state.running ? '⏸ Pause' : '▶ Run';
});
document.getElementById('btn-demolish').addEventListener('click', demolish);
document.getElementById('btn-reset').addEventListener('click', () => window.location.reload());
document.getElementById('btn-clear').addEventListener('click', () => {
  for (const b of [...world.bodies]) {
    if (!b.fixed && b.label !== 'tower' && b.label !== 'bridge' && b.label !== 'basket' && b.label !== 'car' && b.label !== 'wheel') {
      world.bodies = world.bodies.filter((x) => x !== b);
    }
  }
});

window.addEventListener('keydown', (event) => {
  const keys = { 1: 'beam', 2: 'box', 3: 'ball', 4: 'wheel', 5: 'rope', 6: 'erase', 7: 'grab' };
  if (keys[event.key]) {
    state.tool = keys[event.key];
    refreshToolbar(toolbarEl, state.tool);
  }
  if (event.key === ' ') { event.preventDefault(); document.getElementById('btn-play').click(); }
  if (event.key === 'd' || event.key === 'D') demolish();
  if (event.key === 'r' || event.key === 'R') state.angle += Math.PI / 8;
});

// Fast-forward the scene so a screenshot URL shows a mid-action moment:
// ?scene=tower&t=1.4 runs 1.4 seconds of physics before the first frame.
// ?freeze=1 holds the frame there instead of letting the live loop run on.
if (autoSeconds > 0) {
  const steps = Math.round(autoSeconds * 60);
  for (let i = 0; i < steps; i++) {
    stepWorld(world, 1 / 60);
    checkBasket();
  }
  if (params.get('freeze') === '1') {
    state.running = false;
    document.getElementById('btn-play').textContent = '▶ Run';
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (state.running) {
    stepWorld(world, dt);
    checkBasket();
  }
  dust = updateDust(dust, dt);
  drawWorld(ctx, world, dust, ghost.visible ? ghost : null, WIDTH, HEIGHT);
  updateChallengePanel(panelEl, state.mode, scoreText(), challengeMessage());
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A hook for automated play-testing: the scene, the world and the state.
window.__tumbleworks = { world, state, demolish, sceneName };
