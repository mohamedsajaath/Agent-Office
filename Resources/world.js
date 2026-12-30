'use strict';
// Lays out the building for the current projects and finds walking routes in it.
const M = 1;             // space around the building, in tiles
const SEAT = 4;          // tiles along the wall for each desk
const ROW = 5;           // tiles for each row of desks
const MINE = 13;         // width of your own office
const FRONT = 7;         // height of the lounge and your office, with the front wall

/** rooms: [{id, cols, rows}], owned: things bought for the office -> a world object. Neighbouring rooms share a wall. */
function buildWorld(rooms, aspect, owned = []) {
  const has = id => owned.includes(id);
  const rw = r => r.cols * SEAT + 3;
  const widest = Math.max(12, ...rooms.map(rw)), total = rooms.reduce((n, r) => n + rw(r), 0);
  let best = null;
  for (let max = widest; max <= Math.max(widest, total); max++) {
    const lines = []; let cur = null;
    for (const r of rooms) { if (!cur || cur.w + rw(r) > max) lines.push(cur = { w: 0, h: 0, rooms: [] }); cur.rooms.push(r); cur.w += rw(r) - 1; cur.h = Math.max(cur.h, 3 + r.rows * ROW); }
    const W = Math.max(30, ...lines.map(r => r.w + 5)), H = lines.reduce((n, r) => n + r.h + 2, 0) + FRONT + (lines.length ? 0 : 5);
    const score = Math.min(aspect / (W + 2 * M), 1 / (H + 2 * M));
    if (!best || score > best.score + 1e-9) best = { score, W, H, lines };
  }
  const { W: BW, H: BH, lines } = best, bx = M, by = M, w = BW + 2 * M, h = BH + 2 * M;
  const solid = new Uint8Array(w * h).fill(1);
  const world = { id: 'office', doors: [], w, h, solid, bx, by, BW, BH, rooms: {}, items: [], spots: [], halls: [] };
  const open = (x, y, ww, hh) => { for (let j = y; j < y + hh; j++) for (let i = x; i < x + ww; i++) solid[j * w + i] = 0; };
  const block = (x, y, ww, hh) => { for (let j = y; j < y + hh; j++) for (let i = x; i < x + ww; i++) solid[j * w + i] = 1; };
  const put = (kind, x, y, ww = 1, hh = 1, extra) => { world.items.push({ kind, x, y, w: ww, h: hh, ...extra }); block(x, y, ww, hh); };

  open(bx + 1, by + 3, BW - 2, BH - 4);
  let y = by + (lines.length ? 0 : 5);
  for (const line of lines) {
    let x = bx + 4;
    for (const r of line.rooms) {
      const W = rw(r), door = x + (W >> 1) - 1;
      block(x, y, W, line.h); open(x + 1, y + 3, W - 2, line.h - 4); open(door, y + line.h - 1, 2, 1);
      const room = { id: r.id, x, y, w: W, h: line.h, door, desks: [], rows: r.rows, cols: r.cols };
      for (let d = 0; d < r.rows; d++) for (let c = 0; c < r.cols; c++) {
        const dx = x + 1 + c * SEAT, dy = y + 3 + d * ROW;
        put('desk', dx, dy, 3, 2, { room: r.id, desk: room.desks.length });
        room.desks.push({ x: dx + 1, y: dy + 2 });
      }
      put('rack', x + W - 2, y + 3, 1, 1, { room: r.id });
      world.rooms[r.id] = room;
      x += W - 1;
    }
    for (let i = x + 2; i < bx + BW - 3; i += 5) { if (y === by) put('shelf', i, y + 3, 2, 1); else put('plant', i, y + 4); }
    world.halls.push(y + line.h);
    y += line.h + 2;
  }

  // Lounge on the left and your office on the right, along the front of the building.
  const lx = bx + 1, ox = bx + BW - MINE, lw = ox - 1 - lx;
  world.lounge = { x: lx, y, w: lw }; world.mine = { x: ox, y, w: MINE - 1 };
  block(ox - 1, y, 1, FRONT - 1);
  const door = lx + (lw >> 1) - 1;
  open(door, by + BH - 1, 2, 2);
  world.door = door; world.entrance = { x: door, y: h - 1 };
  const spot = (x, yy, dir, more) => world.spots.push({ x, y: yy, dir, ...more });
  const units = [
    [6, x => { put('sofa', x, y + 1, 4, 1); put('table', x + 1, y + 3, 2, 1); spot(x, y + 1, 'down', { sit: true, ox: 12 }); spot(x + 2, y + 1, 'down', { sit: true, ox: 12 }); spot(x + 4, y + 3, 'left'); }],
    [6, x => { put('counter', x, y + 1, 4, 1); put('tallplant', x + 4, y + 1); spot(x, y + 2, 'up', { act: 'coffee' }); spot(x + 2, y + 2, 'up', { act: 'coffee' }); }],
    [6, x => { put('shelf', x, y + 1, 2, 1); put('shelf', x + 2, y + 1, 2, 1); spot(x + 1, y + 2, 'up', { act: 'library' }); spot(x + 3, y + 2, 'up', { act: 'library' }); }],
  ];
  let ux = lx + 1, n = 0;
  while (ux + 5 <= lx + lw) { units[n % 3][1](ux); ux += 6; n++; }
  for (let i = lx + 1; i < lx + lw - 1; i += 4) spot(i, y + 4, i % 8 ? 'down' : 'right');
  put('plant', lx, y + 5); put('plant', lx + lw - 1, y + 5);
  put('bell', door + 3, y + 5); world.bell = { x: door + 3, y: y + 4, dir: 'down', act: 'bell' };
  if (has('neon')) put('neon', lx + lw - 4, y + 5, 3, 1);
  if (has('aquarium')) put('aquarium', ox + 1, y + 5, 3, 1);
  if (has('plants')) { put('tallplant', ox, y + 5); for (let j = by + 5; j < y - 4; j += 5) put('tallplant', bx + 1, j); }
  world.frame = { x: bx * T + 27, y: by * T + 14 }; world.portrait = { x: bx + 2, y: by + 3, dir: 'up', act: 'portrait' };

  const mid = ox + 6;
  put('mydesk', mid - 3, y + 1, 6, 1); block(mid - 1, y, 2, 1);
  world.you = { x: mid * T, y: (y + 1) * T };
  world.deskSpot = { x: mid - 1, y, ox: 8, dir: 'down', tuck: true, home: true, act: 'desk' };
  if (has('roof')) addDoor(world, 'roof', 'left', y + 3);
  addDoor(world, 'meeting', 'left', y - 2); addDoor(world, 'games', 'right', y - 2); addDoor(world, 'street', 'bottom', door);
  put('meter', ox + 1, y + 1); put('heat', ox + MINE - 3, y + 1);
  world.wait = [mid - 1, mid - 5, mid + 3].map(x => ({ x, y: y + 3, ox: 8, dir: 'up' }))
    .concat([4, 8, 12].map(d => ({ x: ox - d, y: y - 1, dir: 'right' }))); // more than three queue in the hall

  world.baked = bake(world);
  return world;
}

