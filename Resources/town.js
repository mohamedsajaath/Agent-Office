'use strict';
// One continuous map. Every place keeps its own tiles; this file says where each one stands in the town, and draws the ground between them.
// Offsets are in tiles, counted from the street, which never moves. The office grows upwards and sideways from its front door.
const STREET_DOOR = 44, WINGS = ['meeting', 'games'], TOWN = ['office', 'meeting', 'hr', 'games', 'street', 'cafe', 'park', 'gym', 'police', 'cemetery'];
const joined = id => id !== 'roof'; // the roof is upstairs, so it has a view of its own
let townOff = {}, townFor = null, townDecor = new Map(), townHouses = [], townBlocks = [];
function townPlan() {
  if (townFor === world && world) return townOff;
  const side = world.doors.find(d => d.to === 'meeting').y, ox = STREET_DOOR - world.door, oy = 7 - (world.by + world.BH), wing = id => oy + side - place(id).doors.find(d => d.to === 'office').y;
  townFor = world; townDecor = new Map();
  townOff = { street: [0, 0], office: [ox, oy], meeting: [ox + 1 - (1 + place('meeting').BW), wing('meeting')], games: [ox + world.BW, wing('games')], park: [26, 17], cafe: [-6, 17], gym: [70, 17], police: [95, 17], cemetery: [37, 39] };
  { const [mx, my] = townOff.meeting, m = place('meeting'), h = place('hr'); townOff.hr = [mx - h.BW, my + m.doors.find(d => d.to === 'hr').y - h.doors.find(d => d.to === 'meeting').y]; } // behind the meeting room
  const rect = id => { const p = place(id), [x, y] = townOff[id]; return [x + p.bx, y + p.by, p.BW, p.BH]; };
  townBlocks = TOWN.filter(id => id !== 'street').map(rect); townHouses = [];
  const add = (x, y, k) => { townHouses.push({ x, y, k: Math.abs(k) % 3 }); townBlocks.push([x, y, 10, 8]); };
  const left = rect('hr')[0], right = rect('games')[0] + rect('games')[2];
  for (let i = 0; i < 2; i++) { add(left - 13 - i * 13, -1, i); add(Math.max(right + 3, STREET_E + 6) + i * 13, -1, i + 1); } // the first four are where the agents live
  for (let i = 0; i < 2; i++) add(-18 - i * 13, 19, i + 2);
  return townOff;
}
/** How far to move something so that it is measured from another place, in map pixels. */
const shift = (from, to) => { const o = townPlan(), a = o[from], b = o[to]; return [(a[0] - b[0]) * T, (a[1] - b[1]) * T]; };
const inside = (p, i, j) => i >= p.bx && j >= p.by && i < p.bx + p.BW && j < p.by + p.BH;
/** The place under a point measured from "from", with the point in its own pixels. */
function placeAt(from, x, y) {
  if (inside(place(from), Math.floor(x / T), Math.floor(y / T))) return { p: place(from), x, y };
  if (!joined(from)) return null;
  for (const id of TOWN) if (id !== from) { const [a, b] = shift(from, id), p = place(id); if (inside(p, Math.floor((x + a) / T), Math.floor((y + b) / T))) return { p, x: x + a, y: y + b }; }
  return null;
}
function townBounds() { const c = cityPlan(); return [(c.x0 - 16) * T, (c.N - 14) * T, (c.x5 + 16) * T, (c.S + 16) * T]; }

