// physics.js — the custom 2D physics engine for Tumbleworks.
// No library: gravity, rigid boxes and circles, spinning wheels, collisions,
// friction, springs, ropes and pin joints, all written here.

export const GRAVITY = 980;

let nextBodyId = 1;

/** Make one rigid body. Boxes use w/h, circles and wheels use r. */
export function makeBody(opts) {
  const body = {
    id: nextBodyId++,
    kind: opts.kind || 'box',
    shape: opts.shape || 'box',
    x: opts.x || 0,
    y: opts.y || 0,
    vx: opts.vx || 0,
    vy: opts.vy || 0,
    angle: opts.angle || 0,
    va: opts.va || 0,
    w: opts.w || 40,
    h: opts.h || 40,
    r: opts.r || 20,
    density: opts.density || 1,
    restitution: opts.restitution ?? 0.15,
    friction: opts.friction ?? 0.6,
    color: opts.color || '#c98f4e',
    edge: opts.edge || 'rgba(0,0,0,0.35)',
    label: opts.label || '',
    fixed: !!opts.fixed,
    isWheel: !!opts.isWheel,
    motor: opts.motor || 0,
    dead: false,
    moved: 0,
    startX: opts.x || 0,
    startY: opts.y || 0,
  };
  const area = body.shape === 'circle' ? Math.PI * body.r * body.r : body.w * body.h;
  body.mass = body.fixed ? 0 : area * body.density * 0.001;
  body.invMass = body.fixed || body.mass === 0 ? 0 : 1 / body.mass;
  const inertia = body.shape === 'circle'
    ? 0.5 * body.mass * body.r * body.r
    : (body.mass * (body.w * body.w + body.h * body.h)) / 12;
  body.invInertia = body.fixed || inertia === 0 ? 0 : 1 / inertia;
  return body;
}

/** A spring (or rope when slack-only) between two bodies at local anchor points. */
export function makeSpring(a, b, ax, ay, bx, by, restLength, stiffness, slackOnly) {
  return { a, b, ax, ay, bx, by, restLength, stiffness, slackOnly: !!slackOnly };
}

/** A pin joint: two local anchor points that must stay together. */
export function makePin(a, b, ax, ay, bx, by) {
  return { a, b, ax, ay, bx, by };
}

function worldPoint(body, lx, ly) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  return { x: body.x + lx * c - ly * s, y: body.y + lx * s + ly * c };
}

function pointVelocity(body, px, py) {
  const rx = px - body.x;
  const ry = py - body.y;
  return { x: body.vx - body.va * ry, y: body.vy + body.va * rx };
}

function applyImpulse(body, px, py, ix, iy) {
  if (body.invMass === 0) return;
  body.vx += ix * body.invMass;
  body.vy += iy * body.invMass;
  const rx = px - body.x;
  const ry = py - body.y;
  body.va += body.invInertia * (rx * iy - ry * ix);
}

/** Create an empty world: a floor at groundY and walls at x 0 and width. */
export function createWorld(width, height, groundY) {
  return {
    width,
    height,
    groundY,
    bodies: [],
    springs: [],
    pins: [],
    time: 0,
    onImpact: null,
  };
}

export function addBody(world, body) {
  world.bodies.push(body);
  return body;
}

export function removeBody(world, body) {
  body.dead = true;
  world.bodies = world.bodies.filter((b) => b !== body);
  world.springs = world.springs.filter((s) => s.a !== body && s.b !== body);
  world.pins = world.pins.filter((p) => p.a !== body && p.b !== body);
}

function boxCorners(body) {
  const hw = body.w / 2;
  const hh = body.h / 2;
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  const pts = [
    [-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh],
  ];
  return pts.map(([lx, ly]) => ({
    x: body.x + lx * c - ly * s,
    y: body.y + lx * s + ly * c,
  }));
}

function boxAxes(body) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  return [{ x: c, y: s }, { x: -s, y: c }];
}

