'use strict';
// The city around the office: its roads, buildings and traffic, and the roofs that close when you step outside.
// The ground is drawn once in squares and kept only while it is near the window, so a big city costs little memory.
const ROOFED = { office: 'office', meeting: 'office', hr: 'office', games: 'office', cafe: 'cafe', gym: 'gym', police: 'police' };
const LANE = T, ROADW = 4 * T, MAIN = 12 * T; // a lane is one tile from the middle; the main street's middle is at y 12
let city = null;

// ---------- Plan ----------
/** Walks along straight pieces with rounded corners. Points are { x, y, r }; gives a point with its heading every "gap" pixels. */
function cityTrace(pts, closed, gap) {
  const n = pts.length, line = [], P = i => pts[(i + n) % n];
  for (let i = 0; i < n; i++) {
    const v = P(i); if (!closed && (i === 0 || i === n - 1)) { line.push([v.x, v.y]); continue; }
    const a = P(i - 1), b = P(i + 1), la = Math.hypot(v.x - a.x, v.y - a.y), lb = Math.hypot(b.x - v.x, b.y - v.y), ax = (v.x - a.x) / la, ay = (v.y - a.y) / la, bx = (b.x - v.x) / lb, by = (b.y - v.y) / lb;
    const turn = Math.atan2(ax * by - ay * bx, ax * bx + ay * by); if (Math.abs(turn) < .01) { line.push([v.x, v.y]); continue; }
    const k = Math.tan(Math.abs(turn) / 2), t = Math.min(v.r * k, la * .49, lb * .49), r = t / k, side = Math.sign(turn), cx = v.x - ax * t - ay * r * side, cy = v.y - ay * t + ax * r * side, from = Math.atan2(v.y - ay * t - cy, v.x - ax * t - cx), m = Math.max(4, Math.ceil(Math.abs(turn) * r / 5));
    for (let j = 0; j <= m; j++) line.push([cx + Math.cos(from + turn * j / m) * r, cy + Math.sin(from + turn * j / m) * r]);
  }
  if (closed) line.push(line[0]);
  const out = []; let left = 0;
  for (let i = 1; i < line.length; i++) { const [x, y] = line[i - 1], dx = line[i][0] - x, dy = line[i][1] - y, l = Math.hypot(dx, dy); if (l < 1e-6) continue; const h = Math.atan2(dy, dx); let s = left; for (; s < l; s += gap) out.push({ x: x + dx * s / l, y: y + dy * s / l, h }); left = s - l; }
  return out;
}
/** The lane on the right of a closed way round. */
function cityLane(pts) {
  const n = pts.length, out = [];
  for (let i = 0; i < n; i++) {
    const a = pts[(i + n - 1) % n], v = pts[i], b = pts[(i + 1) % n], la = Math.hypot(v.x - a.x, v.y - a.y), lb = Math.hypot(b.x - v.x, b.y - v.y), ax = (v.x - a.x) / la, ay = (v.y - a.y) / la, bx = (b.x - v.x) / lb, by = (b.y - v.y) / lb, cross = ax * by - ay * bx, k = Math.tan(Math.atan2(cross, ax * bx + ay * by) / 2);
    out.push({ x: v.x - ay * LANE - ax * LANE * k, y: v.y + ax * LANE - ay * LANE * k, r: v.r ? v.r - Math.sign(cross) * LANE : cross > 0 ? 25 : 52 });
  }
  return out;
}
function cityPlan() {
  townPlan(); if (city && city.world === world) return city;
  const old = city, near = townHouses, px_ = ([x, y, r]) => ({ x: x * T, y: y * T, r: (r || 0) * T });
  const wx = near[2].x - 6, ex = near[3].x + 16, x0 = wx - 44, x5 = ex + 44, s1 = 23, s2 = 67, S = 48, N = Math.min(-22, ...townBlocks.map(b => b[1])) - 7, B = 11;
  const node = { a: [x0, N, B], b: [wx, N], c: [ex, N], d: [x5, N, B], e: [x0, 26], f: [wx, 12], g: [s1, 12], h: [s2, 12], i: [ex, 12], j: [x5, -4], k: [x0, S, B], l: [wx, S], m: [s1, S], n: [s2, S], o: [ex, S], p: [x5, S, B] };
  const mid = (wx + ex) / 2, bend = { bc: [[wx + 26, N, 9], [mid - 22, N - 9, 9], [mid + 14, N - 9, 9], [mid + 42, N, 9]], ef: [[x0 + 14, 26, 9], [wx - 14, 12, 9]], ij: [[ex + 14, 12, 9], [x5 - 14, -4, 9]], mn: [[s1 + 9, S, 6], [s1 + 17, S + 6, 6], [s2 - 17, S + 6, 6], [s2 - 9, S, 6]], ab: [[x0 + 16, N, 7], [x0 + 24, N + 5, 7], [wx - 14, N + 5, 7], [wx - 7, N, 7]] };
  const way = names => { const out = [], n = names.length; for (let i = 0; i < n; i++) { const a = names[i], b = names[(i + 1) % n]; out.push(px_(node[a])); const f = bend[a + b], r = bend[b + a]; for (const q of f || (r ? [...r].reverse() : [])) out.push(px_(q)); } return out; };
  const far = 420, roads = [
    { main: true, pts: [[-far, 26], [x0, 26], ...bend.ef, [wx, 12], [ex, 12], ...bend.ij, [x5, -4], [far + 60, -4]].map(px_) },
    { closed: true, pts: way('abcdjponmlke'.split('')) },
    ...[[[wx, N - 160], [wx, S]], [[ex, N], [ex, S + 160]], [[s1, 12], [s1, S]], [[s2, 12], [s2, S]]].map(l => ({ pts: l.map(px_) })),
  ];
  const cells = new Set(), cell = (x, y) => (x + 2000) * 4000 + y + 2000;
  for (const r of roads) { r.line = cityTrace(r.pts, r.closed, 8); for (let q = 0; q < r.line.length; q += 2) { const i = Math.floor(r.line[q].x / T), j = Math.floor(r.line[q].y / T); for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) if (x * x + y * y < 19) cells.add(cell(i + x, j + y)); } }
  city = { world, roads, x0, x5, N, S, wx, ex, s1, s2, lots: [], lamps: [], onRoad: (x, y) => cells.has(cell(Math.floor(x / T), Math.floor(y / T))),
    // arms of each junction: north, east, south, west
    joints: [[wx, N, 'nesw'], [ex, N, 'esw'], [x0, 26, 'nesw'], [wx, 12, 'nesw'], [s1, 12, 'esw'], [s2, 12, 'esw'], [ex, 12, 'nesw'], [x5, -4, 'nesw'], [wx, S, 'new'], [s1, S, 'new'], [s2, S, 'new'], [ex, S, 'nesw']] };
  city.loops = ['bcif', 'fiol', 'fgml', 'ghnm', 'hion', 'hgmn', 'akpd', 'abfe', 'ijpo'].map(w => cityTrace(cityLane(way((w === 'akpd' ? 'aeklmnopjdcb' : w).split(''))), true, 4));
  city.beat = city.loops.push(cityTrace([[STREET_E - 4, 11], [34, 11], [34, 13], [STREET_E - 4, 13]].map(([x, y]) => ({ x: x * T, y: y * T, r: T })), true, 4)) - 1; // the police car's own way: up and down the main street
  // Neighbours: houses, flats and shops along the roads, wherever there is room
  const free = (x, y, w, h) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (cells.has(cell(i, j))) return false; return townBlocks.every(([l, t, a, b]) => x > l + a || x + w < l || y > t + b || y + h < t); };
  for (let y = N - 22; y < S + 24; y += 2) for (let x = x0 - 24; x < x5 + 20; x += 3) {
    const k = townDice(x, y + 7); if (k % 5 > 2) continue; const n = (k >>> 5) % CITYART.length, [w, h] = CITYART[n].size; if (!free(x, y, w, h)) continue;
    let close = false; for (let i = x; i < x + w && !close; i += 2) for (let d = 1; d < 5 && !close; d++) close = cells.has(cell(i, y + h + d)) || cells.has(cell(i, y - d)); for (let j = y; j < y + h && !close; j += 2) for (let d = 1; d < 5 && !close; d++) close = cells.has(cell(x - d, j)) || cells.has(cell(x + w + d, j));
    if (close) { city.lots.push({ x: x * T, y: y * T, n }); townBlocks.push([x, y, w, h]); }
  }
  for (const r of roads.slice(1)) for (let i = 14, side = 1; i < r.line.length - 6; i += 22, side = -side) { const q = r.line[i], x = q.x - Math.sin(q.h) * 46 * side, y = q.y + Math.cos(q.h) * 46 * side; if (y > 6 * T && y < 19 * T || y < (N - 24) * T || y > (S + 26) * T || city.joints.some(([a, b]) => Math.abs(a * T - x) < 60 && Math.abs(b * T - y) < 60) || (x > 36 * T && x < 54 * T && y > 38 * T && y < 50 * T)) continue; city.lamps.push([x, y]); }
  cityTiles.clear(); townDecor.clear();
  // Traffic: everybody keeps going from where they were if the office only grew
  const cars = place('street').cars;
  if (!old || !cars.length) { cars.length = 0; [5, 3, 3, 3, 3, 3, 4, 2, 2].forEach((n, r) => { for (let i = 0; i < n; i++) cars.push(cityPut({ k: (r * 5 + i * 3) % CARKINDS.length, r, d: (i + .37 * r % 1) * city.loops[r].length * 4 / n, v: 60, max: 62 + (r * 7 + i * 5) % 22 })); }); }
  else for (const c of cars) { const l = city.loops[c.r]; let best = 0, m = 1e18; for (let i = 0; i < l.length; i++) { const q = (l[i].x - c.x) ** 2 + (l[i].y - c.gy) ** 2; if (q < m) { m = q; best = i; } } c.d = best * 4; cityPut(c); }
  return city;
}

