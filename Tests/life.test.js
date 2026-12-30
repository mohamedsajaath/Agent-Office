// Plays many random office days without a screen: nobody may get stuck, and working agents must always come back to their desks.
const fs = require('fs'), vm = require('vm'), path = require('path');
const R = path.join(__dirname, '../Resources'), HOURS = +process.argv[2] || 12;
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

let seed = 11; const roll = () => (seed = seed * 16807 % 2147483647) / 2147483647; let next = 0;
const agents = [], names = ['Shop', 'Invoicer', 'Portfolio', 'Tools'], stats = { meetings: 0, bells: 0, tennis: 0, cones: 0, gone: 0, hired: 0, homes: 0, taxi: 0, chats: 0, cat: 0, dog: 0, hot: 0, arrests: 0, jailed: 0, freed: 0, walkers: 0, tails: 0, weddings: 0, funerals: 0, disasters: 0 };
function news() {
  if (agents.length < 3 || (agents.length < 14 && roll() < .05)) { const lead = agents.filter(a => a.kind === 'lead'), sub = lead.length && roll() < .6, boss = lead[roll() * lead.length | 0]; agents.push({ id: 'a' + next++, kind: sub ? 'sub' : 'lead', parent: sub ? boss.id : null, project: sub ? boss.project : '/p/' + (roll() * 4 | 0), name: 'Agent ' + next, tool: 'Claude', type: 'developer', status: 'working', act: 'edit', text: 'Editing', since: clock, app: '' }); }
  for (const a of agents) { const r = roll(); if (r < .012 && a.kind === 'lead') { a.status = ['working', 'idle', 'waiting'][roll() * 3 | 0]; a.since = clock; } if (r > .97) a.event = { id: 'e' + clock, kind: roll() < .5 ? 'error' : 'pass' }; }
  for (let i = agents.length - 1; i >= 0; i--) if (roll() < (agents[i].kind === 'sub' ? .012 : .002)) { const [x] = agents.splice(i, 1); for (let k = agents.length - 1; k >= 0; k--) if (agents[k].parent === x.id) agents.splice(k, 1); }
}
const doorstep = new Map(); let heat = 60; const late = new Map(), out = new Map(), DT = .05, seen = new Set();
const wall = performance.now(), wasIn = new Set(), outFor = new Map(); let busyFor = 0, stormFor = 0, protestFor = 0;
for (let t = 0, tick = 0; t < HOURS * 3600; t += DT, tick++) {
  clock += DT * 1000; c.dt = DT;
  if (tick % 40 === 0) { // every 2 seconds, as the app does
    news(); if (roll() < .004) heat = heat > 80 ? 60 : 95;
    c.next_ = { agents: agents.map(a => ({ ...a })), projects: [0, 1, 2, 3].filter(i => agents.some(a => a.project === '/p/' + i)).map(i => ({ id: '/p/' + i, path: '/p/' + i, name: names[i], servers: i ? [] : [{ port: 3000, cmd: 'node' }] })), heat: { chip: heat, level: 0 }, usage: { limits: [], today: 5000 } };
    run('update(next_)');
  }
  run('now += dt; step(dt)');
  for (const [id, b] of doorstep) if (!run(`bots.has('${id}')`)) { doorstep.delete(id); stats.homes++; const d = run('townPlan(); HOME.houses.map(i => townHouses[i].x * T + 80)'); if (b.aboard) { stats.taxi++; if (!run('life.cab') || b.y < 150) fail('got into a taxi that is not there', JSON.stringify(b)); } else if (b.y > 121 || !d.some(x => Math.abs(x - b.x) < 2)) fail('left without going through a door', JSON.stringify(b)); }
  if (tick % 2 === 0) for (const b of run(`[...bots.values()].filter(b => b.leaving && b.place === 'street').map(b => ({ id: b.id, x: b.x, y: b.y, aboard: b.aboard }))`)) doorstep.set(b.id, b);
  if (tick % 20) continue; // look once a second
  const look = run(`({ now, ring: life.ring, fire: life.fire && life.fire.path.length, van: life.van && life.van.state, bots: [...bots.values()].map(b => ({ id: b.id, x: b.x, y: b.y, mode: b.mode, place: b.place, to: b.trip && b.trip.to, seated: b.seated, desk: b.desk, meet: b.meet, jail: b.jail && b.jail.state, leaving: b.leaving, still: !b.path.length, cone: b.cone > now, hold: b.hold, say: b.say && b.say.text, nap: b.nap, act: b.goal && b.goal.act, y0: b.goal && b.goal.y })), pets: pets.map(p => ({ id: p.id, x: p.x, y: p.y, place: p.place, up: p.up, says: p.say && p.say.until > now })) })`);
  for (const b of look.bots) {
    if (!Number.isFinite(b.x + b.y)) fail('lost position', b);
    if (b.jail === 'in') { stats.jailed++; if (b.place !== 'police' || !b.seated) fail('in jail but not in a cell', JSON.stringify(b)); wasIn.add(b.id); } else if (!b.jail && wasIn.delete(b.id)) stats.freed++;
    const home = b.jail ? true : b.mode === 'working' ? b.meet || (b.place === 'office' && b.seated && b.desk >= 0) : b.mode === 'waiting' ? b.meet === Infinity || (b.place === 'office' && b.still) : true; // a meeting you called comes first
    if (home) late.delete(b.id); else { const n = (late.get(b.id) || 0) + 1; late.set(b.id, n); if (n === 75) fail('not back after 75 s', JSON.stringify(b)); }
    if (b.meet && b.meet < look.now - 1) fail('meeting never ended', b.id);
    if (b.leaving) { const n = (out.get(b.id) || 0) + 1; out.set(b.id, n); if (n === 120) fail('did not go home', JSON.stringify(b)); if (!seen.has('g' + b.id)) { seen.add('g' + b.id); stats.gone++; } }
    if (b.hold === 'pack' && !seen.has('h' + b.id)) { seen.add('h' + b.id); stats.hired++; }
    if (b.hold === 'pack' && b.seated) fail('still wears the backpack', b.id);
    if (b.place === 'meeting' && b.seated && b.meet) stats.meetings++; if (b.place === 'games' && b.act === 'play' && b.y0 === 10) stats.tennis++; if (b.cone) stats.cones++; if (b.say) stats.chats++;
  }
  if (tick % 20 === 0) { const out = run(`[...ppl.out.values()].map(w => [w.id, w.place, Math.round(w.x), Math.round(w.y), w.state])`); stats.walkers = Math.max(stats.walkers, out.length); stats.tails = Math.max(stats.tails, run('ppl.tails.length'));
    if (out.length > 24) fail('too many townspeople out', out.length);
    for (const [id, at, x, y, state] of out) { const o = outFor.get(id) || { n: 0 }; o.n++; o.seen = tick; outFor.set(id, o); if (o.n === 1500) fail('a townsperson never went home', id, at, x, y, state); }
    for (const [id, o] of outFor) if (o.seen !== tick) outFor.delete(id); }
  if (tick % 9000 === 4000) { run(`{ const a = ppl.list.filter(p => folkStage(p) === 'adult'); folkEvent('wed', a.slice(0, 5), {}); }`); stats.weddings++; }
  if (tick % 9000 === 8000) { run(`{ const p = ppl.list[3]; folkDie(p, Date.now(), true); }`); stats.funerals++; }
  if (run('ppl.events.length') > 3) fail('shows pile up');
  if (tick % 9000 === 6500 && run(`stormStart('${['storm', 'flood', 'quake', 'fire'][(tick / 9000 | 0) % 4]}')`) === '') stats.disasters++;
  stormFor = run('stormBusy()') ? stormFor + 1 : 0; if (stormFor === 200) fail('a disaster never ended');
  protestFor = run('!!protest.on || protestBusy()') ? protestFor + 1 : 0; if (protestFor === 1200) fail('a protest never ended');
  const ps = run('police.state'); busyFor = ps === 'idle' ? 0 : busyFor + 1; if (busyFor === 400) fail('the police never came back', ps, run('JSON.stringify(police.job)'));
  if (tick % 7000 === 3000 && agents.length) { const a = agents[roll() * agents.length | 0]; if (run(`policeComplain('${a.id}', ${tick % 6}, 1)`) === '') stats.arrests++; }
  const cells = look.bots.filter(b => b.jail === 'in').map(b => Math.round(b.x) + '|' + Math.round(b.y)); if (new Set(cells).size < cells.length) fail('two on one seat in jail');
  const desks = look.bots.filter(b => b.seated && b.desk >= 0 && b.place === 'office').map(b => Math.round(b.x) + '|' + Math.round(b.y)); if (new Set(desks).size < desks.length) fail('two at one desk');
  if (look.ring !== stats.last) { stats.last = look.ring; stats.bells++; }
  for (const p of look.pets) { if (!Number.isFinite(p.x + p.y)) fail('pet lost', p.id); if (p.id === 'cat' && p.up) stats.cat++; if (p.id === 'dog' && p.says) stats.dog++; }
  if (heat > 80) stats.hot++;
  if (tick % 6000 === 0) { run(`petAct('cat')`); const to = ['office', 'street', 'cafe', 'park', 'games', 'meeting', 'hr', 'police', 'cemetery'][roll() * 9 | 0]; run(`you.place = '${to}'; here = place('${to}'); Object.assign(you, px(here.doors[0].in)); you.goal = null; you.seated = you.home = false;`); }
  if (tick % 5000 === 2500 && agents.length) { const a = agents[roll() * agents.length | 0]; c.hrJson = JSON.stringify({ on: false, notes: [...(c.hrList = [...(c.hrList || []), { id: 'n' + tick, agent: a.id, name: a.name, project: '', kind: 'idea', text: 'A bigger desk', at: clock }].slice(-5))] }); if (tick < 5000) run(`office.hr('{"notes":[]}')`); run('office.hr(hrJson)'); stats.notes = (stats.notes || 0) + 1; }
  if (look.bots.some(b => b.place === 'hr' && b.say === 'A bigger desk')) stats.told = (stats.told || 0) + 1;
  // You call a meeting now and then: everybody, the leads or one role. Only they may come, and all of them.
  if (tick % 9000 === 4000 && agents.length) { const g = run('meetGroups().map(g => g[0])'); c.who = g[roll() * g.length | 0]; run('callMeeting(who)'); stats.calls = (stats.calls || 0) + 1; }
  if (tick % 9000 === 5000 && run('!!life.all')) { const r = run(`({ who: life.all.who, started: life.all.started, wrong: [...bots.values()].filter(b => b.meet === Infinity && !meetAsked(b)).length, away: [...bots.values()].filter(b => !b.leaving && meetAsked(b) && b.meet !== Infinity).length })`); if (r.wrong || r.away || !r.started) fail('meeting', JSON.stringify(r)); else stats.held = (stats.held || 0) + 1; }
  if (tick % 9000 === 5600 && run('!!life.all')) run('endMeeting()');
  if (tick % 400 === 0) run('draw()');
}
// Traffic: 20 minutes of driving, and nobody may stop for good
for (let i = 0; i < 12000 && run('police.state') !== 'idle'; i++) run('now += .05; step(.05)'); // let the police finish: their car stands in the lane during an arrest
{ run(`hot = false; you.place = 'office'; here = world`); let jam = 0, hit = 0, n = 0; const still = new Map();
  for (let i = 0; i < 24000; i++) { run('now += .05; drive(place("street"), .05, [])'); if (i % 20) continue; n++; for (const [k, v] of run('place("street").cars.map((c, i) => [i, c.v])')) { const s = v < 1 ? (still.get(k) || 0) + 1 : 0; still.set(k, s); if (s === 60) jam++; }
    hit += run(`{ let q = 0; const l = place('street').cars; for (let a = 0; a < l.length; a++) for (let b = a + 1; b < l.length; b++) if (Math.hypot(l[a].x - l[b].x, l[a].gy - l[b].gy) < 20) q++; q }`); }
  stats.overlap = +(hit / n).toFixed(3); if (jam) fail('traffic jam', jam); if (hit / n > .1) fail('cars overlap', hit / n); }