function projectBox(corners, axis) {
  let min = Infinity;
  let max = -Infinity;
  for (const p of corners) {
    const d = p.x * axis.x + p.y * axis.y;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return { min, max };
}

function projectCircle(body, axis) {
  const d = body.x * axis.x + body.y * axis.y;
  return { min: d - body.r, max: d + body.r };
}

function resolveContact(a, b, px, py, nx, ny, depth) {
  const rvx = (b.vx - a.vx);
  const rvy = (b.vy - a.vy);
  const vn = rvx * nx + rvy * ny;
  if (vn > 0) return;
  // Restitution only for a real hit: resting parts must not jitter apart.
  const rest = vn < -30 ? Math.min(a.restitution, b.restitution) : 0;
  const rnA = (px - a.x) * ny - (py - a.y) * nx;
  const rnB = (px - b.x) * ny - (py - b.y) * nx;
  const kn = a.invMass + b.invMass
    + a.invInertia * rnA * rnA + b.invInertia * rnB * rnB;
  if (kn === 0) return;
  const jn = (-(1 + rest) * vn) / kn;
  applyImpulse(a, px, py, -jn * nx, -jn * ny);
  applyImpulse(b, px, py, jn * nx, jn * ny);
  // Friction along the tangent.
  const tx = -ny;
  const ty = nx;
  const vt = (b.vx - a.vx) * tx + (b.vy - a.vy) * ty;
  const jt = Math.max(-Math.abs(jn) * 0.7, Math.min(Math.abs(jn) * 0.7, -vt / kn));
  // Wheels roll: they keep most of their spin against a surface.
  const jtFinal = (a.isWheel || b.isWheel) ? jt * 0.15 : jt;
  applyImpulse(a, px, py, -jtFinal * tx, -jtFinal * ty);
  applyImpulse(b, px, py, jtFinal * tx, jtFinal * ty);
  // Positional correction so parts do not sink into each other.
  const percent = 0.4;
  const slop = 0.5;
  const corr = (Math.max(depth - slop, 0) / (a.invMass + b.invMass)) * percent;
  if (a.invMass > 0) { a.x -= nx * corr * a.invMass; a.y -= ny * corr * a.invMass; }
  if (b.invMass > 0) { b.x += nx * corr * b.invMass; b.y += ny * corr * b.invMass; }
}

function collideCircleCircle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const depth = a.r + b.r - dist;
  if (depth <= 0) return;
  const nx = dist === 0 ? 1 : dx / dist;
  const ny = dist === 0 ? 0 : dy / dist;
  resolveContact(a, b, a.x + nx * a.r, a.y + ny * a.r, nx, ny, depth);
}

function collideCircleBox(circle, box) {
  const c = Math.cos(-box.angle);
  const s = Math.sin(-box.angle);
  const dx = circle.x - box.x;
  const dy = circle.y - box.y;
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  const hw = box.w / 2;
  const hh = box.h / 2;
  const cx = Math.max(-hw, Math.min(hw, lx));
  const cy = Math.max(-hh, Math.min(hh, ly));
  let nx;
  let ny;
  let depth;
  let px;
  let py;
  if (cx === lx && cy === ly) {
    // Circle centre is inside the box: push out along the smallest exit.
    const ex = hw - Math.abs(lx);
    const ey = hh - Math.abs(ly);
    if (ex < ey) {
      nx = lx >= 0 ? 1 : -1; ny = 0; depth = ex + circle.r;
      px = box.x + nx * hw; py = circle.y;
    } else {
      nx = 0; ny = ly >= 0 ? 1 : -1; depth = ey + circle.r;
      px = circle.x; py = box.y + ny * hh;
    }
    const wc = Math.cos(box.angle);
    const ws = Math.sin(box.angle);
    const rnx = nx * wc - ny * ws;
    const rny = nx * ws + ny * wc;
    resolveContact(box, circle, px, py, rnx, rny, depth);
    return;
  }
  const wx = box.x + cx * Math.cos(box.angle) - cy * Math.sin(box.angle);
  const wy = box.y + cx * Math.sin(box.angle) + cy * Math.cos(box.angle);
  const ddx = circle.x - wx;
  const ddy = circle.y - wy;
  const dist = Math.hypot(ddx, ddy);
  depth = circle.r - dist;
  if (depth <= 0) return;
  nx = ddx / dist;
  ny = ddy / dist;
  px = wx;
  py = wy;
  resolveContact(box, circle, px, py, nx, ny, depth);
}

