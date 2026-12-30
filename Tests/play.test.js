// The mini games can be won and lost, every duck can be reached, and agents say only what is in the data.
const fs = require('fs'), vm = require('vm'), path = require('path');
const g = new Proxy({}, { get: () => () => {}, set: () => true });
const el = () => ({ getContext: () => g, addEventListener() {} });
const c = vm.createContext({ console, Path2D: class { moveTo() {} lineTo() {} closePath() {} }, performance, document: { createElement: el, getElementById: el }, addEventListener() {}, matchMedia: () => ({ matches: false }), setTimeout, clearTimeout });
c.window = c;
for (const f of ['sprites', 'world', 'places', 'save', 'play', 'walk']) vm.runInContext(fs.readFileSync(path.join(__dirname, '../Resources', f + '.js'), 'utf8'), c);
const run = s => vm.runInContext(s, c); let bad = 0; const ok = (v, why) => { if (!v) { bad++; console.log('FAILED', why); } };
run(`var short = n => Math.round(n / 1000) + 'k', world = buildWorld([{id:'a',cols:2,rows:1},{id:'b',cols:3,rows:2}], 1.4); let seed = 7; var roll = () => (seed = seed * 16807 % 2147483647) / 2147483647;
var pong = (skill) => { const g = pongNew(roll); let t = 0; while (!g.over && t < 900) { pongStep(g, 1/30, skill ? { aim: g.y + (skill < 2 ? (roll() - .5) * 50 : Math.sin(t) * 9) } : {}); t += 1/30; } return [g.over, t, g.scoreMe, g.scoreThem]; };
var bug = (skill) => { const g = bugsNew(roll); let t = 0; while (!g.over && t < 900) { const b = g.bugs.reduce((a, b) => !a || b.y > a.y ? b : a, null); bugsStep(g, 1/30, skill && b ? { aim: b.x } : {}); t += 1/30; } return [g.over, t, g.score]; };`);
for (const [name, fn] of [['tennis', 'pong'], ['bugs', 'bug']]) {
  const count = s => { const n = { win: 0, lose: 0, '': 0 }; let t = 0; for (let i = 0; i < 200; i++) { const r = run(`${fn}(${s})`); n[r[0]]++; t += r[1]; } return { ...n, seconds: Math.round(t / 200) }; };
  const good = count(2), still = count(0); console.log(name, 'good player', good, 'nobody playing', still);
  ok(good.win > 100, name + ' can be won'); ok(still.lose > 190, name + ' is lost by standing still'); ok(!good[''] && !still[''], name + ' always ends');
}
ok(run(`{ const g = pongNew(() => .5); g.wait = 0; for (let i = 0; i < 40; i++) pongStep(g, .1, {}); Number.isFinite(g.x + g.y) }`), 'tennis copes with slow frames');
// ducks, in offices of many sizes
ok(run('DUCKS.length') === 12, '12 ducks'); ok(run('new Set(DUCKS.map(d => d.id)).size') === 12, 'duck names differ');
for (const owned of ['[]', "['plants','lights','neon','aquarium','roof']"]) for (let n = 0; n < 9; n++) {
  run(`world = buildWorld(Array.from({ length: ${n} }, (_, i) => ({ id: 'p' + i, cols: 2 + i % 3, rows: 1 + i % 2 })), 1.5, ${owned})`);
  for (const d of run('DUCKS.map(d => [d.id, duckTile(d)])')) ok(d[1], `duck ${d[0]} reachable, ${n} rooms`);
}
ok(run(`new Set(DUCKS.map(d => { const t = duckTile(d); return d.place + t.x + ',' + t.y; })).size`) === 12, 'no two ducks on one tile');
// words
const say = a => run(`talkLines(${JSON.stringify(a)}, [{ id: 'p', name: 'Invoicer' }], [{ id: 'boss', name: 'Billing' }], 10e6)`).join('\n');
const base = { id: 'x', project: 'p', kind: 'lead', tool: 'Claude', name: 'Billing', app: 'VS Code', since: 10e6 - 12 * 6e4 };
const a = say({ ...base, status: 'working', text: 'Editing a.php', steps: ['Reading b.php', 'Running tests'], today: 340000 });
ok(/Right now: editing a\.php\./.test(a) && /Before that: reading b\.php, then running tests\./.test(a) && /12 minutes/.test(a) && /340k/.test(a), 'working lines: ' + a);
ok(/I need you\. Has a question/.test(say({ ...base, status: 'waiting', text: 'Has a question for you' })), 'waiting'); ok(!/undefined|NaN|null/.test(say({ ...base, status: 'idle', text: 'Taking a break' })), 'idle without steps');
ok(/helping “Billing” on Invoicer/.test(say({ ...base, kind: 'sub', type: 'qa', parent: 'boss', status: 'working', text: 'Thinking' })), 'helper');
for (const [ms, t] of [[2e4, 'less than a minute'], [6e4, '1 minute'], [36e5, '1 hour'], [54e5, '1 hour and 30 minutes'], [1728e5, '2 days']]) ok(run(`playSpan(${ms})`) === t, 'time ' + t);
console.log(`play test: ${bad} failed`); process.exit(bad ? 1 : 0);