// Floors, walls and glass, shared by every place
function brushes(p, g, roll) {
  const boards = (x0, y0, x1, y1, tones = ['#453c30', '#493f33', '#41382d', '#4d4336']) => {
    for (let x = x0; x < x1; x += 8) {
      let y = y0 - (roll() * 40 | 0); const wide = Math.min(8, x1 - x);
      while (y < y1) {
        const n = 46 + (roll() * 50 | 0), a = Math.max(y0, y), b = Math.min(y1, y + n);
        if (b > a) { p(tones[roll() * 4 | 0], x, a, wide, b - a); p('#382f26', x, b - 1, wide, 1); if (roll() > .5 && b - a > 14) p('#51473a', x + 3, a + 4, 1, b - a - 14); }
        y += n;
      }
      p('#3a3128', x, y0, 1, y1 - y0);
    }
  };
  const stone = (x0, y0, x1, y1) => { for (let y = y0; y < y1; y += 16) for (let x = x0; x < x1; x += 16) { const a = Math.min(16, x1 - x), b = Math.min(16, y1 - y); p(roll() > .5 ? '#34342f' : '#373731', x, y, a, b); p('#2b2b26', x, y, a, 1); p('#2b2b26', x, y, 1, b); } };
  const carpet = (x0, y0, x1, y1) => { for (let y = y0; y < y1; y += 4) for (let x = x0; x < x1; x += 4) p(((x + y) / 4 | 0) % 2 ? '#3a3d35' : '#373a32', x, y, Math.min(4, x1 - x), Math.min(4, y1 - y)); };
  const rug = (x, y, a, b) => { p('#2c2d28', x, y, a, b); p('#3c3e36', x + 1, y + 1, a - 2, b - 2); p('#31332c', x + 2, y + 2, a - 4, b - 4); for (let i = 0; i < a - 6; i += 2) for (let j = 0; j < b - 6; j += 8) p('#3b3d35', x + 3 + i, y + 3 + j + (i / 2 % 8 < 4 ? i / 2 % 4 : 3 - i / 2 % 4), 1, 2); };
  const wall = (x, y, a) => { p('#57534a', x, y, a, 4); p('#34322c', x, y + 4, a, 44); p('#3b3932', x, y + 4, a, 2); for (let i = x + 12; i < x + a; i += 24) p('#2e2c27', i, y + 6, 1, 37); p('#25231f', x, y + 43, a, 5); p('#4a473e', x, y + 43, a, 1); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x, y + 48, a, 5); };
  const side = (x, y, b) => { p(LINE, x + 4, y, 8, b); p('#57534a', x + 5, y, 6, b); p('#6b665a', x + 5, y, 1, b); };
  // glass front with a doorway
  const glass = (x0, x1, y, door) => {
    for (const [a, b] of [[x0, door * T], [door * T + 32, x1]]) { if (b <= a) continue; g.fillStyle = 'rgba(190,225,200,.13)'; g.fillRect(a, y + 2, b - a, 9); p('#6b665a', a, y, b - a, 2); p('#8b8473', a, y, b - a, 1); p(LINE, a, y + 11, b - a, 5); p('#57534a', a, y + 11, b - a, 3); for (let i = a + 28; i < b - 6; i += 32) p('#57534a', i, y, 2, 12); }
    for (const x of [door * T - 5, door * T + 32]) { p(LINE, x, y - 2, 6, 18); p('#6b665a', x + 1, y - 1, 4, 16); }
  };
  return { boards, stone, carpet, rug, wall, side, glass };
}
// A way out in an outer wall, two tiles wide. "in" is where you stand after coming through it.
function addDoor(me, to, side, at) {
  const { bx, by, BW, BH, w, solid } = me, right = bx + BW - 1, low = by + BH - 1;
  const d = side === 'top' ? { x: at, y: by, w: 2, h: 1, in: { x: at, y: by + 3, ox: 8, dir: 'down' } } : side === 'bottom' ? { x: at, y: low, w: 2, h: 1, in: { x: at, y: low - 1, ox: 8, dir: 'up' } }
    : side === 'left' ? { x: bx, y: at, w: 1, h: 2, in: { x: bx + 1, y: at, dir: 'right' } } : { x: right, y: at, w: 1, h: 2, in: { x: right - 1, y: at, dir: 'left' } };
  for (let j = d.y; j < d.y + d.h; j++) for (let i = d.x; i < d.x + d.w; i++) solid[j * w + i] = 0;
  if (side === 'top') for (let j = by; j < by + 3; j++) solid[j * w + at] = solid[j * w + at + 1] = 0; // through the back wall
  me.doors.push({ to, side, ...d });
}
function doorways(me, p) {
  for (const d of me.doors) {
    const x = d.x * T, y = d.y * T;
    if (d.side === 'top') { p(LINE, x - 5, y, 42, 56); p('#6b665a', x - 4, y, 40, 55); p('#8b8473', x - 4, y, 1, 55); p('#34342f', x, y - 3, 32, 60); for (let k = y + 5; k < y + 54; k += 12) p('#2b2b26', x, k, 32, 1); p('#6f9a3a', x, y + 54, 32, 2); }
    else if (d.side === 'bottom') { const e = y + T - 6; p('#2b2b26', x, e - 2, 32, 24); p('#34342f', x + 1, e - 1, 30, 22); p('#6f9a3a', x, e, 32, 2); }
    else { const l = d.side === 'left', a = l ? x - 10 : x + 9; p(LINE, a - 1, y - 3, 19, 38); p('#6b665a', a, y - 2, 17, 36); p('#34342f', a, y, 17, 32); p('#6f9a3a', l ? x + 5 : x + 9, y, 2, 32); }
  }
}