// ---------- Traffic ----------
const cityAt = (c, more = 0) => { const l = city.loops[c.r], n = l.length * 4, d = (((c.d + more) % n) + n) % n, i = d / 4 | 0; return l[i]; };
/** Puts a car where its way says. y is the row its wheels stand on, in tiles, as for everything else in the street. */
function cityPut(c) { const l = city.loops[c.r], n = l.length * 4; c.d = ((c.d % n) + n) % n; const i = c.d / 4 | 0, a = l[i], b = l[(i + 1) % l.length], t = c.d / 4 - i; c.x = a.x + (b.x - a.x) * t; c.gy = a.y + (b.y - a.y) * t; c.h = b.h; c.y = (c.gy + 9.6) / T; return c; }
/** A taxi or van sets out where nobody can see it, at least "lead" pixels before x on the main street. */
function cityEnter(k, west, x, lead = 850) {
  cityPlan(); const c = { k, r: west ? 0 : 1, d: 0, v: 66, max: 76 }, l = city.loops[c.r], y = MAIN + (west ? -LANE : LANE), cars = place('street').cars;
  let at = 0, m = 1e9; for (let i = 0; i < l.length; i++) if (Math.abs(l[i].y - y) < 2 && Math.abs(l[i].x - x) < m) { m = Math.abs(l[i].x - x); at = i * 4; }
  for (let back = lead; back < 2600; back += 40) { c.d = at - back; cityPut(c); if ((back > 2500 || !citySees(c.x, c.gy)) && !cars.some(o => Math.hypot(o.x - c.x, o.gy - c.gy) < 90)) { cars.push(c); c.gone = 0; return c; } }
  return null;
}
const cityLeft = (c, dt) => (c.gone += c.v * dt) > 700 && (!citySees(c.x, c.gy) || c.gone > 5000); // far enough away to be taken off the road
function citySees(x, y) { if (!here || !joined(here.id)) return false; const [a, b] = shift(here.id, 'street'), w = viewW() / 2 / cam.z + 50, h = viewH() / 2 / cam.z + 50; return Math.abs(x - cam.x - a) < w && Math.abs(y - cam.y - b) < h; }
const levelCar = c => Math.abs(Math.sin(c.h)) < .1;
// A junction takes the cars whose ways do not cross: those behind each other, those going straight on in opposite directions, and those turning right.
const inJoint = (j, p) => Math.abs(p.x - j[0] * T) < 33 && Math.abs(p.y - j[1] * T) < 33;
function cityGiveWay(c, cars) { // the car that has to clear the junction first, if any
  for (const j of city.joints) {
    const x = j[0] * T - c.x, y = j[1] * T - c.gy; j[3] ||= []; const at = j[3].findIndex(m => m.c === c); if (Math.abs(x) > 125 || Math.abs(y) > 125) { if (at >= 0) j[3].splice(at, 1); continue; }
    const ahead = [48, 57, 66].some(k => inJoint(j, cityAt(c, k))); if (at >= 0) { if (!ahead && ![-30, -20, -10, 0, 10, 20, 30, 40].some(k => inJoint(j, cityAt(c, k)))) j[3].splice(at, 1); continue; } if (!ahead || inJoint(j, cityAt(c, 10))) continue;
    let k = 66; while (k < 190 && inJoint(j, cityAt(c, k))) k += 8; const a = c.h, b = cityAt(c, k + 14).h, turn = Math.sin(b - a), me = { c, a, way: turn > .5 ? 'right' : turn < -.5 ? 'left' : 'on' };
    j[3] = j[3].filter(m => cars.includes(m.c)); const other = j[3].find(m => !(Math.cos(m.a - a) > .7 || (m.way === 'on' && me.way === 'on' && Math.cos(m.a - a) < -.7) || (m.way === 'right' && me.way === 'right')));
    if (other && c.wait < 20) return other.c; j[3].push(me);
  }
  return null;
}
/** People and other cars come first: a car brakes for whatever stands on its way within a car's length. */
let cityTurn = 0;
function drive(h, every, people) {
  cityPlan(); const cars = h.cars, busy = people.some(p => p.x > 42.5 * T && p.x < 47.5 * T && p.y > 9.8 * T && p.y < 14.4 * T);
  cityTurn++;
  cars.forEach((c, i) => {
    let dt = every; // far from the window and from everybody on foot, a car is moved every fourth time only
    if (typeof c.k === 'number' && !(c.gy > 5 * T && c.gy < 21 * T) && !citySees(c.x, c.gy)) { c.owed = (c.owed || 0) + dt; if ((cityTurn + i) % 4) return; dt = c.owed; } else dt += c.owed || 0; c.owed = 0;
    let stop = c.hold, by = null; c.rest = !!c.hold;
    if (!stop) {
      const f = [cityAt(c, 38), cityAt(c, 50), cityAt(c, 60)];
      if (c.gy > 9 * T && c.gy < 19 * T) {
        const e = Math.cos(c.h) > 0 ? 43 * T - 36 - c.x : c.x - 47 * T - 36; if (busy && levelCar(c) && e > -4 && e < 26) stop = c.rest = true;
        const q = cityAt(c, 32); if (people.some(p => [q, f[0], f[1]].some(g => Math.abs(p.x - g.x) < 14 && Math.abs(p.y - 4 - g.y) < 14))) stop = c.rest = true;
      }
      if (!stop) for (let j = 0; j < cars.length; j++) { const o = cars[j]; if (j === i || Math.abs(o.x - c.x) > 95 || Math.abs(o.gy - c.gy) > 95 || !f.some(p => (p.x - o.x) ** 2 + (p.y - o.gy) ** 2 < 500)) continue; if (o.by === c && i < j) continue; if (c.wait > (o.rest ? 30 : 6) && !o.hold) continue; by = o; if (o.rest) c.rest = true; break; }
    }
    if (!stop && !by && (by = cityGiveWay(c, cars))) c.rest = true;
    c.by = by; c.wait = by && c.v < 3 ? (c.wait || 0) + dt : by ? c.wait || 0 : Math.max(0, (c.wait || 0) - dt * 3);
    const turn = Math.abs(Math.sin((cityAt(c, 34).h - c.h) / 2)) > .12 || Math.abs(Math.sin((cityAt(c, 6).h - c.h) / 2)) > .03, want = stop || by ? 0 : turn ? 40 : c.max;
    c.v = c.hold ? 0 : c.v < want ? Math.min(want, c.v + 55 * dt) : Math.max(want, c.v - 210 * dt); c.d += c.v * dt; cityPut(c);
  });
}

