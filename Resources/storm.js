'use strict';
// Disasters you start yourself: a storm, a flood, an earthquake or a fire. It is a game only: nothing on the Mac is touched.
// A disaster runs for about a minute, people run home, a few buildings are damaged and small crews repair them by the real clock
// (also while the app is closed). Nobody dies unless "Disasters can kill" is on. What is damaged is kept in the save as S.storm.
const STORM = { secs: 60, hits: [3, 8], repair: [5, 15], drops: 150, // seconds one lasts, buildings damaged, minutes one repair takes, raindrops at most
  kinds: { storm: ['Storm', 'Rain, wind and lightning. Roofs lose their tiles.', 'roof'], flood: ['Flood', 'The water rises over the south of the town, then drains away.', 'wet'],
    quake: ['Earthquake', 'The ground shakes and walls crack.', 'crack'], fire: ['Fire', 'A building burns until the fire engine has put it out.', 'soot'] } };
const storm = { src: null, kill: false, damage: [], run: null, tick: 0, drawn: 0, shook: false };
Object.assign(CHIMES, { stormThunder: [[70, 0, .5], [52, .12, .7]], stormSiren: [[740, 0, .2], [590, .2, .2], [740, .4, .2], [590, .6, .2]], stormRumble: [[46, 0, .8], [60, .25, .6]], stormDone: [[523, 0, .12], [784, .12, .25]] });
const stormRand = (a, b) => a + Math.random() * (b - a);
const stormDice = (a, b) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const stormName = k => STORM.kinds[k][0].toLowerCase();

// ---------- Keeping it ----------
function stormSave() { S.storm = JSON.stringify({ v: 1, kill: storm.kill, damage: storm.damage }); save(); }
function stormLoad() {
  storm.src = S; storm.run = null; storm.kill = false; storm.damage = []; const num = Number.isFinite;
  let d = null; try { d = JSON.parse(S.storm || 'null'); } catch { /* start clean */ }
  if (!d || typeof d !== 'object' || !Array.isArray(d.damage)) return;
  storm.kill = d.kill === true;
  storm.damage = d.damage.filter(q => q && [q.x, q.y, q.w, q.h, q.u].every(num) && q.w > 0 && q.h > 0 && q.w < 600 && q.h < 600 && ['roof', 'wet', 'crack', 'soot'].includes(q.m)).slice(0, 40);
  const late = Date.now() + (STORM.repair[1] + 2) * 6e4; for (const q of storm.damage) q.u = Math.min(q.u, late); // a clock that was set back must not leave it broken for ever
  stormMend(false);
}
/** Repairs that are due by the real clock are done. */
function stormMend(tell) {
  if (!storm.damage.length || storm.run) return; const t = Date.now(), n = storm.damage.length;
  storm.damage = storm.damage.filter(q => q.u > t); if (storm.damage.length === n) return;
  if (!storm.damage.length) { folkNews(t, 'Everything the disaster damaged is repaired'); if (tell) { toast('The builders have repaired everything'); chime('stormDone'); } }
  stormSave(); if ($('disbox').open) drawStorm();
}

