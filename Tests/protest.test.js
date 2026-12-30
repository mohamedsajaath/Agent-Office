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
// Protests: every cause brings people to the office door, they stand apart on free tiles, and they go home when it is over.
const toasts = []; c.toasted = t => toasts.push(t);
run(`toast = t => toasted(t); restore('{}');`);
run('folkSim = () => {}'); // no chance weddings or funerals here: they would hold a protest back
const DT = .05, agents = [0, 1, 2].map(i => ({ id: 'a' + i, kind: 'lead', parent: null, project: '/p/0', name: 'Agent ' + (i + 1), tool: 'Claude', type: 'developer', status: 'working', act: 'Editing', text: 'Editing', since: clock, tokens: 100 }));
let heat = 60, limits = [];
const feed = () => { c.next_ = { agents: agents.map(a => ({ ...a })), projects: [{ id: '/p/0', path: '/p/0', name: 'Shop', servers: [] }], heat: { chip: heat, level: 0 }, usage: { limits, today: 5000 } }; run('update(next_)'); };
let tick = 0; const play = secs => { for (let t = 0; t < secs; t += DT, tick++) { clock += DT * 1000; c.dt = DT; if (t === 0 || tick % 40 === 0) feed(); run('now += dt; step(dt)'); } };
const until = (what, secs) => { for (let t = 0; t < secs; t += 1) { if (run(what)) return true; play(1); } return !!run(what); };
const key = () => run('protest.on && protest.on.cause.key'), stuck = () => run(`[...ppl.out.values()].filter(w => w.role === 'protest').length`);
const wait10 = () => { clock += 11 * 6e4; play(4); };
function gathered(name) {
  if (!until(`protest.on && protest.on.ws.every(w => w.state === 'stay' && !w.path.length)`, 400)) return fail(name, 'not everybody arrived', run(`JSON.stringify(protest.on && protest.on.ws.map(w => [w.state, w.place, Math.round(w.x), Math.round(w.y)]))`));
  const ws = run(`protest.on.ws.map(w => ({ x: Math.round(w.x), y: Math.round(w.y), tx: Math.floor(w.x / T), ty: Math.floor((w.y - 6) / T), place: w.place, adult: folkStage(w.town) === 'adult', solid: place('street').solid[Math.floor((w.y - 6) / T) * place('street').w + Math.floor(w.x / T)] }))`);
  if (ws.length < 4 || ws.length > 8) fail(name, 'people', ws.length);
  if (new Set(ws.map(w => w.tx + '|' + w.ty)).size !== ws.length) fail(name, 'two on one tile');
  for (const w of ws) { if (w.place !== 'street' || w.solid || w.ty !== 8) fail(name, 'stands in a wrong place', JSON.stringify(w)); if (w.tx === 44 || w.tx === 45) fail(name, 'blocks the door'); if (!w.adult) fail(name, 'a child protests'); }
  if (run('protest.cops.length') !== 2) fail(name, 'no police standing by');
  if (run('protestBusy()')) { play(8); if (run('protestBusy()')) fail(name, 'still busy when everybody stands'); }
  if (run('ppl.out.size') > 16) fail(name, 'too many townspeople out', run('ppl.out.size'));
  run('draw()'); // signs and police must draw without an error
}
function over(name) {
  if (!until('!protest.on', 12)) return fail(name, 'did not end when the cause was gone');
  play(240); if (stuck()) fail(name, 'somebody still has the role', stuck()); if (run('protest.cops.length')) fail(name, 'the police never left');
}
feed(); play(30);
if (key()) fail('a protest without a cause', key());
// 1. the Mac is too hot
heat = 96; if (!until(`protest.on`, 12) || key() !== 'hot') fail('hot: no protest', key()); else { gathered('hot'); heat = 60; over('hot'); }
if (!toasts.some(t => /protesting/.test(t)) || !run(`ppl.news.some(n => /protest began/.test(n.x))`)) fail('no toast or news at the start');
if (!toasts.some(t => /protest is over/.test(t))) fail('no toast at the end');
// not again within ten minutes
heat = 96; play(20); if (key()) fail('a second protest within ten minutes'); heat = 60; play(8); wait10();
// 2. the plan is almost used up
limits = [{ name: 'Session', percent: 95 }]; if (!until(`protest.on`, 12) || key() !== 'tokens') fail('tokens: no protest', key()); else { gathered('tokens'); limits = []; over('tokens'); } limits = []; wait10();
// 3. an agent has waited for more than 15 minutes
agents[1].status = 'waiting'; agents[1].since = clock - 16 * 6e4; if (!until(`protest.on`, 12) || key() !== 'wait') fail('wait: no protest', key()); else { gathered('wait'); agents[1].status = 'working'; agents[1].since = clock; over('wait'); } agents[1].status = 'working'; wait10();
// 4. somebody is in jail until released
run(`police.job = { id: 'a0', why: 0, mins: 0 }; policeQuick()`); play(6);
if (run(`bots.get('a0').jail && bots.get('a0').jail.state`) !== 'in') fail('test: the agent is not in jail');
if (!until(`protest.on`, 12) || key() !== 'jail:a0') fail('jail: no protest', key()); else { gathered('jail'); if (!run(`protest.on.cause.chants.some(c => c.includes('Agent 1'))`)) fail('jail: the chant does not name the agent'); run(`jailFree('a0')`); over('jail'); }
// a sentence with an end only counts after 20 minutes
wait10(); run(`police.job = { id: 'a2', why: 1, mins: 45 }; policeQuick()`); play(20); if (key()) fail('jail: protest before 20 minutes'); clock += 21 * 6e4; play(8);
if (key() !== 'jail:a2') fail('jail: no protest after 20 minutes', key()); run(`jailFree('a2')`); over('jail 20'); wait10();
// 5. talking ends it, and the same cause stays quiet for 30 minutes
limits = [{ name: 'Session', percent: 97 }]; until('protest.on', 12); gathered('talk');
if (!run('protestTalk(protest.on.ws[0])') || !run('playTalk && playTalk.lines.length >= 2')) fail('talk did not open'); play(3); if (!key()) fail('ended while still talking');
run('playClose()'); play(1); if (key()) fail('talking did not end it'); if (!toasts.some(t => /after talking/.test(t))) fail('no toast after the talk');
play(240); if (stuck()) fail('talk: somebody still has the role');
clock += 12 * 6e4; play(20); if (key()) fail('came back within the 30 quiet minutes');
clock += 20 * 6e4; play(8); if (key() !== 'tokens') fail('did not come back after the quiet time', key());
// 6. they do not stay for ever
gathered('tired'); play(12 * 60 + 5); if (key()) fail('still there after 12 minutes'); play(240); if (stuck()) fail('tired: somebody still has the role'); limits = [];
// 7. with movement switched off there is only a note
clock += 45 * 6e4; play(8); run('calm.matches = true'); toasts.length = 0; heat = 96; play(15); if (key() || stuck()) fail('a protest although movement is off'); if (!toasts.some(t => /unhappy/.test(t))) fail('no note when movement is off');
run('calm.matches = false'); heat = 60; play(5);
// 8. two causes at once: one protest, the more pressing one
clock += 45 * 6e4; play(8); heat = 96; limits = [{ name: 'Session', percent: 99 }]; until('protest.on', 12); if (key() !== 'hot') fail('wrong cause first', key()); if (run('protest.on.ws.length') > 8) fail('two protests at once');
heat = 60; limits = []; over('two');
console.log(`protest test: ${toasts.length} notes, ${bad} failed`); process.exit(bad ? 1 : 0);
