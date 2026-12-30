'use strict';
// The police: you complain at the station, a car fetches the agent, and it sits in a cell until its time is up or you let it out.
// Nothing here touches the real session, unless "Jail really pauses the agent" is on.
const COP = { stop: 51.5 * T, kerb: [50, 52, 51], bay: 108 * T, bayY: 15.3 * T, lane: 13 * T, walk: 100, seats: 6 };
const WHY = ['Broke the build', 'Too slow', 'Used too many tokens', 'Ignored me', 'Asked too many questions', 'No reason at all'];
const WHY_SAYS = ['You broke the build.', 'You are far too slow.', 'You used too many tokens.', 'You ignored the boss.', 'You ask too many questions.', 'The boss says so.'];
const TERMS = [[5, '5 minutes'], [10, '10 minutes'], [30, '30 minutes'], [0, 'Until I let them out']];
const PLEAS = ['I didn’t do it!', 'It was the other agent!', 'I want a lawyer.', 'But the tests passed!', 'I was only following the prompt.'];
const police = { jobs: [], job: null, state: 'idle', since: 0, car: null, y: COP.bayY, cops: [], tick: 0, why: 0, term: 10 };
Object.assign(CHIMES, { siren: [[660, 0, .24], [880, .24, .24], [660, .48, .24], [880, .72, .3]], cell: [[196, 0, .08], [131, .07, .22]] });
const COPLOOK = [{ team: 'police', skin: 1, hair: 1, cut: 4, legs: 2, glasses: false, beard: true }, { team: 'police', skin: 3, hair: 0, cut: 3, legs: 2, glasses: false, beard: false }];
function policeCops() {
  if (!police.cops.length) police.cops = place('police').posts.map((s, i) => ({ id: 'cop' + i, cop: true, name: 'Officer', look: COPLOOK[i], hat: 'police', place: 'police', path: [], dir: 'up', walked: 0, phase: i * 3, goal: s, ...px(s) }));
  return police.cops;
}
/** The officers who are in the place being drawn. */
function policeFolk() { return here && built.police ? policeCops().filter(c => c.place === here.id && !c.hidden) : []; }
const policeBusy = () => police.state !== 'idle';
const jailed = () => [...bots.values()].filter(b => b.jail);
// Seats are filled one cell after the other: 0, 1, 2 are the first seats of the three cells
const jailSpot = n => { const c = place('police').cells[n % 3]; return { cell: c, seat: c.seats[n / 3 | 0] }; };
function jailSeat() { const used = new Set(jailed().map(b => b.jail.seat)); for (let n = 0; n < COP.seats; n++) if (!used.has(n)) return n; return -1; }
const jailGate = (n, v) => { const h = place('police'), g = jailSpot(n).cell.gate; h.solid[g.y * h.w + g.x] = v; };
const jailLeft = id => { const t = S.jail[id] || 0; return t > 8e15 ? 'until you let them out' : `${Math.max(1, Math.ceil((t - Date.now()) / 6e4))} min left`; };

/** Sends the police for an agent. Returns '' when they are on their way, or why not. */
function policeComplain(id, why = 0, mins = 10) {
  const b = bots.get(id); if (!b || b.leaving) return 'That agent has gone home';
  if (b.jail || police.job?.id === id || police.jobs.some(j => j.id === id)) return 'The police already know';
  if (jailed().length + police.jobs.length + (police.job && !bots.get(police.job.id)?.jail ? 1 : 0) >= COP.seats) return 'The jail is full';
  police.jobs.push({ id, why, mins }); chime('siren'); return '';
}
function policeBlock(on) { const h = place('street'), [x, y, w, d] = h.bay; for (let j = y; j < y + d; j++) for (let i = x; i < x + w; i++) h.solid[j * h.w + i] = on ? 1 : 0; if (on && here === h && !you.seated && !free(you.x, you.y)) standUp(); }
const copsHome = () => policeCops().forEach((c, i) => { c.hidden = false; c.want = null; travel(c, 'police', place('police').posts[i]); });
function policeArrive(c) { c.dir = c.goal?.dir || c.dir; }
function policeRebuilt() { for (const c of police.cops) if (c.place === 'office') { c.path = []; c.trip = null; c.want = null; Object.assign(c, px(world.entrance)); } }

