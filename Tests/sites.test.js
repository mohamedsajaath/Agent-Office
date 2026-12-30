const fs = require('fs'), vm = require('vm'), path = require('path');
const R = path.join(__dirname, '../Resources');
const g = new Proxy({}, { get: (_, k) => k === 'measureText' ? t => ({ width: String(t).length * 7 }) : /^create.*Gradient$/.test(k) ? () => ({ addColorStop() {} }) : k === 'getImageData' ? () => ({ data: new Uint8ClampedArray(4) }) : () => {}, set: () => true });
const node = () => { const e = { style: {}, dataset: {}, children: [], classList: { toggle: () => false, contains: () => false, add() {}, remove() {} }, getContext: () => g, append() {}, prepend() {}, replaceChildren() {}, setAttribute() {}, removeAttribute() {}, addEventListener() {}, remove() {}, contains: () => false, querySelector: () => null, querySelectorAll: () => [], focus() {}, blur() {}, close() {}, showModal() {}, open: false, width: 24, height: 18 }; e.lastChild = { textContent: '' }; e.firstChild = { remove() {} }; return e; };
let clock = Date.UTC(2026, 11, 29, 9); const ids = {}, RealDate = Date;
class FakeDate extends RealDate { constructor(...a) { a.length ? super(...a) : super(clock); } static now() { return clock; } }
const c = vm.createContext({ console, Path2D: class { moveTo() {} lineTo() {} closePath() {} }, Date: FakeDate, performance: { now: () => clock }, innerWidth: 1360, innerHeight: 860, devicePixelRatio: 1, requestAnimationFrame() {}, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, CSS: { escape: s => s }, matchMedia: () => ({ matches: false, addEventListener() {} }), addEventListener() {}, removeEventListener() {},
  document: { createElement: node, createElementNS: node, getElementById: i => ids[i] ||= node(), querySelector: () => null, querySelectorAll: () => [], body: node(), activeElement: null, addEventListener() {}, fonts: { load() {} }, hasFocus: () => true } });
