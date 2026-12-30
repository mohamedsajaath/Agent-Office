'use strict';
// Your own character: walking, doors, sitting and small actions.
const you = { id: 'you', look: YOU, dir: 'down', path: [], goal: null, seated: false, moving: false, home: true, walked: 0, phase: 0, place: 'office', x: 0, y: 0, cup: 0, carry: '' };
let youAfter = null;    // what to do when you reach the end of the path: { bot } | { pet } | { duck }
let sayBox = null;      // the little action label above you, which can be clicked
let here = null;        // the place on screen
let fade = null;        // { to, desk, t, done }: the short dark moment while a place loads
let learned = false;    // hides the first hint once you have walked
const held = new Set(), tapped = new Set(), WAY = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
const DO = { coffee: 'pick up a coffee', portrait: 'look at the portrait', water: 'get some water', soda: 'get a drink', play: 'play', run: 'run', lift: 'lift weights', box: 'box', stretch: 'stretch', desk: 'sit at your desk', boss: 'call a meeting', library: 'look through your projects', hr: 'talk to HR', police: 'make a complaint', visit: 'visit the prisoner', grave: 'read the stone', memorial: 'read the names' };

const solidAt = (x, y) => { // also looks through a doorway into the next place
  const i = Math.floor(x / T), j = Math.floor(y / T); if (inside(here, i, j)) return !!here.solid[j * here.w + i];
  const q = joined(here.id) && placeAt(here.id, x, y); if (q) return !!q.p.solid[Math.floor(q.y / T) * q.p.w + Math.floor(q.x / T)];
  return true;
};
const free = (x, y) => ![[-5, -6], [5, -6], [-5, 1], [5, 1]].some(([a, b]) => solidAt(x + a, y + b));
const can = (x, y) => free(x, y) && (!inCar(here, x, y) || inCar(here, you.x, you.y));
const usable = (h = here) => h.spots.filter(s => s.act || s.sit || s.tuck).concat(h === world ? [world.deskSpot, world.portrait].filter(Boolean) : []);
const inUse = (s, at = you.place) => [...bots.values()].some(b => b.place === at && b.goal && !b.trip && b.goal.x === s.x && b.goal.y === s.y && (b.goal.ox || 0) === (s.ox || 0));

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
  for (const b of bots.values()) if (b.place === you.place) { const d = Math.hypot(b.x - you.x, b.y - you.y) + (you.carry ? -6 : 4); if (d < low) { low = d; best = { bot: b }; } }
  for (const p of petsHere()) { const d = Math.hypot(p.x - you.x, p.y - you.y) + 4; if (d < low) { low = d; best = { pet: p }; } }
  for (const o of ducksHere()) { const p = duckAt(o), d = p ? Math.hypot(p.x - you.x, p.y - you.y) - 8 : 99; if (d < low) { low = d; best = { duck: o }; } }
  return best;
}
const petsHere = () => (typeof pets === 'undefined' ? [] : pets).filter(p => p.place === you.place);
function use(n) {
  if (n.bot) you.carry ? giveCoffee(n.bot) : talk(n.bot); else if (n.pet) window.petAct?.(n.pet); else if (n.duck) takeDuck(n.duck); else settle(n.spot);
}
const drinks = s => ['coffee', 'water', 'soda'].includes(s.act);
function settle(s) { // take a spot you have reached
  Object.assign(you, px(s)); you.path = []; you.dir = s.dir || you.dir;
  if (playUse(s)) return; if (s.act === 'library') { you.goal = null; return openLibrary(); } if (s.act === 'hr') { you.goal = null; return openHR(); } if (s.act === 'police') { you.goal = null; return openPolice(); } if (s.act === 'visit') { you.goal = null; return jailVisit(s.cell); } if (s.act === 'grave') { you.goal = null; return folkGrave(s.n); } if (s.act === 'memorial') { you.goal = null; return openTown('wall'); }
  if (drinks(s)) { you.cup = now + 120; you.goal = null; return; }
  you.goal = s; you.seated = !!(s.sit || s.tuck); you.home = !!s.home; if (you.seated && !s.home) hook('sfx', 'chair'); if (s.act === 'boss' && !life.all) callMeeting();
}
function act() {
  if (fade || playing()) return;
  if (you.goal && !you.path.length) return standUp();
  const n = near(); if (n) use(n);
}
// Click on the floor, a seat or a door to walk there, also in the next place
function walkTo(mx, my) {
  if (fade || playing()) return;
  const at = placeAt(here.id, (mx - viewW() / 2) / cam.z + cam.x, (my - viewH() / 2) / cam.z + cam.y); if (!at) return;
  const { p: h, x, y } = at; let goal = null, low = 15;
  for (const s of usable(h)) { const p = px(s), d = Math.hypot(p.x - x, p.y - 8 - y); if (d < low && !inUse(s, h.id)) { low = d; goal = s; } }
  const i = x / T | 0, j = y / T | 0; if (!goal) { if (h.solid[j * h.w + i]) return; goal = { x: i, y: j, plain: true }; }
  youAfter = null; youGo(h.id, goal);
}
// Your own way through the town, one door at a time
function youGo(to, goal) {
  const next = to === you.place ? '' : hop(you.place, to), d = next && here.doors.find(d => d.to === next), g = d ? { x: d.x, y: d.y, plain: true } : goal;
  const p = route(here, clamp(you.x / T | 0, 0, here.w - 1), clamp((you.y - 6) / T | 0, 0, here.h - 1), g.x, g.y); if (!p) { you.trip = null; return; }
  you.seated = you.home = false; you.goal = g; you.trip = d ? { to, goal, next } : null; you.path = p.map(px).concat(px(g)); learned = true;
}
// Into the next place on foot: the same spot, measured from there
function enter(id) {
  const from = you.place, [x, y] = shift(from, id); you.x += x; you.y += y; cam.x += x; cam.y += y; you.place = id; here = place(id); hover = hoverPort = null;
  for (const p of typeof pets === 'undefined' ? [] : pets) if (p.id === 'cat' && life.follow && p.place === from) { p.place = id; p.x += x; p.y += y; p.path = []; p.goal = null; p.think = 0; }
  hook('sfx', 'door'); drawCard();
}
// Walk up to an agent, a pet or a duck and then talk to it, pet it or pick it up
function approach(what) {
  if (fade || playing()) return;
  const o = what.bot || what.pet || duckAt(what.duck), close = () => Math.hypot(o.x - you.x, o.y - you.y) < 30;
  if (close()) { if (you.goal && !you.home) standUp(); return use(what); }
  const p = route(here, clamp(you.x / T | 0, 0, here.w - 1), clamp((you.y - 6) / T | 0, 0, here.h - 1), clamp(o.x / T | 0, 0, here.w - 1), clamp((o.y - 6) / T | 0, 0, here.h - 1)); if (!p) return;
  if (!what.duck) p.pop(); const end = p[p.length - 1]; if (!end) return use(what);
  you.seated = you.home = false; you.goal = { x: end.x, y: end.y, plain: true }; you.path = p.map(px); youAfter = what; learned = true;
}
const talkTo = b => approach({ bot: b });
function visit(to, desk) { if (!fade && !playGame) { playClose(); youAfter = null; fade = { to, desk, t: 0, done: false }; you.path = []; you.trip = null; you.moving = false; } }
function swap() {
  const from = you.place; fade.done = true;
  you.place = fade.to; here = place(fade.to); you.goal = null; you.seated = you.home = false;
  if (fade.desk) sitAtDesk(); else if (fade.seat && !inUse(fade.seat)) settle(fade.seat); else { const d = here.doors.find(d => d.to === from) || here.doors.find(d => d.to === PARENT[you.place]) || here.doors[0]; Object.assign(you, px(d.in)); you.dir = d.in.dir; }
  hover = hoverPort = null; fit(); drawCard();
}
function stepYou(dt) {
  if (fade) { fade.t += dt / .24; if (fade.t >= 1 && !fade.done) swap(); if (fade.t >= 2) fade = null; if (!fade?.done && fade) return; }
  if (playing()) { you.moving = false; return; }
  let dx = 0, dy = 0; for (const k of new Set([...held, ...tapped])) if (WAY[k]) { dx += WAY[k][0]; dy += WAY[k][1]; }
  tapped.clear(); dx = Math.sign(dx); dy = Math.sign(dy); you.moving = false;
  const speed = CONFIG.you * (held.has('ShiftLeft') || held.has('ShiftRight') ? 1.7 : 1) * dt;
  if (dx || dy) {
    learned = true; youAfter = you.trip = null;
    if (you.goal || you.path.length) { if (you.goal && !you.path.length) standUp(dx, dy); you.goal = null; you.path = []; if (!free(you.x, you.y)) standUp(dx, dy); }
    you.dir = dx && (!dy || you.dir === 'left' || you.dir === 'right') ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
    const s = speed / Math.hypot(dx, dy), ox = you.x, oy = you.y;
    for (let k = s; k > 0; k -= 2) { const n = Math.min(2, k); if (can(you.x + dx * n, you.y)) you.x += dx * n; if (can(you.x, you.y + dy * n)) you.y += dy * n; }
    if (you.x === ox && you.y === oy && !(dx && dy)) { // caught on a corner or door frame: slide around it
      for (let k = 1; k <= 11; k++) { const g = [-1, 1].find(g => free(you.x + (dy ? g * k : dx * 2), you.y + (dx ? g * k : dy * 2)) && free(you.x + (dy ? g : 0), you.y + (dx ? g : 0))); if (g) { const n = Math.min(k, speed); if (dy) you.x += g * n; else you.y += g * n; break; } }
    }
    you.moving = you.x !== ox || you.y !== oy; if (you.moving) you.walked += speed;
  } else if (you.path.length && waits(you, dt)) { /* wait at the kerb */
  } else if (you.path.length) {
    you.moving = true;
    if (advance(you, speed)) { const g = you.goal, w = you.trip; if (w) { you.trip = null; if (joined(w.next)) { enter(w.next); youGo(w.to, w.goal); } else visit(w.next); return; } you.moving = false; if (g.plain) { you.goal = null; const a = youAfter, o = a && (a.bot || a.pet || duckAt(a.duck)); youAfter = null; if (a && Math.hypot(o.x - you.x, o.y - you.y) < 44 && (a.duck || o.place === you.place)) use(a); } else settle(g); }
  } else if (you.home) you.dir = calm.matches || [...bots.values()].some(b => b.mode === 'waiting') || (now / 6 | 0) % 3 ? 'down' : 'right';
  if (you.moving && (dx || dy)) {
    const i = Math.floor(you.x / T), j = Math.floor((you.y - 6) / T), d = here.doors.find(d => i >= d.x && i < d.x + d.w && j >= d.y && j < d.y + d.h);
    if (d && !(joined(d.to) && joined(here.id))) visit(d.to);
    else if (!inside(here, i, j)) { const q = placeAt(here.id, you.x, you.y - 6); if (q && q.p !== here) enter(q.p.id); }
  }
}
// Where the camera should look: the middle if everything fits, otherwise you
function aim() {
  const a = (v, size, view) => { const half = view / 2 / cam.z; return size <= half * 2 ? size / 2 : clamp(v, half - m, size - half + m); }, m = joined(here.id) && here !== world ? 5 * T : 0;
  return { x: a(you.x, here.w * T, viewW()), y: a(you.y - 14, here.h * T, viewH()) };
}

