'use strict';
// The places you can walk to. Each one is built the first time somebody goes there.
const PLACES = { office: 'Office', meeting: 'Meeting room', games: 'Game room', street: 'Street', cafe: 'Café', gym: 'Gym', park: 'Park' };
const PARENT = { meeting: 'office', games: 'office', street: 'office', cafe: 'street', gym: 'street', park: 'street' };
const BREAKS = ['cafe', 'games', 'gym', 'park']; // where agents on a break may go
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
  fountain: lazy(66, 50, p => { p(LINE, 2, 22, 62, 28); p(LINE, 0, 26, 66, 20); p('#8b8f8a', 3, 23, 60, 25); p('#a9ada7', 3, 23, 60, 3); p('#35606f', 6, 28, 54, 12); p('#4b8194', 6, 28, 54, 2); p(LINE, 27, 6, 12, 28); p('#8b8f8a', 28, 7, 10, 26); p(LINE, 20, 4, 26, 7); p('#a9ada7', 21, 5, 24, 5); }),
});
const CARS = ['#c1ff72', '#d65246', '#4f8fe0', '#e6dcc6'].map(c => lazy(60, 30, p => { p('rgba(0,0,0,.35)', 4, 26, 52, 4); p(LINE, 0, 11, 60, 14); p(LINE, 12, 0, 34, 14); p(c, 1, 12, 58, 11); p(c, 13, 1, 32, 12); p('#1d2a30', 16, 4, 12, 8); p('#1d2a30', 31, 4, 12, 8); p('rgba(0,0,0,.25)', 1, 19, 58, 4); p('#ffe9b8', 56, 14, 3, 4); p(RED, 1, 14, 2, 4); [9, 41].forEach(x => { p(LINE, x, 19, 11, 10); p('#8b8f90', x + 3, 22, 5, 4); }); }));
// Moves an item forward or back in the drawing order
const SORT = { sofa: -12, bench: -12, beanbag: -9, stool: -6, treadmill: -26, mydesk: 2 };

