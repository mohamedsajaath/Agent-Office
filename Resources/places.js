'use strict';
// The places you can walk to. Each one is built the first time somebody goes there.
const PLACES = { office: 'Office', meeting: 'Meeting room', games: 'Game room', street: 'Street', cafe: 'Café', gym: 'Gym', park: 'Park', roof: 'Rooftop', hr: 'HR', police: 'Police station', cemetery: 'Cemetery' };
const PARENT = { meeting: 'office', games: 'office', street: 'office', cafe: 'street', gym: 'street', park: 'street', roof: 'office', hr: 'meeting', police: 'street', cemetery: 'park' };
const STREET_E = 118; // the last pavement tile in the east; the police station stands at that end
// where agents on a break may go
function breaks() { return ['cafe', 'games', 'gym', 'park'].concat(typeof S !== 'undefined' && S.owned?.includes('roof') ? 'roof' : []); }
const built = {};
const place = id => id === 'office' ? world : built[id] ||= BUILD[id]();
// The next place on the way from one place to another
function hop(from, to) { for (let p = to; p; p = PARENT[p]) if (PARENT[p] === from) return p; return PARENT[from]; }

// ---------- Furniture ----------
Object.assign(F, {
  stool: lazy(16, 15, p => { p(LINE, 1, 0, 14, 8); p('#8a6c4c', 2, 1, 12, 5); p('#a5835e', 2, 1, 12, 1); p(LINE, 3, 8, 3, 7); p(LINE, 10, 8, 3, 7); p('#4c493f', 4, 7, 1, 7); p('#4c493f', 11, 7, 1, 7); }),
  round: lazy(32, 26, p => { p(LINE, 3, 0, 26, 14); p(LINE, 1, 2, 30, 10); p('#b48d63', 4, 1, 24, 12); p('#b48d63', 2, 3, 28, 8); p('#cba679', 5, 1, 22, 2); p('#7d6246', 4, 11, 24, 2); p(LINE, 13, 14, 6, 10); p('#4c493f', 14, 14, 4, 9); p(LINE, 9, 23, 14, 3); p(INK, 8, 4, 5, 4); p('#5d3a20', 9, 5, 3, 2); p('#6f9a3a', 20, 4, 4, 4); }),
  bar: lazy(130, 42, p => {
    p(LINE, 0, 10, 130, 32); p('#b48d63', 1, 11, 128, 11); p('#cba679', 1, 11, 128, 2); p('#5b4631', 1, 22, 128, 18); p('#4a3827', 1, 38, 128, 2);
    for (let x = 6; x < 128; x += 8) p('#4f3c2a', x, 24, 1, 13); p('#6f9a3a', 1, 22, 128, 1);
    p(LINE, 8, 0, 26, 17); p('#8b8f90', 9, 1, 24, 14); p('#b6babb', 9, 1, 24, 2); p('#24241f', 11, 6, 20, 7); p(LIME, 12, 4, 2, 1); p(RED, 15, 4, 2, 1); p(INK, 14, 10, 3, 3); p(INK, 24, 10, 3, 3);
    p(LINE, 76, 1, 46, 17); p('#d9d2c2', 77, 2, 44, 15); p('#33342e', 79, 4, 40, 11); [['#d9a441', 81], ['#a5602c', 88], ['#e0699f', 95], ['#d9a441', 102], ['#8a5a34', 109]].forEach(([c, x]) => { p(c, x, 9, 5, 4); p('#f3e2b8', x + 1, 8, 3, 1); });
    p(LINE, 48, 6, 14, 12); p('#4d4e46', 49, 7, 12, 8); p(LIME, 51, 9, 8, 3);
  }),
  bigtable: lazy(132, 40, p => {
    p(LINE, 0, 0, 132, 40); p('#7d6246', 1, 1, 130, 28); p('#96785a', 1, 1, 130, 2); p('#6d553c', 1, 14, 130, 1); p('#5b4631', 1, 29, 130, 10);
    [14, 48, 84].forEach(x => { p('#24241f', x, 6, 16, 9); p('#4d4e46', x + 1, 7, 14, 7); p(INK, x + 22, 7, 6, 8); }); p('#d9a441', 116, 8, 5, 5); [30, 66, 100].forEach(x => { p(INK, x, 19, 7, 7); p('#8f8b7d', x + 1, 21, 4, 1); });
  }),
  mchair: lazy(20, 26, p => { p(LINE, 2, 0, 16, 19); p('#3f4a38', 3, 1, 14, 17); p('#566549', 3, 1, 14, 2); p(LIME, 3, 4, 1, 10); p('#334030', 9, 4, 2, 12); p(LINE, 8, 18, 4, 5); p(LINE, 3, 22, 14, 3); p('#4d4e46', 4, 22, 12, 1); }),
  boss: lazy(26, 34, p => { p(LINE, 2, 0, 22, 27); p(LINE, 0, 12, 26, 11); p('#5b3d28', 3, 1, 20, 25); p('#7a563b', 3, 1, 20, 3); p('#8d6848', 6, 5, 6, 8); p('#8d6848', 14, 5, 6, 8); p('#46301f', 1, 13, 4, 9); p('#46301f', 21, 13, 4, 9); p('#e8a93a', 12, 2, 2, 2); p(LINE, 11, 26, 4, 5); p(LINE, 4, 30, 18, 4); p('#8b8f90', 5, 31, 16, 1); }),
  board: lazy(184, 62, p => { // the long table
    const oval = (c, o, y0, h) => { for (let y = 0; y < h; y++) { const q = Math.min(y, h - 1 - y), n = q < 9 ? Math.round((9 - q) * (9 - q) / 7) : 0; p(c, o + n, y0 + y, 184 - 2 * (o + n), 1); } };
    oval(LINE, 0, 0, 60); oval('#4a3423', 1, 8, 51); oval(LINE, 1, 1, 48); oval('#8a6444', 2, 1, 46); oval('#9d7552', 3, 2, 42); for (let x = 14; x < 170; x += 23) p('#8f6a49', x, 6 + x % 5, 17, 1); for (let x = 20; x < 166; x += 31) p('#8f6a49', x, 34 + x % 4, 21, 1); p('#b58d66', 14, 2, 156, 1);
    p('#6f9a3a', 44, 21, 96, 6); p('#24241f', 45, 22, 94, 4); // a strip of plants and the speaker phone
    for (let x = 48; x < 80; x += 6) { p('#2f4a20', x, 17, 5, 7); p('#5d8f38', x + 1, 17, 3, 3); } for (let x = 106; x < 136; x += 6) { p('#2f4a20', x, 17, 5, 7); p('#5d8f38', x + 1, 17, 3, 3); } p(LINE, 85, 17, 16, 13); p('#4d4e46', 86, 18, 14, 11); p('#33342e', 89, 20, 8, 5); p(LIME, 92, 26, 2, 1);
    [22, 54, 86, 118, 150].forEach((x, i) => { p(LINE, x, 5, 14, 9); p('#8b8f90', x + 1, 6, 12, 7); p('#b6babb', x + 1, 6, 12, 1); p(INK, x + 17, 6, 5, 5); p('#5d3a20', x + 18, 7, 3, 2); p(LINE, x, 32, 14, 10); p('#24241f', x + 1, 33, 12, 6); p(i % 2 ? '#6f9a3a' : '#4f8fe0', x + 2, 34, 8, 1); p('#8b8f90', x + 1, 39, 12, 2); if (i % 2) { p(INK, x + 17, 33, 7, 8); p('#8f8b7d', x + 18, 35, 5, 1); p('#8f8b7d', x + 18, 37, 4, 1); } });
    p(INK, 168, 19, 7, 9); p('#8f8b7d', 169, 21, 5, 1); p('#e8a93a', 8, 22, 4, 4);
  }),
  arcade: lazy(28, 50, p => { p(LINE, 0, 0, 28, 50); p('#4b3a78', 1, 1, 26, 48); p('#6a55a4', 1, 1, 26, 2); p('#d9a441', 3, 4, 22, 5); p('#24241f', 3, 11, 22, 17); p('#33342e', 2, 30, 24, 7); p(RED, 6, 32, 3, 3); p(LIME, 14, 32, 2, 2); p(AMBER, 18, 32, 2, 2); p('#3b2d60', 3, 39, 22, 9); p('#d9a441', 12, 42, 4, 3); }),
  vending: lazy(28, 50, p => { p(LINE, 0, 0, 28, 50); p('#a33b32', 1, 1, 26, 48); p('#c85a4e', 1, 1, 26, 2); p('#1d201b', 3, 5, 16, 32); for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) p([LIME, AMBER, INK, '#4f8fe0'][(r + c) % 4], 5 + c * 5, 7 + r * 8, 3, 5); p('#24241f', 21, 10, 4, 7); p(LIME, 22, 11, 2, 1); p('#24241f', 4, 40, 18, 5); }),
  pingpong: lazy(82, 42, p => { p(LINE, 0, 4, 82, 30); p('#2f6a5c', 1, 5, 80, 24); p('#dfe3e6', 1, 5, 80, 1); p('#dfe3e6', 1, 28, 80, 1); p('#dfe3e6', 1, 5, 1, 24); p('#dfe3e6', 80, 5, 1, 24); p('#6fa396', 1, 16, 80, 1); p('#1f4b41', 1, 29, 80, 4); p(LINE, 39, 0, 4, 32); p('#dfe3e6', 40, 1, 2, 28); [5, 73].forEach(x => p(LINE, x, 34, 4, 8)); }),
  pool: lazy(82, 42, p => { p(LINE, 0, 0, 82, 36); p('#7d6246', 1, 1, 80, 34); p('#96785a', 1, 1, 80, 1); p('#3c6a34', 5, 5, 72, 21); p('#497d40', 5, 5, 72, 1); [[3, 3], [39, 3], [75, 3], [3, 24], [39, 24], [75, 24]].forEach(([x, y]) => p(LINE, x, y, 4, 4)); [[INK, 20, 15], ['#d65246', 52, 13], [AMBER, 56, 11], ['#4f8fe0', 56, 15], ['#e0699f', 60, 13]].forEach(([c, x, y]) => p(c, x, y, 3, 3)); p('#5b4631', 1, 29, 80, 6); [5, 73].forEach(x => p(LINE, x, 36, 5, 6)); }),
  beanbag: lazy(26, 18, p => { p(LINE, 3, 0, 20, 18); p(LINE, 0, 5, 26, 12); p('#9b78dc', 4, 1, 18, 15); p('#9b78dc', 1, 6, 24, 10); p('#bfa5ef', 6, 2, 12, 2); p('#6f50a8', 1, 13, 24, 3); }),
  treadmill: lazy(28, 46, p => { p(LINE, 2, 12, 24, 34); p('#4d4e46', 3, 13, 22, 32); p('#1d1e1a', 6, 15, 16, 28); p(LINE, 0, 0, 28, 13); p('#5c5d55', 1, 1, 26, 11); p('#171a13', 6, 3, 16, 6); p(LINE, 0, 12, 3, 16); p(LINE, 25, 12, 3, 16); }),
  weights: lazy(66, 34, p => { p(LINE, 0, 4, 66, 30); p('#4d4e46', 1, 5, 64, 3); p('#33342e', 1, 8, 64, 24); p('#4d4e46', 1, 19, 64, 3); for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) { const x = 4 + i * 10, y = 2 + r * 14, c = ['#d65246', '#4f8fe0', '#e8a93a'][(i + r) % 3]; p(LINE, x, y, 9, 7); p(c, x + 1, y + 1, 2, 5); p(c, x + 6, y + 1, 2, 5); p('#b6babb', x + 3, y + 3, 3, 1); } }),
  bag: lazy(20, 56, p => { p(LINE, 8, 0, 4, 14); p('#8b8f90', 9, 0, 2, 13); p(LINE, 2, 12, 16, 36); p('#a33b32', 3, 13, 14, 34); p('#c85a4e', 4, 14, 3, 32); p(INK, 3, 26, 14, 3); p('rgba(0,0,0,.3)', 3, 52, 14, 3); }),
  cooler: lazy(20, 42, p => { p(LINE, 2, 0, 16, 18); p('#7fb7c9', 3, 1, 14, 16); p('#b7dbe5', 5, 2, 3, 13); p(LINE, 0, 17, 20, 25); p('#d9d2c2', 1, 18, 18, 23); p('#4f8fe0', 5, 22, 3, 3); p('#d65246', 12, 22, 3, 3); p('#8f8b7d', 5, 28, 10, 4); }),
  bench: lazy(34, 24, p => { p(LINE, 0, 0, 34, 20); p('#8a6c4c', 1, 1, 32, 4); p('#7d6246', 1, 6, 32, 4); p('#a5835e', 1, 12, 32, 5); p('#6d553c', 1, 17, 32, 2); [3, 28].forEach(x => p(LINE, x, 19, 3, 5)); }),
  tree: lazy(52, 70, p => {
    p(LINE, 21, 44, 10, 26); p('#5b4a35', 22, 44, 8, 25); p('#74603f', 23, 44, 2, 25);
    [[12, 2, 28, 10], [5, 8, 42, 14], [2, 16, 48, 20], [7, 34, 38, 12]].forEach(([x, y, w, h]) => p(LINE, x - 1, y - 1, w + 2, h + 2)); [[12, 2, 28, 10], [5, 8, 42, 14], [2, 16, 48, 20], [7, 34, 38, 12]].forEach(([x, y, w, h]) => p('#2f4a20', x, y, w, h));
    [[14, 4, 14, 8], [7, 12, 14, 10], [26, 10, 16, 10], [5, 24, 12, 8], [22, 24, 18, 10]].forEach(([x, y, w, h]) => p('#446b2b', x, y, w, h)); [[16, 5, 7, 3], [9, 13, 6, 3], [29, 12, 7, 3], [25, 26, 7, 3]].forEach(([x, y, w, h]) => p('#5d8f38', x, y, w, h));
  }),
  bush: lazy(30, 20, p => { p(LINE, 3, 0, 24, 20); p(LINE, 0, 5, 30, 14); p('#2f4a20', 4, 1, 22, 17); p('#2f4a20', 1, 6, 28, 12); p('#446b2b', 5, 2, 9, 7); p('#446b2b', 16, 5, 10, 6); p('#e0699f', 8, 5, 2, 2); p('#f3e2b8', 19, 8, 2, 2); p('#e0699f', 13, 12, 2, 2); }),
  lamp: lazy(16, 66, p => { p(LINE, 6, 10, 4, 54); p('#4d4e46', 7, 10, 2, 53); p(LINE, 4, 61, 8, 5); p(LINE, 2, 0, 12, 12); p('#ffe9b8', 3, 1, 10, 9); p('#fff6df', 5, 2, 4, 5); }),
  telescope: lazy(26, 40, p => {
    p(LINE, 11, 14, 4, 24); [[7, 20], [5, 27], [3, 34]].forEach(([x, y]) => { p(LINE, x, y, 4, 7); p(LINE, 22 - x, y, 4, 7); p('#7d6246', x + 1, y, 2, 6); p('#7d6246', 23 - x, y, 2, 6); });
    [[1, 12], [5, 9], [9, 6], [13, 3], [17, 0]].forEach(([x, y]) => p(LINE, x, y, 9, 9)); [[2, 13], [6, 10], [10, 7], [14, 4], [18, 1]].forEach(([x, y]) => { p('#d9d2c2', x, y, 7, 7); p('#a59d8a', x, y + 5, 7, 2); }); p('#4f8fe0', 22, 2, 3, 4); p('#6f9a3a', 10, 13, 6, 3);
  }),
  firepit: lazy(36, 26, p => { p(LINE, 2, 6, 32, 20); p(LINE, 0, 9, 36, 14); p('#6b665a', 3, 7, 30, 17); p('#6b665a', 1, 10, 34, 12); p('#8b8473', 3, 7, 30, 2); p('#24211b', 6, 10, 24, 8); p('#7a3a1c', 9, 13, 18, 4); for (let x = 5; x < 32; x += 8) p('#57534a', x, 19, 1, 4); }),
  planter: lazy(50, 28, p => { p(LINE, 0, 13, 50, 15); p('#7d6246', 1, 14, 48, 12); p('#96785a', 1, 14, 48, 2); p('#5b4631', 1, 20, 48, 1); for (let i = 0; i < 6; i++) { const x = 2 + i * 8, h = (i * 5) % 6; p(LINE, x - 1, 3 + h, 9, 12 - h); p('#2f4a20', x, 4 + h, 7, 10 - h); p('#446b2b', x + 1, 5 + h, 4, 4); p(['#e0699f', '#f3e2b8', '#9b78dc'][i % 3], x + 3, 4 + h, 2, 2); } }),
  fountain: lazy(66, 50, p => { p(LINE, 2, 22, 62, 28); p(LINE, 0, 26, 66, 20); p('#8b8f8a', 3, 23, 60, 25); p('#a9ada7', 3, 23, 60, 3); p('#35606f', 6, 28, 54, 12); p('#4b8194', 6, 28, 54, 2); p(LINE, 27, 6, 12, 28); p('#8b8f8a', 28, 7, 10, 26); p(LINE, 20, 4, 26, 7); p('#a9ada7', 21, 5, 24, 5); }),
});
Object.assign(F, {
  board: lazy(30, 34, p => { p(LINE, 4, 14, 3, 20); p(LINE, 23, 14, 3, 20); p('#6b665a', 5, 14, 1, 19); p('#6b665a', 24, 14, 1, 19); p(LINE, 0, 0, 30, 20); p('#33472a', 1, 1, 28, 18); p('#4a6a38', 1, 1, 28, 2); for (const [x, c] of [[5, '#f0c39c'], [12, '#9a6540'], [19, '#dba577']]) { p(c, x + 1, 6, 4, 4); p('#f3f0e8', x, 10, 6, 5); } }),
  memorial: lazy(34, 34, p => { p('rgba(0,0,0,.25)', 2, 30, 32, 4); p(LINE, 0, 6, 34, 26); p('#77736a', 1, 7, 32, 24); p('#8f8b7f', 1, 7, 32, 2); p('#5f5b53', 1, 28, 32, 3); p(LINE, 11, 0, 12, 7); p('#77736a', 12, 1, 10, 6); p('#8f8b7f', 12, 1, 10, 1); for (let y = 11; y < 27; y += 3) { p('#3f3c35', 4, y, 11, 1); p('#3f3c35', 19, y, 11 - y % 4, 1); } }),
  pdesk: lazy(70, 36, p => { p(LINE, 0, 4, 70, 32); p('#5d6470', 1, 5, 68, 12); p('#778091', 1, 5, 68, 2); p('#2c3e6b', 1, 17, 68, 17); p('#1d2a4a', 1, 31, 68, 3); p('#4a63a0', 1, 17, 68, 1); p('#e8a93a', 30, 21, 10, 8); p('#f7cb74', 32, 23, 6, 4); p('#2c3e6b', 34, 24, 2, 2);
    p(LINE, 6, 0, 18, 13); p('#1a2411', 7, 1, 16, 10); p(LIME, 9, 3, 8, 1); p('#6f9a3a', 9, 5, 11, 1); p('#6f9a3a', 9, 7, 6, 1); p('#ece7da', 44, 8, 12, 7); p('#8f8b7d', 46, 10, 8, 1); p('#8f8b7d', 46, 12, 6, 1); p(LINE, 60, 6, 5, 8); p(RED, 61, 7, 3, 3); }),
  bars: lazy(64, 46, p => { for (let x = 1; x < 64; x += 5) { p('#5d6263', x, 3, 3, 41); p('#aeb4b5', x, 3, 1, 41); } p(LINE, 0, 0, 64, 4); p('#8b9192', 0, 1, 64, 2); p(LINE, 0, 42, 64, 4); p('#8b9192', 0, 43, 64, 2); p('#8b9192', 0, 21, 64, 2);
    p(LINE, 15, 0, 2, 46); p(LINE, 32, 0, 2, 46); p(LINE, 26, 18, 7, 10); p('#c9cdcd', 27, 19, 5, 8); p(LINE, 29, 22, 1, 3); }),
});
// Moves an item forward or back in the drawing order
const SORT = { bars: 3, sofa: -12, bench: -12, beanbag: -9, stool: -6, mchair: -7, boss: -7, treadmill: -26, mydesk: 2 };