// ---------- Starting and ending ----------
/** Every building a disaster can damage, in street pixels. */
function stormBuildings() {
  cityPlan(); const out = city.lots.map(b => { const a = CITYART[b.n]; return { x: b.x, y: b.y, w: a.size[0] * T, h: a.size[1] * T, house: !!a.house }; });
  for (const h of townHouses) out.push({ x: h.x * T, y: h.y * T, w: 160, h: 128, house: true }); return out;
}
/** Starts one. Returns '' when it has begun, or why not. */
function stormStart(kind) {
  if (!STORM.kinds[kind]) return 'No such disaster'; if (!world || typeof ppl === 'undefined') return 'The town is not ready yet';
  if (storm.src !== S) stormLoad(); if (storm.run) return 'One disaster at a time';
  // near where you are looking, so that you see it; the flood takes the south of the town
  let cx = 44 * T, cy = 12 * T; if (here && joined(here.id)) { const [a, b] = shift(here.id, 'street'); cx = cam.x + a; cy = cam.y + b; }
  let all = stormBuildings().filter(b => !storm.damage.some(q => q.x === b.x && q.y === b.y)); if (kind === 'flood') { const south = all.filter(b => b.y > 22 * T); if (south.length >= STORM.hits[1]) all = south; }
  const near = all.map(b => [Math.hypot(b.x + b.w / 2 - cx, b.y + b.h / 2 - cy), b]).sort((a, b) => a[0] - b[0]).slice(0, 14).map(q => q[1]).sort(() => Math.random() - .5);
  const n = Math.min(near.length, kind === 'fire' ? 3 + (Math.random() * 3 | 0) : STORM.hits[0] + (Math.random() * (STORM.hits[1] - STORM.hits[0] + 1) | 0)), t = Date.now();
  const hits = near.slice(0, n).map((b, i) => ({ x: b.x, y: b.y, w: b.w, h: b.h, m: STORM.kinds[kind][2], u: Math.round(t + STORM.secs * 1000 + stormRand(...STORM.repair) * 6e4), at: kind === 'fire' ? (i < 2 ? 0 : .3) : .12 + .7 * i / n }));
  const die = storm.kill ? 1 + (Math.random() * 3 | 0) : 0;
  storm.run = { kind, t0: now, hits, burn: kind === 'fire' ? hits.slice(0, 1 + (hits.length > 3 && Math.random() < .5 ? 1 : 0)) : [], die: Array.from({ length: die }, () => stormRand(.25, .8)).sort(), flash: [], next: stormRand(3, 7),
    cracks: kind === 'quake' ? [0, 1, 2, 3].map(i => ({ x: cx + stormRand(-260, 260), y: cy + stormRand(-150, 150), k: i * 7 + (Math.random() * 99 | 0) })) : [] };
  storm.damage.push(...hits.map(({ x, y, w, h, m, u }) => ({ x, y, w, h, m, u }))); stormSave();
  for (const w of ppl.out.values()) if (!w.role && w.state !== 'home' && w.state !== 'in') { folkHome(w); w.rush = true; } // everybody runs for cover
  folkNews(t, `${kind === 'quake' ? 'An' : 'A'} ${stormName(kind)} hit the town`); toast(`${kind === 'quake' ? 'An' : 'A'} ${stormName(kind)} hits the town. Everybody runs home`);
  chime(kind === 'fire' ? 'stormSiren' : kind === 'quake' ? 'stormRumble' : 'stormThunder');
  if (hidden) stormEnd(); else if ($('disbox').open) drawStorm();
  return '';
}
function stormKill() { const L = ppl.list; if (L.length > 8) folkDie(L[Math.random() * L.length | 0], Date.now(), true); }
function stormEnd() {
  const r = storm.run; if (!r) return; storm.run = null; while (r.die.length) { r.die.shift(); stormKill(); }
  if (storm.shook) { canvas.style.transform = ''; storm.shook = false; } ppl.spawn = 2;
  const n = r.hits.length, text = `The ${stormName(r.kind)} is over: ${n} ${n === 1 ? 'building is' : 'buildings are'} damaged`; folkNews(Date.now(), text); toast(n ? `${text}. The builders are on their way` : text); chime('stormDone');
  if ($('disbox').open) drawStorm();
}
/** "Stop now" in the menu. What is already damaged stays damaged; nobody else dies. */
function stormStop() { if (storm.run) { storm.run.die = []; stormEnd(); } }
const stormBusy = () => !!storm.run;
/** How far the running disaster is, 0 to 1. */
const stormAt = () => storm.run ? clamp((now - storm.run.t0) / STORM.secs, 0, 1) : 0;

