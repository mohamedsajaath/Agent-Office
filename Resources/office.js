'use strict';
const CONFIG = { walk: 62, you: 104, roam: .3, minZoom: .5, maxZoom: 6, wanderMin: 9, wanderMax: 26, roomGrace: 30000, hotOn: 90, hotOff: 85 };
const $ = id => document.getElementById(id);
const canvas = $('c'), ctx = canvas.getContext('2d');
let world = null, sizes = new Map(), data = { projects: [], agents: [] }, bots = new Map();
let hot = false; // the Mac is overheating
let hidden = false, saving = false; // told by the app: window out of sight, Mac saving power
// The other files add life to the office through named hooks, so each part can be read on its own.
const hook = (name, ...a) => window[name]?.(...a);
let cam = { x: 0, y: 0, z: 2 }, userMoved = false, selected = null, hover = null, first = true, layoutKey = '', now = 0;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// ---------- Data in ----------
function update(next) {
  if (!next) return;
  const before = data, wasFirst = first;
  for (const a of next.agents) { a.task = a.name; a.name = S.names[a.id] || a.name; }
  data = next; heard = Date.now();
  const heat = data.heat;
  hot = !!heat && (heat.level >= 2 || (heat.chip ?? 0) >= (hot ? CONFIG.hotOff : CONFIG.hotOn));
  const t = Date.now(), perRoom = new Map(), projects = new Map(next.projects.map(p => [p.id, p]));
  for (const a of next.agents) perRoom.set(a.project, (perRoom.get(a.project) || 0) + 1);
  for (const p of next.projects) {
    const n = Math.max(2, perRoom.get(p.id) || 0), s = sizes.get(p.id) || { cols: 2, rows: 1 };
    // Rooms grow but never shrink while open, so the office does not jump about.
    while (s.cols * s.rows < n) { if (s.rows === 1 && s.cols >= 4) s.rows = 2; else s.cols++; }
    s.seen = t; s.name = p.name; s.servers = p.servers; sizes.set(p.id, s);
  }
  for (const [id, s] of sizes) if (!projects.has(id)) { s.servers = []; if (t - s.seen > CONFIG.roomGrace && ![...bots.values()].some(b => b.project === id && !b.leaving)) sizes.delete(id); }
  const rooms = [...sizes].map(([id, s]) => ({ id, cols: s.cols, rows: s.rows, name: s.name })).sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  const key = JSON.stringify([S.owned.filter(o => ['neon', 'aquarium', 'plants', 'roof'].includes(o)), rooms.map(r => [r.id, r.cols, r.rows])]);
  const rebuilt = key !== layoutKey, old = world;
  if (rebuilt) { layoutKey = key; world = buildWorld(rooms, viewW() / viewH(), S.owned);
    if (you.place === 'office') {
      here = world;
      if (!old || you.home) sitAtDesk(); else { you.x += (world.mine.x - old.mine.x) * T; you.y += (world.mine.y - old.mine.y) * T; standUp(); } // stay put when the office grows
      if (!userMoved) fit();
    }
  }

  const live = new Set();
  for (const a of next.agents) {
    live.add(a.id);
    let b = bots.get(a.id);
    const fresh = !b;
    if (!b) {
      const h = hash(a.id), team = teamOf(a);
      b = { id: a.id, look: lookFor(a.id, team), dir: 'down', path: [], phase: (h % 100) / 10, place: 'office', desk: -1, goal: null, walked: 0 };
      bots.set(a.id, b);
      Object.assign(b, px(world.entrance));
      if (!first) hook('lifeHire', b); // walks in from the street
    }
    Object.assign(b, a); b.leaving = false;
    const inst = fresh ? first : rebuilt && b.place === 'office';
    if (inst || (rebuilt && b.trip) || fresh || b.mode !== a.status) { b.mode = a.status; choose(b, inst); }
  }
  for (const [id, b] of bots) if (!live.has(id)) {
    if (!b.leaving) { b.leaving = true; b.desk = -1; b.status = 'idle'; b.text = 'Going home'; b.trip = null; if (rebuilt && b.place === 'office') bots.delete(id); else hook('lifeLeave', b); }
    else if (rebuilt && b.place === 'office') bots.delete(id);
  }
  if (selected && !live.has(selected)) selected = null;
  first = false;
  if (rebuilt) hook('lifeRebuilt');
  hook('lifeUpdate', before, next, wasFirst); hook('drawIssues'); hook('drawPanels');
  drawList(); drawCard();
}
const px = t => ({ x: t.x * T + 8 + (t.ox || 0), y: t.y * T + 14 });

