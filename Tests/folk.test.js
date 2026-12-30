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
run(`toast = () => {}; restore('{}'); S.owned = ['plants','lights','neon','aquarium','roof'];`);
// The town's lives: nobody older than ten days, the town neither dies out nor outgrows its homes, and the family ties stay true.
run(`S.town = ''; ppl.src = S; folkFound(${clock})`);
const DAY = 864e5, seen = { born: 0, died: 0, wed: 0, min: 1e9, max: 0 }; let t = clock;
for (let i = 0; i < 60 * 144; i++) {
  t += 6e5; const was = run('[ppl.born, ppl.died, ppl.wed]'); run(`folkSim(${t}, 10, false)`); const is = run('[ppl.born, ppl.died, ppl.wed]');
  ['born', 'died', 'wed'].forEach((k, n) => { if (is[n] > was[n]) seen[k] += is[n] - was[n]; });
  if (i % 36) continue;
  const L = JSON.parse(run('JSON.stringify(ppl.list)')), by = new Map(L.map(p => [p.i, p])), graves = run('ppl.graves.map(g => g.g)');
  seen.min = Math.min(seen.min, L.length); seen.max = Math.max(seen.max, L.length);
  for (const p of L) {
    if ((t - p.b) / DAY > 10) fail('older than ten days', p.n, (t - p.b) / DAY);
    if (p.m) { const m = by.get(p.m); if (!m || m.m !== p.i) fail('married to nobody', p.n); if (m && (t - p.b) / DAY < 2) fail('a child is married', p.n); }
    if (p.c > 3) fail('more than three children', p.n);
  }
  if (new Set(graves).size !== graves.length || graves.length > 12 || graves.some(g => g < 0 || g > 11)) fail('graves', graves);
  if (run('ppl.wall.length') > 60 || run('ppl.news.length') > 30) fail('lists grow without end');
}
if (seen.min < 15 || seen.max > 60) fail('people', seen.min, seen.max);
for (const k of ['born', 'died', 'wed']) if (seen[k] < 20) fail('too few', k, seen[k]);
// Saving and loading gives the same town back, and a broken save starts a new one
run('folkSave()'); const text = run('S.town'), n = run('ppl.list.length'); clock = t;
run('ppl.list = []; ppl.src = null; folkLoad()'); if (run('ppl.list.length') !== n) fail('not the same town after loading', n, run('ppl.list.length'));
clock = t + 3 * DAY; run(`S.town = ${JSON.stringify(text)}; ppl.src = null; folkLoad()`); if (!run('ppl.away') || run('ppl.list.some(p => Date.now() - p.b > 10 * 864e5)')) fail('three days away were not lived through');
run(`S.town = '{"list":[{"n":1}]}'; ppl.src = null; folkLoad()`); if (run('ppl.list.length') !== 40) fail('a broken save did not start a new town');
if (text.length > 30000) fail('the town takes too much room in the save', text.length);
console.log(JSON.stringify(seen)); console.log(`folk test: 60 days, ${bad} failed`); process.exit(bad ? 1 : 0);
