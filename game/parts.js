// parts.js — factories for every buildable part in Tumbleworks.
// Each factory returns a physics body with its material look: wood beams,
// steel boxes, rubber balls, spoked wheels and rope anchors.

import { makeBody } from './physics.js';

export const MATERIALS = {
  wood: { color: '#c98f4e', edge: '#8a5a24', density: 1 },
  plank: { color: '#d9a860', edge: '#96702f', density: 0.9 },
  steel: { color: '#7d8aa0', edge: '#4a5568', density: 1.8 },
  glass: { color: '#9fd8e8', edge: '#5aa7bd', density: 0.7 },
  rubber: { color: '#e05252', edge: '#8f2a2a', density: 1.1 },
  stone: { color: '#9a9a92', edge: '#63635c', density: 2.2 },
};

/** A long wooden beam, the workhorse of towers and bridges. */
export function makeBeam(x, y, angle, length) {
  return makeBody({
    shape: 'box', kind: 'beam', x, y, angle,
    w: length || 120, h: 16,
    color: MATERIALS.wood.color, edge: MATERIALS.wood.edge,
    density: MATERIALS.wood.density, friction: 0.7, restitution: 0.05,
    label: 'beam',
  });
}

/** A square crate. */
export function makeBox(x, y, size, material) {
  const mat = MATERIALS[material || 'steel'] || MATERIALS.steel;
  return makeBody({
    shape: 'box', kind: 'box', x, y,
    w: size || 44, h: size || 44,
    color: mat.color, density: mat.density, friction: 0.65, restitution: 0.1,
    label: 'box',
  });
}

/** A bouncy rubber ball. */
export function makeBall(x, y, radius) {
  return makeBody({
    shape: 'circle', kind: 'ball', x, y,
    r: radius || 18,
    color: MATERIALS.rubber.color, density: MATERIALS.rubber.density,
    friction: 0.5, restitution: 0.62,
    label: 'ball',
  });
}

/** A spoked wheel; set motor to drive it (positive drives right). */
export function makeWheel(x, y, radius, motor) {
  return makeBody({
    shape: 'circle', kind: 'wheel', x, y,
    r: radius || 20,
    color: '#2f3542', density: 1.2,
    friction: 0.9, restitution: 0.2,
    isWheel: true, motor: motor || 0,
    label: 'wheel',
  });
}

/** A heavy stone block for anchors and counterweights. */
export function makeStone(x, y, w, h) {
  return makeBody({
    shape: 'box', kind: 'stone', x, y,
    w: w || 60, h: h || 60,
    color: MATERIALS.stone.color, density: MATERIALS.stone.density,
    friction: 0.8, restitution: 0.02,
    label: 'stone',
  });
}

/** A fixed anchor post the player can tie ropes to. */
export function makeAnchor(x, y) {
  return makeBody({
    shape: 'box', kind: 'anchor', x, y,
    w: 14, h: 90, fixed: true,
    color: '#5a4632', label: 'anchor',
  });
}

/**
 * A little car: a steel chassis box with two motor wheels pinned to it.
 * Returns { chassis, wheelA, wheelB } and registers its pins in the world.
 */
export function makeCar(world, x, y) {
  const chassis = makeBody({
    shape: 'box', kind: 'car', x, y,
    w: 110, h: 26,
    color: '#e8a13c', density: 0.8, friction: 0.4, restitution: 0.1,
    label: 'car',
  });
  const wheelA = makeWheel(x - 36, y + 22, 20, 260);
  const wheelB = makeWheel(x + 36, y + 22, 20, 260);
  world.bodies.push(chassis, wheelA, wheelB);
  world.pins.push(
    { a: chassis, b: wheelA, ax: -36, ay: 12, bx: 0, by: 0 },
    { a: chassis, b: wheelB, ax: 36, ay: 12, bx: 0, by: 0 },
  );
  return { chassis, wheelA, wheelB };
}

/** A rope from a fixed point to a body: a slack-only spring. */
export function makeRope(world, anchorBody, targetBody, ax, ay, bx, by) {
  const dx = targetBody.x - anchorBody.x;
  const dy = targetBody.y - anchorBody.y;
  const len = Math.hypot(dx, dy);
  const rope = {
    a: anchorBody, b: targetBody, ax, ay, bx, by,
    restLength: len, stiffness: 900, slackOnly: true,
  };
  world.springs.push(rope);
  return rope;
}