// ---------- Jail ----------
/** True while the police or the jail decide where this agent is. */
function jailHolds(b, instant) {
  if (!b.jail) { // locked up before the app was closed
    if (b.leaving || !(S.jail[b.id] > Date.now())) return false; const n = jailSeat(); if (n < 0) return false;
    b.jail = { state: 'in', seat: n, why: (S.jailWhy[b.id] || 0) % 100 }; b.desk = -1; travel(b, 'police', jailSpot(n).seat, true); return true;
  }
  if (instant && b.jail.state === 'caught') Object.assign(b, px(world.entrance)); // the office was built anew around it
  if (b.jail.state === 'taken') travel(b, 'street', { x: COP.kerb[2], y: 9, dir: 'down' }, instant);
  return true;
}
function jailArrive(b) {
  const J = b.jail;
  if (J.state === 'walk') { J.state = 'enter'; jailGate(J.seat, 0); go(b, jailSpot(J.seat).seat); jailGate(J.seat, 1); }
  else if (J.state === 'enter') jailShut(b);
  else if (J.state === 'leave') { b.jail = null; b.rush = b.mode !== 'idle'; listKey = ''; choose(b); }
}
function jailShut(b) {
  const J = b.jail, a = data.agents.find(a => a.id === b.id), real = S.jailPause && a?.tool === 'Claude' && a.kind === 'lead' && !a.paused && tellApp({ type: 'pause', id: b.id });
  J.state = 'in'; S.jail[b.id] = J.mins ? Date.now() + J.mins * 6e4 : 9e15; S.jailWhy[b.id] = J.why + (real ? 100 : 0); save();
  sfx('cell'); toast(`${b.name} is in jail`); listKey = ''; drawList(); drawCard(); if (policeOpen()) drawPolice();
}
/** Opens the cell. The agent walks out and goes back to what it was doing. */
function jailFree(id, note = '') {
  const b = bots.get(id), real = S.jailWhy[id] >= 100; delete S.jail[id]; delete S.jailWhy[id]; save(); if (real) tellApp({ type: 'resume', id });
  if (b?.jail?.state === 'in') { const n = b.jail.seat; b.jail.state = 'leave'; b.seated = false; jailGate(n, 0); go(b, jailSpot(n).cell.front); jailGate(n, 1); sfx('cell'); say(b, 'Free at last!', 2.4); if (note) toast(note); }
  listKey = ''; drawList(); drawCard(); if (policeOpen()) drawPolice();
}
/** The agent's session ended while the police had it. */
function jailGone(b) { if (!b.jail) return; b.jail = null; delete S.jail[b.id]; delete S.jailWhy[b.id]; save(); }
function jailClock() {
  for (const b of bots.values()) if (b.jail?.state === 'in' && Date.now() > S.jail[b.id]) jailFree(b.id, `${b.name} has served the time`);
  for (const id in S.jail) if (!bots.has(id) && !(S.jail[id] > Date.now())) { delete S.jail[id]; delete S.jailWhy[id]; }
  if (policeOpen() && document.activeElement?.tagName !== 'SELECT') drawPolice();
}
function jailVisit(n) {
  const b = jailed().find(b => b.jail.state === 'in' && b.jail.seat % 3 === n); if (!b) return toast('Nobody is in this cell');
  const a = data.agents.find(a => a.id === b.id), t = S.jail[b.id] > 8e15 ? 'Only you can let me out.' : `I get out in ${Math.max(1, Math.ceil((S.jail[b.id] - Date.now()) / 6e4))} minutes.`;
  playOpen(b.name, b.look, [`They say: “${WHY[b.jail.why].toLowerCase()}”. ${t}`, ...(a ? talkLines(a, data.projects, data.agents, Date.now()).slice(1) : [])], b);
}