function stormStep(dt) {
  if (!world || typeof S === 'undefined' || typeof ppl === 'undefined') return;
  if (storm.src !== S) stormLoad();
  const r = storm.run;
  if (!r) { if (storm.damage.length && (storm.tick += dt) > 2) { storm.tick = 0; stormMend(true); } return; }
  const f = stormAt(); ppl.spawn = 5; // nobody comes out while it lasts
  while (r.die.length && f >= r.die[0]) { r.die.shift(); stormKill(); }
  if (r.kind === 'storm' && !calm.matches && now - r.t0 > r.next && f < .9) { r.next = now - r.t0 + stormRand(4, 9); r.flash.push(now); if (r.flash.length > 4) r.flash.shift(); if (!hidden) chime('stormThunder'); }
  if (r.kind === 'quake') { // the picture shakes: hard at first, an aftershock later
    const s = now - r.t0, k = calm.matches || hidden ? 0 : s < 11 ? 1 - s / 11 : s > 28 && s < 33 ? .5 : 0;
    if (k > 0) { canvas.style.transform = `translate(${(Math.sin(now * 61) * 5 * k).toFixed(1)}px,${(Math.cos(now * 47) * 4 * k).toFixed(1)}px)`; storm.shook = true; } else if (storm.shook) { canvas.style.transform = ''; storm.shook = false; }
  }
  if ((storm.tick += dt) > 1) { storm.tick = 0; if ($('disbox').open) drawStorm(); }
  if (f >= 1 || hidden) stormEnd();
}

// ---------- Drawing ----------
const stormSeen = (x, y, w, h) => !view || (x < view[2] && x + w > view[0] && y < view[3] && y + h > view[1]);
const stormEngine = lazy(66, 34, p => { p('rgba(0,0,0,.3)', 3, 29, 62, 5); p(LINE, 0, 8, 66, 22); p('#c23a30', 1, 9, 64, 20); p('#e0564a', 1, 9, 64, 3); p('#8f2a22', 1, 25, 64, 4); p(LINE, 44, 2, 22, 8); p('#c23a30', 45, 3, 20, 7); p('#bfe3ee', 49, 5, 14, 6); p('#8fbccb', 49, 9, 14, 2);
  p('#d9d3c3', 4, 13, 34, 3); p('#d9d3c3', 4, 19, 34, 3); for (let x = 6; x < 38; x += 6) p('#d9d3c3', x, 13, 2, 9); p('#f7cb74', 2, 23, 60, 1); for (const x of [10, 50]) { p(LINE, x - 1, 23, 12, 10); p('#33343a', x, 24, 10, 8); p('#8b9192', x + 3, 27, 4, 3); } });