// ---------- Cars ----------
// A car is built from flat slices, one for every pixel of height, so it looks right from every side as it turns.
const mixHex = (c, k) => '#' + [1, 3, 5].map(i => clamp(Math.round(parseInt(c.slice(i, i + 2), 16) * k), 0, 255).toString(16).padStart(2, '0')).join('');
const CARKINDS = [['sedan', '#a93a31'], ['suv', '#2f3338'], ['hatch', '#9d998d'], ['sedan', '#5f6970'], ['pickup', '#35587f'], ['hatch', '#c08a2e'], ['suv', '#a5a196'], ['sedan', '#23415f'], ['truck', '#8d897e'], ['hatch', '#4c6b4e'], ['suv', '#6d2f38']];
const CARSHAPE = { // length, width, body top, cabin from-to along the car (rear is negative), roof height
  sedan: [56, 23, 8, -17, 12, 14], hatch: [48, 22, 8, -20, 10, 15], suv: [54, 24, 9, -23, 11, 18], pickup: [60, 24, 9, -4, 14, 17], truck: [66, 26, 9, 16, 30, 19], cab: [56, 23, 8, -17, 12, 14], police: [56, 23, 8, -17, 12, 14], van: [64, 26, 9, 12, 29, 19],
};
const carArts = new Map();
function carArt(k, h) {
  const step = ((Math.round(h / Math.PI * 24) % 48) + 48) % 48, key = k + '|' + step; let c = carArts.get(key); if (c) return c;
  const [kind, paint] = k === 'cab' ? ['cab', '#e9b72c'] : k === 'van' ? ['van', '#b9b09e'] : k === 'police' ? ['police', '#dfe2e4'] : CARKINDS[k], [L, W, top, c0, c1, roof] = CARSHAPE[kind], a = step * Math.PI / 24, S = 84;
  c = outlined(sheet(S, S, (_, g) => {
    const at = z => g.setTransform(Math.cos(a), Math.sin(a) * .8, -Math.sin(a), Math.cos(a) * .8, S / 2, S / 2 + 8 - z);
    const box = (c, x, y, w, d, r = 0) => { g.fillStyle = c; g.beginPath(); r ? g.roundRect(x, y, w, d, r) : g.rect(x, y, w, d); g.fill(); }, l = L / 2, w = W / 2, both = (c, x, y, a, b) => { box(c, x, -y - b, a, b); box(c, x, y, a, b); };
    for (let z = 0; z < 4; z++) { at(z); box('#17181a', -l + 3, -w + 2, L - 6, W - 4, 4); for (const x of [-l + 8, l - 17]) both(z === 2 ? '#3a3c3f' : '#0e0f10', x, w - 4, 10, 5); }
    for (let z = 3; z <= top; z++) {
      at(z); box(mixHex(paint, z === 3 ? .45 : z < top ? .62 + z * .035 : 1), -l, -w, L, W, kind === 'truck' || kind === 'van' ? 3 : 6); if (z < 6) for (const x of [-l + 7, l - 18]) both('#131416', x, w - 1.5, 12, 2);
      if (z === top - 3 || z === top - 2) { both('#fff0c0', l - 3, w - 8, 3.2, 6); both('#c5322b', -l - .2, w - 8, 3, 6); box('#16181a', l - 2, -4, 2.4, 8); } if (z === top - 4) { box('#26282b', l - 3, -w + 3, 3.4, W - 6); box('#d9d5c6', -l - .3, -4, 2, 8); }
      if (z > 4 && z < top) for (const x of [c0 + 1, (c0 + c1) / 2, c1 + 1]) both(mixHex(paint, .45), x, w - .8, 1, 1);
      if (kind === 'police' && z > 4 && z < 8) both('#2c3e6b', -l + 11, w - 1.3, L - 24, 1.3);
      if (kind === 'cab' && z > 4 && z < 7) for (let x = -20; x < 22; x += 6) both('#1b1a17', x + (z % 2) * 3, w - 1, 3, 1.2);
    }
    at(top); box(mixHex(paint, 1.1), -l + 2, -w + 2, L - 4, W - 4, 5); box(mixHex(paint, .86), c1 + 3, -.5, l - c1 - 6, 1); if (kind === 'pickup') { box('#1c1d1f', -l + 3, -w + 3, l + c0 - 5, W - 6, 2); box('#2c2d30', -l + 5, -w + 5, l + c0 - 9, W - 10); }
    for (let z = top + 1; z < roof; z++) { const s = (z - top) * .55; at(z); box(z === top + 1 ? mixHex(paint, .6) : '#17242d', c0 + s * (kind === 'hatch' || kind === 'suv' ? .4 : 1.1), -w + 2 + s * .4, c1 - c0 - s * 2.2, W - 4 - s * .8, 3); if (z > top + 1) { both('#31485a', (c0 + c1) / 2 + 3, w - 3 - s * .4, 5, 1.2); both(mixHex(paint, .8), (c0 + c1) / 2 - 1, w - 3 - s * .4, 1.6, 1.4); } }
    const s = (roof - top) * .55, rx = c0 + s * (kind === 'hatch' || kind === 'suv' ? .5 : 1.2), rw = c1 - s * 1.2 - rx; at(roof); box(paint, rx, -w + 3, rw, W - 6, 4); box(mixHex(paint, 1.16), rx + 2, -w + 4.5, rw - 4, W - 13, 3);
    if (kind === 'suv') { at(roof + 1); both('#1b1c1e', rx + 2, w - 5.5, rw - 4, 1.2); }
    if (kind === 'truck' || kind === 'van') for (let z = top; z < 24; z++) { at(z); box(z === 23 ? kind === 'van' ? '#cfc6b4' : '#aaa69a' : kind === 'van' && z < 14 ? '#e3a3bf' : mixHex(kind === 'van' ? '#c4bba8' : '#a29d90', .8), -l, -w, kind === 'van' ? L - 18 : L - 20, W, 1.5); }
    if (kind === 'police') { at(top); box('#2c3e6b', c1 + 4, -w + 3, 9, W - 6, 2); for (let z = 15; z < 19; z++) { at(z); box('#39507f', -4, -8, 5, 16, 1); if (z === 18) { box('#d6382f', -4, -8, 5, 7, 1); box('#3f7df0', -4, 1, 5, 7, 1); } } }
    if (kind === 'cab') for (let z = 15; z < 19; z++) { at(z); box(z === 18 ? '#fff6d2' : '#e8cf86', -5, -6, 6, 12, 1); }
    g.setTransform(1, 0, 0, 1, 0, 0); const d = g.getImageData(0, 0, S, S); for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] > 120 ? 255 : 0; g.putImageData(d, 0, 0);
  }));
  if (carArts.size > 160) carArts.delete(carArts.keys().next().value); carArts.set(key, c); return c;
}
function carDraw(at, c) {
  if (c.x < view[0] - 50 || c.x > view[2] + 50 || c.gy < view[1] - 50 || c.gy > view[3] + 50) return;
  at(c.gy + 10 + 12 * Math.abs(Math.sin(c.h)), () => {
    const x = Math.round(c.x), y = Math.round(c.gy); if (c.k === 'van' && levelCar(c) && Math.cos(c.h) > 0) return img(vanSprite(), x - 33, y - 32);
    ctx.save(); ctx.translate(x + 2, y + 5); ctx.scale(1, .8); ctx.rotate(c.h); ctx.fillStyle = 'rgba(0,0,0,.34)'; ctx.beginPath(); ctx.roundRect(-31, -13, 62, 27, 9); ctx.fill(); ctx.restore(); img(carArt(c.k, c.h), x - 42, y - 50);
    if (c.siren) { const on = calm.matches || (now * 5 | 0) % 2, a = Math.sin(c.h) * 6; ctx.fillStyle = on ? 'rgba(255,70,55,.3)' : 'rgba(70,120,255,.3)'; ctx.beginPath(); ctx.arc(x + (on ? a : -a), y - 13, 15, 0, 7); ctx.fill(); rect(on ? '#ff6a5a' : '#6f9bff', x - 2 + Math.round(on ? a : -a), y - 15, 4, 3); }
    if (c.v < 25) { const f = Math.cos(c.h), g = Math.sin(c.h) * .8; ctx.fillStyle = '#ff5a4a'; for (const s of [-8, 7]) if (g > -.5) ctx.fillRect(Math.round(x - f * 27 - g * s), Math.round(y - g * 27 + f * s * .8 - 6), 2, 2); } // brake lights
  });
}