// ---------- Building helpers ----------
function shell(id, BW, BH) {
  const w = BW + 2, h = BH + 2, solid = new Uint8Array(w * h).fill(1);
  const fill = v => (x, y, ww, hh) => { for (let j = y; j < y + hh; j++) for (let i = x; i < x + ww; i++) solid[j * w + i] = v; };
  const me = { id, w, h, solid, bx: 1, by: 1, BW, BH, rooms: {}, items: [], spots: [], halls: [], doors: [], signs: [], lights: [], npcs: [], windows: [], open: fill(0), block: fill(1) };
  me.put = (kind, x, y, ww = 1, hh = 1) => { me.items.push({ kind, x, y, w: ww, h: hh }); me.block(x, y, ww, hh); };
  me.spot = (x, y, dir, more) => me.spots.push({ x, y, dir, ...more });
  me.stool = (x, y, dir) => { me.put('stool', x, y); me.spot(x, y, dir, { sit: true }); };
  me.table = (x, y) => { me.put('round', x, y, 2); me.stool(x - 1, y, 'right'); me.stool(x + 2, y, 'left'); };
  return me;
}
function indoor(id, BW, BH, paint) {
  const me = shell(id, BW, BH), L = 22, R = (1 + BW) * T - 6, end = (1 + BH) * T - 6;
  me.open(2, 4, BW - 2, BH - 4);
  me.signs.push({ text: PLACES[id], x: L + 14, y: 38, align: 'left' });
  me.paint = () => me.baked = sheet(me.w * T, me.h * T, (p, g) => {
    const b = brushes(p, g, dice(77)); p('#141412', T, T, BW * T, BH * T);
    paint(b, p, g, { L, R, top: 70, end }); 
    p('#141412', L, T, R - L, 6); p('#57534a', L, T + 5, R - L, 4); p('#141412', T, T, 6, BH * T); p('#141412', R, T, 6, BH * T); p('#141412', T, end, BW * T, 6);
    p('#3a3730', L, end, R - L, 1); p('#3a3730', L, T + 9, 1, end - T - 9); p('#3a3730', R - 1, T + 9, 1, end - T - 9);
    doorways(me, p);
  });
  return me;
}
const frame_ = (p, x, y, w, h, c) => { p(LINE, x, y, w, h); p(c, x + 1, y + 1, w - 2, h - 2); };
// The glass inside each one is painted live by sky.js
function nightWindow(p, x, y, w, h) { frame_(p, x, y, w, h, '#8b8473'); p('#1b2433', x + 3, y + 3, w - 6, h - 6); for (let i = x + 5; i < x + w - 8; i += 7) { const t = 5 + (i * 7) % 11; p('#111722', i, y + h - 3 - t, 6, t); if (i % 2) p('#d9c58f', i + 2, y + h - t, 1, 1); } p('#8b8473', x + (w >> 1) - 1, y + 2, 2, h - 4); }