function choose(b, instant) {
  if (hook('lifeChoose', b, instant)) return;
  const room = world.rooms[b.project], others = [...bots.values()].filter(o => o !== b && o.goal);
  const same = (g, s) => g && g.x === s.x && g.y === s.y && (g.ox || 0) === (s.ox || 0);
  const taken = (s, at = 'office') => others.some(o => (o.trip ? o.trip.to : o.place) === at && same(o.trip ? o.trip.goal : o.goal, s)) || (you.place === at && same(you.goal, s));
  if (b.mode === 'working') {
    const used = new Set([...bots.values()].filter(o => o !== b && o.project === b.project && o.desk >= 0).map(o => o.desk));
    if (b.desk < 0 || used.has(b.desk) || b.desk >= room.desks.length) b.desk = room.desks.findIndex((_, i) => !used.has(i));
    if (b.desk >= 0) return travel(b, 'office', { ...room.desks[b.desk], dir: 'up', seat: true }, instant);
  }
  b.desk = -1;
  if (b.mode === 'waiting') return travel(b, 'office', world.wait.find(s => !taken(s)) || world.wait[0], instant);
  const to = !instant && Math.random() < CONFIG.roam ? breaks()[Math.random() * breaks().length | 0] : 'office', all = place(to).spots;
  const open = all.filter(s => !taken(s, to)), pool = open.length ? open : all;
  b.next = now + (to === 'office' ? 1 : 3) * (CONFIG.wanderMin + Math.random() * (CONFIG.wanderMax - CONFIG.wanderMin));
  travel(b, to, pool[Math.random() * pool.length | 0], instant);
}
// Walks to a goal in any place, one door at a time
function travel(b, to, goal, instant) {
  b.trip = null;
  if (instant) { b.place = to; return go(b, goal, true); }
  if (b.place === to) return go(b, goal);
  const next = hop(b.place, to), d = place(b.place).doors.find(d => d.to === next);
  b.trip = { to, goal, next }; go(b, { x: d.x, y: d.y });
}
function go(b, goal, instant) {
  b.goal = goal; b.seated = false;
  const w = place(b.place), far = !instant && hook('lifeOutside', b) || [], from = far.at(-1) || { x: b.x - (b.seatOx || 0), y: b.y }, p = instant ? null : route(w, clamp(from.x / T | 0, 0, w.w - 1), clamp((from.y - 6) / T | 0, 0, w.h - 1), goal.x, goal.y);
  if (p) b.path = far.concat(p.map(px), px(goal)); else { Object.assign(b, px(goal)); b.path = []; arrive(b); }
  b.seatOx = 0;
}
function arrive(b) {
  if (b.trip) {
    const { to, goal, next } = b.trip, from = b.place; b.place = next; b.seatOx = 0;
    if (joined(from) && joined(next)) { const [x, y] = shift(from, next); b.x += x; b.y += y; } else Object.assign(b, px(place(next).doors.find(d => d.to === from).in));
    return travel(b, to, goal);
  }
  b.dir = b.goal.dir || 'down'; b.seated = !!(b.goal.seat || b.goal.sit || b.goal.tuck); b.seatOx = b.goal.ox || 0; hook('lifeArrive', b);
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- Motion ----------
function step(dt) {
  for (const b of bots.values()) {
    if (b.pause > now) continue;
    // called back from a break outside the office, or a long way to go: hurry
    if (b.path.length) { if (!waits(b, dt) && advance(b, CONFIG.walk * dt * (b.jail ? 1.6 : b.rush ? 2.6 : b.leaving ? 1.2 : b.mode === 'idle' ? 1 : Math.max(b.place === 'office' ? 1 : 2.2, b.path.length / 25)))) arrive(b); } else if (b.mode === 'idle' && !b.leaving && !calm.matches && now > b.next) choose(b);
    else if (b.mode === 'working' && b.desk < 0 && !b.leaving && !b.jail && !b.meet && !b.hr && !b.bell && !b.trip && now > (b.retry || 0)) { b.retry = now + 20; const used = new Set([...bots.values()].filter(o => o !== b && o.project === b.project).map(o => o.desk)); if (world.rooms[b.project]?.desks.some((_, i) => !used.has(i))) choose(b); } // the room was full when it started work: take a desk once one is free
  }
  stepYou(dt); hook('lifeStep', dt); hook('folkStep', dt); hook('siteStep', dt); hook('protestStep', dt); hook('stormStep', dt); hook('playStep', dt);
  roofStep(dt); if (world && !calm.matches) drive(place('street'), dt, [you, ...bots.values(), ...(hook('folkOut') || [])].filter(b => b.place === 'street'));
}

// Wait for a car, but not for ever: with several people and cars about, each can end up waiting for the other
function waits(b, dt) { if (!carAhead(b)) { b.held = 0; return false; } b.held = (b.held || 0) + dt; return b.held < 5; }

// One step along the path; true when it ends
function advance(b, s) {
  const t = b.path[0], dx = t.x - b.x, dy = t.y - b.y, d = Math.hypot(dx, dy); b.walked += s;
  if (d > .1) b.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
  if (d <= s) { b.x = t.x; b.y = t.y; b.path.shift(); return !b.path.length; }
  b.x += dx / d * s; b.y += dy / d * s; return false;
}

// ---------- Drawing ----------
const viewW = () => innerWidth - (document.body.classList.contains('nolist') ? 0 : 308), viewH = () => innerHeight;
const fitZoom = () => here === world ? clamp(Math.min(viewW() / ((here.BW + 5) * T), (viewH() - 8) / ((here.BH + 5) * T)), CONFIG.minZoom, 3) : clamp(Math.max(Math.min(viewW() / (here.w * T), (viewH() - 8) / (here.h * T)), 2.3), CONFIG.minZoom, 3); // large places scroll with you
function fit() { if (!here) return; cam.z = fitZoom(); Object.assign(cam, aim()); userMoved = false; }
let gliding = false;
// The view follows you, and eases to the right size when you enter another place
function glide(dt) {
  gliding = false; if (!here || drag || (userMoved && !you.moving)) return;
  const c = aim(), e = calm.matches ? 1 : Math.min(1, dt * 5), z = userMoved ? cam.z : fitZoom();
  if (Math.abs(c.x - cam.x) + Math.abs(c.y - cam.y) < .4 && Math.abs(z / cam.z - 1) < .002) { if (!userMoved) cam.z = z; return; }
  cam.x += (c.x - cam.x) * e; cam.y += (c.y - cam.y) * e; cam.z *= (z / cam.z) ** (e * .7); gliding = true;
}
const toX = x => (x - cam.x) * cam.z + viewW() / 2, toY = y => (y - cam.y) * cam.z + viewH() / 2;


// A warm pool of light, softened once and stamped wherever it is needed.
const pool = document.createElement('canvas'); pool.width = pool.height = 192;
{ const g = pool.getContext('2d'), l = g.createRadialGradient(96, 96, 0, 96, 96, 96); l.addColorStop(0, 'rgba(255,236,200,.15)'); l.addColorStop(1, 'rgba(255,236,200,0)'); g.fillStyle = l; g.fillRect(0, 0, 192, 192); }

let view = null; // what the window shows, measured from the place being drawn: [x0, y0, x1, y1]
let dprNow = 1;
function aimAt() { // everything after this is drawn in the pixels of "here"
  const z = cam.z * dprNow, ox = Math.round(toX(0) * dprNow), oy = Math.round(toY(0) * dprNow);
  ctx.setTransform(z, 0, 0, z, ox, oy); ctx.imageSmoothingEnabled = false; view = [-ox / z, -oy / z, (canvas.width - ox) / z, (canvas.height - oy) / z];
}
/** Does something as if another place were on screen, at the spot where it stands in the town. */
function within(id, f) {
  const home = here, x = cam.x, y = cam.y; if (id !== home.id) { const [a, b] = shift(home.id, id); here = place(id); cam.x += a; cam.y += b; }
  try { aimAt(); f(); } finally { here = home; cam.x = x; cam.y = y; }
}
const inView = () => (here.id === 'street' || (here.bx - 1) * T < view[2] && (here.bx + here.BW + 1) * T > view[0]) && (here.by - 3) * T < view[3] && (here.by + here.BH + 2) * T > view[1];
function draw() {
  const dpr = dprNow = devicePixelRatio || 1, W = innerWidth, H = innerHeight;
  if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
  if (!here || !world) return;
  portBoxes = []; const town = joined(here.id), show = [];
  if (town) {
    townPlan(); const holes = [];
    within('street', () => { townGround(...view); hook('siteGround'); hook('stormGround'); }); for (const id of ['street', 'park', 'cemetery']) within(id, () => { if (inView()) ctx.drawImage(here.baked, 0, 0); });
    for (const id in ROOFED) within(id, () => { if (!inView()) return; if (roofs[ROOFED[id]] < 1) paintPlace(); if (roofed(id)) return; show.push(id); });
    for (const id of ['games', 'hr', 'meeting', 'office', 'cafe', 'gym', 'police']) if (roofs[ROOFED[id]] > 0) within(id, () => { if (inView()) paintRoof(); });
    for (const id in ROOFED) if (!roofed(id)) { const p = place(id), [x, y] = townOff[id]; holes.push([(x + p.bx) * T, (y + p.by) * T, p.BW * T, p.BH * T]); }
    for (const id of ['street', 'park', 'cemetery']) within(id, () => { if (inView()) { show.push(id); paintPlace(); } });
    within('street', () => skyOpen(calm.matches ? 0 : now, holes));
  } else within(here.id, () => { hook('skyBehind'); paintPlace(); show.push(here.id); });
  const screen = f => within(here.id, () => { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); f(); });
  for (const id of show) within(id, () => { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); signs(); tags(); hook('lifeOver'); });
  screen(() => { if (hot) alarm(); hook('playOver'); hook('stormOver'); overlay(); });
}
// One place: floor, light, furniture, people. Outdoors the ground is already there.
function paintPlace() {
  const office = here === world; if (!here.outdoor || !joined(here.id)) ctx.drawImage(here.baked, 0, 0);
  const all = [...bots.values()].filter(b => b.place === here.id), folk = here.id === you.place ? [...all, you] : all, workers = new Map(all.filter(b => b.seated && b.desk >= 0).map(b => [b.project + '|' + b.desk, b]));
  ctx.save(); ctx.beginPath(); ctx.rect(here.bx * T + 6, here.by * T + 6, here.BW * T - 12, here.BH * T - 12); ctx.clip();
  ctx.imageSmoothingEnabled = true;
  for (const [x, y] of here.lights || []) light((x + .5) * T, (y + .5) * T);
  if (office) for (const r of Object.values(world.rooms)) { for (let x = 0; x < r.cols * SEAT; x += 6) light((r.x + 3 + x) * T, (r.y + r.h / 2 + 1) * T); }
  if (office) { for (let x = world.lounge.x + 4; x < world.mine.x; x += 9) light(x * T, (world.lounge.y + 2) * T); light(world.you.x, world.you.y + 20); }
  ctx.restore(); ctx.imageSmoothingEnabled = false;
  // Lime light on the floor around every desk in use, as on sajaath.com
  for (const [k, b] of workers) { const d = world.rooms[b.project].desks[b.desk], x = (d.x - 1) * T - 3, y = (d.y - 1) * T - 2; ctx.fillStyle = 'rgba(193,255,114,.09)'; ctx.fillRect(x, y, 54, 46); ctx.strokeStyle = LIME; ctx.lineWidth = 1; ctx.strokeRect(x + .5, y + .5, 53, 45); }
  if (office && all.some(b => b.mode === 'waiting' && !b.path.length)) { ctx.strokeStyle = AMBER; ctx.fillStyle = 'rgba(255,184,77,.08)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(world.you.x - 58 + .5, world.lounge.y * T + 12.5, 115, 67, 1); ctx.fill(); ctx.stroke(); }

  const L = [], at = (y, f) => L.push([y, f]);
  const s = calm.matches ? 0 : now, busy = i => folk.some(b => !b.path.length && b.goal?.pose && b.goal.x >= i.x - 1 && b.goal.x <= i.x + i.w && b.goal.y >= i.y && b.goal.y <= i.y + i.h);
  ctx.save();
  scenery(at, s); hook('skyDecor', at, s); hook('lifeDraw', at, s); hook('playDraw', at, s); hook('policeDraw', at, s); hook('folkDraw', at, s); hook('siteDraw', at, s); hook('protestDraw', at, s); hook('stormDraw', at, s);
  for (const i of here.items) {
    const bottom = (i.y + i.h) * T, mid = (i.x + i.w / 2) * T;
    if (i.kind === 'desk') {
      const b = workers.get(i.room + '|' + i.desk);
      at(bottom, () => { img(F.desk(), mid - 28, bottom - 38); screen(mid - 10, bottom - 35, b); });
      if (!b) at(bottom + 8, () => img(lowChair, mid - 12, bottom - 3));
    } else if (i.kind === 'rack') {
      const on = sizes.get(i.room)?.servers.length;
      at(bottom, () => { if (!on) return img(F.tallplant(), mid - 12, bottom - 36); const x = mid - 15, y = bottom - 52; img(F.rack(), x, y); for (let n = 0; n < 9; n++) { const v = Math.sin((calm.matches ? 0 : now) * 3.3 + n * 2.4); rect(v > .2 ? LIME : '#4f5f3a', x + 20, y + 8 + n * 5, 1, 1); if (n % 3 === 1) rect(v < 0 ? AMBER : '#5b4a2a', x + 18, y + 8 + n * 5, 1, 1); } });
    } else if (i.kind === 'heat') {
      at(bottom, () => { // 30 to 100 degrees
        const h = data.heat, x = mid - 13, y = bottom - 50, n = h?.chip ? clamp(Math.round((h.chip - 30) / 7), 1, 10) : 0; img(F.meter(), x, y);
        for (let k = 0; k < 10; k++) rect(k < n ? heatColour() : '#2b3320', x + 11, y + 28 - k * 2, 4, 2);
        rect(n ? heatColour() : '#2b3320', x + 9, y + 28, 8, 6);
      });
    } else if (i.kind === 'meter') {
      at(bottom, () => {
        const x = mid - 13, y = bottom - 50, l = mainLimit(); img(F.meter(), x, y);
        const n = l ? Math.round(clamp(l.percent, 0, 100) / 10) : 0, c = !l || l.percent < 75 ? LIME : l.percent < 90 ? AMBER : RED;
        for (let k = 0; k < 10; k++) rect(k < n ? c : '#2b3320', x + 5, y + 32 - k * 3, 16, 2);
      });
    } else if (i.kind === 'chairup') at(bottom + 1, () => img(lowChair, mid - 12, bottom - 15));
    else at(bottom + (SORT[i.kind] || 0), () => { const c = F[i.kind](), x = mid - c.width / 2 | 0, y = bottom - c.height + 2; img(c, x, y); LIVE[i.kind]?.(x, y, i, s, busy(i)); if (i.kind === 'mydesk') deskLaptop(x, y, s); if (i.kind === 'mydesk') S.desk.forEach((d, n) => { const a = DESKART[d]?.(); if (a) img(a, x + [1, 22, 55][n], y + 17 - a.height); }); });
  }
  if (office) at(world.you.y - 4, () => img(highBack(), world.you.x - 13, world.you.y - 26));
  for (const b of [...folk, ...(here.npcs || []), ...(hook('policeFolk') || [])]) at(b.y + 1, () => { const f = b === you ? 1 : hook('lifeFade', b) ?? 1; if (f < 1) ctx.globalAlpha = f; drawBot(b); ctx.globalAlpha = 1; });
  L.sort((a, b) => a[0] - b[0]).forEach(e => e[1]());
  if (!here.outdoor || !joined(here.id)) hook('skyOver', s); ctx.restore();
}
// The fullest plan limit that has not reset yet
const mainLimit = () => (data.usage?.limits || []).filter(l => !expired(l)).sort((a, b) => b.percent - a.percent)[0];
const light = (x, y) => ctx.drawImage(pool, x - 96, y - 96);
const img = (s, x, y) => ctx.drawImage(s, x, y);
const rect = (c, x, y, w = 1, h = 1) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };

// 20 x 12 live screens, one look for each kind of work
function screen(x, y, b) {
  if (!b) { rect('#171a13', x, y, 20, 12); rect('#2b3320', x + 9, y + 5, 2, 2); return; }
  const s = (calm.matches ? 0 : now) + b.phase, a = LIME, d = '#6f9a3a';
  rect('#1a2411', x, y, 20, 12);
  if (b.act === 'edit') for (let r = 0, o = s * 2 | 0; r < 5; r++) rect([INK, a, d, a, d][(r + o) % 5], x + 2 + (r + o) % 3 * 2, y + 1 + r * 2, 5 + (r + o) * 7 % 8, 1);
  else if (b.act === 'run') { const n = (s * 2 | 0) % 6; for (let r = 0; r < Math.min(n, 4); r++) rect(r ? d : INK, x + 2, y + 2 + r * 2, 6 + r * 5 % 9, 1); if ((s * 2.5 | 0) % 2) rect(a, x + 2, y + 2 + Math.min(n, 4) * 2, 3, 1); }
  else if (b.act === 'read') { rect(INK, x + 1, y + 1, 18, 2); const row = (s * .8 | 0) % 3; for (let r = 0; r < 3; r++) rect(r === row ? a : d, x + 1, y + 5 + r * 2, [15, 10, 13][r], 1); }
  else if (b.act === 'web') { rect('#3d4335', x, y, 20, 2); rect(a, x + 1, y, 2, 1); const o = (s * 1.5 | 0) % 3; for (let i = 0; i < 3; i++) { rect(i === o ? a : d, x + 1 + i * 6, y + 4, 5, 4); rect('#8f8b7d', x + 1 + i * 6, y + 9, 4, 1); } }
  else if (b.act === 'delegate') { const o = (s * 2 | 0) % 3; rect(INK, x + 9, y + 1, 3, 3); rect('#4f5f3a', x + 3, y + 5, 15, 1); for (let i = 0; i < 3; i++) rect(i === o ? a : d, x + 2 + i * 7, y + 7, 3, 3); }
  else for (let i = 1; i < 19; i += 2) { const v = Math.max(1, Math.round(9 * Math.abs(Math.sin(i * .9 + s * 3) * Math.sin(i * .23 + s)))); rect(i / 20 < (s * .3) % 1 ? a : d, x + i, y + Math.round((12 - v) / 2), 1, v); }
}
function drawBot(b) {
  const moving = b.path.length > 0 || !!b.moving, pose = !moving && !calm.matches && b.goal?.pose;
  const step = moving ? [0, 1, 0, 2][(b.walked / 8 | 0) % 4] : pose === 'run' ? [0, 1, 0, 2][(now * 9 | 0) % 4] : pose === 'box' ? [0, 1][(now * 5 | 0) % 2] : 0;
  const mood = hook('lifePose', b), dir = mood?.dir || b.dir, s = figure(b.look, dir, step, mood?.hold || (b.cup > now && !pose && dir !== 'up' ? 'cup' : ''));
  let x = Math.round(b.x) - 12 + (mood?.dx || 0), y = Math.round(b.y) - 34 + (mood?.dy || 0);
  const typing = b.seated && b.mode === 'working' && !calm.matches && Math.sin(now * 7.7 + b.phase) * Math.sin(now * 1.1 + b.phase) > .55 ? 1 : 0;
  if (!b.seated) { ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(b.x, b.y - .5, 9, 3, 0, 0, 7); ctx.fill(); }
  if (b.id === selected && !b.seated) { ctx.strokeStyle = LIME; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(b.x, b.y - .5, 12, 4.5, 0, 0, 7); ctx.stroke(); }
  if (b.seated && b.goal.sit) ctx.drawImage(s, 0, 0, 24, 27, x, y + 2, 24, 27); else img(s, x, y + typing + (pose === 'play' && Math.sin(now * 6 + b.phase) > .4 ? 1 : 0));
  const hat = b === you ? S.hat : b.hat;
  if (hat) { const h = hatSprite(hat, dir); img(h, x + 12 - (h.width >> 1), y - h.height + 8 + (b.seated && b.goal.sit ? 2 : typing) + (step ? -1 : 0)); }
  if (b.seated && b.goal?.seat) img(lowChair, b.x - 12, b.y - 13);
}