const stormCrew = [0, 1].map(i => ({ id: 'stormcrew' + i, town: true, hold: '', name: 'Builder', look: { team: 'c2', skin: i ? 3 : 1, hair: i ? 1 : 2, cut: i ? 4 : 0, legs: i, glasses: false, beard: !i }, hat: 'helmet', x: 0, y: 0, dir: 'up', path: [], walked: 0, phase: i * 2, seated: false }));
function stormMark(q, k) { // k: how much of it shows, 0 to 1
  const { x, y, w, h } = q, r = i => stormDice(x + i * 31, y + i * 17), n = Math.max(1, Math.round(k * 7));
  if (q.m === 'roof') { for (let i = 0; i < n; i++) { const a = x + 8 + r(i) * (w - 30), b = y + 8 + r(i + 20) * (h * .4); rect('#1c1a18', a, b, 12 + r(i + 40) * 10, 6); rect('#3a2c22', a + 2, b + 1, 5, 2); } if (k >= 1) { rect(LINE, x + w * .5 - 1, y + 13, 36, 22); rect('#3f7fc0', x + w * .5, y + 14, 34, 20); rect('#5a9ad8', x + w * .5, y + 14, 34, 3); } }
  else if (q.m === 'crack') { for (let c = 0; c < (k > .5 ? 3 : 1); c++) { let a = x + 14 + r(c + 60) * (w - 28), b = y + 6; ctx.fillStyle = '#17130f'; while (b < y + (h - 8) * Math.min(1, k + .2)) { const s = r(b + c) < .5 ? -3 : 3; ctx.fillRect(a, b, 2, 6); ctx.fillRect(Math.min(a, a + s), b + 5, Math.abs(s) + 2, 2); a += s; b += 6; } } rect('#6b665a', x + 6 + r(3) * (w - 30), y + h - 5, 14, 5); rect('#8b8473', x + 20 + r(4) * (w - 50), y + h - 3, 9, 3); }
  else if (q.m === 'soot') { ctx.fillStyle = `rgba(14,12,10,${.5 * k})`; ctx.fillRect(x + 3, y + 3, w - 6, h * .55); ctx.fillStyle = `rgba(14,12,10,${.3 * k})`; ctx.fillRect(x + 3, y + h * .55, w - 6, h * .25); for (let i = 0; i < n; i++) rect('#0d0c0a', x + 8 + r(i) * (w - 26), y + 10 + r(i + 9) * (h * .6), 10, 8); }
  else { const top = y + h - 8 - 22 * k; ctx.fillStyle = 'rgba(86,72,48,.55)'; ctx.fillRect(x + 2, top, w - 4, y + h - top); rect('#4a3d28', x + 2, top, w - 4, 2); for (let i = 0; i < 4; i++) rect('rgba(70,110,130,.5)', x + 6 + r(i) * (w - 30), y + h + 2 + r(i + 5) * 6, 16, 3); }
}
function stormGround() {
  const r = storm.run; if (!r && !storm.damage.length) return;
  const f = stormAt(), s = calm.matches ? 0 : now, still = calm.matches;
  if (r?.kind === 'flood') { // up over the south road, the cemetery and the park pond, and away again
    const C = city, low = (C.S + 12) * T, high = 30 * T, k = still ? .6 : f < .45 ? f / .45 : f < .6 ? 1 : 1 - (f - .6) / .4, top = low - (low - high) * clamp(k, 0, 1), x0 = Math.max(view ? view[0] : -1e4, (C.x0 - 20) * T), x1 = Math.min(view ? view[2] : 1e4, (C.x5 + 20) * T);
    if (top < low && x1 > x0) { ctx.fillStyle = 'rgba(52,104,128,.58)'; ctx.fillRect(x0, top + 4, x1 - x0, low + 40 * T - top); ctx.fillStyle = 'rgba(120,178,196,.6)'; for (let x = Math.floor(x0 / 16) * 16; x < x1; x += 16) ctx.fillRect(x, top + Math.round(Math.sin(x * .05 + s * 2) * 2), 16, 4);
      ctx.fillStyle = 'rgba(190,225,235,.28)'; for (let i = 0; i < 40; i++) { const a = x0 + stormDice(i, 3) * (x1 - x0), b = top + 12 + stormDice(i, 9) * (low - top - 12); if (b < low) ctx.fillRect(a + Math.sin(s + i) * 4, b, 14, 1); } }
  }
  if (r?.cracks.length) { ctx.fillStyle = `rgba(15,12,10,${f > .8 ? (1 - f) * 5 : 1})`; for (const c of r.cracks) { let a = c.x, b = c.y; for (let i = 0; i < 26 * Math.min(1, f * 6 + .2); i++) { const d = stormDice(c.k, i) < .5 ? -4 : 4; ctx.fillRect(a, b, 9, 2); ctx.fillRect(a + 8, Math.min(b, b + d), 2, Math.abs(d) + 2); a += 8; b += d; } } }
  const live = new Map((r?.hits || []).map(q => [q.x + '|' + q.y, q]));
  let crew = 0;
  for (const q of storm.damage) {
    if (!stormSeen(q.x - 70, q.y - 90, q.w + 140, q.h + 130)) continue;
    const hit = live.get(q.x + '|' + q.y), k = hit ? clamp((f - hit.at) * 8, 0, 1) : 1; if (k > 0) stormMark(q, k);
    if (!hit && crew < 6) for (const b of stormCrew) { // builders at work on it
      crew++; b.x = q.x + q.w / 2 + (b.phase ? 15 : -15) + Math.round(stormDice(q.x, q.y) * 20 - 10); b.y = q.y + q.h + 7; b.hold = !still && Math.sin(now * 6 + b.phase + q.x) > 0 ? 'clap' : ''; drawBot(b);
    }
  }
  for (const q of r?.burn || []) { // flames that the fire engine puts out
    const out = clamp((f - .55) / .4, 0, 1), big = 1 - out, ex = q.x - 46, ey = q.y + q.h + 4;
    if (!stormSeen(q.x - 90, q.y - 120, q.w + 180, q.h + 170)) continue;
    for (let i = 0; i < 16; i++) { const a = q.x + 6 + stormDice(q.x, i) * (q.w - 18), ph = still ? .5 : (s * (1.2 + stormDice(i, 2)) + stormDice(i, 5)) % 1, hgt = (14 + stormDice(i, 7) * 22) * big * (.6 + ph * .4), b = q.y + 6 + stormDice(q.y, i) * q.h * .45; if (hgt < 2) continue; rect('#d6382f', a, b - hgt, 8, hgt); rect('#f08a2c', a + 1, b - hgt * .75, 6, hgt * .75); rect('#f7cb74', a + 2, b - hgt * .45, 4, hgt * .45); }
    for (let i = 0; i < 9; i++) { const ph = still ? i / 9 : (s * .25 + i / 9) % 1; ctx.fillStyle = `rgba(40,38,36,${.5 * (1 - ph) * (.35 + big * .65)})`; ctx.beginPath(); ctx.arc(q.x + q.w / 2 + Math.sin(i * 2.4 + ph * 3) * 18 + ph * 26, q.y - ph * 100, 9 + ph * 18, 0, 7); ctx.fill(); }
    if (f > .14) { img(stormEngine(), ex, ey - 30); const on = still || (now * 5 | 0) % 2; rect(on ? '#ff6a5a' : '#6f9bff', ex + 50, ey - 31, 5, 3); rect(on ? '#6f9bff' : '#ff6a5a', ex + 57, ey - 31, 5, 3);
      if (f > .2 && out < 1) for (let i = 0; i < 14; i++) { const u = ((still ? 0 : s * 1.5) + i / 14) % 1, tx = q.x + q.w * .5, ty = q.y + q.h * .25, a = ex + 30 + (tx - ex - 30) * u, b = ey - 22 + (ty - ey + 22) * u - Math.sin(u * Math.PI) * 46; rect(i % 2 ? '#bfe3ee' : '#7fc1dd', a, b, 3, 3); } }
  }
}
function stormDraw() { /* everything is on the ground or over the whole picture */ }
/** Rain, wind, lightning and the dark sky, over the whole window. */
function stormOver() {
  const r = storm.run; if (!r) return; const W = innerWidth, H = innerHeight, f = stormAt(), edge = clamp(Math.min(f, 1 - f) * 12, 0, 1), still = calm.matches, s = still ? 0 : now;
  if (r.kind === 'storm' || r.kind === 'flood') {
    ctx.fillStyle = `rgba(12,18,34,${(r.kind === 'storm' ? .34 : .22) * edge})`; ctx.fillRect(0, 0, W, H);
    const n = Math.round(STORM.drops * (r.kind === 'storm' ? 1 : .5) * edge), slant = r.kind === 'storm' ? .35 : .1; ctx.fillStyle = 'rgba(190,214,232,.55)';
    for (let i = 0; i < n; i++) { const sp = 700 + stormDice(i, 1) * 500, y = (stormDice(i, 2) * H + s * sp) % (H + 40) - 20, x = ((stormDice(i, 3) * (W + 300) - s * sp * slant) % (W + 300) + W + 300) % (W + 300) - 150; ctx.fillRect(x, y, 2, 12); ctx.fillRect(x - 2, y + 12, 2, 8); }
    if (r.kind === 'storm' && !still) { ctx.fillStyle = 'rgba(220,230,240,.16)'; for (let i = 0; i < 6; i++) { const x = ((stormDice(i, 8) * W - s * 900) % (W + 400) + W + 400) % (W + 400) - 200; ctx.fillRect(x, 60 + stormDice(i, 9) * (H - 120), 90 + stormDice(i, 4) * 120, 2); } }
    for (const t of r.flash) { const a = now - t; if (a >= 0 && a < .35) { ctx.fillStyle = `rgba(235,240,255,${.5 * (1 - a / .35)})`; ctx.fillRect(0, 0, W, H); } }
  } else if (r.kind === 'quake') { ctx.fillStyle = `rgba(120,104,80,${.16 * edge})`; ctx.fillRect(0, 0, W, H); }
  else { ctx.fillStyle = `rgba(60,24,10,${.18 * edge})`; ctx.fillRect(0, 0, W, H); if (!still) { ctx.fillStyle = 'rgba(255,170,80,.7)'; for (let i = 0; i < 30; i++) { const u = (s * (.12 + stormDice(i, 1) * .1) + stormDice(i, 2)) % 1; ctx.fillRect(stormDice(i, 3) * W + Math.sin(s + i) * 20, H * (1 - u), 2, 2); } } }
}

