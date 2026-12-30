// Every desk, waiting place, seat and door must be reachable, in the office and in every other place.
const fs = require('fs'), vm = require('vm'), path = require('path');
const g = new Proxy({}, { get: () => () => {}, set: () => true });
const c = vm.createContext({ document: { createElement: () => ({ getContext: () => g }) } });
for (const f of ['sprites.js', 'world.js', 'places.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '../Resources', f), 'utf8'), c);
let checks = 0, bad = 0;
const sizes = [[2, 1], [3, 1], [3, 2], [5, 2], [10, 2]];
for (let n = 0; n <= 12; n++) for (let v = 0; v < 8; v++) for (const aspect of [.7, 1.4, 2.4]) {
  const rooms = Array.from({ length: n }, (_, i) => { const [cols, rows] = sizes[(i * (v + 1) + v) % 5]; return { id: 'p' + i, cols, rows }; });
  c.rooms = rooms; c.aspect = aspect;
  c.owned = v % 2 ? ['plants', 'neon', 'aquarium', 'roof'] : []; const w = vm.runInContext('buildWorld(rooms, aspect, owned)', c); c.w = w;
  const goals = w.spots.concat(...Object.values(w.rooms).map(r => r.desks), w.wait, w.doors, w.deskSpot, w.bell, w.portrait);
  for (const i of w.items) for (const o of w.items) if (i !== o && i.x < o.x + o.w && o.x < i.x + i.w && i.y < o.y + o.h && o.y < i.y + i.h) { bad++; console.log('furniture overlaps', i.kind, o.kind); }
  if (!w.spots.length) { bad++; console.log('no lounge spots', n, v); }
  for (const t of goals) { checks++; c.t = t; if (!vm.runInContext('route(w, w.entrance.x, w.entrance.y, t.x, t.y)', c)) { if (bad++ < 5) console.log('unreachable', { n, v, aspect, t }); } }
}
const all = vm.runInContext(`Object.keys(BUILD).map(place)`, c);
for (const w of all) {
  c.w = w; const items = w.items.filter(i => i.kind !== 'chairup');
  for (const i of items) for (const o of items) if (i !== o && i.x < o.x + o.w && o.x < i.x + i.w && i.y < o.y + o.h && o.y < i.y + i.h) { bad++; console.log('furniture overlaps', w.id, i.kind, o.kind, i.x, i.y); }
  for (const d of w.doors) {
    c.d = d; if (!vm.runInContext('BUILD[d.to] ? place(d.to).doors.some(e => e.to === w.id) : d.to === "office"', c)) { bad++; console.log('no way back', w.id, d.to); }
    if (w.solid[d.in.y * w.w + d.in.x]) { bad++; console.log('door blocked', w.id, d.to); }
    for (const t of w.spots.concat(w.doors)) { checks++; c.t = t; if (!vm.runInContext('route(w, d.in.x, d.in.y, t.x, t.y)', c)) { bad++; console.log('unreachable', w.id, d.to, t); } }
  }
}
console.log(`${checks} routes checked, ${bad} failed`); process.exit(bad ? 1 : 0);