const BUILD = {
  cafe() {
    const me = indoor('cafe', 24, 15, (b, p, g, { L, R, top, end }) => {
      b.boards(L, top, R, end, ['#5a4330', '#604834', '#543e2c', '#654d38']); b.wall(L, 22, R - L); p('#4a3a2c', L, 26, R - L, 39); for (let y = 28; y < 64; y += 6) { p('#3d3024', L, y + 5, R - L, 1); for (let x = L + (y % 12 ? 0 : 8); x < R; x += 16) p('#3d3024', x, y, 1, 5); }
      for (const [x, w] of [[106, 34], [144, 30]]) { frame_(p, x, 28, w, 28, '#1d1e1a'); p('#8a6c4c', x, 28, w, 1); for (let i = 0; i < 4; i++) { p(i ? '#cfc8b8' : LIME, x + 4, 33 + i * 5, 12 + (i * 5) % 8, 1); p(AMBER, x + w - 8, 33 + i * 5, 4, 1); } }
      nightWindow(p, 234, 27, 58, 30); nightWindow(p, 302, 27, 58, 30); b.rug(13 * T, 6 * T - 4, 9 * T, 40); b.rug(3 * T, 10 * T, 6 * T, 44); b.rug(13 * T, 10 * T, 9 * T, 44);
    });
    addDoor(me, 'street', 'top', 11);
    me.put('bar', 2, 6, 8); me.block(2, 4, 9, 2); me.put('plant', 10, 6);
    [4, 7].forEach(x => me.spot(x, 7, 'up', { act: 'coffee' }));
    [[14, 7], [19, 7], [14, 11], [19, 11], [5, 11]].forEach(([x, y]) => me.table(x, y));
    me.windows = [[234, 27, 58, 30], [302, 27, 58, 30]];
    me.put('tallplant', 23, 4); me.put('plant', 2, 14); me.put('plant', 23, 14); me.put('plant', 14, 4);
    me.npcs.push({ id: 'barista', name: 'Barista', look: { team: 'staff', skin: 1, hair: 3, cut: 3, legs: 1, glasses: false, beard: false }, ...{ x: 5 * T + 8, y: 5 * T + 14 }, dir: 'down', path: [], phase: 0 });
    me.lights = [[6, 8], [15, 7], [20, 7], [15, 12], [20, 12], [6, 12]]; me.paint(); return me;
  },
  meeting() {
    const me = indoor('meeting', 26, 16, (b, p, g, { L, R, top, end }) => {
      b.boards(L, top, R, end, ['#5b4735', '#624d3a', '#554231', '#67523e']); b.wall(L, 22, R - L);
      for (const [x0, x1] of [[L, 142], [306, R]]) for (let x = x0; x < x1; x += 5) { p('#6d543d', x, 27, 4, 38); p('#836750', x, 27, 1, 38); p('#3a2c20', x + 4, 27, 1, 38); } // oak slats
      p('#23241f', 142, 27, 164, 38); p('#2d2e28', 142, 27, 164, 1); p(LIME, L, 26, R - L, 1); g.fillStyle = 'rgba(193,255,114,.1)'; g.fillRect(L, 27, R - L, 5); p('#3a2c20', L, 65, R - L, 2);
      frame_(p, 148, 28, 152, 35, '#0f100d'); // screen, painted live
      frame_(p, 92, 29, 44, 32, '#ece7da'); [['#e8a93a', 96, 33], ['#e0699f', 105, 34], ['#78d3c8', 114, 32], ['#a9e25c', 123, 35], ['#83b5f2', 98, 43], ['#e8a93a', 124, 45]].forEach(([c, x, y]) => { p(c, x, y, 7, 7); p('rgba(0,0,0,.3)', x + 1, y + 2, 5, 1); p('rgba(0,0,0,.3)', x + 1, y + 4, 3, 1); }); p('#8f8b7d', 108, 46, 12, 1); p('#d65246', 108, 50, 9, 1); p('#4f8fe0', 97, 54, 20, 1);
      nightWindow(p, 314, 28, 48, 33); nightWindow(p, 370, 28, 48, 33);
      const X = 5 * T + 4, Y = 6 * T, W = 17 * T - 8, H = 6 * T + 12; p('#22261f', X, Y, W, H); p('#6f9a3a', X + 2, Y + 2, W - 4, H - 4); p('#2b3027', X + 3, Y + 3, W - 6, H - 6); for (let y = Y + 6; y < Y + H - 6; y += 6) for (let x = X + 6 + (y / 6 % 2 | 0) * 6; x < X + W - 8; x += 12) p('#333a2e', x, y, 4, 2); p('#4d5f3a', X + 8, Y + 8, W - 16, 1); p('#4d5f3a', X + 8, Y + H - 9, W - 16, 1);
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(8 * T - 4, 9 * T, 11 * T + 10, 2 * T + 8);
    });
    addDoor(me, 'office', 'right', 8); addDoor(me, 'hr', 'left', 11);
    me.screen = [149, 29]; me.windows = [[314, 28, 48, 33], [370, 28, 48, 33]];
    for (const x of [9, 11, 13, 15, 17]) { me.put('mchair', x, 7); me.spot(x, 7, 'down', { sit: true }); me.items.push({ kind: 'chairup', x, y: 11, w: 1, h: 1 }); me.block(x, 11, 1, 1); me.spot(x, 11, 'up', { tuck: true }); }
    me.put('board', 8, 8, 11, 3); me.put('mchair', 7, 9); me.spot(7, 9, 'right', { sit: true });
    me.put('boss', 19, 9); me.spot(19, 9, 'left', { sit: true, act: 'boss' });
    for (const y of [13, 14, 15]) for (let x = 4; x < 24; x += 2) me.spot(x + y % 2, y, 'up', { stand: true }); // room for everybody else
    me.put('counter', 2, 4, 4); me.spot(3, 5, 'up', { act: 'coffee' }); me.put('tallplant', 25, 4); me.put('tallplant', 2, 15); me.put('tallplant', 25, 15); me.put('plant', 2, 8);
    me.lights = [[9, 8], [14, 8], [18, 8], [6, 13], [14, 14], [21, 13]]; me.paint(); return me;
  },
  hr() {
    const me = indoor('hr', 15, 12, (b, p, g, { L, R, top, end }) => {
      b.boards(L, top, R, end, ['#5d4a3c', '#66523f', '#574538', '#6b5745']); b.wall(L, 22, R - L); p('#4b3a52', L, 27, R - L, 38); p('#5a4662', L, 27, R - L, 1); p('#3a2c40', L, 63, R - L, 2); p('#e0699f', L, 26, R - L, 1);
      frame_(p, 76, 30, 60, 28, '#ece7da'); p('#e0699f', 84, 36, 5, 4); p('#e0699f', 91, 36, 5, 4); p('#e0699f', 85, 39, 10, 4); p('#e0699f', 87, 43, 6, 2); p('#e0699f', 89, 45, 2, 2); for (const y of [36, 41, 46]) p('#8f8b7d', 102, y, 26 - (y % 3) * 5, 2); // "we care" poster
      nightWindow(p, 176, 29, 56, 30); b.rug(4 * T, 6 * T, 9 * T, 5 * T);
    });
    addDoor(me, 'meeting', 'right', 8); me.windows = [[176, 29, 56, 30]];
    me.put('mydesk', 5, 6, 6, 1); me.block(6, 5, 4, 1); me.spot(8, 8, 'up', { act: 'hr' }); me.spot(6, 8, 'up', { act: 'hr', visitor: true });
    me.put('shelf', 14, 4, 2, 1); me.put('sofa', 5, 11, 4, 1); me.spot(5, 11, 'down', { sit: true, ox: 12 }); me.spot(7, 11, 'down', { sit: true, ox: 12 }); me.put('tallplant', 2, 5); me.put('plant', 2, 12); me.put('plant', 15, 12); me.put('cooler', 10, 4); me.spot(10, 5, 'up', { act: 'water' });
    me.npcs.push({ id: 'hr', name: 'HR', look: { team: 'creative', skin: 2, hair: 0, cut: 3, legs: 2, glasses: true, beard: false }, x: 8 * T, y: 6 * T, dir: 'down', path: [], phase: 0 });
    me.lights = [[8, 7], [4, 10], [12, 10]]; me.paint(); return me;
  },
  games() {
    const me = indoor('games', 22, 14, (b, p, g, { L, R, top, end }) => {
      p('#2b2838', L, top, R - L, end - top); for (let y = top; y < end; y += 16) for (let x = L; x < R; x += 16) { const k = (x * 3 + y * 5) % 7; p(['#3d3657', '#334a3b', '#4a3447', '#3d3657', '#2f3f52', '#3d3657', '#4a4330'][k], x + k, y + (k * 3) % 11, 3, 2); }
      b.wall(L, 22, R - L); p('#6a55a4', L, 62, R - L, 2); frame_(p, 184, 25, 84, 36, '#24241f'); p('#101a22', 186, 27, 80, 31);
      b.rug(10 * T, 5 * T, 7 * T, 38);
    });
    addDoor(me, 'office', 'left', 6); me.tv = [186, 27];
    [6, 8, 10].forEach(x => { me.put('arcade', x, 4); me.spot(x, 5, 'up', { act: 'play', pose: 'play' }); });
    [11, 13, 15].forEach(x => { me.put('beanbag', x, 6); me.spot(x, 6, 'up', { sit: true }); });
    me.put('vending', 19, 4); me.spot(19, 5, 'up', { act: 'soda' }); me.put('tallplant', 21, 4);
    me.put('pingpong', 6, 9, 5, 2); me.spot(5, 10, 'right', { act: 'play', pose: 'play' }); me.spot(11, 10, 'left', { act: 'play', pose: 'play' });
    me.put('pool', 14, 9, 5, 2); me.spot(16, 11, 'up', { act: 'play', pose: 'play' });
    me.put('plant', 2, 13); me.put('plant', 21, 13);
    me.lights = [[8, 9], [16, 9], [13, 6]]; me.paint(); return me;
  },
  gym() {
    const me = indoor('gym', 22, 14, (b, p, g, { L, R, top, end }) => {
      p('#2c2e2f', L, top, R - L, end - top); for (let y = top; y < end; y += 16) p('#272929', L, y, R - L, 1); for (let x = L; x < R; x += 16) p('#272929', x, top, 1, end - top); const roll = dice(5); for (let i = 0; i < 160; i++) p(['#4d5f3a', '#45484a'][i % 2], L + (roll() * (R - L - 2) | 0), top + (roll() * (end - top - 2) | 0), 1, 1);
      b.wall(L, 22, R - L); frame_(p, 76, 25, 76, 35, '#8b8f90'); p('#46525a', 78, 27, 72, 31); for (let i = 0; i < 3; i++) for (let k = 0; k < 8; k++) p('#5d6b74', 92 + i * 24 - k, 28 + k * 4, 4, 4);
      [['#4f8fe0', 3], ['#e0699f', 6], ['#3fb0a2', 9]].forEach(([c, x], i) => { x = [3, 6, 14][i] * T; frame_(p, x + 2, 10 * T, 28, 46, c); p('rgba(255,255,255,.18)', x + 3, 10 * T + 1, 26, 2); });
    });
    addDoor(me, 'street', 'top', 15);
    [3, 5, 7].forEach(x => { me.put('treadmill', x, 5, 1, 2); me.spot(x, 6, 'up', { act: 'run', pose: 'run' }); });
    me.put('weights', 10, 4, 4); [11, 13].forEach(x => me.spot(x, 5, 'up', { act: 'lift', pose: 'play' }));
    me.put('bag', 17, 7); me.spot(16, 7, 'right', { act: 'box', pose: 'box' }); me.put('cooler', 20, 4); me.spot(20, 5, 'up', { act: 'water' });
    [3, 6, 14].forEach(x => me.spot(x, 11, 'down', { act: 'stretch', sit: true, ox: 8 }));
    me.put('bench', 18, 11, 2); me.spot(18, 11, 'down', { sit: true }); me.spot(19, 11, 'down', { sit: true });
    me.put('plant', 21, 13); me.put('plant', 2, 13);
    me.lights = [[6, 7], [13, 7], [18, 8], [6, 12], [16, 12]]; me.paint(); return me;
  },
  police() { // the front desk on the left, three cells along the back wall
    const CELLS = [9, 14, 19], me = indoor('police', 24, 14, (b, p, g, { L, R, top, end }) => {
      b.stone(L, top, R, end); b.wall(L, 22, R - L); p('#2c3e6b', L, 27, 122, 38); p('#4a63a0', L, 27, 122, 1); p('#1d2a4a', L, 63, 122, 2); p('#e8a93a', L, 26, 122, 1);
      frame_(p, 106, 30, 32, 30, '#d9cfb4'); for (const [x, y, c] of [[109, 33, '#c98f63'], [124, 33, '#f0c39c'], [109, 47, '#9a6540'], [124, 47, '#dba577']]) { p('#8f8b7d', x, y, 11, 11); p(c, x + 3, y + 2, 5, 5); p('#33313a', x + 3, y + 1, 5, 2); p('#4a4438', x + 2, y + 7, 7, 4); } // wanted
      p('#3d4042', 8 * T, 26, R - 8 * T, 41); for (let y = 34; y < 64; y += 9) p('#35383a', 8 * T, y, R - 8 * T, 1);
      for (const x of CELLS) { p('#27292a', x * T, 67, 4 * T, 8 * T - 67); for (let y = 76; y < 8 * T - 4; y += 12) p('#2e3032', x * T, y, 4 * T, 1); frame_(p, x * T + 20, 31, 24, 17, '#8b8473'); p('#1b2433', x * T + 22, 33, 20, 13); for (const i of [6, 12]) p('#8b8473', x * T + 22 + i, 33, 2, 13); }
      for (const x of [8, 13, 18, 23]) { p(LINE, x * T + 2, 22, 12, 8 * T - 20); p('#57534a', x * T + 3, 22, 10, 8 * T - 26); p('#6b665a', x * T + 3, 22, 2, 8 * T - 26); p('#3f3c35', x * T + 3, 8 * T - 4, 10, 5); }
      b.rug(2 * T + 4, 9 * T, 6 * T, 44); p('#e8a93a', 9 * T, 9 * T + 4, 14 * T, 1); // the line visitors stay behind
    });
    addDoor(me, 'street', 'top', 4);
    me.put('pdesk', 3, 7, 4, 1); me.block(4, 6, 2, 1); me.spot(5, 8, 'up', { act: 'police' });
    me.cells = CELLS.map((x, i) => { me.put('bars', x, 7, 4, 1); me.put('bench', x + 1, 5, 2); me.spot(x + 2, 8, 'up', { act: 'visit', cell: i }); return { gate: { x: x + 1, y: 7 }, front: { x: x + 1, y: 8 }, seats: [x + 1, x + 2].map(x => ({ x, y: 5, dir: 'down', sit: true })) }; });
    for (const x of [8, 13, 18, 23]) me.block(x, 4, 1, 4);
    me.posts = [{ x: 9, y: 12, dir: 'up' }, { x: 12, y: 12, dir: 'up' }]; // where the two officers stand by
    me.put('bench', 3, 12, 2); me.spot(3, 12, 'down', { sit: true }); me.spot(4, 12, 'down', { sit: true });
    me.put('tallplant', 2, 4); me.put('plant', 23, 13); me.put('plant', 2, 13); me.put('tallplant', 16, 13); me.put('plant', 7, 13);
    me.npcs.push({ id: 'sergeant', name: 'Sergeant', hat: 'police', look: { team: 'police', skin: 2, hair: 5, cut: 0, legs: 2, glasses: false, beard: true }, x: 5 * T, y: 7 * T, dir: 'down', path: [], phase: 0 });
    me.lights = [[5, 9], [11, 10], [16, 10], [21, 10], [10, 5], [15, 5], [20, 5]]; me.paint(); return me;
  },
  street() { // rows 7 to 17; the houses around it are drawn in town.js
    const me = shell('street', STREET_E + 2, 17); me.by = 7; me.BH = 11; me.outdoor = true;
    me.open(2, 7, STREET_E, 3); me.open(2, 14, STREET_E, 4); me.open(43, 10, 4, 4); // two pavements and a crossing
    me.open(44, 6, 2, 1); me.doors.push({ to: 'office', x: 44, y: 6, w: 2, h: 1, in: { x: 44, y: 7, ox: 8, dir: 'down' } });
    for (const [to, x] of [['park', 44], ['cafe', 5], ['gym', 85], ['police', 99]]) { me.open(x, 17, 2, 1); me.doors.push({ to, side: 'bottom', x, y: 17, w: 2, h: 1, in: { x, y: 16, ox: 8, dir: 'up' } }); }
    [9, 13, 17, 29, 33, 38, 51, 56, 61, 73, 78, 82, 94, 114].forEach(x => me.put('tree', x, 15)); [5, 12, 20, 27, 35, 41, 48, 54, 61, 69, 76, 84, 91, 97, 104, 112].forEach(x => me.put('lamp', x, 9));
    [11, 30, 35, 53, 58, 75, 79].forEach(x => { me.put('bench', x, 15, 2); me.spot(x, 15, 'down', { sit: true }); me.spot(x + 1, 15, 'down', { sit: true }); });
    me.table(31, 9); [23, 38, 51, 59, 67, 95, 109].forEach(x => me.put('bush', x, 7));
    me.put('board', 41, 7); me.bay = [106, 15, 4, 1]; me.block(...me.bay); // where the police car stands
    me.cars = []; // filled by city.js
    me.lights = [[5, 15], [27, 8], [45, 8], [62, 8], [85, 15]];
    me.baked = sheet(me.w * T, me.h * T, p => {
      p('#26272a', 42 * T + 8, 12 * T - 1, 5 * T, 2); for (let y = 10 * T + 3; y < 14 * T - 4; y += 10) p('#cfcabb', 43 * T, y, 4 * T, 5);
      for (const x of [5, 85, 99]) { p('#2b2b26', x * T - 3, 17 * T + 1, 38, 15); p('#4a483f', x * T - 2, 17 * T + 2, 36, 13); }
      p('#cfcabb', 105 * T + 4, 14 * T + 8, 2, 30); p('#cfcabb', 110 * T + 10, 14 * T + 8, 2, 30); p('#cfcabb', 105 * T + 4, 16 * T + 6, 88, 2); for (let x = 106 * T; x < 110 * T; x += 12) p('#4f6fc0', x + 2, 14 * T + 4, 7, 2); p('#5a5140', 44 * T - 4, 17 * T, 40, 16);
      for (const x of [44 * T - 11, 46 * T + 4]) { p(LINE, x, 16 * T - 2, 7, 34); p('#8b8473', x + 1, 16 * T - 1, 5, 32); p('#a59d8a', x, 16 * T - 3, 7, 3); }
    });
    return me;
  },
  park() {
    const me = shell('park', 36, 22), cx = 19 * T, cy = 11.5 * T; me.outdoor = true;
    me.open(2, 2, 34, 20); me.doors.push({ to: 'street', side: 'top', x: 18, y: 1, w: 2, h: 1, in: { x: 18, y: 2, ox: 8, dir: 'down' } }); me.open(18, 1, 2, 1);
    me.pond = { x: 8.5 * T, y: 15 * T, a: 82, b: 44 };
    for (let y = 0; y < me.h; y++) for (let x = 0; x < me.w; x++) if (Math.hypot((x * T + 8 - me.pond.x) / (me.pond.a + 4), (y * T + 8 - me.pond.y) / (me.pond.b + 4)) < 1) me.block(x, y, 1, 1);
    me.put('fountain', 17, 11, 4, 2);
    [[3, 4], [7, 3], [12, 5], [15, 3], [23, 3], [28, 5], [34, 4], [31, 9], [35, 12], [34, 18], [29, 20], [23, 21], [15, 21], [3, 21], [10, 21], [2, 9]].forEach(([x, y]) => me.put('tree', x, y));
    [[9, 7], [26, 8], [24, 17], [32, 14], [14, 8]].forEach(([x, y]) => me.put('bush', x, y)); [[16, 8], [21, 8], [16, 15], [21, 15], [28, 13]].forEach(([x, y]) => me.put('lamp', x, y));
    [[13, 11], [23, 11], [5, 9], [15, 17], [27, 16]].forEach(([x, y]) => { me.put('bench', x, y, 2); me.spot(x, y, 'down', { sit: true }); me.spot(x + 1, y, 'down', { sit: true }); });
    me.spot(19, 13, 'up', { ox: -8 }); me.spot(14, 16, 'left');
    me.doors.push({ to: 'cemetery', side: 'bottom', x: 18, y: 22, w: 2, h: 1, in: { x: 18, y: 21, ox: 8, dir: 'up' } }); me.open(18, 22, 2, 1);
    me.lights = [[16, 8], [21, 8], [16, 15], [21, 15], [28, 13], [19, 3]];
    me.baked = sheet(me.w * T, me.h * T, (p, g) => {
      const roll = dice(19), W = 36 * T, H = 22 * T; // the grass itself is the town's
      const hedge = (x, y, w, h) => { p(LINE, x, y, w, h); p('#2f4a20', x + 1, y + 1, w - 2, h - 2); for (let i = 0; i < w * h / 26; i++) p(i % 3 ? '#446b2b' : '#5d8f38', x + 1 + (roll() * (w - 4) | 0), y + 1 + (roll() * (h - 4) | 0), 3, 2); }; hedge(T, T, 17 * T - 6, 10); hedge(20 * T + 6, T, 17 * T - 6, 10); hedge(T, T, 9, H); hedge(W + 7, T, 9, H); hedge(T, H + 6, 17 * T - 6, 10); hedge(20 * T + 6, H + 6, 17 * T - 6, 10);
      const blob = (c, x, y, a, b) => { for (let j = -b; j <= b; j += 2) { const n = Math.sqrt(1 - j * j / b / b) * a & ~1; p(c, x - n, y + j, n * 2, 2); } };
      const path = (c, o) => { blob(c, cx, cy, 76 + o, 62 + o); p(c, 18 * T - 4 - o, T, 40 + 2 * o, 8 * T); p(c, cx, cy - 14 - o, 15 * T, 28 + 2 * o); p(c, cx - 14 - o, cy, 28 + 2 * o, 9 * T); }; path('#3a3527', 3); path('#5a5140', 0); p('#3a3527', 18 * T - 7, 20 * T, 46, 4 * T); p('#5a5140', 18 * T - 4, 20 * T, 40, 4 * T); // on to the cemetery
      for (let i = 0; i < 900; i++) { const x = T + (roll() * W | 0), y = T + (roll() * H | 0), d = Math.hypot((x - cx) / 74, (y - cy) / 60) < 1 || (Math.abs(y - cy) < 12 && x > cx && x < cx + 14 * T) || (Math.abs(x - cx) < 12 && y > cy && y < cy + 8 * T); if (d) p(i % 2 ? '#675d4a' : '#4f4738', x, y, 2, 1); }
      blob('#1f2b18', me.pond.x, me.pond.y, me.pond.a + 5, me.pond.b + 5); blob('#6b6350', me.pond.x, me.pond.y, me.pond.a + 2, me.pond.b + 2); blob('#27505f', me.pond.x, me.pond.y, me.pond.a - 2, me.pond.b - 2); blob('#2f5f70', me.pond.x - 8, me.pond.y - 6, me.pond.a - 22, me.pond.b - 16);
      [[-50, 14], [38, 20], [44, -14]].forEach(([a, b]) => { p('#446b2b', me.pond.x + a, me.pond.y + b, 9, 5); p('#e0699f', me.pond.x + a + 3, me.pond.y + b - 1, 3, 3); });
      for (let i = 0; i < 70; i++) { const x = 2 * T + (roll() * (W - 32) | 0), y = 2 * T + (roll() * (H - 32) | 0); if (Math.hypot((x - me.pond.x) / 92, (y - me.pond.y) / 54) > 1 && Math.hypot((x - cx) / 84, (y - cy) / 70) > 1 && Math.abs(x - cx) > 26 && Math.abs(y - cy) > 24) { p('#446b2b', x, y + 1, 1, 3); p(['#e0699f', '#f3e2b8', '#9b78dc', '#e8a93a'][i % 4], x - 1, y - 1, 3, 2); } }
    });
    return me;
  },
  cemetery() { // below the park: two rows of plots, and a wall for the names of those who died longer ago
    const me = shell('cemetery', 14, 8), W = 14 * T, H = 8 * T; me.outdoor = true; me.open(2, 2, 12, 6);
    me.doors.push({ to: 'park', side: 'top', x: 7, y: 1, w: 2, h: 1, in: { x: 7, y: 2, ox: 8, dir: 'down' } }); me.open(7, 1, 2, 1);
    me.plots = []; for (const y of [3, 6]) for (const x of [2, 4, 6, 9, 11, 13]) { me.spot(x, y + 1, 'up', { act: 'grave', n: me.plots.length }); me.plots.push({ x, y }); me.block(x, y, 1, 1); }
    me.put('memorial', 7, 7, 2, 1); me.spot(7, 6, 'down', { act: 'memorial', ox: 8 });
    me.lights = [[7, 5]];
    me.baked = sheet(me.w * T, me.h * T, p => {
      const roll = dice(41), rail = (x, y, w, h) => { p(LINE, x, y, w, h); if (w > h) { p('#4a4d4f', x, y + 1, w, 1); for (let i = x; i < x + w; i += 6) { p(LINE, i, y - 5, 2, 8); p('#6f7476', i, y - 6, 2, 2); } } else for (let j = y; j < y + h; j += 8) p('#6f7476', x, j, w, 2); };
      p('#3a3527', 7 * T - 7, T, 46, 7 * T); p('#5a5140', 7 * T - 4, T, 40, 7 * T); p('#3a3527', 2 * T - 2, 5 * T - 3, 12 * T + 4, 22); p('#5a5140', 2 * T, 5 * T, 12 * T, 16);
      for (let i = 0; i < 160; i++) { const x = 2 * T + (roll() * 12 * T | 0), y = 5 * T + (roll() * 15 | 0); p(i % 2 ? '#675d4a' : '#4f4738', x, y, 2, 1); }
      for (const q of me.plots) { p('#3b2f22', q.x * T + 1, q.y * T + 9, 14, 9); p('#4a3b2b', q.x * T + 2, q.y * T + 10, 12, 6); p('#5a4936', q.x * T + 4, q.y * T + 11, 5, 1); }
      rail(T + 2, T + 6, 6 * T - 4, 3); rail(9 * T + 2, T + 6, 6 * T - 4, 3); rail(T + 2, H + T + 4, W - 4, 3); rail(T + 2, T + 6, 3, H); rail(W + T - 5, T + 6, 3, H);
      for (let i = 0; i < 26; i++) { const x = 2 * T + (roll() * (W - 40) | 0), y = 2 * T + (roll() * (H - 30) | 0); if (Math.abs(x - 8 * T) > 30 && Math.abs(y - 5 * T - 8) > 14 && !me.solid[(y / T | 0) * me.w + (x / T | 0)]) { p('#446b2b', x, y + 1, 1, 3); p(['#f3e2b8', '#9b78dc', '#e0699f'][i % 3], x - 1, y - 1, 3, 2); } }
    });
    return me;
  },
  roof() {
    const me = shell('roof', 28, 17), W = me.BW * T, R = T + W, end = 18 * T; me.outdoor = true; me.sky = 7 * T;
    me.open(2, 8, 26, 9); me.signs.push({ text: 'Rooftop', x: 2 * T, y: 6.9 * T, align: 'left' });
    addDoor(me, 'office', 'right', 11);
    me.put('planter', 3, 8, 3); me.put('planter', 16, 8, 3); me.put('planter', 23, 8, 3);
    me.put('telescope', 9, 8); me.spot(9, 9, 'up', { act: 'stars' });
    me.put('firepit', 6, 12, 2); [[4, 'right'], [9, 'left']].forEach(([x, d]) => { me.put('beanbag', x, 12); me.spot(x, 12, d, { sit: true }); });
    [12, 13].forEach(x => me.spot(x, 8, 'up')); me.put('bench', 12, 11, 2); me.spot(12, 11, 'down', { sit: true }); me.spot(13, 11, 'down', { sit: true });
    me.table(17, 13); me.table(22, 13); me.put('tallplant', 2, 16); me.put('tallplant', 27, 16); me.put('plant', 12, 16); me.put('plant', 15, 16);
    me.string = [[2 * T, 27 * T, 9.2 * T], [2 * T, 27 * T, 14.6 * T]]; me.lights = [[7, 12], [17, 12], [22, 12], [12, 10]];
    me.baked = sheet(me.w * T, me.h * T, (p, g) => {
      const b = brushes(p, g, dice(63)); p('#141412', T, 6 * T, W, 12 * T);
      b.boards(T + 6, 7 * T, R - 6, end - 6, ['#54483a', '#5a4d3d', '#4e4336', '#5e513f']);
      p('#7a7568', T, 6 * T - 3, W, 4); p('#8b8473', T, 6 * T - 3, W, 1); p('#4a473e', T, 6 * T + 1, W, 25); for (let x = T + 20; x < R; x += 32) p('#3f3c34', x, 6 * T + 3, 1, 22); p('#35332c', T, 7 * T + 8, W, 3); p('rgba(0,0,0,.25)', T, 7 * T + 11, W, 5);
      for (const x of [T, R - 7]) { p(LINE, x, 6 * T, 7, 12 * T); p('#6b665a', x + 1, 6 * T, 5, 12 * T); p('#8b8473', x + 1, 6 * T, 1, 12 * T); } p(LINE, T, end - 8, W, 8); p('#6b665a', T + 1, end - 7, W - 2, 5); p('#8b8473', T + 1, end - 7, W - 2, 1);
      b.rug(3 * T + 4, 11 * T - 2, 7 * T, 50); doorways(me, p);
    });
    return me;
  },
};

