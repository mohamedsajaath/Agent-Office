'use strict';
// Your own character: walking, doors, sitting and small actions.
const you = { id: 'you', look: YOU, dir: 'down', path: [], goal: null, seated: false, moving: false, home: true, walked: 0, phase: 0, place: 'office', x: 0, y: 0, cup: 0 };
let here = null;        // the place on screen
let fade = null;        // { to, desk, t, done }: the short dark moment while a place loads
let learned = false;    // hides the first hint once you have walked
const held = new Set(), tapped = new Set(), WAY = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
const DO = { coffee: 'get a coffee', water: 'get some water', soda: 'get a drink', play: 'play', run: 'run', lift: 'lift weights', box: 'box', stretch: 'stretch', desk: 'sit at your desk' };

const solidAt = (x, y) => { const i = x / T | 0, j = y / T | 0; return i < 0 || j < 0 || i >= here.w || j >= here.h || !!here.solid[j * here.w + i]; };
const free = (x, y) => ![[-5, -6], [5, -6], [-5, 1], [5, 1]].some(([a, b]) => solidAt(x + a, y + b));
const can = (x, y) => free(x, y) && (!inCar(here, x, y) || inCar(here, you.x, you.y));
const usable = () => here.spots.filter(s => s.act || s.sit || s.tuck).concat(here === world ? world.deskSpot : []);
const inUse = s => [...bots.values()].some(b => b.place === you.place && b.goal && !b.trip && b.goal.x === s.x && b.goal.y === s.y && (b.goal.ox || 0) === (s.ox || 0));

function sitAtDesk() { Object.assign(you, px(world.deskSpot), { path: [], goal: world.deskSpot, seated: true, home: true, dir: 'down', moving: false }); }
// Out of a chair or off a machine, onto the nearest open floor, if possible the way you are heading
function standUp(dx = 0, dy = 0) {
  you.goal = null; you.seated = you.home = false; you.path = [];
  if (free(you.x, you.y)) return;
  const tx = you.x / T | 0, ty = (you.y - 6) / T | 0; let best = null, low = 1e9;
  for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) {
    const x = tx + i, y = ty + j; if (x < 0 || y < 0 || x >= here.w || y >= here.h || here.solid[y * here.w + x]) continue;
    const p = px({ x, y }), ex = p.x - you.x, ey = p.y - you.y, d = Math.hypot(ex, ey) - (ex * dx + ey * dy > 0 ? 9 : 0);
    if (d < low) { low = d; best = p; }
  }
  if (best) Object.assign(you, best);
}
function near() {
  if (you.goal || you.path.length || fade) return null;
  let best = null, low = 27;
  for (const s of usable()) { const p = px(s), d = Math.hypot(p.x - you.x, p.y - you.y); if (d < low && !inUse(s)) { low = d; best = { spot: s }; } }
  for (const b of bots.values()) if (b.place === you.place) { const d = Math.hypot(b.x - you.x, b.y - you.y) + 4; if (d < low) { low = d; best = { bot: b }; } }
  return best;
}
const drinks = s => ['coffee', 'water', 'soda'].includes(s.act);
function settle(s) { // take a spot you have reached
  Object.assign(you, px(s)); you.path = []; you.dir = s.dir || you.dir;
  if (drinks(s)) { you.cup = now + 120; you.goal = null; return; }
  you.goal = s; you.seated = !!(s.sit || s.tuck); you.home = !!s.home;
}
function act() {
  if (fade) return;
  if (you.goal && !you.path.length) return standUp();
  const n = near(); if (!n) return;
  if (n.bot) pick(n.bot.id); else settle(n.spot);
}
// Click on the floor, a seat or a door to walk there
function walkTo(mx, my) {
  if (fade) return;
  const x = (mx - viewW() / 2) / cam.z + cam.x, y = (my - viewH() / 2) / cam.z + cam.y;
  let goal = null, low = 15;
  for (const s of usable()) { const p = px(s), d = Math.hypot(p.x - x, p.y - 8 - y); if (d < low && !inUse(s)) { low = d; goal = s; } }
  const i = x / T | 0, j = y / T | 0;
  if (!goal) { if (x < 0 || y < 0 || i >= here.w || j >= here.h || here.solid[j * here.w + i]) return; goal = { x: i, y: j, plain: true }; }
  const p = route(here, clamp(you.x / T | 0, 0, here.w - 1), clamp((you.y - 6) / T | 0, 0, here.h - 1), goal.x, goal.y);
  if (!p) return;
  you.seated = you.home = false; you.goal = goal; you.path = p.map(px).concat(px(goal)); learned = true;
}
function visit(to, desk) { if (!fade) { fade = { to, desk, t: 0, done: false }; you.path = []; you.moving = false; } }
function swap() {
  const from = you.place; fade.done = true;
  you.place = fade.to; here = place(fade.to); you.goal = null; you.seated = you.home = false;
  if (fade.desk) sitAtDesk(); else { const d = here.doors.find(d => d.to === from) || here.doors.find(d => d.to === PARENT[you.place]) || here.doors[0]; Object.assign(you, px(d.in)); you.dir = d.in.dir; }
  hover = hoverPort = null; fit(); drawCard();
}
function stepYou(dt) {
  if (fade) { fade.t += dt / .24; if (fade.t >= 1 && !fade.done) swap(); if (fade.t >= 2) fade = null; if (!fade?.done && fade) return; }
  let dx = 0, dy = 0; for (const k of new Set([...held, ...tapped])) if (WAY[k]) { dx += WAY[k][0]; dy += WAY[k][1]; }
  tapped.clear(); dx = Math.sign(dx); dy = Math.sign(dy); you.moving = false;
  const speed = CONFIG.you * (held.has('ShiftLeft') || held.has('ShiftRight') ? 1.7 : 1) * dt;
  if (dx || dy) {
    learned = true;
    if (you.goal || you.path.length) { if (you.goal && !you.path.length) standUp(dx, dy); you.goal = null; you.path = []; if (!free(you.x, you.y)) standUp(dx, dy); }
    you.dir = dx && (!dy || you.dir === 'left' || you.dir === 'right') ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
    const s = speed / Math.hypot(dx, dy), ox = you.x, oy = you.y;
    for (let k = s; k > 0; k -= 2) { const n = Math.min(2, k); if (can(you.x + dx * n, you.y)) you.x += dx * n; if (can(you.x, you.y + dy * n)) you.y += dy * n; }
    if (you.x === ox && you.y === oy && !(dx && dy)) { // caught on a corner or door frame: slide around it
      for (let k = 1; k <= 11; k++) { const g = [-1, 1].find(g => free(you.x + (dy ? g * k : dx * 2), you.y + (dx ? g * k : dy * 2)) && free(you.x + (dy ? g : 0), you.y + (dx ? g : 0))); if (g) { const n = Math.min(k, speed); if (dy) you.x += g * n; else you.y += g * n; break; } }
    }
    you.moving = you.x !== ox || you.y !== oy; if (you.moving) you.walked += speed;
  } else if (you.path.length && carAhead(you)) { /* wait at the kerb */
  } else if (you.path.length) {
    you.moving = true;
    if (advance(you, speed)) { const g = you.goal; you.moving = false; if (g.plain) you.goal = null; else settle(g); }
  } else if (you.home) you.dir = calm.matches || [...bots.values()].some(b => b.mode === 'waiting') || (now / 6 | 0) % 3 ? 'down' : 'right';
  if (you.moving) {
    const i = you.x / T | 0, j = (you.y - 6) / T | 0, d = here.doors.find(d => i >= d.x && i < d.x + d.w && j >= d.y && j < d.y + d.h);
    if (d) visit(d.to);
    const c = aim(), e = Math.min(1, dt * 7); cam.x += (c.x - cam.x) * e; cam.y += (c.y - cam.y) * e;
  }
}
// Where the camera should look: the middle if everything fits, otherwise you
function aim() {
  const a = (v, size, view) => { const half = view / 2 / cam.z; return size <= half * 2 ? size / 2 : clamp(v, half, size - half); };
  return { x: a(you.x, here.w * T, viewW()), y: a(you.y - 14, here.h * T, viewH()) };
}