// ---------- Buildings ----------
// Flats and shops, seen like the houses: a roof, then the front with its windows
const cityFlat = (w, h, wall, roof, trim, cols, rows, awning) => ({ size: [w / T, h / T], win: { x: 10, y: 52, dx: (w - 20) / cols, dy: (h - 52 - 34) / rows, cols, rows }, art: lazy(w, h, p => {
  const dx = (w - 20) / cols, dy = (h - 86) / rows, r = dice(w + h); p('rgba(0,0,0,.3)', 6, h - 5, w - 6, 5); p(LINE, 0, 0, w, h - 3); p(roof, 1, 1, w - 2, 42); p(mixHex(roof, 1.2), 1, 1, w - 2, 3); p(mixHex(roof, .75), 4, 5, w - 8, 2); p(mixHex(roof, .75), 4, 5, 2, 35); for (let i = 0; i < 60; i++) p(mixHex(roof, .9), 6 + r() * (w - 14) | 0, 8 + r() * 30 | 0, 2, 1);
  for (let i = 0, x = 14; i < 3 && x < w - 26; i++, x += 22 + r() * 16 | 0) { p('rgba(0,0,0,.3)', x + 3, 24, 16, 6); p(LINE, x, 12, 17, 15); p('#7f8583', x + 1, 13, 15, 13); p('#9aa09d', x + 1, 13, 15, 3); p('#4a4f4e', x + 4, 18, 9, 6); }
  p(trim, 1, 42, w - 2, 4); p(wall, 1, 46, w - 2, h - 50); p(mixHex(wall, .8), 1, 46, w - 2, 3); p(mixHex(wall, .88), w - 6, 46, 5, h - 50);
  for (let j = 0; j < rows; j++) { for (let i = 0; i < cols; i++) { const x = 10 + i * dx + (dx - 12) / 2 | 0, y = 52 + j * dy | 0, v = Math.min(13, dy - 5) | 0; p(mixHex(wall, .6), x - 1, y - 1, 14, v + 3); p('#24323b', x, y, 12, v); p('#3b5260', x, y, 12, 2); p('#3b5260', x + 2, y + 4, 2, v - 6); p(mixHex(wall, 1.2), x - 1, y + v + 1, 14, 2); } p(mixHex(wall, .84), 1, 52 + (j + 1) * dy - 3 | 0, w - 2, 1); }
  p(LINE, 6, h - 30, w - 12, 26); p('#2a3b45', 7, h - 29, w - 14, 24); p('#46606f', 7, h - 29, w - 14, 2); for (let x = 7 + (w - 14) / 4; x < w - 12; x += (w - 14) / 4) p(LINE, x | 0, h - 29, 2, 24); p('#5b4631', (w >> 1) - 8, h - 27, 16, 23); p('#7d6246', (w >> 1) - 6, h - 25, 12, 12);
  if (awning) for (let x = 5; x < w - 6; x += 8) { p((x >> 3) % 2 ? awning : '#e6dcc6', x, h - 34, 8, 9); p('rgba(0,0,0,.25)', x, h - 26, 8, 2); }
}) });
const CITYART = [
  cityFlat(144, 176, '#8a5a48', '#4d4a45', '#b9a58a', 6, 5, '#a8483c'), cityFlat(128, 208, '#6f7b80', '#3c4348', '#a9b0ae', 5, 7), cityFlat(176, 144, '#a08c66', '#574c3a', '#cdbd97', 7, 3, '#4f7a4a'), cityFlat(112, 176, '#5d6b58', '#3b4238', '#a3aa92', 4, 5, '#c08a2e'),
  ...[0, 1, 2].map(k => ({ size: [10, 8], art: () => townHouse[k](), house: true })),
];