// ---------- Ground ----------
const GRASS = ['#28361f', '#2f4025', '#33472a', '#24311b'];
const townGrass = lazy(512, 512, p => { const roll = dice(19); p(GRASS[0], 0, 0, 512, 512); for (let i = 0; i < 5200; i++) p(GRASS[1 + i % 3], roll() * 510 | 0, roll() * 510 | 0, 1 + i % 3, 2); for (let i = 0; i < 150; i++) { const x = roll() * 500 | 0, y = roll() * 500 | 0; p('#3d5530', x, y, 1, 3); p('#3d5530', x + 2, y + 1, 1, 2); p('#3d5530', x + 4, y, 1, 3); } });
const ROOFS = [['#7a4335', '#8d5140', '#69382c', '#b9a58a'], ['#3f5560', '#4b6472', '#354852', '#a9a294'], ['#6a5a3c', '#7b6a48', '#594b31', '#c2b08d']];
const townHouse = ROOFS.map(([a, b, c, wall]) => lazy(160, 128, p => { // seen from the front and above: a long roof over one floor
  p('rgba(0,0,0,.28)', 8, 122, 152, 6); p(LINE, 6, 78, 148, 46); p(wall, 7, 79, 146, 44); p('rgba(0,0,0,.22)', 7, 79, 146, 7); p('rgba(0,0,0,.2)', 7, 118, 146, 5);
  p(LINE, 0, 6, 160, 76); p(a, 1, 7, 158, 74); for (let y = 7; y < 81; y += 6) { p(c, 1, y + 5, 158, 1); for (let x = 1 + (y % 12 ? 0 : 6); x < 158; x += 12) p(c, x, y, 1, 5); } p(b, 1, 7, 158, 3); p(b, 1, 42, 158, 2); p(c, 1, 76, 158, 5);
  p(LINE, 116, 0, 16, 22); p('#8b6a58', 117, 1, 14, 20); p('#a58270', 117, 1, 14, 3);
  for (const x of [18, 44, 98, 124]) { p(LINE, x, 90, 18, 20); p('#e9e1cd', x + 1, 91, 16, 18); p('#2b3a44', x + 3, 93, 12, 14); p('#e9e1cd', x + 8, 93, 2, 14); } p(LINE, 70, 88, 20, 36); p('#5b4631', 71, 89, 18, 34); p('#7d6246', 73, 92, 14, 12); p('#e8a93a', 85, 107, 2, 2);
}));
const HOUSEGLOW = [18, 44, 98, 124];
const FLOWERS = [['#e0699f', '#f3e2b8'], ['#e8a93a', '#f3e2b8'], ['#9b78dc', '#e0699f']].map(([a, b]) => lazy(26, 16, p => { for (const [x, y] of [[3, 4], [10, 1], [17, 5], [6, 10], [14, 11], [21, 10]]) { p('#446b2b', x + 1, y + 2, 1, 4); p((x + y) % 2 ? a : b, x, y, 3, 3); p('#e8a93a', x + 1, y + 1, 1, 1); } }));
const townRock = lazy(18, 12, p => { p(LINE, 2, 0, 13, 12); p(LINE, 0, 3, 18, 8); p('#6b665a', 3, 1, 11, 10); p('#6b665a', 1, 4, 16, 6); p('#8b8473', 4, 1, 7, 2); });
const townDice = (x, y) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return (h ^ h >>> 16) >>> 0; };
// What grows in one square of 4 x 4 tiles: always the same, and never under a building or on the road
function townPlant(cx, cy) {
  const key = cx + ',' + cy; if (townDecor.has(key)) return townDecor.get(key);
  const h = townDice(cx, cy), wood = (Math.sin(cx * .31 + 1) + Math.sin(cy * .43 + cx * .12)) > .35, k = h % 100, kind = k < (wood ? 62 : 24) ? 'tree' : k < (wood ? 74 : 38) ? 'bush' : k < 52 ? 'flowers' : k < 56 ? 'rock' : '';
  let out = null;
  if (kind) {
    const c = kind === 'tree' ? F.tree() : kind === 'bush' ? F.bush() : kind === 'rock' ? townRock() : FLOWERS[h % 3](), x = cx * 64 + (h >>> 8) % 40, y = cy * 64 + (h >>> 16) % 48 + 16, a = x - c.width / 2, b = y - c.height, m = 5;
    const clear = (l, t, w, v) => a > l + w + m || a + c.width < l - m || b > t + v + m || y < t - m;
    if (clear((city.wx - 4) * T, 7 * T, (city.ex - city.wx + 8) * T, 11 * T) && ![[a, y], [x, y], [a + c.width, y], [a, b], [a + c.width, b], [x, b]].some(q => city.onRoad(...q)) && townBlocks.every(([l, t, w, v]) => clear(l * T, t * T, w * T, v * T))) out = { c, x: a | 0, y: b, tree: kind === 'tree' };
  }
  if (townDecor.size > 9000) townDecor.clear(); townDecor.set(key, out); return out;
}