// ---------- The arrest, step by step ----------
function policeStep(dt) {
  if (!world) return; const P = police, cars = place('street').cars;
  if (!P.job && !P.jobs.length && P.state === 'idle' && !P.cops.some(c => c.path.length)) { if ((P.tick += dt) > 1) { P.tick = 0; jailClock(); } return; }
  const cops = policeCops(), still = o => !o.path.length && !o.trip, go_ = s => { P.state = s; P.since = now; }, t = now - P.since;
  for (const c of cops) if (c.path.length && !(c.pause > now) && !waits(c, dt) && advance(c, COP.walk * dt)) arrive(c);
  if ((P.tick += dt) > 1) { P.tick = 0; jailClock(); }
  const j = P.job, b = j && bots.get(j.id), gone = !b || b.leaving;
  if (P.state === 'idle') {
    if (!P.jobs.length) return; P.job = P.jobs.shift();
    if (calm.matches || hidden) return policeQuick(); // nobody watches, or movement is switched off: straight to the cell
    cops.forEach((c, i) => travel(c, 'street', { x: 107 + i * 2, y: 16, dir: 'up' })); return go_('out');
  }
  if (P.state === 'out') { if (cops.every(c => c.place === 'street' && still(c)) || t > 45) { for (const c of cops) Object.assign(c, { hidden: true, path: [], trip: null, place: 'street' }); policeBlock(false); if (you.place === 'street' || you.place === 'police') sfx('door'); go_('pull'); } return; }
  if (P.state === 'pull') { // out of the bay and into the lane, when there is a gap
    const gap = !cars.some(c => Math.abs(c.gy - COP.lane) < 14 && c.x > COP.bay - 150 && c.x < COP.bay + 60);
    if (P.y > COP.lane + 22 || gap || t > 25) P.y = Math.max(COP.lane, P.y - dt * 42);
    if (P.y > COP.lane) return; cityPlan(); const l = city.loops[city.beat]; let at = 0, m = 1e9;
    for (let i = 0; i < l.length; i++) if (Math.abs(l[i].y - COP.lane) < 2 && Math.abs(l[i].x - COP.bay) < m) { m = Math.abs(l[i].x - COP.bay); at = i; }
    P.car = cityPut({ k: 'police', r: city.beat, d: at * 4, v: 20, max: 98, siren: true }); cars.push(P.car); if (you.place === 'street') chime('siren'); return go_('drive');
  }
  if (P.state === 'drive') {
    const c = P.car; if (!(levelCar(c) && Math.cos(c.h) < 0 && c.x <= COP.stop) && t < 90) return;
    if (gone) return go_('return'); // drives on, round and home
    c.hold = true; cops.forEach((o, i) => Object.assign(o, { hidden: false, place: 'street', x: c.x - 12 + i * 24, y: 9 * T + 14, dir: 'up', path: [], trip: null, want: null })); if (you.place === 'street') sfx('door'); return go_('fetch');
  }
  if (P.state === 'fetch') {
    if (gone) return policeBack(true);
    if (!j.caught && cops.some(c => c.place === b.place && Math.hypot(c.x - b.x, c.y - b.y) < 62)) policeCatch(b, j);
    const h = place(b.place), tx = clamp(b.x / T | 0, 0, h.w - 1), ty = clamp((b.y - 6) / T | 0, 0, h.h - 1), taken = [];
    cops.forEach((c, i) => { // each one to a free tile beside the agent, wherever it has gone
      const s = i ? 1 : -1, q = [[s, 1], [-s, 1], [0, 1], [s, 0], [-s, 0], [s * 2, 1], [0, 2], [0, -1], [s, -1]].map(([a, d]) => ({ x: tx + a, y: ty + d })).find(q => q.x >= 0 && q.y >= 0 && q.x < h.w && q.y < h.h && !h.solid[q.y * h.w + q.x] && !taken.includes(q.x + '|' + q.y)) || { x: tx, y: ty };
      taken.push(q.x + '|' + q.y); if (c.want?.place === b.place && c.want.x === q.x && c.want.y === q.y) return;
      c.want = { place: b.place, x: q.x, y: q.y }; travel(c, b.place, { x: q.x, y: q.y, dir: q.x < tx ? 'right' : q.x > tx ? 'left' : q.y > ty ? 'up' : 'down' });
    });
    const there = cops.every(c => c.place === b.place && still(c));
    if (t > 150 && !there) { if (!j.caught) policeCatch(b, j); cops.forEach((c, i) => Object.assign(c, { place: b.place, x: b.x + (i ? 18 : -18), y: b.y, path: [], trip: null })); }
    if (j.caught && (there || now - j.caught > 14 || t > 150)) { say(cops[0], `${WHY_SAYS[j.why]} You are under arrest.`, 3.2); cops.forEach(c => { c.path = []; c.trip = null; }); sfx('cell'); go_('cuff'); }
    return;
  }
  if (P.state === 'cuff') { if (gone) return policeBack(true); if (t < 3.2) return; Object.assign(b, { desk: -1, seated: false, rush: false, mood: null, nap: 0 }); b.jail.state = 'taken'; travel(b, 'street', { x: COP.kerb[2], y: 9, dir: 'down' }); b.pause = now + .6; policeBack(false); cops[1].pause = now + 1.2; return; }
  if (P.state === 'back') {
    if (gone) j.none = true;
    if (!((cops.every(c => c.place === 'street' && still(c)) && (j.none || (b.place === 'street' && still(b)))) || t > 120)) return;
    for (const c of cops) Object.assign(c, { hidden: true, path: [], trip: null, place: 'street' });
    if (!j.none) { b.jail.state = 'car'; Object.assign(b, { place: 'street', path: [], trip: null, seated: false }); } if (you.place === 'street') sfx('door');
    P.car.hold = false; return go_('return');
  }
  if (P.state === 'return') {
    const c = P.car; if (b?.jail?.state === 'car') { b.x = c.x; b.y = c.gy + 6; }
    if (!(levelCar(c) && Math.cos(c.h) > 0 && Math.abs(c.gy - COP.lane) < 3 && c.x >= COP.bay - 3 && c.x < COP.bay + 80) && t < 150) return;
    const i = cars.indexOf(c); if (i >= 0) cars.splice(i, 1); P.car = null; P.y = COP.lane; return go_('park');
  }
  if (P.state === 'park') {
    P.y = Math.min(COP.bayY, P.y + dt * 42); if (b?.jail?.state === 'car') { b.x = COP.bay; b.y = P.y + 6; } if (P.y < COP.bayY) return;
    policeBlock(true); cops.forEach((c, i) => Object.assign(c, { hidden: false, place: 'street', dir: 'down', ...px({ x: 106 + i * 4, y: 16 }) })); if (you.place === 'street') sfx('door');
    if (b?.jail?.state !== 'car') { copsHome(); P.job = null; return go_('idle'); }
    Object.assign(b, px({ x: 108, y: 16 })); b.jail.state = 'walk'; const front = jailSpot(b.jail.seat).cell.front; travel(b, 'police', front); b.pause = now + .6;
    travel(cops[0], 'police', { x: front.x + 1, y: 9, dir: 'up' }); travel(cops[1], 'police', place('police').posts[1]); return go_('lockup');
  }
  if (P.state === 'lockup') {
    if (!gone && b.jail?.state !== 'in' && t < 90) return;
    if (!gone && b.jail && b.jail.state !== 'in') { b.jail.state = 'enter'; b.trip = null; b.place = 'police'; go(b, jailSpot(b.jail.seat).seat, true); } // took too long: put it there
    else if (!gone) say(cops[0], 'Behave yourself.', 2.2);
    copsHome(); P.job = null; go_('idle');
  }
}
function policeCatch(b, j) {
  j.caught = now; b.jail = { state: 'caught', seat: jailSeat(), why: j.why, mins: j.mins }; Object.assign(b, { path: [], trip: null, meet: 0, nap: 0, bell: 0, hr: null, next: Infinity });
  say(b, PLEAS[hash(b.id + j.why) % PLEAS.length], 3); if (selected === b.id) drawCard();
}
function policeBack(none) { const P = police; P.job.none = none; policeCops().forEach((c, i) => { c.want = null; travel(c, 'street', { x: COP.kerb[i], y: 9, dir: 'down' }); }); P.state = 'back'; P.since = now; }
/** The same result without the show. */
function policeQuick() {
  const P = police, j = P.job, b = bots.get(j.id); P.job = null;
  if (!b || b.leaving || b.jail) return; b.jail = { state: 'enter', seat: jailSeat(), why: j.why, mins: j.mins };
  Object.assign(b, { path: [], trip: null, meet: 0, nap: 0, bell: 0, hr: null, desk: -1, mood: null, next: Infinity }); travel(b, 'police', jailSpot(b.jail.seat).seat, true);
}