// ---------- Ground, kept in squares ----------
const cityTiles = new Map(), CHUNK = 512;
const cityPaving = lazy(64, 64, p => { const r = dice(41); for (let y = 0; y < 64; y += 8) for (let x = 0; x < 64; x += 16) { p(r() > .5 ? '#3f3f3a' : '#43433d', x, y, 16, 8); p('#35352f', x + (y / 8 % 2 ? 8 : 0), y, 1, 8); p('#35352f', x, y, 16, 1); } });
const cityTar = lazy(128, 128, p => { const r = dice(43); p('#26272a', 0, 0, 128, 128); for (let i = 0; i < 260; i++) p(i % 3 ? '#2c2d31' : '#212225', r() * 127 | 0, r() * 127 | 0, 2, 1); for (let i = 0; i < 3; i++) { let x = r() * 100 | 0, y = r() * 110 | 0; for (let k = 0; k < 12; k++) p('#1d1e20', x += r() * 4 | 0, y += r() * 3 - 1 | 0, 3, 1); } });
function cityRoads(g) {
  const pave = g.createPattern(cityPaving(), 'repeat'), tar = g.createPattern(cityTar(), 'repeat'), C = city, W = ROADW;
  const all = f => { for (const r of C.roads) { if (!r.path) { r.path = new Path2D(); r.line.forEach((q, i) => i ? r.path.lineTo(q.x, q.y) : r.path.moveTo(q.x, q.y)); if (r.closed) r.path.closePath(); } f(r); } }, line = (w, c) => all(r => { g.lineWidth = w; g.strokeStyle = c; g.stroke(r.path); }), box = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  g.lineJoin = 'round'; const a = (C.wx + 2) * T, b = (C.ex - 2) * T; // the main street has broad pavements between its two avenues
  line(W + 58, '#55534a'); box('#55534a', a, 7 * T, b - a, 11 * T); line(W + 54, pave); box(pave, a, 7 * T + 2, b - a, 11 * T - 4); line(W + 6, '#6a675c'); line(W, tar);
  const corner = (x, y, sx, sy) => { for (const [k, c] of [[27, '#6a675c'], [24, tar]]) { g.fillStyle = c; g.beginPath(); g.moveTo(x, y); g.lineTo(x + k * sx, y); g.quadraticCurveTo(x + 4 * sx, y + 4 * sy, x, y + k * sy); g.closePath(); g.fill(); } };
  all(r => { g.lineWidth = 2; g.strokeStyle = '#b9a76a'; g.setLineDash([14, 14]); g.stroke(r.path); g.setLineDash([]); });
  for (const [i, j, arms] of C.joints) {
    const x = i * T, y = j * T, h = W / 2, has = k => arms.includes(k); box(tar, x - h, y - h, W, W);
    for (const [k, l, sx, sy] of [['n', 'e', 1, -1], ['s', 'e', 1, 1], ['s', 'w', -1, 1], ['n', 'w', -1, -1]]) if (has(k) && has(l)) corner(x + h * sx, y + h * sy, sx, sy);
    for (const k of arms) { // a zebra and a stop line on every arm
      const v = k === 'n' || k === 's', s = k === 'n' || k === 'w' ? -1 : 1, z = h + 14; if (v) box(tar, x - h, s > 0 ? y + h : y - h - 44, W, 44); else box(tar, s > 0 ? x + h : x - h - 44, y - h, 44, W);
      for (let q = -h + 4; q < h - 3; q += 9) v ? box('#bdb8a9', x + q, y + s * (z + 8) - 8, 5, 16) : box('#bdb8a9', x + s * (z + 8) - 8, y + q, 16, 5);
      const w = h - 5; if (v) box('#bdb8a9', s > 0 ? x - w - 2 : x + 2, y + s * (z + 23) - 2, w, 3); else box('#bdb8a9', x + s * (z + 23) - 2, s > 0 ? y - w - 2 : y + 2, 3, w); }
  }
  for (const r of C.roads) for (let i = 20; i < r.line.length; i += 47) { const q = r.line[i], x = q.x - Math.sin(q.h) * 9 | 0, y = q.y + Math.cos(q.h) * 9 | 0; box('#1a1b1d', x - 4, y - 3, 8, 7); box('#3a3c40', x - 3, y - 2, 6, 5); } // manholes
}
function cityTile(cx, cy, size) {
  const key = size + '|' + cx + '|' + cy; let c = cityTiles.get(key); if (c) { cityTiles.delete(key); cityTiles.set(key, c); return c; }
  c = sheet(CHUNK, CHUNK, (_, g) => {
    const k = CHUNK / size, x0 = cx * size, y0 = cy * size, x1 = x0 + size, y1 = y0 + size, seen = (x, y, w, h) => x < x1 && x + w > x0 && y < y1 && y + h > y0; g.imageSmoothingEnabled = k < 1; g.setTransform(k, 0, 0, k, -x0 * k, -y0 * k);
    const box = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); }; box(g.createPattern(townGrass(), 'repeat'), x0, y0, size, size); cityRoads(g);
    for (const id of ['meeting', 'hr', 'games', 'office', 'cafe', 'gym', 'police']) { const p = place(id), [a, b] = townOff[id], x = (a + p.bx) * T, y = (b + p.by) * T, w = p.BW * T, h = p.BH * T, south = y > MAIN; box('rgba(0,0,0,.2)', x - 10, y - 8, w + 24, h + (south ? 22 : 8)); box('#4a483f', x - 6, south ? y : y - 6, w + 12, h + 6); box('#5c5a51', x - 6, south ? y : y - 6, w + 12, 1); } // a stone edge and a shadow, so buildings stand on the ground
    const L = []; for (let j = Math.floor(y0 / 64) - 1; j * 64 < y1 + 90; j++) for (let i = Math.floor(x0 / 64) - 2; i * 64 < x1 + 60; i++) { const d = townPlant(i, j); if (d) L.push([d.y + d.c.height, () => { if (d.tree) box('rgba(0,0,0,.22)', d.x + 10, d.y + 66, 34, 5); g.drawImage(d.c, d.x, d.y); }]); }
    for (const h of townHouses) if (seen(h.x * T, h.y * T, 160, 128)) L.push([h.y * T + 128, () => g.drawImage(townHouse[h.k](), h.x * T, h.y * T)]);
    for (const b of city.lots) { const a = CITYART[b.n], [w, h] = a.size; if (seen(b.x, b.y, w * T, h * T)) L.push([b.y + h * T, () => g.drawImage(a.art(), b.x, b.y)]); }
    const lamp = F.lamp(); for (const [x, y] of city.lamps) if (seen(x - 20, y - 80, 40, 90)) L.push([y, () => g.drawImage(lamp, x - lamp.width / 2 | 0, y - lamp.height | 0)]);
    L.sort((a, b) => a[0] - b[0]).forEach(e => e[1]());
  });
  cityTiles.set(key, c); return c;
}
/** Grass, roads, gardens and neighbours. x0..y1 is what the window shows, measured from the street. */
function townGround(x0, y0, x1, y1) {
  cityPlan(); const size = cam.z * dprNow < 1.6 ? CHUNK * 2 : CHUNK; let n = 0; ctx.imageSmoothingEnabled = size > CHUNK;
  for (let cy = Math.floor(y0 / size); cy * size < y1; cy++) for (let cx = Math.floor(x0 / size); cx * size < x1; cx++) { ctx.drawImage(cityTile(cx, cy, size), cx * size, cy * size, size + .3, size + .3); n++; }
  ctx.imageSmoothingEnabled = false; while (cityTiles.size > n + 3) { const k = cityTiles.keys().next().value; cityTiles.get(k).width = 0; cityTiles.delete(k); } // let go of what is far away
  townHouses.forEach((h, n) => {
    const x = h.x * T, y = h.y * T; if (x > x1 || x + 160 < x0 || y > y1 || y + 128 < y0) return;
    if ((life.home.get(n) || 0) > now) for (const w of HOUSEGLOW) { rect('#ffc468', x + w + 3, y + 93, 5, 14); rect('#ffc468', x + w + 10, y + 93, 5, 14); } // somebody just came home
    if (h.y < 0 && [...bots.values()].some(b => b.place === 'street' && b.y < 9 * T && Math.abs(b.x - x - 80) < 20)) { rect('#17130f', x + 71, y + 89, 18, 34); rect('#3a2c1c', x + 73, y + 91, 14, 32); rect('#7d6246', x + 71, y + 89, 4, 34); } // the door is open
  });
}
/** Lit windows after dark. */
function townLights(k) {
  const [x0, y0, x1, y1] = view, seen = (x, y, w, h) => x < x1 && x + w > x0 && y < y1 && y + h > y0, home = (x, y, n) => { for (const w of HOUSEGLOW) if ((n + w) % 3) { ctx.fillRect(x + w + 3, y + 93, 5, 14); ctx.fillRect(x + w + 10, y + 93, 5, 14); } };
  ctx.fillStyle = `rgba(255,196,104,${.75 * k})`; for (const h of townHouses) if (seen(h.x * T, h.y * T, 160, 128)) home(h.x * T, h.y * T, h.x);
  for (const b of cityPlan().lots) { const a = CITYART[b.n]; if (!seen(b.x, b.y, a.size[0] * T, a.size[1] * T)) continue; if (a.house) { home(b.x, b.y, b.x / T); continue; } const w = a.win; for (let j = 0; j < w.rows; j++) for (let i = 0; i < w.cols; i++) if (townDice(b.x + i, b.y + j) % 5 < 2) ctx.fillRect(b.x + 10 + i * w.dx + (w.dx - 12) / 2 | 0, b.y + 52 + j * w.dy | 0, 12, Math.min(13, w.dy - 5) | 0); ctx.fillRect(b.x + 8, b.y + a.size[1] * T - 24, a.size[0] * T - 16, 18); }
  for (const id in ROOFED) if (roofed(id)) { const p = place(id), [a, b] = townOff[id]; for (const [x, y, w, h] of roofWindows(p)) ctx.fillRect(a * T + x, b * T + y, w, h); }
}

