// scenes.js — deterministic preset scenes for Tumbleworks.
// Every scene builds the same world from the same seed, so a screenshot
// taken with ?scene=...&t=... always shows the same moment.

import { addBody, makeBody, makeSpring } from './physics.js';
import { makeAnchor, makeBall, makeBeam, makeBox, makeCar, makeRope, makeStone, makeWheel } from './parts.js';

/** Tiny seeded random generator so scenes never change between runs. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Scene "tower": a crate pyramid with a beam roof and a wrecking ball swinging into it. */
export function buildTowerScene(world) {
  const ground = world.groundY;
  const cx = 640;
  // A pyramid of crates: each row sits squarely on the one below, no overlaps.
  const rows = [5, 4, 3, 2];
  rows.forEach((count, row) => {
    const y = ground - 22 - row * 44;
    for (let i = 0; i < count; i++) {
      const x = cx + (i - (count - 1) / 2) * 46;
      const mat = row % 2 ? 'wood' : 'steel';
      const crate = makeBox(x, y, 44, mat);
      crate.label = 'tower';
      addBody(world, crate);
    }
  });
  // One flat cap beam resting on the two top crates.
  const roof = makeBeam(cx, ground - 184, 0, 140);
  roof.label = 'tower';
  addBody(world, roof);
  // Crane post on the left holding the wrecking ball on a rope.
  const post = makeAnchor(300, ground - 45);
  addBody(world, post);
  const beam = makeBody({
    shape: 'box', kind: 'beam', x: 300, y: ground - 96, w: 190, h: 16,
    color: '#8a5a24', density: 1, fixed: true, label: 'crane',
  });
  addBody(world, beam);
  const ball = makeBall(430, ground - 190, 30);
  ball.vx = 140;
  ball.label = 'wrecker';
  addBody(world, ball);
  makeRope(world, beam, ball, 90, 0, 0, 0);
  // Loose parts scattered on the ground, as if a player was building.
  addBody(world, makeBeam(880, ground - 10, 0.35, 110));
  addBody(world, makeBox(940, ground - 24, 40, 'steel'));
  addBody(world, makeBall(1010, ground - 18, 18));
  addBody(world, makeWheel(1080, ground - 20, 20, 0));
  return { title: 'TOPPLE THE TOWER', hint: 'The wrecking ball is swinging in — watch it fall!' };
}

/** Scene "bridge": a plank bridge over a gap, a motor car driving across it. */
export function buildBridgeScene(world) {
  const ground = world.groundY;
  // Two stone cliffs with a gap between them.
  addBody(world, makeStone(170, ground - 70, 340, 140));
  addBody(world, makeStone(1110, ground - 70, 340, 140));
  // Three long deck beams over the gap, bolted down: each end rests on a
  // support — the cliff edges outside, trestle pillars under the joints.
  for (const px of [515, 705]) {
    const pillar = makeBody({
      shape: 'box', kind: 'stone', x: px, y: ground - 63, w: 26, h: 136,
      color: '#9a9a92', density: 2.2, fixed: true, label: 'trestle',
    });
    addBody(world, pillar);
  }
  let prev = null;
  const beams = [];
  for (const bx of [420, 610, 800]) {
    const beam = makeBody({
      shape: 'box', kind: 'beam', x: bx, y: ground - 138, w: 200, h: 14,
      color: '#d9a860', density: 0.9, friction: 0.8, fixed: true, label: 'bridge',
    });
    addBody(world, beam);
    beams.push(beam);
    if (prev) {
      world.pins.push({ a: prev, b: beam, ax: 95, ay: 0, bx: -95, by: 0 });
    }
    prev = beam;
  }
  // Rope rails from the cliff tops to the outer beams.
  const leftPost = makeAnchor(350, ground - 260);
  const rightPost = makeAnchor(930, ground - 260);
  addBody(world, leftPost);
  addBody(world, rightPost);
  makeRope(world, leftPost, beams[0], 0, -40, -90, 0);
  makeRope(world, rightPost, beams[2], 0, -40, 90, 0);
  // The car starts on the left cliff and drives right.
  const car = makeCar(world, 200, ground - 190);
  car.wheelA.motor = 300;
  car.wheelB.motor = 300;
  // A stack of crates on the right cliff as the goal.
  addBody(world, makeBox(1080, ground - 168, 44, 'glass'));
  addBody(world, makeBox(1124, ground - 168, 44, 'steel'));
  addBody(world, makeBox(1102, ground - 212, 40, 'wood'));
  return { title: 'CROSS THE BRIDGE', hint: 'Drive the car across before the bridge gives way!' };
}