function note(text, y, back, ink) { // a pill in the middle of the view
  ctx.font = `600 14px ${BODY}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const w = ctx.measureText(text).width + 32, x = viewW() / 2;
  pill(x - w / 2, y, w, 34, 17, back, back === RED || back === AMBER ? '' : 'rgba(243,240,232,.2)'); ctx.fillStyle = ink; ctx.fillText(text, x, y + 17.5);
}
function sayFor(n) {
  if (n.bot) return you.carry ? `give ${n.bot.name} the coffee` : `talk to ${n.bot.name}`;
  if (n.pet) return `pet ${n.pet.name}`; if (n.duck) return 'pick up the rubber duck';
  const k = playKind(here, n.spot); return k === 'bugs' ? 'play Bug Squash' : k === 'tennis' ? 'play table tennis' : n.spot.act === 'coffee' && you.carry ? 'drink your coffee' : DO[n.spot.act] || 'sit down';
}
function yourTags() {
  sayBox = null; if (playing()) return;
  const n = near(), x = toX(you.x), y = toY(you.y - (you.seated ? 33 : 37)), h = tag(x, y, 'You', LIME);
  const say = you.goal && !you.path.length && !you.home ? (you.seated ? 'get up' : 'stop') : n && sayFor(n);
  if (say) { const f = clamp(cam.z * 6, 11, 14); ctx.font = `600 ${f}px ${BODY}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; const t = cut(say, 230), w = ctx.measureText(t).width + f * 3.4, l = x - w / 2, top = y - h - f * 2.1; pill(l, top, w, f * 1.9, f * .7, LIME); pill(l + f * .4, top + f * .3, f * 1.4, f * 1.3, 4, K); ctx.fillStyle = LIME; ctx.fillText('E', l + f * .8, top + f); ctx.fillStyle = K; ctx.fillText(t[0].toUpperCase() + t.slice(1), l + f * 2.3, top + f); sayBox = [l, top, w, f * 1.9]; }
}
function overlay() {
  const waiting = data.agents.filter(a => a.status === 'waiting');
  if (waiting.length && here !== world) note(waiting.length === 1 ? 'An agent needs you at your desk' : `${waiting.length} agents need you at your desk`, 14, AMBER, K);
  if (!learned && !playing()) note('Walk with the arrow keys or WASD, or click where to go', waiting.length && here !== world ? 56 : 14, 'rgba(13,13,12,.94)', INK);
  if (fade) { const a = fade.t < 1 ? fade.t : 2 - fade.t; ctx.fillStyle = `rgba(13,13,12,${clamp(a, 0, 1)})`; ctx.fillRect(0, 0, innerWidth, innerHeight); ctx.globalAlpha = clamp(a, 0, 1); ctx.font = `600 34px ${HEAD}`; ctx.letterSpacing = '-0.04em'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = INK; ctx.fillText(fade.desk ? 'Your desk' : PLACES[fade.to], viewW() / 2, viewH() / 2); ctx.letterSpacing = '0px'; ctx.globalAlpha = 1; }
}
const typing = e => e.target.closest?.('input,textarea,select,[contenteditable],#pop,#chat,dialog') || window.bookOpen?.();
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || typing(e)) return;
  if (playKey(e)) { e.preventDefault(); e.stopPropagation(); return; }
  if (WAY[e.code] || e.code.startsWith('Shift')) { held.add(e.code); if (WAY[e.code]) { tapped.add(e.code); e.preventDefault(); } }
  else if (e.code === 'KeyM' && !e.repeat) callMeeting();
  else if (e.code === 'KeyC' && !e.repeat) openComputer();
  else if (e.code === 'KeyE') { e.preventDefault(); if (!e.repeat) act(); }
}, true);
addEventListener('keyup', e => { held.delete(e.code); if (e.key === 'Meta') held.clear(); }, true);
addEventListener('blur', () => held.clear());
// The mouse, before the office itself sees it: dialogue, games, the action label, pets and ducks
{
  const map = document.getElementById('c'); let used = false;
  const at = (x, y) => {
    if (sayBox && playIn(x, y, sayBox)) return act;
    const wx = (x - viewW() / 2) / cam.z + cam.x, wy = (y - viewH() / 2) / cam.z + cam.y, hit = o => o && Math.abs(o.x - wx) < 11 && wy > o.y - 20 && wy < o.y + 4;
    const d = ducksHere().find(d => hit(duckAt(d))); if (d) return () => approach({ duck: d });
    if (botAt(x, y)) return null;
    const p = petsHere().find(hit); return p ? () => approach({ pet: p }) : null;
  };
  map?.addEventListener('pointerdown', e => {
    if (!here || fade) return; used = false;
    if (playPointer(e.clientX, e.clientY, true)) used = true; else { const f = at(e.clientX, e.clientY); if (f) { used = true; f(); } }
    if (used) e.stopImmediatePropagation();
  }, true);
  map?.addEventListener('pointerup', e => { if (used || playing()) { used = false; e.stopImmediatePropagation(); } }, true);
  map?.addEventListener('pointermove', e => {
    if (!here || e.buttons && !playing()) return;
    if (playPointer(e.clientX, e.clientY)) { map.style.cursor = playBoxes.some(b => playIn(e.clientX, e.clientY, b.box)) ? 'pointer' : ''; e.stopImmediatePropagation(); }
    else if (at(e.clientX, e.clientY)) { map.style.cursor = 'pointer'; hover = null; e.stopImmediatePropagation(); }
  }, true);
  map?.addEventListener('wheel', e => { if (playing()) { e.preventDefault(); e.stopImmediatePropagation(); } }, { capture: true, passive: false });
}

// ---------- The computer on your desk ----------
let deskOn = false, deskBox = null; // where the laptop was drawn last, on the map
function openComputer() { if (!tellApp({ type: 'computer' })) return toast('Your computer opens in the Mac app'); hook('sfx', 'sent'); }
function deskLaptop(x, y, s) {
  if (here !== world) return; deskBox = [x + 30, y - 6, 26, 20]; const lit = deskOn || (hoverDesk && !calm.matches);
  if (lit) { rect('rgba(193,255,114,.25)', x + 32, y - 1, 22, 14); rect(deskOn ? ['#c1ff72', '#8fd6f0', '#ffb84d', '#e0699f'][s * 2 & 3] : '#8fbf54', x + 35, y + 2, 16, 8); }
}
let hoverDesk = false;
function deskAt(x, y) { if (!deskBox || !world || !joined(here.id) || roofed('office')) return false; let [a, b, w, h] = deskBox; const [dx, dy] = here === world ? [0, 0] : shift('office', here.id); a = toX(a + dx); b = toY(b + dy); w *= cam.z; h *= cam.z; const m = 5; return x > a - m && x < a + w + m && y > b - m && y < b + h + m; }