// ---------- Building helpers ----------
function shell(id, BW, BH) {
  const w = BW + 2, h = BH + 2, solid = new Uint8Array(w * h).fill(1);
  const fill = v => (x, y, ww, hh) => { for (let j = y; j < y + hh; j++) for (let i = x; i < x + ww; i++) solid[j * w + i] = v; };
  const me = { id, w, h, solid, bx: 1, by: 1, BW, BH, rooms: {}, items: [], spots: [], halls: [], doors: [], signs: [], lights: [], npcs: [], open: fill(0), block: fill(1) };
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
function nightWindow(p, x, y, w, h) { frame_(p, x, y, w, h, '#8b8473'); p('#1b2433', x + 3, y + 3, w - 6, h - 6); for (let i = x + 5; i < x + w - 8; i += 7) { const t = 5 + (i * 7) % 11; p('#111722', i, y + h - 3 - t, 6, t); if (i % 2) p('#d9c58f', i + 2, y + h - t, 1, 1); } p('#8b8473', x + (w >> 1) - 1, y + 2, 2, h - 4); }

const BUILD = {
  cafe() {
    const me = indoor('cafe', 24, 15, (b, p, g, { L, R, top, end }) => {
      b.boards(L, top, R, end, ['#5a4330', '#604834', '#543e2c', '#654d38']); b.wall(L, 22, R - L); p('#4a3a2c', L, 26, R - L, 39); for (let y = 28; y < 64; y += 6) { p('#3d3024', L, y + 5, R - L, 1); for (let x = L + (y % 12 ? 0 : 8); x < R; x += 16) p('#3d3024', x, y, 1, 5); }
      for (const [x, w] of [[106, 34], [144, 30]]) { frame_(p, x, 28, w, 28, '#1d1e1a'); p('#8a6c4c', x, 28, w, 1); for (let i = 0; i < 4; i++) { p(i ? '#cfc8b8' : LIME, x + 4, 33 + i * 5, 12 + (i * 5) % 8, 1); p(AMBER, x + w - 8, 33 + i * 5, 4, 1); } }
      nightWindow(p, 234, 27, 58, 30); nightWindow(p, 302, 27, 58, 30); b.rug(13 * T, 6 * T - 4, 9 * T, 40); b.rug(3 * T, 10 * T, 6 * T, 44); b.rug(13 * T, 10 * T, 9 * T, 44);
    });
    addDoor(me, 'street', 'bottom', 11);
    me.put('bar', 2, 6, 8); me.block(2, 4, 9, 2); me.put('plant', 10, 6);
    [4, 7].forEach(x => me.spot(x, 7, 'up', { act: 'coffee' }));
    [[14, 7], [19, 7], [14, 11], [19, 11], [5, 11]].forEach(([x, y]) => me.table(x, y));
    me.put('tallplant', 23, 4); me.put('plant', 2, 14); me.put('plant', 23, 14); me.put('shelf', 12, 4, 2);
    me.npcs.push({ id: 'barista', name: 'Barista', look: { team: 'staff', skin: 1, hair: 3, cut: 3, legs: 1, glasses: false, beard: false }, ...{ x: 5 * T + 8, y: 5 * T + 14 }, dir: 'down', path: [], phase: 0 });
    me.lights = [[6, 8], [15, 7], [20, 7], [15, 12], [20, 12], [6, 12]]; me.paint(); return me;
  },
  meeting() {
    const me = indoor('meeting', 20, 14, (b, p, g, { L, R, top, end }) => {
      b.carpet(L, top, R, end); b.wall(L, 22, R - L); b.rug(4 * T, 6 * T - 8, 12 * T + 8, 82);
      frame_(p, 128, 25, 76, 36, '#24241f'); p('#1a2411', 130, 27, 72, 31); // screen
      frame_(p, 232, 26, 66, 34, '#e6e1d4'); [['#6f9a3a', 236, 31, 22], ['#8f8b7d', 236, 36, 30], ['#8f8b7d', 236, 41, 18], ['#d65246', 272, 32, 14], ['#4f8fe0', 272, 46, 18]].forEach(([c, x, y, w]) => p(c, x, y, w, 2)); frame_(p, 274, 36, 16, 8, '#e6e1d4');
    });
    addDoor(me, 'office', 'right', 8);
    me.screen = [130, 27];
    for (const x of [7, 9, 11, 13]) { me.put('stool', x - 1, 6); me.spot(x - 1, 6, 'down', { sit: true }); me.items.push({ kind: 'chairup', x: x - 1, y: 9, w: 1, h: 1 }); me.block(x - 1, 9, 1, 1); me.spot(x - 1, 9, 'up', { tuck: true }); }
    me.put('bigtable', 6, 7, 8, 2); me.stool(4, 8, 'right'); me.stool(15, 8, 'left');
    me.put('tallplant', 2, 4); me.put('tallplant', 19, 4); me.put('plant', 2, 13); me.put('plant', 19, 13); me.put('cooler', 6, 4);
    me.spot(6, 5, 'up', { act: 'water' });
    me.lights = [[7, 8], [13, 8]]; me.paint(); return me;
  },
  games() {
    const me = indoor('games', 22, 14, (b, p, g, { L, R, top, end }) => {
      p('#2b2838', L, top, R - L, end - top); for (let y = top; y < end; y += 16) for (let x = L; x < R; x += 16) { const k = (x * 3 + y * 5) % 7; p(['#3d3657', '#334a3b', '#4a3447', '#3d3657', '#2f3f52', '#3d3657', '#4a4330'][k], x + k, y + (k * 3) % 11, 3, 2); }
      b.wall(L, 22, R - L); p('#6a55a4', L, 62, R - L, 2); frame_(p, 184, 25, 84, 36, '#24241f'); p('#101a22', 186, 27, 80, 31);
      b.rug(10 * T, 5 * T, 7 * T, 38);
    });
    addDoor(me, 'office', 'left', 8); me.tv = [186, 27];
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
    addDoor(me, 'street', 'bottom', 10);
    [3, 5, 7].forEach(x => { me.put('treadmill', x, 5, 1, 2); me.spot(x, 6, 'up', { act: 'run', pose: 'run' }); });
    me.put('weights', 10, 4, 4); [11, 13].forEach(x => me.spot(x, 5, 'up', { act: 'lift', pose: 'play' }));
    me.put('bag', 17, 7); me.spot(16, 7, 'right', { act: 'box', pose: 'box' }); me.put('cooler', 20, 4); me.spot(20, 5, 'up', { act: 'water' });
    [3, 6, 14].forEach(x => me.spot(x, 11, 'down', { act: 'stretch', sit: true, ox: 8 }));
    me.put('bench', 18, 11, 2); me.spot(18, 11, 'down', { sit: true }); me.spot(19, 11, 'down', { sit: true });
    me.put('plant', 21, 13); me.put('plant', 2, 13);
    me.lights = [[6, 7], [13, 7], [18, 8], [6, 12], [16, 12]]; me.paint(); return me;
  },
  street() {
    const me = shell('street', 52, 19), W = me.w * T; me.outdoor = true;
    me.open(2, 7, 50, 3); me.open(2, 14, 50, 4); me.open(25, 10, 4, 4); // two pavements and a crossing
    const shops = [['cafe', 3, 13, 8, '#6b4a35', '#c1ff72'], ['office', 18, 18, 26, '#3c3f3a', ''], ['gym', 38, 13, 43, '#3d4653', '#ff6b5e']];
    for (const [to, x, w, d] of shops) {
      me.open(d, 6, 2, 1); me.doors.push({ to, x: d, y: 6, w: 2, h: 1, in: { x: d, y: 7, ox: 8, dir: 'down' } });
      me.signs.push({ text: to === 'office' ? 'Agent Office' : PLACES[to], x: (x + w / 2) * T, y: to === 'office' ? 30 : 58 });
    }
    addDoor(me, 'park', 'bottom', 26); me.open(26, 18, 2, 1);
    [5, 10, 15, 20, 33, 38, 44, 50].forEach(x => me.put('tree', x, 15)); [2, 17, 23, 30, 36, 51].forEach(x => me.put('lamp', x, 9));
    [7, 12, 35, 41].forEach(x => { me.put('bench', x, 15, 2); me.spot(x, 15, 'down', { sit: true }); me.spot(x + 1, 15, 'down', { sit: true }); });
    me.table(13, 9); me.put('bush', 5, 7); me.put('bush', 41, 7); me.put('bush', 49, 7);
    me.cars = [{ x: 90, v: -74, y: 11.6, k: 0 }, { x: 560, v: -74, y: 11.6, k: 1 }, { x: 240, v: 62, y: 13.6, k: 2 }, { x: 700, v: 62, y: 13.6, k: 3 }];
    me.lights = [2, 17, 23, 30, 36, 51].map(x => [x, 9]).concat([[9, 8], [27, 8], [44, 8]]);
    me.baked = sheet(W, me.h * T, (p, g) => {
      const roll = dice(41); p('#10131a', T, T, 52 * T, 6 * T); for (let i = 0; i < 40; i++) p('#59606e', T + (i * 83) % (52 * T), T + (i * 29) % 50, 1, 1);
      const paving = (y0, y1) => { for (let y = y0; y < y1; y += 8) for (let x = T; x < 53 * T; x += 16) { p(roll() > .5 ? '#3f3f3a' : '#43433d', x, y, 16, 8); p('#35352f', x + (y / 8 % 2 ? 8 : 0), y, 1, 8); p('#35352f', x, y, 16, 1); } };
      paving(7 * T, 10 * T); paving(14 * T, 18 * T); p('#5c5a51', T, 10 * T - 3, 52 * T, 3); p('#5c5a51', T, 14 * T, 52 * T, 3);
      p('#26272a', T, 10 * T, 52 * T, 4 * T); for (let i = 0; i < 260; i++) p('#2c2d31', T + (roll() * 52 * T | 0), 10 * T + (roll() * 4 * T | 0), 2, 1);
      for (let x = T + 6; x < 53 * T - 12; x += 28) if (x < 24 * T || x > 29 * T) p('#b9a76a', x, 12 * T - 1, 14, 2); for (let y = 10 * T + 3; y < 14 * T - 4; y += 10) p('#cfcabb', 25 * T, y, 4 * T, 5);
      for (const [to, x, w, d, c, trim] of shops) {
        const X = x * T, WW = w * T, top = to === 'office' ? 18 : 36, dx = d * T; p(LINE, X, top, WW, 7 * T - top); p(c, X + 1, top + 1, WW - 2, 7 * T - top - 1); p('rgba(255,255,255,.14)', X + 1, top + 1, WW - 2, 3); p('rgba(0,0,0,.25)', X + 1, 7 * T - 5, WW - 2, 5);
        if (to === 'office') { for (let i = X + 10; i < X + WW - 24; i += 26) for (const y of [44, 70]) { if (y === 70 && i > dx - 30 && i < dx + 38) continue; const lit = (i * 7 + y) % 5 > 1; frame_(p, i, y, 20, 20, lit ? '#d9c58f' : '#22282a'); if (lit) { p('#f1e2b4', i + 2, y + 2, 16, 4); p('#7d6f4b', i + 1, y + 14, 18, 5); } p(LINE, i + 9, y, 1, 20); } }
        else { for (const [a, e] of [[X + 10, dx - 8], [dx + 40, X + WW - 10]]) { if (e - a < 16) continue; frame_(p, a, 78, e - a, 26, '#d9c58f'); p('#f1e2b4', a + 2, 80, e - a - 4, 6); for (let i = a + 8; i < e - 8; i += 14) { p('#6b5836', i, 94, 8, 9); p('#6b5836', i + 2, 90, 4, 4); } } for (let i = X + 4; i < X + WW - 4; i += 8) p((i / 8 | 0) % 2 ? trim : INK, i, 68, Math.min(8, X + WW - 4 - i), 8); p('rgba(0,0,0,.3)', X + 4, 75, WW - 8, 2); }
        p(LINE, dx - 3, 80, 38, 32); p('#6b665a', dx - 2, 81, 36, 31); p('#e9d9a8', dx, 83, 32, 29); p('#fff1c9', dx + 2, 85, 28, 8); p('#6b665a', dx + 15, 83, 2, 16); p('#6f9a3a', dx, 109, 32, 3);
      }
      for (let x = T; x < 53 * T; x += 1) if (x < 26 * T || x >= 28 * T) p(['#2f4a20', '#36552a', '#2a421d'][(x * 13 + (x >> 3) * 5) % 3], x, 18 * T - 2 - (x * 7 % 4), 1, 2 * T + 2 + (x * 7 % 4));
      p('#4a4436', 26 * T, 18 * T, 32, 3 * T); [26 * T - 7, 28 * T].forEach(x => { p(LINE, x, 17 * T - 6, 7, 42); p('#8b8473', x + 1, 17 * T - 5, 5, 40); }); p('#6f9a3a', 26 * T, 20 * T - 3, 32, 2);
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
    me.lights = [[16, 8], [21, 8], [16, 15], [21, 15], [28, 13], [19, 3]];
    me.baked = sheet(me.w * T, me.h * T, (p, g) => {
      const roll = dice(19), W = 36 * T, H = 22 * T; p('#28361f', T, T, W, H);
      for (let i = 0; i < 1500; i++) p(['#2f4025', '#33472a', '#24311b'][i % 3], T + (roll() * (W - 4) | 0), T + (roll() * (H - 3) | 0), 1 + (i % 3), 2);
      const blob = (c, x, y, a, b) => { for (let j = -b; j <= b; j += 2) { const n = Math.sqrt(1 - j * j / b / b) * a & ~1; p(c, x - n, y + j, n * 2, 2); } };
      const path = (c, o) => { blob(c, cx, cy, 76 + o, 62 + o); p(c, 18 * T - 4 - o, T, 40 + 2 * o, 8 * T); p(c, cx, cy - 14 - o, 15 * T, 28 + 2 * o); p(c, cx - 14 - o, cy, 28 + 2 * o, 9 * T); }; path('#3a3527', 3); path('#5a5140', 0);
      for (let i = 0; i < 900; i++) { const x = T + (roll() * W | 0), y = T + (roll() * H | 0), d = Math.hypot((x - cx) / 74, (y - cy) / 60) < 1 || (Math.abs(y - cy) < 12 && x > cx && x < cx + 14 * T) || (Math.abs(x - cx) < 12 && y > cy && y < cy + 8 * T); if (d) p(i % 2 ? '#675d4a' : '#4f4738', x, y, 2, 1); }
      blob('#1f2b18', me.pond.x, me.pond.y, me.pond.a + 5, me.pond.b + 5); blob('#6b6350', me.pond.x, me.pond.y, me.pond.a + 2, me.pond.b + 2); blob('#27505f', me.pond.x, me.pond.y, me.pond.a - 2, me.pond.b - 2); blob('#2f5f70', me.pond.x - 8, me.pond.y - 6, me.pond.a - 22, me.pond.b - 16);
      [[-50, 14], [38, 20], [44, -14]].forEach(([a, b]) => { p('#446b2b', me.pond.x + a, me.pond.y + b, 9, 5); p('#e0699f', me.pond.x + a + 3, me.pond.y + b - 1, 3, 3); });
      for (let i = 0; i < 70; i++) { const x = 2 * T + (roll() * (W - 32) | 0), y = 2 * T + (roll() * (H - 32) | 0); if (Math.hypot((x - me.pond.x) / 92, (y - me.pond.y) / 54) > 1 && Math.hypot((x - cx) / 84, (y - cy) / 70) > 1 && Math.abs(x - cx) > 26 && Math.abs(y - cy) > 24) { p('#446b2b', x, y + 1, 1, 3); p(['#e0699f', '#f3e2b8', '#9b78dc', '#e8a93a'][i % 4], x - 1, y - 1, 3, 2); } }
      p('#6f9a3a', 18 * T, T, 32, 2);
    });
    return me;
  },
};

// ---------- Moving parts, drawn over the furniture. x, y = top left of the sprite ----------
const LIVE = {
  arcade(x, y, i, s) { rect('#0f1a2a', x + 4, y + 12, 20, 15); const n = i.x; for (let k = 0; k < 4; k++) rect([LIME, AMBER, RED, INK][(k + n) % 4], x + 6 + (k * 5 + (s * 3 | 0) * (k % 2 ? 1 : 2) + n) % 16, y + 14 + (k * 3 + (s * 4 | 0)) % 9, 2, 2); rect(LIME, x + 6 + Math.round(7 + 7 * Math.sin(s * 2 + n)), y + 24, 4, 1); },
  treadmill(x, y, i, s, busy) { rect(busy ? LIME : '#3a4a26', x + 7, y + 4, busy ? 4 + (s * 2 | 0) % 11 : 3, 2); const o = busy ? (s * 40 | 0) % 6 : 0; for (let k = o; k < 28; k += 6) rect('#2a2b26', x + 6, y + 15 + k, 16, 1); },
  fountain(x, y, i, s) { for (let k = 0; k < 12; k++) { const t = (s * .9 + k / 12) % 1, d = (k % 2 ? 1 : -1) * (4 + k); rect(k % 3 ? '#8fc4d4' : '#d3ecf2', x + 32 + d * t * 1.5, y + 4 - 14 * Math.sin(t * Math.PI) * (1 - t * .3) + t * 26, 2, 2); } },
  pingpong(x, y, i, s, busy) { const t = busy ? Math.abs((s * .9) % 2 - 1) : .3; rect(INK, x + 8 + t * 64, y + 16 - (busy ? Math.abs(Math.sin(t * Math.PI * 2)) * 9 : 0), 2, 2); },
};
function scenery(at, s) { // things that belong to one place
  const h = here;
  if (h.screen) { const [x, y] = h.screen; for (let i = 0; i < 9; i++) { const v = 6 + (i * 7) % 11 + Math.round(3 * Math.sin(s * .8 + i)); rect(i === 8 ? LIME : '#6f9a3a', x + 5 + i * 7, y + 28 - v, 5, v); } rect(INK, x + 5, y + 4, 26, 2); }
  if (h.tv) { const [x, y] = h.tv; rect('#1b3a2a', x, y + 16, 80, 15); rect('#33557a', x, y, 80, 16); for (let i = 0; i < 6; i++) rect('#2a5a3a', x + ((i * 17 - s * 18) % 96 + 96) % 96 - 8 < 72 ? x + Math.max(0, ((i * 17 - s * 18) % 96 + 96) % 96 - 8) : x + 72, y + 12, 8, 6); rect(RED, x + 34 + Math.round(8 * Math.sin(s)), y + 20, 12, 6); rect(INK, x + 38 + Math.round(8 * Math.sin(s)), y + 18, 4, 3); }
  if (h.pond) for (let i = 0; i < 3; i++) { const a = s * .22 + i * 2.1, x = Math.round(h.pond.x + Math.cos(a) * 46), y = Math.round(h.pond.y + Math.sin(a) * 20), f = Math.sin(a) < 0 ? 1 : -1; rect('rgba(200,230,240,.25)', x - 6, y + 4, 13, 1); rect(i ? '#e6dcc6' : '#8a6c4c', x - 4, y, 9, 4); rect(i ? '#f3f0e8' : '#446b2b', x + (f > 0 ? 3 : -5), y - 4, 4, 5); rect(AMBER, x + (f > 0 ? 7 : -7), y - 2, 2, 1); }
  for (const c of h.cars || []) at(c.y * T + 4, () => { const y = Math.round(c.y * T) - 26, x = Math.round(c.x); if (c.v > 0) img(CARS[c.k](), x - 30, y); else { ctx.save(); ctx.translate(x + 30, y); ctx.scale(-1, 1); img(CARS[c.k](), 0, 0); ctx.restore(); } });
}
// People wait for a car that is right in front of them
const inCar = (h, x, y) => (h.cars || []).some(c => Math.abs(c.x - x) < 35 && y > c.y * T - 13 && y < c.y * T + 5);
const carAhead = b => { const h = place(b.place), t = b.path[0]; if (!h.cars || !t) return false; const d = Math.hypot(t.x - b.x, t.y - b.y) || 1; return !inCar(h, b.x, b.y) && inCar(h, b.x + (t.x - b.x) / d * 5, b.y + (t.y - b.y) / d * 5); };
// Cars stop for anybody on the crossing or in front of them, and keep a gap to the car in front.
function drive(h, dt, people) {
  const busy = people.some(p => p.x > 24.5 * T && p.x < 29.5 * T && p.y > 9.8 * T && p.y < 14.4 * T);
  for (const c of h.cars) {
    const d = Math.sign(c.v), edge = d > 0 ? 25 * T - 38 - c.x : c.x - 29 * T - 38, ahead = h.cars.some(o => o !== c && o.y === c.y && (o.x - c.x) * d > 0 && (o.x - c.x) * d < 74);
    const person = people.some(p => (p.x - c.x) * d > 34 && (p.x - c.x) * d < 46 && p.y > c.y * T - 13 && p.y < c.y * T + 5);
    if (person || (busy && edge > -4 && edge < 10) || ahead) continue;
    c.x += c.v * dt; if (c.x > 54 * T + 30) c.x = -40; if (c.x < -40) c.x = 54 * T + 30;
  }
}