function collideBoxBox(a, b) {
  const cornersA = boxCorners(a);
  const cornersB = boxCorners(b);
  const axes = [...boxAxes(a), ...boxAxes(b)];
  let minOverlap = Infinity;
  let bestAxis = null;
  for (const axis of axes) {
    const pa = projectBox(cornersA, axis);
    const pb = projectBox(cornersB, axis);
    const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
    if (overlap <= 0) return;
    if (overlap < minOverlap) {
      minOverlap = overlap;
      bestAxis = axis;
    }
  }
  let nx = bestAxis.x;
  let ny = bestAxis.y;
  if ((b.x - a.x) * nx + (b.y - a.y) * ny < 0) { nx = -nx; ny = -ny; }
  // Two contact points, not one: the two deepest corners along the axis.
  // A single corner contact tips stacked boxes over; two corners (the
  // bottom edge of a resting face) keep a tower standing until it is hit.
  const candidates = [];
  for (const p of cornersB) {
    const s = p.x * nx + p.y * ny;
    candidates.push({ p, pen: minOverlap - (s - Math.min(...cornersB.map((q) => q.x * nx + q.y * ny))) });
  }
  for (const p of cornersA) {
    const s = p.x * nx + p.y * ny;
    candidates.push({ p, pen: minOverlap - (Math.max(...cornersA.map((q) => q.x * nx + q.y * ny)) - s) });
  }
  candidates.sort((u, v) => v.pen - u.pen);
  const contacts = candidates.filter((c) => c.pen > 0).slice(0, 2);
  if (contacts.length === 0) contacts.push({ p: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, pen: minOverlap });
  for (const c of contacts) resolveContact(a, b, c.p.x, c.p.y, nx, ny, c.pen);
}

function collidePair(a, b) {
  if (a.invMass === 0 && b.invMass === 0) return;
  if (a.shape === 'circle' && b.shape === 'circle') collideCircleCircle(a, b);
  else if (a.shape === 'circle') collideCircleBox(a, b);
  else if (b.shape === 'circle') collideCircleBox(b, a);
  else collideBoxBox(a, b);
}

function collideBounds(world, body) {
  if (body.invMass === 0) return;
  const floor = world.groundY;
  if (body.shape === 'circle') {
    if (body.y + body.r > floor) {
      const impact = Math.abs(body.vy);
      body.y = floor - body.r;
      if (body.vy > 0) {
        body.vy = -body.vy * body.restitution;
        if (Math.abs(body.vy) < 12) body.vy = 0;
        // A wheel rolls along the ground; other parts scrub to a stop.
        body.vx *= 1 - (body.isWheel ? 0.05 : body.friction * 0.4);
        if (impact > 220 && world.onImpact) world.onImpact(body.x, floor, impact);
      }
    }
    if (body.x - body.r < 0) { body.x = body.r; body.vx = Math.abs(body.vx) * body.restitution; }
    if (body.x + body.r > world.width) { body.x = world.width - body.r; body.vx = -Math.abs(body.vx) * body.restitution; }
  } else {
    const corners = boxCorners(body);
    let lowest = -Infinity;
    for (const p of corners) if (p.y > lowest) lowest = p.y;
    if (lowest > floor) {
      const impact = Math.abs(body.vy);
      body.y -= lowest - floor;
      if (body.vy > 0) {
        body.vy = -body.vy * body.restitution;
        if (Math.abs(body.vy) < 12) body.vy = 0;
        body.vx *= 1 - body.friction * 0.35;
        body.va *= 0.9;
        if (impact > 220 && world.onImpact) world.onImpact(body.x, floor, impact);
      }
    }
    if (body.x - body.w / 2 < 0) { body.x = body.w / 2; body.vx = Math.abs(body.vx) * 0.3; }
    if (body.x + body.w / 2 > world.width) { body.x = world.width - body.w / 2; body.vx = -Math.abs(body.vx) * 0.3; }
  }
}