// ---------- Roofs ----------
const roofs = { office: 0, cafe: 1, gym: 1, police: 1 }; // 1 is closed
/** A building opens when you are in it, or when you pick somebody who is. */
function roofStep(dt) { const mine = ROOFED[you.place], other = selected && ROOFED[bots.get(selected)?.place]; for (const id in roofs) { const want = id === mine || id === other || you.place === 'roof' && id === 'office' ? 0 : 1; roofs[id] = calm.matches || roofs[id] === want ? want : roofs[id] < want ? Math.min(1, roofs[id] + dt * 2.6) : Math.max(0, roofs[id] - dt * 2.6); } }
const roofed = id => roofs[ROOFED[id]] > .5, roofMoves = () => Object.values(roofs).some(v => v > 0 && v < 1);
const ROOFART = { office: ['#4a4e4a', '#6d5a45', 'Agent Office'], meeting: ['#454b50', '#5f5648', ''], hr: ['#514a45', '#66543f', ''], games: ['#474357', '#574a63', 'Games'], cafe: ['#6b4335', '#8a6a4c', 'Coffee'], gym: ['#3f5150', '#5a6a66', 'Gym'], police: ['#34425f', '#59637a', 'Police'] };
const roofFront = p => { const y = (p.by + p.BH) * T; return [y - 34, 34]; };
function roofWindows(p) { const [y] = roofFront(p), x = p.bx * T, w = p.BW * T, d = p.doors.find(d => d.to === 'street' && d.y > 3), out = []; for (let i = x + 12; i < x + w - 26; i += 30) if (!d || i + 20 < d.x * T - 8 || i > (d.x + d.w) * T + 8) out.push([i, y + 9, 18, 15]); return out; }
const roofTile = lazy(64, 64, p => { const r = dice(12); for (let i = 0; i < 90; i++) p(i % 2 ? 'rgba(255,255,255,.045)' : 'rgba(0,0,0,.09)', r() * 63 | 0, r() * 63 | 0, 2, 1); p('rgba(0,0,0,.13)', 0, 0, 64, 1); p('rgba(0,0,0,.13)', 0, 0, 1, 64); });
function paintRoof() {
  const p = here, a = roofs[ROOFED[p.id]], [c, wall, name] = ROOFART[p.id], x = p.bx * T, y = p.by * T, w = p.BW * T, [fy, fh] = roofFront(p), h = fy - y, r = dice(p.BW * 31 + p.BH);
  ctx.save(); ctx.globalAlpha = a; ctx.translate(0, -Math.round((1 - a) * 26)); // it lifts as it opens
  rect(LINE, x - 3, y - 7, w + 6, h + fh + 7); rect(c, x - 2, y - 6, w + 4, h + 6); ctx.fillStyle = ctx.createPattern(roofTile(), 'repeat'); ctx.fillRect(x, y, w, h);
  rect(mixHex(c, 1.45), x - 2, y - 6, w + 4, 2); rect(mixHex(c, 1.25), x - 2, y - 4, w + 4, 4); rect(mixHex(c, 1.25), x - 2, y - 4, 5, h + 4); rect(mixHex(c, 1.25), x + w - 3, y - 4, 5, h + 4); rect(mixHex(c, 1.3), x - 2, fy - 6, w + 4, 6); rect('rgba(0,0,0,.35)', x + 3, y, w - 6, 4); rect('rgba(0,0,0,.35)', x + 3, y, 4, h - 6);
  for (let j = y + 22; j < fy - 44; j += 62) for (let i = x + 20; i < x + w - 60; i += 74) { // what stands on a roof
    const k = r() * 6 | 0, u = i + (r() * 12 | 0), v = j + (r() * 10 | 0); if (k === 5) continue; rect('rgba(0,0,0,.28)', u + 4, v + 6, 40, 27);
    if (k < 2) { rect(LINE, u, v, 40, 28); rect('#8d9390', u + 1, v + 1, 38, 26); rect('#a9afab', u + 1, v + 1, 38, 4); for (const q of [5, 22]) { rect('#3b403f', u + q, v + 9, 13, 13); rect('#5e6463', u + q + 5, v + 9, 3, 13); rect('#5e6463', u + q, v + 14, 13, 3); } }
    else if (k < 4) { rect(LINE, u, v, 44, 30); for (let q = 0; q < 3; q++) { rect('#1f3a5c', u + 1 + q * 14, v + 1, 14, 28); rect('#2f5583', u + 1 + q * 14, v + 1, 14, 2); rect('#16283f', u + 7 + q * 14, v + 1, 1, 28); rect('#16283f', u + 1 + q * 14, v + 14, 14, 1); rect('#a9b4bd', u + 14 + q * 14, v + 1, 1, 28); } }
    else { rect(LINE, u, v, 42, 26); rect('#c9c4b2', u + 1, v + 1, 40, 24); rect('#7fa3b3', u + 4, v + 4, 34, 18); rect('#a9c6d1', u + 6, v + 5, 5, 16); rect('#c9c4b2', u + 20, v + 4, 2, 18); }
  }
  rect(wall, x - 2, fy, w + 4, fh - 1); rect(mixHex(wall, .7), x - 2, fy, w + 4, 4); rect(mixHex(wall, .8), x - 2, fy + fh - 5, w + 4, 4);
  for (const [i, j, a, b] of roofWindows(p)) { rect(LINE, i - 1, j - 1, a + 2, b + 2); rect('#2a3b45', i, j, a, b); rect('#4d6a7a', i, j, a, 2); rect('#4d6a7a', i + 3, j + 4, 2, b - 7); rect(mixHex(wall, 1.3), i - 2, j + b + 1, a + 4, 2); }
  const d = p.doors.find(d => d.to === 'street'), f = p.id === 'office' ? 15 : 13;
  if (d) { const dx = d.x * T, low = d.y > 3; if (low) { rect(LINE, dx - 3, fy + 5, 38, fh - 5); rect('#1a2411', dx - 1, fy + 7, 34, fh - 7); rect('#33462a', dx + 1, fy + 9, 14, fh - 9); rect('#33462a', dx + 17, fy + 9, 14, fh - 9); rect(LIME, dx - 3, fy + 3, 38, 2); } else { rect('rgba(0,0,0,.3)', dx - 10, y + 13, 52, 5); for (let i = 0; i < 7; i++) { rect(i % 2 ? '#e6dcc6' : mixHex(wall, 1.2), dx - 12 + i * 8, y - 8, 8, 20); } rect(LINE, dx - 12, y + 12, 56, 1); } }
  if (name) { ctx.font = `700 ${f}px ${HEAD}`; ctx.textBaseline = 'middle'; ctx.textAlign = 'center'; const tw = ctx.measureText(name).width + 18, cx = d ? (d.x + 1) * T : x + w / 2, cy = d && d.y < 4 ? y + 28 : fy - 14; ctx.fillStyle = LINE; ctx.fillRect(cx - tw / 2, cy - 11, tw, 22); ctx.fillStyle = '#1a2411'; ctx.fillRect(cx - tw / 2 + 1, cy - 10, tw - 2, 20); ctx.fillStyle = LIME; ctx.fillText(name, cx, cy + 1); }
  ctx.restore();
}
/** Nobody is looking: give the memory back. Everything is drawn again when it is needed. */
function cityRest() { for (const c of cityTiles.values()) c.width = 0; cityTiles.clear(); carArts.clear(); canvas.width = canvas.height = 1; }