/** Floors and walls, drawn once in map pixels. */
function bake(world) {
  const { w, h, bx, by, BW, BH } = world, roll = dice(77);
  return sheet(w * T, h * T, (p, g) => {
    const L = bx * T + 6, R = (bx + BW) * T - 6, top = by * T, end = (by + BH) * T - 6;
    p('#141412', bx * T, top, BW * T, BH * T);
    const { boards, stone, carpet, rug, wall, side, glass } = brushes(p, g, roll);

    stone(L, top + 48, R, end);
    wall(L, top + 6, R - L); p('#141412', L, top, R - L, 6); p('#57534a', L, top + 5, R - L, 4);
    const fy = world.lounge.y * T;
    boards(L, fy, (world.mine.x - 1) * T + 8, end); carpet((world.mine.x - 1) * T + 8, fy, R, end);
    g.fillStyle = 'rgba(243,240,232,.07)'; world.halls.forEach(y => g.fillRect(L + 24, (y + 1) * T - 1, R - L - 48, 2)); g.fillRect(L + 24, top + 60, 2, fy - top - 60);

    for (const r of Object.values(world.rooms)) {
      const x0 = r.x * T + 8, x1 = (r.x + r.w - 1) * T + 8, y0 = r.y * T, y1 = (r.y + r.h) * T, kind = hash(r.id) % 3;
      (kind === 1 ? carpet : boards)(x0, y0 + 48, x1, y1);
      for (let d = 0; d < r.rows; d++) rug((r.x + 1) * T - 3, (r.y + 4 + d * ROW) * T - 2, r.cols * SEAT * T - 8, 46);
      wall(x0, y0 + (r.y === by ? 6 : 0), x1 - x0);
      glass(x0, x1, y1 - T, r.door);
    }
    for (const r of Object.values(world.rooms)) { side(r.x * T, r.y * T + (r.y === by ? 6 : 0), r.h * T - (r.y === by ? 6 : 0)); side((r.x + r.w - 1) * T, r.y * T + (r.y === by ? 6 : 0), r.h * T - (r.y === by ? 6 : 0)); }
    // your office
    const mx = world.mine.x * T; rug(mx + 38, fy + 12, 116, 68);
    p(LINE, mx - 12, fy, 8, 94); p('#6b665a', mx - 11, fy, 6, 94); p('#8b8473', mx - 11, fy, 1, 94); g.fillStyle = 'rgba(190,225,200,.35)'; g.fillRect(mx - 9, fy + 2, 2, 88);
    rug(world.lounge.x * T + 10, fy + 14, 76, 56);
    // outer walls and front door
    p('#141412', bx * T, top, 6, BH * T); p('#141412', R, top, 6, BH * T); p('#141412', bx * T, end, BW * T, 6);
    p('#3a3730', L, end, R - L, 1); p('#3a3730', L, top + 9, 1, end - top - 9); p('#3a3730', R - 1, top + 9, 1, end - top - 9);
    doorways(world, p);
  });
}

/** Shortest walking route as tiles. The start and goal may be furniture, such as a sofa. */
function route(world, sx, sy, gx, gy) {
  const { w, h, solid } = world, goal = gy * w + gx, start = sy * w + sx;
  if (start === goal) return [];
  const prev = new Int32Array(w * h).fill(-1), q = [start]; prev[start] = start;
  for (let i = 0; i < q.length; i++) {
    const c = q[i], x = c % w, y = c / w | 0;
    for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) {
      const nx = x + dx, ny = y + dy, k = ny * w + nx;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h || prev[k] !== -1 || (solid[k] && k !== goal)) continue;
      prev[k] = c;
      if (k === goal) { const out = []; for (let p = k; p !== start; p = prev[p]) out.push({ x: p % w, y: p / w | 0 }); return out.reverse(); }
      q.push(k);
    }
  }
  return null;
}