// ---------- The menu ----------
function openStorm() { if (!data) return; if (storm.src !== S) stormLoad(); if (!$('disbox').open) $('disbox').showModal(); drawStorm(); }
function drawStorm() {
  const body = $('disbody'), top = body.scrollTop, r = storm.run, list = el('ul'), t = Date.now(), out = [el('p', 'hint', 'Start a disaster and watch the town deal with it. It is a game only: nothing on your Mac is touched.')];
  if (r) out.push(el('p', 'now', `${STORM.kinds[r.kind][0]}: about ${Math.max(1, Math.ceil(STORM.secs * (1 - stormAt())))} seconds left.`), btn('Stop now', () => { stormStop(); drawStorm(); }, 'link'));
  for (const k in STORM.kinds) { const li = el('li'), d = el('div'), b = btn('Start', () => { const no = stormStart(k); if (no) toast(no); else $('disbox').close(); }, 'go'); b.disabled = !!r; d.append(el('b', '', STORM.kinds[k][0]), el('small', '', STORM.kinds[k][1])); li.append(d, b); list.append(li); }
  const n = storm.damage.length, last = n ? Math.max(1, Math.ceil((Math.max(...storm.damage.map(q => q.u)) - t) / 6e4)) : 0;
  out.push(list, el('h4', '', n ? `${n} ${n === 1 ? 'building is' : 'buildings are'} damaged` : 'Nothing is damaged'), el('p', 'hint', n ? `Builders are repairing ${n === 1 ? 'it' : 'them'}. The last one is done in about ${last} ${last === 1 ? 'minute' : 'minutes'}, also while the app is closed.` : 'After a disaster, builders repair each building in 5 to 15 minutes.'),
    bookSwitch('stormkill', 'Disasters can kill', 'Off: everybody gets home safely. On: one to three townspeople die in each disaster and get a grave', storm.kill, v => { storm.kill = v; stormSave(); }));
  body.replaceChildren(...out); body.scrollTop = top;
}
$('disbtn').onclick = () => { $('disbtn').blur(); openStorm(); };
$('disx').onclick = () => $('disbox').close(); $('disbox').addEventListener('pointerdown', e => { if (e.target === $('disbox')) $('disbox').close(); }); $('disbox').addEventListener('close', () => document.activeElement?.blur?.());