/** Scene "vehicle": a car and a pile of ramps and balls to play with. */
export function buildVehicleScene(world) {
  const ground = world.groundY;
  const car = makeCar(world, 420, ground - 60);
  car.wheelA.motor = 240;
  car.wheelB.motor = 240;
  // A ramp of beams.
  for (let i = 0; i < 4; i++) {
    const beam = makeBeam(700 + i * 70, ground - 30 - i * 34, -0.32, 90);
    addBody(world, beam);
  }
  // Balls waiting at the top of the ramp.
  const rand = mulberry32(7);
  for (let i = 0; i < 5; i++) {
    addBody(world, makeBall(950 + rand() * 60, ground - 220 - i * 40, 16 + rand() * 8));
  }
  addBody(world, makeBox(150, ground - 24, 48, 'steel'));
  addBody(world, makeBox(150, ground - 72, 48, 'wood'));
  addBody(world, makeWheel(1150, ground - 20, 20, 0));
  return { title: 'FREE PLAY YARD', hint: 'Build, drive, smash — then rebuild it better.' };
}

/** Scene "basket": a ball arcs toward a basket; the challenge is to score. */
export function buildBasketScene(world) {
  const ground = world.groundY;
  // The basket: two heavy angled walls forming a cup, bolted to a stand
  // so a fast ball cannot knock it over — it has to drop in.
  const left = makeBody({
    shape: 'box', kind: 'beam', x: 980, y: ground - 70, angle: 0.45, w: 140, h: 14,
    color: '#e05252', density: 4, fixed: true, label: 'basket',
  });
  const right = makeBody({
    shape: 'box', kind: 'beam', x: 1120, y: ground - 70, angle: -0.45, w: 140, h: 14,
    color: '#e05252', density: 4, fixed: true, label: 'basket',
  });
  const base = makeBody({
    shape: 'box', kind: 'beam', x: 1050, y: ground - 8, w: 240, h: 16,
    color: '#7d8aa0', density: 1.6, fixed: true, label: 'basket',
  });
  addBody(world, left);
  addBody(world, right);
  addBody(world, base);
  // A little tower of crates next to the basket, already half toppled.
  addBody(world, makeBox(880, ground - 22, 44, 'glass'));
  const tipped = makeBox(880, ground - 66, 44, 'steel');
  tipped.angle = 0.5;
  addBody(world, tipped);
  // The shot ball, launched from the left with an arc that drops it in the cup.
  const ball = makeBall(250, ground - 260, 20);
  ball.vx = 600;
  ball.vy = -500;
  addBody(world, ball);
  // The cannon it came from.
  const cannon = makeBody({
    shape: 'box', kind: 'beam', x: 180, y: ground - 40, angle: -0.5, w: 110, h: 26,
    color: '#4a5568', density: 2, label: 'cannon',
  });
  addBody(world, cannon);
  return { title: 'BASKET SHOT', hint: 'One ball, one arc — sink it in the basket!' };
}

/** Scene "build": a half-finished house frame with a ghost beam being placed. */
export function buildBuildScene(world) {
  const ground = world.groundY;
  // Two walls of a house, half built.
  addBody(world, makeBox(480, ground - 24, 48, 'wood'));
  addBody(world, makeBox(480, ground - 72, 48, 'wood'));
  addBody(world, makeBox(480, ground - 120, 48, 'glass'));
  addBody(world, makeBox(760, ground - 24, 48, 'wood'));
  addBody(world, makeBox(760, ground - 72, 48, 'steel'));
  const roof = makeBeam(620, ground - 168, 0, 330);
  addBody(world, roof);
  const roof2 = makeBeam(620, ground - 200, 0.12, 200);
  roof2.angle = 0.12;
  addBody(world, roof2);
  // A crane rope hanging with a ball, and loose parts on the ground.
  const post = makeAnchor(1020, ground - 45);
  addBody(world, post);
  const ball = makeBall(1020, ground - 200, 22);
  addBody(world, ball);
  makeRope(world, post, ball, 0, -40, 0, 0);
  addBody(world, makeBeam(300, ground - 10, 0.2, 120));
  addBody(world, makeBox(220, ground - 22, 44, 'steel'));
  addBody(world, makeBall(940, ground - 18, 18));
  return { title: 'BUILD MODE', hint: 'Pick a part from the toolbar, drag it into place.' };
}

/** Build one of the named scenes into the world. Unknown names get the tower. */
export function buildScene(world, name) {
  if (name === 'bridge') return buildBridgeScene(world);
  if (name === 'vehicle') return buildVehicleScene(world);
  if (name === 'basket') return buildBasketScene(world);
  if (name === 'build') return buildBuildScene(world);
  return buildTowerScene(world);
}