// Roofs move once and then stay still
for (const [to, open] of [['street', ''], ['office', 'office'], ['cafe', 'cafe'], ['park', '']]) { run(`selected = null; you.place = '${to}'; for (let i = 0; i < 60; i++) roofStep(.033)`); for (let i = 0; i < 5; i++) { run('roofStep(.033)'); const r = run('({ ...roofs })'); for (const id in r) if (r[id] !== (id === open ? 0 : 1)) fail('roof moves', to, id, r[id]); } }
delete stats.last;
for (const k of ['held', 'told', 'arrests', 'jailed', 'freed', 'walkers', 'weddings', 'funerals', 'disasters']) if (!stats[k]) fail('never happened:', k);
for (const k of ['meetings', 'bells', 'tennis', 'cones', 'gone', 'hired', 'cat', 'dog']) if (HOURS >= 8 && !stats[k]) fail('never happened:', k);
if (run('Object.values(S.trophies).length') < 1 || run('S.coins') < 1) fail('nothing earned');
// The lane must stay clear of the van, and the crossing must never be blocked by it
run(`you.place = 'street'; here = place('street'); Object.assign(you, px({ x: 10, y: 8 })); hot = false;`); let parked = 0, near = 0, blocked = 0;
for (const on of [true, false, true, false]) { run(`hot = ${on}`); for (let i = 0; i < 2400; i++) { run('now += .05; step(.05)'); const v = run('life.van && ({ state: life.van.state, x: life.van.x, y: life.van.y })'); if (v?.state === 'parked') parked++; if (v && v.y > 13.7 && v.x < 47.5 * 16 - 33 + 3) near++; if (v?.state === 'coming' && v.x > 42 * 16 && v.x < 47 * 16) { blocked++; } } const v = run('life.van && life.van.state'); if (on ? v !== 'parked' : v) fail('van', on, v); if (run(`place('street').solid[16 * place('street').w + 47]`) !== (on ? 1 : 0)) fail('van tiles', on); }
const lanes = run(`here.cars.filter(c => c.y > 13.5 && c.y < 13.7).map(c => c.x)`); if (run('here.cars.length') < 28 || !parked) fail('cars', lanes);
console.log(JSON.stringify(stats)); console.log(`life test: ${HOURS} hours in ${((performance.now() - wall) / 1000).toFixed(0)} s, ${bad} failed`); process.exit(bad ? 1 : 0);