// ---------- Drawing ----------
function policeDraw(at) {
  const P = police;
  if (here.id === 'street') {
    if (!P.car) carDraw(at, { k: 'police', x: COP.bay, gy: P.y, h: 0, v: 99, siren: P.state === 'pull' || P.state === 'park' });
    const c = P.car || { x: COP.bay, gy: P.y, h: 0 }, heads = [...(P.cops.some(o => o.hidden) ? [1, 3] : []), ...jailed().filter(b => b.jail.state === 'car').map(b => b.look.skin)];
    if (heads.length) at(c.gy + 11 + 12 * Math.abs(Math.sin(c.h)), () => heads.forEach((k, i) => { const n = [9, 2, -9][i]; rect(i < 2 ? '#1d2a4a' : '#2a211b', Math.round(c.x + Math.cos(c.h) * n) - 2, Math.round(c.gy + Math.sin(c.h) * n * .8) - 6, 4, 2); rect(SKINS[k % SKINS.length][0], Math.round(c.x + Math.cos(c.h) * n) - 2, Math.round(c.gy + Math.sin(c.h) * n * .8) - 4, 4, 3); }));
  }
  for (const b of bots.values()) if (b.jail && b.place === here.id && ['taken', 'walk', 'enter'].includes(b.jail.state) && b.dir !== 'up') at(b.y + 2, () => { const x = Math.round(b.x), y = Math.round(b.y); rect(LINE, x - 4, y - 14, 8, 4); rect('#c9cdcd', x - 3, y - 13, 2, 2); rect('#c9cdcd', x + 1, y - 13, 2, 2); rect('#8b9192', x - 1, y - 12, 2, 1); }); // handcuffs
}

