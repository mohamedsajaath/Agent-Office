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
// Disasters: each kind starts, ends by itself, damages 3 to 8 buildings that are repaired by the clock, and kills only when that is switched on.
c.next_ = { agents: [{ id: 'a1', kind: 'lead', parent: null, project: '/p/0', name: 'Agent 1', tool: 'Claude', type: 'developer', status: 'working', act: '', text: 'Working', since: clock }], projects: [{ id: '/p/0', path: '/p/0', name: 'Shop', servers: [] }], heat: { chip: 60, level: 0 }, usage: { limits: [], today: 5000 } };
run('update(next_)'); const DT = .1, go = secs => { for (let i = 0; i < secs / DT; i++) { clock += DT * 1000; run(`now += ${DT}; step(${DT})`); } };
go(120); // the town wakes up and people come out
if (run('stormStart("tornado")') === '') fail('started a disaster that does not exist');
for (const kind of ['storm', 'flood', 'quake', 'fire']) {
  go(60); const out = run('ppl.out.size'), people = run('ppl.list.length'), graves = run('ppl.graves.length + ppl.wall.length');
  if (!out) fail('nobody was out before the', kind);
  const no = run(`stormStart('${kind}')`); if (no !== '') { fail('did not start', kind, no); continue; }
  if (!run('stormBusy()')) fail('not running', kind);
  if (run(`stormStart('storm')`) === '') fail('a second disaster started during the', kind);
  const n = run('storm.run.hits.length'); if (n < 3 || n > 8) fail('buildings damaged', kind, n);
  if (run('storm.damage.length') !== n) fail('damage not kept', kind, run('storm.damage.length'), n);
  const away = run(`[...ppl.out.values()].filter(w => !w.role && w.state !== 'home' && w.state !== 'in').length`); if (away) fail('walkers not sent home', kind, away);
  go(5); run('draw()'); run('here = place("street"); stormGround(); stormOver()');
  if (kind === 'quake' && !run('storm.shook')) fail('the earthquake does not shake');
  go(30); if (run('ppl.out.size') > out) fail('people came out during the', kind);
  go(30); if (run('stormBusy()')) fail('did not end by itself', kind);
  if (kind === 'quake' && run('canvas.style.transform')) fail('the picture was left shifted');
  if (run('ppl.list.length') < people - 1 || run('ppl.graves.length + ppl.wall.length') > graves + 1) fail('somebody died with the switch off', kind, people, run('ppl.list.length')); // one may die of old age
  // saved, loaded again half way, then repaired by the clock
  const text = run('S.storm'); if (JSON.parse(text).damage.length !== n) fail('not in the save', kind);
  clock += 4 * 6e4; run('storm.src = null; stormStep(.1)'); if (run('storm.damage.length') !== n) fail('repaired too early or lost on loading', kind, run('storm.damage.length'));
  run('stormGround()');
  clock += 13 * 6e4; go(4); if (run('storm.damage.length')) fail('not repaired after 17 minutes', kind, run('storm.damage.length'));
  if (JSON.parse(run('S.storm')).damage.length) fail('the save still has damage', kind);
}
// With the switch on, one to three die
run('storm.kill = true; stormSave()'); if (!JSON.parse(run('S.storm')).kill) fail('the switch is not saved');
for (const kind of ['storm', 'fire']) {
  run('storm.src = null'); const before = run('ppl.news.filter(n => n.x.includes(" died, aged")).length'), p0 = run('ppl.list.length');
  run(`stormStart('${kind}')`); if (!run('storm.kill')) fail('the switch was lost on loading'); go(62);
  const dead = p0 - run('ppl.list.length'); if (dead < 1 || dead > 4) fail('deaths with the switch on', kind, dead); // up to 3, and one more of old age
  clock += 20 * 6e4; go(4);
}
// Stop now, hidden, reduced motion, and a broken save
run('storm.kill = false; stormSave()'); run(`stormStart('flood')`); go(10); run('stormStop()'); if (run('stormBusy()')) fail('Stop now did not stop it'); if (!run('storm.damage.length')) fail('Stop now took the damage away');
clock += 20 * 6e4; go(4); run('hidden = true'); const p1 = run('ppl.list.length'); if (run(`stormStart('quake')`) !== '' || run('stormBusy()') || !run('storm.damage.length')) fail('hidden: not just the outcome'); if (run('storm.shook')) fail('hidden: shakes');
run('hidden = false'); clock += 20 * 6e4; go(4);
run('calm.matches = true'); run(`stormStart('quake')`); go(3); run('draw(); stormGround(); stormOver()'); if (run('storm.shook') || run('storm.run.flash.length')) fail('shakes or flashes with reduced motion'); go(60); if (run('stormBusy()')) fail('did not end with reduced motion'); run('calm.matches = false');
for (const bad_ of ['{', '[]', '{"damage":[{"x":"a"}]}', '{"damage":[{"x":1,"y":1,"w":1e9,"h":1,"u":1,"m":"roof"}],"kill":"yes"}', '{"damage":7}']) { run(`S.storm = ${JSON.stringify(bad_)}; storm.src = null; stormStep(.1)`); if (run('storm.damage.length') || run('storm.kill') || run('stormBusy()')) fail('a broken save did not start clean', bad_); }
run(`S.storm = ${JSON.stringify(JSON.stringify({ kill: true, damage: [{ x: 16, y: 16, w: 160, h: 128, u: 9e15, m: 'crack' }] }))}; storm.src = null; stormStep(.1)`); clock += 20 * 6e4; go(4); if (run('storm.damage.length')) fail('a repair far in the future never ends');
console.log(`storm test: ${bad} failed`); process.exit(bad ? 1 : 0);
