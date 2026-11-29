// ui.js — the build toolbar, the challenge panel and mouse input.
// The toolbar is plain DOM over the canvas so its labels stay crisp in
// screenshots; the canvas itself only carries the game.

import { makeBall, makeBeam, makeBox, makeWheel } from './parts.js';
import { removeBody } from './physics.js';

/** The tools on the toolbar, in the order they appear. */
export const TOOLS = [
  { id: 'beam', label: '🪵 Beam', hint: 'Click to place a wooden beam' },
  { id: 'box', label: '📦 Crate', hint: 'Click to place a steel crate' },
  { id: 'ball', label: '🔴 Ball', hint: 'Click to drop a bouncy ball' },
  { id: 'wheel', label: '⚙️ Wheel', hint: 'Click to place a wheel' },
  { id: 'rope', label: '🪢 Rope', hint: 'Click two parts to tie them with a rope' },
  { id: 'erase', label: '🧹 Eraser', hint: 'Click a part to remove it' },
  { id: 'grab', label: '✋ Grab', hint: 'Drag parts around with the mouse' },
];

/** Build the toolbar buttons and wire them to selectTool. */
export function buildToolbar(toolbarEl, state, onSelect) {
  toolbarEl.innerHTML = '';
  for (const tool of TOOLS) {
    const btn = document.createElement('button');
    btn.className = 'tool-btn';
    btn.dataset.tool = tool.id;
    btn.textContent = tool.label;
    btn.title = tool.hint;
    btn.addEventListener('click', () => onSelect(tool.id));
    toolbarEl.appendChild(btn);
  }
  refreshToolbar(toolbarEl, state.tool);
}

/** Highlight the active tool button. */
export function refreshToolbar(toolbarEl, activeTool) {
  for (const btn of toolbarEl.querySelectorAll('.tool-btn')) {
    btn.classList.toggle('active', btn.dataset.tool === activeTool);
  }
}

/** Place the part of the active tool at a canvas point. Returns the body or null. */
export function placePart(world, tool, x, y, angle) {
  if (tool === 'beam') return makeBeam(x, y, angle || 0, 120);
  if (tool === 'box') return makeBox(x, y, 44, 'steel');
  if (tool === 'ball') return makeBall(x, y, 18);
  if (tool === 'wheel') return makeWheel(x, y, 20, 0);
  return null;
}

/** The body under a point (topmost first), or null. */
export function pickBody(world, x, y) {
  for (let i = world.bodies.length - 1; i >= 0; i--) {
    const b = world.bodies[i];
    if (b.fixed && b.kind === 'anchor') continue;
    if (b.shape === 'circle') {
      if (Math.hypot(x - b.x, y - b.y) <= b.r + 4) return b;
    } else {
      const c = Math.cos(-b.angle);
      const s = Math.sin(-b.angle);
      const lx = (x - b.x) * c - (y - b.y) * s;
      const ly = (x - b.x) * s + (y - b.y) * c;
      if (Math.abs(lx) <= b.w / 2 + 4 && Math.abs(ly) <= b.h / 2 + 4) return b;
    }
  }
  return null;
}

/**
 * Wire mouse input on the canvas: place parts, erase, grab and drag, tie
 * ropes between two clicked parts. Returns a small handle with the current
 * ghost preview for the renderer.
 */
export function attachMouse(canvas, world, state, onScore) {
  const ghost = { x: 0, y: 0, angle: 0, w: 120, h: 16, shape: 'box', visible: false };
  let dragging = null;
  let dragOffset = { x: 0, y: 0 };
  let ropeFrom = null;

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  canvas.addEventListener('mousedown', (event) => {
    const p = canvasPoint(event);
    const tool = state.tool;
    if (tool === 'erase') {
      const target = pickBody(world, p.x, p.y);
      if (target) removeBody(world, target);
      return;
    }
    if (tool === 'grab') {
      const target = pickBody(world, p.x, p.y);
      if (target) {
        dragging = target;
        dragOffset = { x: p.x - target.x, y: p.y - target.y };
      }
      return;
    }
    if (tool === 'rope') {
      const target = pickBody(world, p.x, p.y);
      if (!target) return;
      if (!ropeFrom) { ropeFrom = target; return; }
      if (ropeFrom === target) return;
      world.springs.push({
        a: ropeFrom, b: target, ax: 0, ay: 0, bx: 0, by: 0,
        restLength: Math.hypot(target.x - ropeFrom.x, target.y - ropeFrom.y),
        stiffness: 900, slackOnly: true,
      });
      ropeFrom = null;
      return;
    }
    const body = placePart(world, tool, p.x, p.y, state.angle);
    if (body) {
      world.bodies.push(body);
      if (onScore) onScore('placed');
    }
  });

  canvas.addEventListener('mousemove', (event) => {
    const p = canvasPoint(event);
    const tool = state.tool;
    if (dragging) {
      dragging.x = p.x - dragOffset.x;
      dragging.y = p.y - dragOffset.y;
      dragging.vx = 0;
      dragging.vy = 0;
      dragging.va = 0;
      return;
    }
    ghost.visible = tool === 'beam' || tool === 'box' || tool === 'ball' || tool === 'wheel';
    ghost.x = p.x;
    ghost.y = p.y;
    ghost.angle = state.angle;
    if (tool === 'beam') { ghost.shape = 'box'; ghost.w = 120; ghost.h = 16; }
    if (tool === 'box') { ghost.shape = 'box'; ghost.w = 44; ghost.h = 44; }
    if (tool === 'ball') { ghost.shape = 'circle'; ghost.r = 18; }
    if (tool === 'wheel') { ghost.shape = 'circle'; ghost.r = 20; }
  });

  canvas.addEventListener('mouseup', () => { dragging = null; });
  canvas.addEventListener('mouseleave', () => { dragging = null; ghost.visible = false; });

  return { ghost };
}

/** Update the challenge panel: mode name, score line and message. */
export function updateChallengePanel(panelEl, mode, scoreText, message) {
  panelEl.querySelector('.mode-name').textContent = mode;
  panelEl.querySelector('.score-line').textContent = scoreText;
  panelEl.querySelector('.challenge-msg').textContent = message;
}