c.window = c; c.globalThis = c;
const html = fs.readFileSync(path.join(R, 'office.html'), 'utf8');
for (const f of [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]).filter(f => fs.existsSync(path.join(R, f)) && !(process.env.AO_SKIP || '').split(',').includes(f))) vm.runInContext(fs.readFileSync(path.join(R, f), 'utf8'), c, { filename: f });
const run = s => vm.runInContext(s, c); let bad = 0; const fail = (...a) => { if (bad++ < 12) console.log(...a); };
// The builders: lots stand clear of roads and buildings, a home takes two hours, and the town stops growing at 120.
const D = { agents: [{ id: 'a0', kind: 'lead', parent: null, project: '/p/0', name: 'Agent', tool: 'Claude', type: 'developer', status: 'working', act: '', text: '', since: clock }], projects: [{ id: '/p/0', path: '/p/0', name: 'Shop', servers: [] }], heat: { chip: 60, level: 0 }, usage: { limits: [], today: 0 } };
c.next_ = D; run('update(next_); for (let i = 0; i < 20; i++) { now += .05; step(.05); }');
run(`S.town = ''; ppl.src = S; folkFound(${clock}); S.sites = ''; siteLoad(); siteReady()`);
const HOUR = 36e5, cand = run('JSON.stringify(site.cand)'), L = JSON.parse(cand);
if (L.length < 12) fail('too few empty lots', L.length);
if (run(`site.cand.some(q => { for (let j = q.y; j < q.y + SITE.h; j++) for (let i = q.x; i < q.x + SITE.w; i++) if (city.onRoad(i * T + 8, j * T + 8)) return true; return false; })`)) fail('a lot is on a road');
if (run(`site.cand.some(q => !townBlocks.every(([l, t, a, b]) => q.x > l + a || q.x + SITE.w < l || q.y > t + b || q.y + SITE.h < t))`)) fail('a lot is on a building');
for (let i = 0; i < L.length; i++) for (let k = 0; k < i; k++) if (!(L[i].x >= L[k].x + 10 || L[i].x + 10 <= L[k].x || L[i].y >= L[k].y + 9 || L[i].y + 9 <= L[k].y)) fail('two lots overlap', i, k);
run('site.city = null; siteReady()'); if (run('JSON.stringify(site.cand)') !== cand) fail('the lots are not the same every time');
if (run('siteHomes()') !== 0 || run('folkCap()') !== 60) fail('a new town has room for 60', run('folkCap()'));
// Nothing is built while the town has room; a site starts when it is nearly full and takes two hours
let t = clock; const lots0 = run('city.lots.length'), blocks0 = run('townBlocks.length');
run(`ppl.list.length = 30; siteSim(${t += 6e4}, 1, false)`); if (run('!!site.job')) fail('built without need');
const fill = () => run(`while (ppl.list.length < folkCap() - 2) folkNew(${t}, 3)`);
fill(); run(`siteSim(${t += 6e4}, 1, false)`); if (!run('!!site.job')) fail('no site although the town is full');
const t0 = t; run(`siteSim(${t0 + 1.9 * HOUR}, 1, false)`); if (!run('!!site.job') || run('site.homes.length')) fail('finished too early');
clock = t0 + HOUR; const half = run('siteDone()'); if (Math.abs(half - .5) > .01) fail('half way after an hour', half);
run(`ppl.list.length = 30; siteSim(${t = t0 + 2 * HOUR + 1}, 1, false)`); if (run('site.homes.length') !== 1 || run('!!site.job')) fail('not finished after two hours');
if (run('folkCap()') !== 65 || run('city.lots.length') !== lots0 + 1 || run('townBlocks.length') !== blocks0 + 1) fail('the home does not count', run('folkCap()'), run('city.lots.length') - lots0, run('townBlocks.length') - blocks0);
// Saving, loading, and the city being planned again give the same homes
const saved = run('S.sites'), home = run('JSON.stringify(site.homes.map(h => [h.x, h.y]))');
run('site.src = null; siteReady()'); if (run('JSON.stringify(site.homes.map(h => [h.x, h.y]))') !== home || run('city.lots.length') !== lots0 + 1 || run('townBlocks.length') !== blocks0 + 1) fail('loading changed the homes', run('city.lots.length') - lots0, run('townBlocks.length') - blocks0);
// The town grows to 120 and no further
for (let n = 0; n < 40; n++) { clock = t; fill(); run(`siteSim(${t += 6e4}, 1, false)`); run(`siteSim(${t += 2 * HOUR + 6e4}, 1, false)`); }
if (run('site.homes.length') !== 12 || run('!!site.job') || run('folkCap()') !== 120 || run('siteHomes()') !== 60) fail('growth', run('site.homes.length'), run('folkCap()'));
if (run('site.homes.some(h => h.off)') || run('new Set(site.homes.map(h => h.x + "," + h.y)).size') !== 12) fail('homes share a lot');
if (run('city.lots.filter(l => l.site).length') !== 12) fail('homes are not among the buildings');
if (!run('siteSummary()').includes('12 new homes')) fail('summary', run('siteSummary()'));
// The office grows: the city is planned again and every home still stands somewhere free
c.next_ = { ...D, agents: Array.from({ length: 14 }, (_, i) => ({ ...D.agents[0], id: 'b' + i, project: '/p/' + i % 4 })), projects: [0, 1, 2, 3].map(i => ({ id: '/p/' + i, path: '/p/' + i, name: 'P' + i, servers: [] })) };
run('update(next_); for (let i = 0; i < 20; i++) { now += .05; step(.05); } siteReady()');
const grown = run("site.cand.length"); if (run("site.homes.length") !== 12 || run("site.homes.some(h => h.off)") || run("city.lots.filter(l => l.site).length") !== 12) fail("homes lost when the office grew", grown);
if (run(`site.homes.some(q => !q.off && (() => { for (let j = q.y; j < q.y + SITE.h; j++) for (let i = q.x; i < q.x + SITE.w; i++) if (city.onRoad(i * T + 8, j * T + 8)) return true; return false; })())`)) fail('a home stands on a road after the office grew');
// Drawing does not throw at any stage, and a broken save starts clean
run(`S.sites = ${JSON.stringify(saved)}; site.src = null; siteReady(); site.homes = []; site.job = { x: site.cand[0].x, y: site.cand[0].y, k: 1, t0: 0 }; you.place = 'street'; here = place('street');`);
for (const p of [0, .05, .15, .3, .55, .7, .88, .95]) { run(`site.job.t0 = Date.now() - ${p} * SITE.hours * 36e5; cam.x = site.job.x * T + 80; cam.y = site.job.y * T + 60; cam.z = 2; draw(); for (let i = 0; i < 30; i++) { now += .05; step(.05); } draw();`); }
if (run('site.crew.length') !== 3) fail('no builders at the site');
for (const bad_ of ['{"homes":[{"x":"a"}]}', 'nonsense', '{"homes":7}']) { run(`S.sites = ${JSON.stringify(bad_)}; site.src = null; siteLoad()`); if (run('site.homes.length') || run('!!site.job')) fail('a broken save was taken over', bad_); }
console.log(JSON.stringify({ lots: L.length, first: L[0], afterGrowth: grown })); console.log(`sites test: ${bad} failed`); process.exit(bad ? 1 : 0);