const BODY = '"Inter Tight",system-ui,sans-serif', HEAD = '"Bricolage Grotesque","Inter Tight",sans-serif', MONO = '"JetBrains Mono",ui-monospace,monospace';
function cut(s, w) { if (ctx.measureText(s).width <= w) return s; let n = s.length; while (n > 1 && ctx.measureText(s.slice(0, n) + '…').width > w) n--; return s.slice(0, n).trimEnd() + '…'; }
function pill(x, y, w, h, r, c, line) { ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); if (line) { ctx.strokeStyle = line; ctx.lineWidth = 1; ctx.stroke(); } }
let portBoxes = [], hoverPort = null;
const portAt = (x, y) => portBoxes.find(({ box: [a, b, w, h] }) => x >= a && x <= a + w && y >= b && y <= b + h)?.port ?? null;
const openPort = port => window.webkit?.messageHandlers?.office?.postMessage({ type: 'open', port: String(port) });
function signs() {
  ctx.textBaseline = 'middle';
  const fs = clamp(cam.z * 8, 11, 26);
  for (const r of Object.values(here.rooms)) {
    const s = sizes.get(r.id); if (!s) continue;
    const top = r.y * T + (r.y === world.by ? 19 : 14), y = toY(top), right = toX((r.x + r.w - 1) * T + 2);
    let room = (r.w - 1) * T * cam.z - 14 * cam.z;
    if (s.servers.length) {
      ctx.font = `500 ${clamp(cam.z * 5.4, 9, 15)}px ${MONO}`; ctx.textAlign = 'right'; ctx.fillStyle = LIME;
      let r2 = right; // one label for each server; each opens its own preview
      for (const v of s.servers.slice(0, 3)) {
        const p = ':' + v.port, pw = ctx.measureText(p).width, on = hoverPort === v.port, box = [r2 - pw - 6, y - fs * .75, pw + 12, fs * 1.4];
        pill(...box, 5, on ? LIME : 'rgba(13,13,12,.92)'); ctx.fillStyle = on ? K : LIME; ctx.fillText(p, r2, y + .5);
        portBoxes.push({ port: v.port, box }); r2 -= pw + 16; room -= pw + 16;
      }
      const rx = toX((r.x + r.w - 1.5) * T - 15), ry = toY((r.y + 4) * T - 52); // the rack itself opens the first one
      portBoxes.push({ port: s.servers[0].port, box: [rx, ry, 26 * cam.z, 54 * cam.z] });
      if (hoverPort === s.servers[0].port) { ctx.strokeStyle = LIME; ctx.lineWidth = 2; ctx.strokeRect(rx, ry, 26 * cam.z, 54 * cam.z); }
    }
    const busy = data.agents.some(a => a.project === r.id && a.status !== 'idle');
    ctx.font = `600 ${fs}px ${HEAD}`; ctx.letterSpacing = '-0.03em'; ctx.textAlign = 'left'; ctx.fillStyle = busy ? INK : 'rgba(243,240,232,.62)';
    ctx.fillText(cut(s.name, room), toX(r.x * T + 17), y); ctx.letterSpacing = '0px';
  }
  ctx.font = `600 ${fs}px ${HEAD}`; ctx.letterSpacing = '-0.03em'; ctx.fillStyle = 'rgba(243,240,232,.5)';
  for (const s of here.signs || []) { ctx.textAlign = s.align || 'center'; ctx.fillStyle = INK; ctx.fillText(s.text, toX(s.x), toY(s.y)); }
  if (here.id === you.place) for (const d of here.doors) if (d.side) { // where each door goes
    const f = clamp(cam.z * 5.4, 10, 14), t = here === world && d.to === 'street' ? 'Outside' : PLACES[d.to]; ctx.font = `600 ${f}px ${BODY}`; ctx.letterSpacing = '0px';
    const w = ctx.measureText(t).width + f * 1.2, h = f * 1.6, x = d.side === 'left' ? toX((d.x + 1) * T - 8) : d.side === 'right' ? toX(d.x * T + 8) - w : toX((d.x + 1) * T) - w / 2, y = d.side === 'bottom' ? toY((d.y + 1) * T + 4) : d.side === 'top' ? toY(d.y * T) - h - 2 : toY(d.y * T - 5) - h;
    ctx.globalAlpha = Math.abs(toX(you.x) - x - w / 2) < w / 2 + 10 * cam.z && y > toY(you.y - 44) && y < toY(you.y) ? .25 : 1; // never over your own face
    pill(x, y, w, h, h / 2, 'rgba(13,13,12,.88)', 'rgba(193,255,114,.4)'); ctx.textAlign = 'left'; ctx.fillStyle = LIME; ctx.fillText(t, x + f * .6, y + h / 2 + .5); ctx.globalAlpha = 1;
  }
  if (here !== world) { ctx.letterSpacing = '0px'; return; }
  ctx.font = `600 ${fs}px ${HEAD}`; ctx.letterSpacing = '-0.03em'; ctx.fillStyle = 'rgba(243,240,232,.5)';
  const y = toY((world.lounge.y + 5.35) * T);
  ctx.textAlign = 'left'; ctx.fillText('Lounge', toX((world.lounge.x + 1.6) * T), y);
  ctx.textAlign = 'right'; ctx.fillText('Your office', toX((world.mine.x + world.mine.w - .6) * T), y); ctx.letterSpacing = '0px';
}
// Slow red light around the view and a sign in the hall while the Mac is too hot
function alarm() {
  const w = viewW(), h = viewH(), beat = calm.matches ? .7 : .5 + .5 * Math.sin(now * 2.6), g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .3, w / 2, h / 2, Math.hypot(w, h) / 2);
  g.addColorStop(0, 'rgba(255,70,50,0)'); g.addColorStop(1, `rgba(255,70,50,${.24 + .3 * beat})`); ctx.fillStyle = g; ctx.fillRect(0, 0, innerWidth, h);
  const f = 17, chip = data.heat.chip, text = `Mac is hot${chip == null ? '' : ', ' + Math.round(chip) + '°C'}`;
  ctx.font = `600 ${f}px ${HEAD}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  const tw = ctx.measureText(text).width, sw = tw + 58, sx = clamp(w / 2, sw / 2 + 12, viewW() - sw / 2 - 12) - sw / 2, sy = clamp(here.halls.length ? toY((here.halls[0] + 1) * T) - 19   : 12, here === world ? 12 : 14 + 42 * (data.agents.some(a => a.status === 'waiting') + !learned), innerHeight - 60);
  pill(sx, sy, sw, 38, 19, RED); ctx.fillStyle = `rgba(13,13,12,${.45 + .55 * beat})`; ctx.beginPath(); ctx.arc(sx + 23, sy + 19, 6, 0, 7); ctx.fill();
  ctx.fillStyle = K; ctx.fillText(text, sx + 39, sy + 19.5);
}
// Name pill; its bottom edge sits on y. A second line says what the agent is doing.
function tag(x, y, name, dot, o = {}) {
  const f = clamp(cam.z * 6, 10, 14), max = o.max || 260, two = !!o.sub, h = two ? f * 2.75 : f * 1.65;
  ctx.font = `600 ${f}px ${BODY}`; const n = cut(name, max - f * 2.1); let w = ctx.measureText(n).width;
  let t = ''; if (two) { ctx.font = `500 ${f * .92}px ${BODY}`; t = cut(o.sub, max - f * 1.4); w = Math.max(w + f * .8, ctx.measureText(t).width) - f * .8; }
  w += f * 2.1; const l = x - w / 2, top = y - h, line = top + (two ? f * .85 : h / 2);
  pill(l, top, w, h, two ? f * .7 : h / 2, o.on ? LIME : o.card ? INK : 'rgba(13,13,12,.88)', o.on || o.card ? '' : 'rgba(243,240,232,.14)');
  if (two && o.tip) { ctx.fillStyle = o.card ? INK : LIME; ctx.beginPath(); ctx.moveTo(x - 6, top + .5); ctx.lineTo(x, top - 6); ctx.lineTo(x + 6, top + .5); ctx.fill(); }
  ctx.fillStyle = o.on ? '#3f6b12' : dot; ctx.beginPath(); ctx.arc(l + f * .85, line, f * .27, 0, 7); ctx.fill();
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.font = `600 ${f}px ${BODY}`; ctx.fillStyle = o.on || o.card ? K : INK; ctx.fillText(n, l + f * 1.45, line + .5);
  if (two) { ctx.font = `500 ${f * .92}px ${BODY}`; ctx.fillStyle = o.on ? '#2c4a0d' : o.card ? '#9a5a00' : 'rgba(243,240,232,.72)'; ctx.fillText(t, l + f * .7, top + f * 1.95); }
  return h;
}
function tags() {
  const t = here.items.find(i => i.kind === 'heat');
  if (t && data.heat?.chip) tag(toX((t.x + .5) * T), toY((t.y + 1) * T - 52), Math.round(data.heat.chip) + '°C', heatColour());
  const m = here.items.find(i => i.kind === 'meter'), l = mainLimit();
  if (m && l) tag(toX((m.x + .5) * T), toY((m.y + 1) * T - 52), Math.round(l.percent) + '% used', l.percent < 75 ? LIME : l.percent < 90 ? AMBER : RED);
  for (const n of [...(here.npcs || []), ...(hook('policeFolk') || [])]) tag(toX(n.x), toY(n.y - 37), n.name, '#8f8b7d');
  const top = b => b.id === selected || b.id === hover ? 1 : 0, list = [...bots.values()].filter(b => b.place === here.id).sort((a, b) => top(a) - top(b) || a.y - b.y);
  for (const b of list) {
    const focus = top(b), on = b.id === selected, still = !b.path.length, x = toX(b.x), dot = b.status === 'working' ? LIME : b.status === 'waiting' ? AMBER : '#8f8b7d';
    if (b.status === 'waiting' && still && !(b.meet && b.place === 'meeting')) {
      const f = clamp(cam.z * 6, 10, 14); tag(x, toY(b.y + 3) + f * 2.75 + 6, b.name, '#b56a00', { sub: b.text, card: !on, on, tip: true, max: focus ? 260 : 62 * cam.z });
    } else if (b.desk >= 0 && still) tag(x, toY(b.y - 53), b.name, dot, { sub: focus || cam.z >= 1.5 ? b.text : '', on, max: focus ? 280 : 62 * cam.z });
    else tag(x, toY(b.y - (b.seated ? 33 : 36)), b.name, dot, { sub: focus ? b.text : '', on, max: focus ? 280 : (b.meet && b.place === 'meeting' ? 34 : 72) * cam.z });
  }
  hook('folkTags'); hook('siteTags'); hook('protestTags'); if (here.id === you.place) yourTags();
}

// ---------- List and card ----------
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
function ago(ms) { const m = Math.max(0, (Date.now() - ms) / 60000); return m < 1 ? 'now' : m < 60 ? (m | 0) + 'm' : m < 1440 ? (m / 60 | 0) + 'h' : (m / 1440 | 0) + 'd'; }
const short = n => n < 1000 ? String(n) : n < 999500 ? Math.round(n / 1000) + 'k' : (n / 1e6).toFixed(n < 9.95e6 ? 1 : 0) + 'M';
const level = p => p >= 90 ? 'full' : p >= 75 ? 'warn' : '';
const expired = l => l.resets && l.resets < Date.now();
function resetText(ms) {
  const d = new Date(ms), days = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 864e5);
  return `Resets ${days === 0 ? 'today' : days === 1 ? 'tomorrow' : d.toLocaleDateString([], { weekday: 'long' })} at ${d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
}
const heatColour = () => hot ? RED : data.heat?.level === 1 ? AMBER : LIME; // the rings are in panels.js
// T-shirt key, with only the teams that are in the office
function drawTeams() {
  const n = {}; for (const a of data.agents) { const t = teamOf(a); n[t] = (n[t] || 0) + 1; }
  $('teams').replaceChildren(...Object.keys(TEAMS).filter(t => n[t]).map(t => { const s = el('span'); s.append(shirt(t), `${TEAMS[t][0]} `, el('b', '', n[t])); return s; }));
}
function shirt(team) {
  const c = el('canvas', 'shirt'), g = c.getContext('2d'), [, m, d] = TEAMS[team]; c.width = 12; c.height = 10; c.setAttribute('aria-hidden', 'true');
  const p = pen(g); p(m, 0, 1, 12, 4); p(m, 2, 0, 8, 10); p(d, 8, 5, 2, 5); p(d, 0, 4, 2, 1); p(d, 10, 4, 2, 1); g.clearRect(5, 0, 2, 1); return c;
}
let listKey = '';
function drawList() {
  if (data.heat) for (const k of ['chip', 'battery']) if (data.heat[k] != null) data.heat[k] = Math.round(data.heat[k]);
  const where = a => { const b = bots.get(a.id); return b?.jail?.state === 'in' ? 'In jail' : b && b.place !== 'office' && a.status === 'idle' && b.place !== 'street' ? `On a break, ${PLACES[b.place].toLowerCase()}` : a.text; };
  const key = JSON.stringify([{ ...data, machine: 0, heat: 0 }, selected, data.agents.map(where), Date.now() / 30000 | 0]);
  if (key === listKey || pressing) return; listKey = key;
  const n = s => s === 'all' ? data.agents.length : data.agents.filter(a => a.status === s).length;
  $('counts').replaceChildren(...[['all', 'Agents'], ['working', 'Working'], ['waiting', 'Need you'], ['idle', 'On a break']].map(([s, l]) => { const d = el('div', !n(s) ? '' : s === 'waiting' ? 'hot' : s === 'working' ? 'live' : ''); d.append(el('b', '', n(s)), l); return d; }));
  drawUsage(); drawTeams();
  const out = [], focus = document.activeElement?.dataset?.id;
  const rank = p => Math.min(3, ...data.agents.filter(a => a.project === p.id).map(a => ({ waiting: 0, working: 1, idle: 2 })[a.status]));
  for (const p of [...data.projects].sort((a, b) => rank(a) - rank(b))) {
    const h = el('h2'); h.append(el('span', '', p.name)); for (const s of p.servers) { const b = el('button', 'port', s.cmd + ' :' + s.port); b.dataset.port = s.port; b.title = `Open http://localhost:${s.port}`; b.onclick = () => openPort(s.port); h.append(b); } h.title = p.path; out.push(h); const won = S.trophies[p.id] || 0, spent = [p.today && short(p.today) + ' tokens today', won && won + (won === 1 ? ' trophy' : ' trophies')].filter(Boolean).join(', '); if (spent) out.push(el('div', 'spent', spent));
    const mine = data.agents.filter(a => a.project === p.id);
    for (const a of mine.filter(a => !a.parent)) for (const x of [a, ...mine.filter(s => s.parent === a.id)]) {
      const r = el('button', `row ${x.status} ${x.kind} ${x.id === selected ? 'sel' : ''}`); r.dataset.id = x.id;
      r.append(el('i'), el('strong', '', x.name), el('time', '', ago(x.since)), el('em', '', where(x))); r.onclick = () => pick(x.id, true); out.push(r);
    }
    if (!mine.length) out.push(el('div', 'none', 'Server running, no agents'));
  }
  if (!data.projects.length && !data.issues?.length) out.push(el('div', 'none', 'The office is empty. Start a Claude Code session and someone will walk in.'));
  const keep = $('rows').scrollTop; $('rows').replaceChildren(...out); $('rows').scrollTop = keep;
  if (focus) document.querySelector(`[data-id="${CSS.escape(focus)}"]`)?.focus();
}
let cardFor = null;
function drawCard() {
  const a = data.agents.find(a => a.id === selected), c = $('card'); c.classList.toggle('on', !!a); if (!a) return;
  const p = data.projects.find(p => p.id === a.project), boss = data.agents.find(o => o.id === a.parent);
  const x = el('button', 'x', '×'); x.setAttribute('aria-label', 'Close'); x.onclick = () => pick(null);
  const state = { working: 'Working', waiting: 'Needs you', idle: a.paused ? 'Paused' : 'On a break' }[a.status];
  const o = el('button', 'open', 'Show project in Finder'); o.onclick = () => window.webkit?.messageHandlers?.office?.postMessage({ type: 'reveal', path: p.path });
  const b = bots.get(a.id), far = b && b.place !== you.place, walk = el('button', 'open', far ? `Go to ${b.place === 'office' ? 'the office' : 'the ' + PLACES[b.place].toLowerCase()}` : ''); walk.onclick = () => visit(b.place);
  if (cardFor === a.id && c.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return; // typing a name
  const mine = a.tool === 'Claude' && a.kind === 'lead', ask = el('button', 'open', 'Read and write prompts'); ask.onclick = () => chatOpen(a.id);
  const halt = el('button', 'open', a.paused ? 'Resume' : 'Pause'); halt.onclick = () => { halt.disabled = true; tellApp({ type: a.paused ? 'resume' : 'pause', id: a.id }); };
  const cell = b?.jail?.state === 'in' && el('button', 'open', 'Let out of jail'); if (cell) cell.onclick = () => jailFree(a.id);
  cardFor = a.id; const chat = el('button', 'open', 'Talk'); chat.onclick = () => talkTo(b);
  c.replaceChildren(x, el('h3', '', a.name), ...(a.task !== a.name ? [el('p', '', a.task)] : []), el('p', '', p ? p.name : ''), el('p', 'now', a.text), el('p', '', `${state}, ${ago(a.since) === 'now' ? 'just now' : 'for ' + ago(a.since)}`),
    el('p', '', `Team: ${TEAMS[teamOf(a)][0]}`), el('p', '', a.kind === 'sub' ? `${a.type} agent${boss ? ', helping “' + boss.name + '”' : ''}` : a.tool === 'Codex' ? 'Codex session' : `Claude Code${a.app ? ' in ' + a.app : ''}`),
    ...(a.today ? [el('p', '', `${short(a.today)} tokens today${a.kind === 'lead' ? ', with helpers' : ''}`)] : []), ...(a.context ? [el('p', '', `${short(a.context)} tokens in memory now`)] : []), nameField(a), ...(mine ? [ask, ' ', halt, ' '] : []), ...(far ? [walk, ' '] : b ? [chat, ' '] : []), ...(cell ? [cell, ' '] : []), o);
}
function pick(id, pan) {
  selected = id; const b = bots.get(id);
  if (b && pan && b.place === you.place) { const m = 20 * cam.z; if (toX(b.x) < m || toX(b.x) > viewW() - m || toY(b.y) < m * 2 || toY(b.y) > viewH() - m) { cam.x = b.x; cam.y = b.y; userMoved = true; } }
  drawList(); drawCard();
}
function toggleList() { const off = document.body.classList.toggle('nolist'); $('tog').textContent = off ? 'Show list' : 'Hide list'; if (!userMoved) fit(); }

// ---------- Input ----------
function botAt(mx, my) {
  let hit = null, low = -1e9; if (!here) return null;
  for (const b of bots.values()) {
    if (b.place !== you.place && !(joined(b.place) && joined(you.place)) || roofed(b.place)) continue;
    const [a, c] = b.place === you.place ? [0, 0] : shift(b.place, you.place), x = b.x + a, y = b.y + c;
    if (Math.abs(mx - toX(x)) < 12 * cam.z && my > toY(y - 36) && my < toY(y + 6) && y > low) { hit = b.id; low = y; }
  }
  return hit;
}
function zoom(k, mx = viewW() / 2, my = viewH() / 2) {
  const wx = (mx - viewW() / 2) / cam.z + cam.x, wy = (my - viewH() / 2) / cam.z + cam.y;
  cam.z = clamp(cam.z * k, CONFIG.minZoom, CONFIG.maxZoom); cam.x = wx - (mx - viewW() / 2) / cam.z; cam.y = wy - (my - viewH() / 2) / cam.z; userMoved = true;
}
let drag = null;
const roam = () => { if (!joined(here.id)) return [0, 0, here.w * T, here.h * T]; const [a, b] = shift('street', here.id), [x0, y0, x1, y1] = townBounds(); return [x0 + a, y0 + b, x1 + a, y1 + b]; };
canvas.onpointerdown = e => { drag = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, moved: false }; canvas.setPointerCapture(e.pointerId); };
canvas.onpointermove = e => {
  if (!drag) { hover = botAt(e.clientX, e.clientY); hoverPort = hover ? null : portAt(e.clientX, e.clientY); hoverDesk = !hover && !hoverPort && deskAt(e.clientX, e.clientY); canvas.title = hoverDesk ? 'Your computer (C)' : ''; canvas.style.cursor = hover || hoverPort || hoverDesk ? 'pointer' : ''; return; }
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (drag.moved || Math.hypot(dx, dy) > 4) { drag.moved = userMoved = true; const [x0, y0, x1, y1] = roam(); cam.x = clamp(drag.cx - dx / cam.z, x0, x1); cam.y = clamp(drag.cy - dy / cam.z, y0, y1); }
};
canvas.onpointerup = e => { if (drag && !drag.moved) { const b = botAt(e.clientX, e.clientY), port = b ? null : portAt(e.clientX, e.clientY); if (port) openPort(port); else if (!b && deskAt(e.clientX, e.clientY)) openComputer(); else if (!b && (hook('protestPick', e.clientX, e.clientY) || hook('folkPick', e.clientX, e.clientY))) pick(null); else { pick(b); if (!b) walkTo(e.clientX, e.clientY); } } drag = null; };
canvas.onpointercancel = () => { drag = null; }; canvas.onpointerleave = () => { hover = hoverPort = null; };
// Leave the list alone while it is being pressed, or the click would be lost
let pressing = false;
$('rows').addEventListener('pointerdown', () => { pressing = true; }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => setTimeout(() => { pressing = false; }));
canvas.addEventListener('wheel', e => { e.preventDefault(); if (e.ctrlKey || Math.abs(e.deltaY) >= Math.abs(e.deltaX)) zoom(Math.exp(-e.deltaY * (e.ctrlKey ? .012 : .003)), e.clientX, e.clientY); }, { passive: false });
$('in').onclick = () => zoom(1.25); $('out').onclick = () => zoom(.8); $('fit').onclick = fit; $('desk').onclick = () => { $('desk').blur(); visit('office', true); }; $('tog').onclick = toggleList; $('call').onclick = () => callMeeting(); $('sound').onclick = () => { $('sound').blur(); toggleSound(); };
addEventListener('keydown', e => { if (e.key === 'Escape' && !bookOpen() && !libOpen() && !hrOpen() && !playing()) pick(null); });
addEventListener('resize', () => { if (!userMoved) fit(); });