function stepSprings(world, dt) {
  for (const s of world.springs) {
    const pa = worldPoint(s.a, s.ax, s.ay);
    const pb = worldPoint(s.b, s.bx, s.by);
    const dx = pb.x - pa.x;
    const dy = pb.y - pa.y;
    const len = Math.hypot(dx, dy) || 0.0001;
    const stretch = len - s.restLength;
    if (s.slackOnly && stretch <= 0) continue;
    const nx = dx / len;
    const ny = dy / len;
    const va = pointVelocity(s.a, pa.x, pa.y);
    const vb = pointVelocity(s.b, pb.x, pb.y);
    const rel = (vb.x - va.x) * nx + (vb.y - va.y) * ny;
    const force = -s.stiffness * stretch - 8 * rel;
    applyImpulse(s.a, pa.x, pa.y, -force * nx * dt, -force * ny * dt);
    applyImpulse(s.b, pb.x, pb.y, force * nx * dt, force * ny * dt);
  }
}

function stepPins(world) {
  for (let iter = 0; iter < 5; iter++) {
    for (const p of world.pins) {
      const pa = worldPoint(p.a, p.ax, p.ay);
      const pb = worldPoint(p.b, p.bx, p.by);
      const dx = pb.x - pa.x;
      const dy = pb.y - pa.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 0.01) continue;
      const total = p.a.invMass + p.b.invMass;
      if (total === 0) continue;
      const corr = dist * 0.5;
      const nx = dx / dist;
      const ny = dy / dist;
      if (p.a.invMass > 0) { p.a.x += nx * corr * (p.a.invMass / total); p.a.y += ny * corr * (p.a.invMass / total); }
      if (p.b.invMass > 0) { p.b.x -= nx * corr * (p.b.invMass / total); p.b.y -= ny * corr * (p.b.invMass / total); }
    }
  }
}

/** Advance the world by dt seconds (fixed 1/120 substeps inside). */
export function stepWorld(world, dt) {
  const sub = 2;
  const h = dt / sub;
  for (let s = 0; s < sub; s++) {
    for (const body of world.bodies) {
      if (body.invMass === 0) continue;
      body.vy += GRAVITY * h;
      // Motor wheels drive themselves (capped), and spin as they roll.
      if (body.isWheel && body.motor) {
        // Cruise control: the wheel drives toward its target speed, so
        // ground friction cannot stall the car.
        const target = Math.sign(body.motor) * 260;
        body.vx += (target - body.vx) * Math.min(1, 3 * h);
        body.va += body.motor * h * 0.02;
      }
      body.vx *= 0.999;
      body.va *= 0.995;
      body.x += body.vx * h;
      body.y += body.vy * h;
      body.angle += body.va * h;
      body.moved += Math.hypot(body.vx * h, body.vy * h);
    }
    stepSprings(world, h);
    stepPins(world);
    const bodies = world.bodies;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < bodies.length; i++) {
        for (let j = i + 1; j < bodies.length; j++) {
          collidePair(bodies[i], bodies[j]);
        }
      }
    }
    for (const body of bodies) collideBounds(world, body);
    world.time += h;
  }
}

/** Count tower blocks that fell far from where they started. */
export function countToppled(bodies, minFall) {
  let n = 0;
  for (const b of bodies) {
    if (b.label !== 'tower') continue;
    if (Math.abs(b.x - b.startX) > 60 || b.y - b.startY > minFall || Math.abs(b.angle) > 0.6) n++;
  }
  return n;
}