function note(text, y, back, ink) { // a pill in the middle of the view
  ctx.font = `600 14px ${BODY}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const w = ctx.measureText(text).width + 32, x = viewW() / 2;
  pill(x - w / 2, y, w, 34, 17, back, back === RED || back === AMBER ? '' : 'rgba(243,240,232,.2)'); ctx.fillStyle = ink; ctx.fillText(text, x, y + 17.5);
}
function yourTags() {
  const n = near(), x = toX(you.x), y = toY(you.y - (you.seated ? 33 : 37)), h = tag(x, y, 'You', LIME);
  const say = you.goal && !you.path.length && !you.home ? (you.seated ? 'get up' : 'stop') : n && (n.bot ? `see what ${n.bot.name} is doing` : DO[n.spot.act] || 'sit down');
  if (say) { const f = clamp(cam.z * 6, 11, 14); ctx.font = `600 ${f}px ${BODY}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; const t = cut(say, 230), w = ctx.measureText(t).width + f * 3.4, l = x - w / 2, top = y - h - f * 2.1; pill(l, top, w, f * 1.9, f * .7, LIME); pill(l + f * .4, top + f * .3, f * 1.4, f * 1.3, 4, K); ctx.fillStyle = LIME; ctx.fillText('E', l + f * .8, top + f); ctx.fillStyle = K; ctx.fillText(t[0].toUpperCase() + t.slice(1), l + f * 2.3, top + f); }
}
function overlay() {
  const waiting = data.agents.filter(a => a.status === 'waiting');
  if (waiting.length && here !== world) note(waiting.length === 1 ? 'An agent needs you at your desk' : `${waiting.length} agents need you at your desk`, 14, AMBER, K);
  if (!learned) note('Walk with the arrow keys or WASD, or click where to go', waiting.length && here !== world ? 56 : 14, 'rgba(13,13,12,.94)', INK);
  if (fade) { const a = fade.t < 1 ? fade.t : 2 - fade.t; ctx.fillStyle = `rgba(13,13,12,${clamp(a, 0, 1)})`; ctx.fillRect(0, 0, innerWidth, innerHeight); ctx.globalAlpha = clamp(a, 0, 1); ctx.font = `600 34px ${HEAD}`; ctx.letterSpacing = '-0.04em'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = INK; ctx.fillText(fade.desk ? 'Your desk' : PLACES[fade.to], viewW() / 2, viewH() / 2); ctx.letterSpacing = '0px'; ctx.globalAlpha = 1; }
}
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (WAY[e.code] || e.code.startsWith('Shift')) { held.add(e.code); if (WAY[e.code]) { tapped.add(e.code); e.preventDefault(); } }
  else if (e.code === 'KeyE') { e.preventDefault(); if (!e.repeat) act(); }
});
addEventListener('keyup', e => { held.delete(e.code); if (e.key === 'Meta') held.clear(); });
addEventListener('blur', () => held.clear());