let last = 0;
const lively = () => !!(hook('policeBusy') || hook('folkBusy') || hook('protestBusy') || hook('stormBusy') || roofMoves() || fade || drag || gliding || held.size || you.path.length || you.moving) || [...bots.values()].some(b => b.path.length && (b.place === you.place || joined(you.place)));
function frame(t) {
  requestAnimationFrame(frame);
  if (t - last < (playing() ? 14 : hot ? 95 : saving || !lively() ? 62 : 30)) return; // 30 frames a second while somebody walks, 15 otherwise, 10 on a hot Mac so the office does not add to the heat
  const dt = Math.min(.1, (t - last) / 1000); last = t; now += dt;
  if (world) { step(dt); glide(dt); }
  draw();
}
requestAnimationFrame(frame);
for (const f of [`600 14px ${HEAD}`, `500 14px ${BODY}`, `600 14px ${BODY}`, `500 12px ${MONO}`]) document.fonts.load(f);
// macOS pauses animation while the window is covered. Draw on each update then, so it is never blank or stale when it reappears.
function refresh(next) { update(next); if (world && performance.now() - last > 1000) { step(.1); draw(); } }
// Pressed a notification: go to the agent, at your desk if it is waiting there
function goto(id) { const b = bots.get(id); if (!b) return; if (b.place !== you.place || b.mode === 'waiting') visit(b.mode === 'waiting' ? 'office' : b.place, b.mode === 'waiting'); pick(id, true); }
let heard = Date.now(); // when the app last sent news
const silent = () => !hidden && Date.now() - heard > 20000;
window.office = { you, visit, update: refresh, fit, toggleList, bots, goto, restore: json => { restore(json); hook('drawPurse'); soundButton(); }, power: (h, s) => { hidden = h; saving = s; if (h) cityRest(); }, book: tab => openBook(tab), silent };