// ---------- The front desk ----------
const policeOpen = () => $('cop').open;
function openPolice() { if (!data) return; if (!policeOpen()) $('cop').showModal(); drawPolice(); }
function drawPolice() {
  const P = police, body = $('copbody'), top = body.scrollTop, inside = jailed().filter(b => b.jail.state === 'in'), known = new Set([...P.jobs.map(j => j.id), ...(P.job ? [P.job.id] : []), ...jailed().map(b => b.id)]);
  const name = id => bots.get(id)?.name || 'the agent', row = (b, sub, button) => { const li = el('li'), d = el('div'); d.append(el('b', '', b.name), el('small', '', sub)); li.append(d, button); return li; };
  const pick_ = (label, list, value, set) => { const l = el('label', 'field', label), s = el('select'); for (const [v, t] of list) { const o = el('option', '', t); o.value = v; s.append(o); } s.value = value; s.onchange = () => set(+s.value); l.append(s); return l; };
  const two = el('div', 'two'); two.append(pick_('Complaint', WHY.map((w, i) => [i, w]), P.why, v => { P.why = v; }), pick_('Time in jail', TERMS, P.term, v => { P.term = v; }));
  const now_ = P.job ? { out: 'The officers are getting into the car.', pull: 'The police car is leaving the station.', drive: `On the way to ${name(P.job.id)}.`, fetch: `Looking for ${name(P.job.id)}.`, cuff: `${name(P.job.id)} is being arrested.`, back: `Bringing ${name(P.job.id)} to the car.` }[P.state] || `Driving ${name(P.job.id)} to the station.` : '';
  const free_ = [...bots.values()].filter(b => !b.leaving && !known.has(b.id)).sort((a, b) => a.name.localeCompare(b.name)), list = el('ul'), cells = el('ul');
  list.append(...free_.map(b => row(b, [data.projects.find(p => p.id === b.project)?.name, { working: 'working', waiting: 'needs you', idle: 'on a break' }[b.status]].filter(Boolean).join(', '), btn('Send the police', () => { const no = policeComplain(b.id, P.why, P.term); if (no) toast(no); drawPolice(); }, 'go'))));
  cells.append(...inside.map(b => row(b, `${WHY[b.jail.why]}, ${jailLeft(b.id)}`, btn('Let out', () => jailFree(b.id), 'link'))));
  const sw = bookSwitch('jailpause', 'Jail really pauses the agent', 'Off: only the little person is locked up and the real work goes on. On: the Claude session stops until it is let out', S.jailPause, v => { S.jailPause = v; save(); });
  body.replaceChildren(el('p', 'hint', 'Pick what the agent did and for how long, then send the police to fetch it.'), two,
    ...(now_ ? [el('p', 'now', now_ + (P.jobs.length ? ` ${many(P.jobs.length, 'more complaint')} waiting.` : '')), btn('Watch at the office', () => { $('cop').close(); visit('office'); }, 'link')] : []),
    el('h4', '', free_.length ? 'Who is it about?' : 'Nobody to complain about'), ...(free_.length ? [list] : [el('p', 'hint', bots.size ? 'Everybody is already with the police.' : 'No agents are in the office yet.')]),
    el('h4', '', inside.length ? `In jail (${inside.length} of ${COP.seats})` : 'The cells are empty'), ...(inside.length ? [cells] : []), sw);
  body.scrollTop = top;
}
$('copbtn').onclick = () => { $('copbtn').blur(); if (you.place === 'police') return openPolice(); if (fade || playing()) return; visit('police'); if (fade) fade.seat = place('police').spots.find(s => s.act === 'police'); };
$('copx').onclick = () => $('cop').close(); $('cop').addEventListener('pointerdown', e => { if (e.target === $('cop')) $('cop').close(); }); $('cop').addEventListener('close', () => document.activeElement?.blur?.());