// ---------- Moving parts, drawn over the furniture. x, y = top left of the sprite ----------
const LIVE = {
  arcade(x, y, i, s) { rect('#0f1a2a', x + 4, y + 12, 20, 15); const n = i.x; for (let k = 0; k < 4; k++) rect([LIME, AMBER, RED, INK][(k + n) % 4], x + 6 + (k * 5 + (s * 3 | 0) * (k % 2 ? 1 : 2) + n) % 16, y + 14 + (k * 3 + (s * 4 | 0)) % 9, 2, 2); rect(LIME, x + 6 + Math.round(7 + 7 * Math.sin(s * 2 + n)), y + 24, 4, 1); },
  treadmill(x, y, i, s, busy) { rect(busy ? LIME : '#3a4a26', x + 7, y + 4, busy ? 4 + (s * 2 | 0) % 11 : 3, 2); const o = busy ? (s * 40 | 0) % 6 : 0; for (let k = o; k < 28; k += 6) rect('#2a2b26', x + 6, y + 15 + k, 16, 1); },
  firepit(x, y, i, s) { for (let k = 0; k < 7; k++) { const h = 5 + Math.round(5 * Math.abs(Math.sin(s * 5 + k * 1.9))) - Math.abs(k - 3); rect('#d6582a', x + 8 + k * 3, y + 16 - h, 3, h); rect(AMBER, x + 8 + k * 3, y + 16 - (h >> 1), 2, h >> 1); if (k % 3 === 1) rect('#fff1c9', x + 8 + k * 3, y + 14, 2, 2); } },
  fountain(x, y, i, s) { for (let k = 0; k < 12; k++) { const t = (s * .9 + k / 12) % 1, d = (k % 2 ? 1 : -1) * (4 + k); rect(k % 3 ? '#8fc4d4' : '#d3ecf2', x + 32 + d * t * 1.5, y + 4 - 14 * Math.sin(t * Math.PI) * (1 - t * .3) + t * 26, 2, 2); } },
  pingpong(x, y, i, s, busy) { const t = busy ? Math.abs((s * .9) % 2 - 1) : .3; rect(INK, x + 8 + t * 64, y + 16 - (busy ? Math.abs(Math.sin(t * Math.PI * 2)) * 9 : 0), 2, 2); },
};
function scenery(at, s) { // things that belong to one place
  const h = here;
  if (h.screen) meetingScreen(...h.screen, s);
  if (h.tv) { const [x, y] = h.tv; rect('#1b3a2a', x, y + 16, 80, 15); rect('#33557a', x, y, 80, 16); for (let i = 0; i < 6; i++) rect('#2a5a3a', x + ((i * 17 - s * 18) % 96 + 96) % 96 - 8 < 72 ? x + Math.max(0, ((i * 17 - s * 18) % 96 + 96) % 96 - 8) : x + 72, y + 12, 8, 6); rect(RED, x + 34 + Math.round(8 * Math.sin(s)), y + 20, 12, 6); rect(INK, x + 38 + Math.round(8 * Math.sin(s)), y + 18, 4, 3); }
  if (h.pond) for (let i = 0; i < 3; i++) { const a = s * .22 + i * 2.1, x = Math.round(h.pond.x + Math.cos(a) * 46), y = Math.round(h.pond.y + Math.sin(a) * 20), f = Math.sin(a) < 0 ? 1 : -1; rect('rgba(200,230,240,.25)', x - 6, y + 4, 13, 1); rect(i ? '#e6dcc6' : '#8a6c4c', x - 4, y, 9, 4); rect(i ? '#f3f0e8' : '#446b2b', x + (f > 0 ? 3 : -5), y - 4, 4, 5); rect(AMBER, x + (f > 0 ? 7 : -7), y - 2, 2, 1); }
  for (const c of h.cars || []) carDraw(at, c);
}
// Live figures, or who is reporting while a meeting is on
function meetingScreen(x, y, s) {
  const all = typeof life !== 'undefined' && life.all, W = 150, H = 33, words = (t, a, b, c, size = 6, align = 'left') => { ctx.font = `600 ${size}px ${BODY}`; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillStyle = c; ctx.fillText(t, a, b); };
  rect('#12180d', x, y, W, H); rect('#1a2411', x, y, W, 9); ctx.letterSpacing = '0px';
  const n = k => data.agents.filter(a => a.status === k).length, bars = [['Working', n('working'), LIME], ['Need you', n('waiting'), AMBER], ['On a break', n('idle'), '#a39c8b']], most = Math.max(1, ...bars.map(b => b[1]));
  words(all ? 'All hands' : 'Team today', x + 4, y + 5, INK); words(all ? `${all.here} of ${data.agents.length} here` : `${data.agents.length} agents`, x + W - 4, y + 5, LIME, 5.5, 'right');
  const now_ = all && all.speaker && bots.get(all.speaker);
  if (now_ && all.started) { words(cut(now_.name, W - 26), x + 21, y + 16, INK, 6.5); words(cut(now_.text || '', W - 26), x + 21, y + 25, 'rgba(243,240,232,.7)', 5.5); ctx.drawImage(figure(now_.look, 'down'), 4, 1, 16, 15, x + 3, y + 13, 16, 15); return; }
  bars.forEach(([t, v, c], i) => { const yy = y + 12 + i * 7; words(t, x + 4, yy + 2.5, 'rgba(243,240,232,.7)', 5); rect('#26331a', x + 38, yy, 94, 4); rect(c, x + 38, yy, Math.round(94 * v / most), 4); words(String(v), x + W - 4, yy + 2.5, INK, 5.5, 'right'); });
}
// People wait for a car that is right in front of them
const inCar = (h, x, y) => (h.cars || []).some(c => { const dx = x - c.x, dy = y - 4 - c.gy, f = Math.cos(c.h), g = Math.sin(c.h); return Math.abs(dx * f + dy * g) < 35 && Math.abs(dy * f - dx * g) < 10; });
const carAhead = b => { const h = place(b.place), t = b.path[0]; if (!h.cars || !t) return false; const d = Math.hypot(t.x - b.x, t.y - b.y) || 1; return !inCar(h, b.x, b.y) && inCar(h, b.x + (t.x - b.x) / d * 5, b.y + (t.y - b.y) / d * 5); };
