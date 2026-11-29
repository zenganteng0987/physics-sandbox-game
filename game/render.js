// render.js — draws the Tumbleworks yard: sky, ground, parts, ropes,
// dust puffs on impact and the ghost preview of the part being placed.

/** One dust puff: position, size, life left. */
export function makeDust(x, y, strength) {
  const puffs = [];
  const n = Math.min(10, 2 + Math.floor(strength / 90));
  for (let i = 0; i < n; i++) {
    puffs.push({
      x: x + (Math.random() - 0.5) * 40,
      y: y - Math.random() * 8,
      r: 3 + Math.random() * 7,
      vx: (Math.random() - 0.5) * 60,
      vy: -20 - Math.random() * 50,
      life: 0.7,
    });
  }
  return puffs;
}

export function updateDust(puffs, dt) {
  for (const p of puffs) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 120 * dt;
    p.life -= dt;
  }
  return puffs.filter((p) => p.life > 0);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBody(ctx, body) {
  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(body.angle);
  if (body.shape === 'circle') {
    ctx.beginPath();
    ctx.arc(0, 0, body.r, 0, Math.PI * 2);
    ctx.fillStyle = body.color;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.stroke();
    if (body.kind === 'wheel' || body.kind === 'ball') {
      // Spokes / shine so rotation reads on screen.
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(body.r * 0.85, 0);
      ctx.moveTo(0, 0);
      ctx.lineTo(-body.r * 0.5, body.r * 0.7);
      ctx.moveTo(0, 0);
      ctx.lineTo(-body.r * 0.5, -body.r * 0.7);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, body.r * 0.3, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fill();
    }
  } else {
    const w = body.w;
    const h = body.h;
    roundRect(ctx, -w / 2, -h / 2, w, h, Math.min(6, h / 2));
    ctx.fillStyle = body.color;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.stroke();
    // Wood grain or steel rivets, so materials read as materials.
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 2;
    if (body.kind === 'beam' || body.label === 'tower' || body.label === 'bridge') {
      ctx.beginPath();
      ctx.moveTo(-w / 2 + 6, 0);
      ctx.lineTo(w / 2 - 6, 0);
      ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      for (const [dx, dy] of [[-w / 4, -h / 4], [w / 4, -h / 4], [-w / 4, h / 4], [w / 4, h / 4]]) {
        ctx.beginPath();
        ctx.arc(dx, dy, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

function drawSpring(ctx, spring) {
  const a = spring.a;
  const b = spring.b;
  const cA = Math.cos(a.angle);
  const sA = Math.sin(a.angle);
  const cB = Math.cos(b.angle);
  const sB = Math.sin(b.angle);
  const ax = a.x + spring.ax * cA - spring.ay * sA;
  const ay = a.y + spring.ax * sA + spring.ay * cA;
  const bx = b.x + spring.bx * cB - spring.by * sB;
  const by = b.y + spring.bx * sB + spring.by * cB;
  ctx.strokeStyle = '#3a2f22';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  // A zig-zag so a rope reads as a rope, not a plain line.
  const segs = 8;
  for (let i = 1; i < segs; i++) {
    const t = i / segs;
    const off = (i % 2 === 0 ? -4 : 4);
    const px = ax + (bx - ax) * t;
    const py = ay + (by - ay) * t;
    const nx = -(by - ay);
    const ny = bx - ax;
    const len = Math.hypot(nx, ny) || 1;
    ctx.lineTo(px + (nx / len) * off, py + (ny / len) * off);
  }
  ctx.lineTo(bx, by);
  ctx.stroke();
}

/** Draw the whole world: sky, sun, hills, ground, ropes, bodies, dust. */
export function drawWorld(ctx, world, dust, ghost, width, height) {
  // Sky.
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#7ec8e3');
  sky.addColorStop(0.55, '#cfeef7');
  sky.addColorStop(1, '#f7e8c8');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  // Sun and clouds.
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.arc(1120, 90, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (const [cx, cy, s] of [[220, 90, 1], [520, 60, 0.7], [860, 120, 0.8]]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, 60 * s, 18 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 30 * s, cy + 6, 40 * s, 14 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Distant hills.
  ctx.fillStyle = '#8fc97e';
  ctx.beginPath();
  ctx.moveTo(0, world.groundY);
  ctx.quadraticCurveTo(300, world.groundY - 90, 640, world.groundY);
  ctx.quadraticCurveTo(980, world.groundY - 70, 1280, world.groundY);
  ctx.lineTo(1280, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fill();
  // Ground: dirt with a grass strip and a measuring grid.
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(0, world.groundY, width, height - world.groundY);
  ctx.fillStyle = '#5da24a';
  ctx.fillRect(0, world.groundY, width, 12);
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 1;
  for (let x = 0; x < width; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, world.groundY);
    ctx.stroke();
  }
  // Ropes first, then bodies.
  for (const spring of world.springs) drawSpring(ctx, spring);
  for (const body of world.bodies) drawBody(ctx, body);
  // Dust puffs.
  for (const p of dust) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = '#d8c9a8';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Ghost preview of the part about to be placed.
  if (ghost) {
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.translate(ghost.x, ghost.y);
    ctx.rotate(ghost.angle || 0);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#e05252';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    if (ghost.shape === 'circle') {
      ctx.beginPath();
      ctx.arc(0, 0, ghost.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      roundRect(ctx, -ghost.w / 2, -ghost.h / 2, ghost.w, ghost.h, 6);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#e05252';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('ghost: click to place', ghost.x - 60, ghost.y - ghost.h / 2 - 14);
  }
}
