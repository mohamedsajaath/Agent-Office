'use strict';
// The townspeople. Each one is born, grows up, may marry and have children, grows old and dies within ten real days.
// It is all game rules: no AI, no internet. Who is alive is worked out once a minute (and caught up after the app was closed);
// only the few who are out for a walk are moved and drawn. Everything is kept in the save as one piece of text, S.town.
const FOLK = {
  day: 864e5, start: 40, cap: 60, most: 120, floor: 24, // people at first, at most (until builders add homes), and when newcomers move in
  child: 2, old: 8, life: [8.5, 10], kids: 3, // days: grown up, old, how long a life lasts; children per couple
  wedEvery: 480, babyEvery: 240, babyGap: 8,  // minutes a single waits on average, minutes a couple waits, hours between babies
  out: 12, night: 2, plots: 12, wall: 60,     // walkers by day and by night, headstones, names on the wall
};
const FOLK_FIRST = ['Ana', 'Ben', 'Chloe', 'Dev', 'Elif', 'Femi', 'Grace', 'Hugo', 'Imani', 'Jonas', 'Kavya', 'Leo', 'Mina', 'Noor', 'Omar', 'Priya', 'Quinn', 'Rosa', 'Sami', 'Tara', 'Uma', 'Viktor', 'Wen', 'Ximena', 'Yusuf', 'Zoe', 'Aiko', 'Bram', 'Carmen', 'Dario', 'Esme', 'Farid', 'Greta', 'Hana', 'Ivo', 'Jade', 'Kofi', 'Lina', 'Mateo', 'Nia', 'Otto', 'Pia', 'Rafa', 'Sana', 'Theo', 'Vera'];
const FOLK_LAST = ['Silva', 'Okoro', 'Tanaka', 'Novak', 'Haddad', 'Lindgren', 'Perera', 'Moreau', 'Kaya', 'Banda', 'Rossi', 'Iyer', 'Costa', 'Petrov', 'Mbeki', 'Fernando', 'Larsen', 'Akhtar', 'Duarte', 'Nakamura'];
const FOLK_JOBS = ['Postman', 'Shopkeeper', 'Builder', 'Police officer', 'Dog walker', 'Street musician', 'Baker', 'Teacher', 'Gardener', 'Nurse'];
const FOLK_HATS = { Postman: 'cap', Builder: 'helmet', 'Police officer': 'police', Baker: 'chef' };
const FOLK_POST = [[44, 7], [5, 16], [44, 16], [85, 16], [99, 16]].map(([x, y]) => ({ x, y, dir: y > 10 ? 'down' : 'up' })); // the doors the postman calls at
const ppl = { src: null, list: [], graves: [], wall: [], news: [], at: 0, seq: 1, day: '', born: 0, died: 0, wed: 0, // saved
  out: new Map(), tails: [], events: [], tick: 0, spawn: 0, sel: 0, away: null };
Object.assign(CHIMES, { wedding: [[784, 0, .3], [988, .16, .3], [1175, .32, .5], [1568, .5, .7]], mourn: [[294, 0, .7], [247, .5, .9]], baby: [[1047, 0, .12], [1319, .12, .12], [1568, .24, .3]] });
const folkRand = (a, b) => a + Math.random() * (b - a), folkDice = n => Math.random() * n | 0;
const folkCap = () => Math.min(FOLK.most, FOLK.cap + (hook('siteHomes') || 0)); // every home the builders finish makes room for more people
const folkAge = (p, t = Date.now()) => (t - p.b) / FOLK.day;
const folkStage = (p, t) => { const a = folkAge(p, t); return a < FOLK.child ? 'child' : a < FOLK.old ? 'adult' : 'old'; };
const folkBy = i => ppl.list.find(p => p.i === i);
const folkName = p => `${p.n} ${p.f}`;
const folkDays = a => a < 1 ? `${Math.max(1, Math.round(a * 24))} h` : `${Math.floor(a)} ${Math.floor(a) === 1 ? 'day' : 'days'}`;
const folkKids = p => ppl.list.filter(c => c.pa?.includes(p.i));
const folkKin = (a, b) => a.pa?.includes(b.i) || b.pa?.includes(a.i) || !!(a.pa && b.pa && a.pa.some(x => b.pa.includes(x)));
const folkNews = (t, x) => { ppl.news.unshift({ t, x }); ppl.news.length = Math.min(ppl.news.length, 30); };

// ---------- Lives ----------
function folkNew(t, age, family, parents) {
  const k = folkDice(1e6), life = folkRand(...FOLK.life), a = Math.min(age, life - .3);
  const p = { i: ppl.seq++, n: FOLK_FIRST[folkDice(FOLK_FIRST.length)], f: family || FOLK_LAST[folkDice(FOLK_LAST.length)], b: Math.round(t - a * FOLK.day), d: Math.round(life * FOLK.day), k, sk: k % 5, j: folkDice(FOLK_JOBS.length), h: folkDice(4), m: 0, c: 0, lk: 0 };
  if (parents) { p.pa = parents.map(x => x.i); p.sk = parents[folkDice(2)].sk; p.h = parents[0].h; }
  ppl.list.push(p); return p;
}
/** The first people of the town: couples, some with children, and a few on their own. */
function folkFound(t) {
  Object.assign(ppl, { list: [], graves: [], wall: [], news: [], seq: 1, day: '', born: 0, died: 0, wed: 0, at: t });
  for (let n = 0; n < 12; n++) {
    const a = folkNew(t, folkRand(2.4, 7.4)), b = folkNew(t, folkRand(2.4, 7.4)); a.m = b.i; b.m = a.i; b.h = a.h;
    const max = Math.min(folkAge(a, t), folkAge(b, t)) - FOLK.child - .1;
    if (n < 10 && max > .2) for (let k = n < 2 ? 2 : 1; k--;) { folkNew(t, folkRand(.05, Math.min(1.9, max)), a.f, [a, b]); a.c++; b.c++; }
    a.lk = b.lk = t - folkRand(0, FOLK.babyGap) * 36e5;
  }
  while (ppl.list.length < FOLK.start) folkNew(t, folkRand(2.1, 8.4));
  folkNews(t, `The town was founded with ${ppl.list.length} people`);
}
function folkDie(p, t, live) {
  ppl.list.splice(ppl.list.indexOf(p), 1); const mate = folkBy(p.m); if (mate) mate.m = 0;
  let g = 0; const used = new Set(ppl.graves.map(x => x.g)); while (used.has(g)) g++;
  if (g >= FOLK.plots) { const old = ppl.graves.shift(); g = old.g; ppl.wall.unshift(`${old.n}, ${folkDays((old.d - old.b) / FOLK.day)}`); ppl.wall.length = Math.min(ppl.wall.length, FOLK.wall); }
  ppl.graves.push({ n: folkName(p), b: p.b, d: t, g }); ppl.died++; folkNews(t, `${folkName(p)} died, aged ${folkDays((t - p.b) / FOLK.day)}`);
  if (ppl.sel === p.i) ppl.sel = 0;
  if (!live) return;
  const w = ppl.out.get(p.i); if (w) { ppl.out.delete(p.i); ppl.tails = ppl.tails.filter(x => x.lead !== w && x.p !== p); }
  toast(`${folkName(p)} has died, aged ${folkDays((t - p.b) / FOLK.day)}`); chime('mourn');
  const family = [mate, ...folkKids(p), ...(p.pa || []).map(folkBy)].filter(Boolean), others = ppl.list.filter(x => !family.includes(x) && folkStage(x, t) !== 'child');
  folkEvent('fun', [...family, ...others.sort(() => Math.random() - .5)].slice(0, 4), { g, name: p.n });
}
function folkWed(a, b, t, live) {
  a.m = b.i; b.m = a.i; b.h = a.h; a.lk = b.lk = t - (FOLK.babyGap - 3) * 36e5; ppl.wed++; folkNews(t, `${folkName(a)} and ${folkName(b)} got married`);
  if (!live) return;
  toast(`${folkName(a)} and ${folkName(b)} are getting married in the park`);
  const guests = [...(a.pa || []), ...(b.pa || [])].map(folkBy).filter(Boolean), more = ppl.list.filter(x => x !== a && x !== b && !guests.includes(x)).sort(() => Math.random() - .5);
  folkEvent('wed', [a, b, ...[...guests, ...more].slice(0, 4)], {});
}
function folkBirth(a, b, t, live) {
  const c = folkNew(t, 0, a.f, [a, b]); a.c++; b.c++; a.lk = b.lk = t; ppl.born++; folkNews(t, `${c.n} ${c.f} was born to ${a.n} and ${b.n}`);
  if (live) { toast(`${a.n} and ${b.n} ${a.f} had a baby: ${c.n}`); chime('baby'); }
}
/** One round of the town's life: "mins" minutes have passed and it is now "t". */
function folkSim(t, mins, live) {
  const day = new Date(t).toDateString(); if (day !== ppl.day) { ppl.day = day; ppl.born = ppl.died = ppl.wed = 0; }
  const chance = every => Math.random() < 1 - Math.pow(1 - 1 / every, mins);
  for (const p of [...ppl.list]) if (t - p.b >= p.d) folkDie(p, t, live);
  const grown = p => folkStage(p, t) === 'adult', single = ppl.list.filter(p => grown(p) && !p.m);
  if (single.length > 1 && chance(FOLK.wedEvery / (single.length / 2))) { const a = single[folkDice(single.length)], rest = single.filter(b => b !== a && !folkKin(a, b)), b = rest[folkDice(rest.length)]; if (b) folkWed(a, b, t, live); }
  for (const a of [...ppl.list]) {
    const b = a.m > a.i && grown(a) && folkBy(a.m);
    if (b && grown(b) && a.c < FOLK.kids && b.c < FOLK.kids && ppl.list.length < folkCap() && t - a.lk > FOLK.babyGap * 36e5 && chance(FOLK.babyEvery)) folkBirth(a, b, t, live);
  }
  if (ppl.list.length < FOLK.floor && chance(20)) { const p = folkNew(t, folkRand(2.1, 4)); folkNews(t, `${folkName(p)} moved to town`); if (live) toast(`${folkName(p)} moved to town`); }
  hook('siteSim', t, mins, live); ppl.at = t;
}
function folkSave() { const { list, graves, wall, news, at, seq, day, born, died, wed } = ppl; S.town = JSON.stringify({ v: 1, list, graves, wall, news, at, seq, day, born, died, wed }); save(); folkLine(); }
function folkLoad() {
  ppl.src = S; ppl.out.clear(); ppl.tails = []; ppl.events = []; ppl.sel = 0; const t = Date.now(), num = Number.isFinite;
  let d = null; try { d = JSON.parse(S.town || 'null'); } catch { /* start a new town */ }
  const ok = d && Array.isArray(d.list) && d.list.length && d.list.every(p => p && typeof p.n === 'string' && typeof p.f === 'string' && num(p.i) && num(p.b) && num(p.d) && num(p.k)) && num(d.at) && num(d.seq);
  if (!ok) { folkFound(t); return folkSave(); }
  Object.assign(ppl, { list: d.list, at: Math.min(d.at, t), seq: d.seq, day: String(d.day || ''), born: +d.born || 0, died: +d.died || 0, wed: +d.wed || 0,
    graves: (Array.isArray(d.graves) ? d.graves : []).filter(g => g && typeof g.n === 'string' && num(g.b) && num(g.d) && num(g.g)).slice(-FOLK.plots),
    wall: (Array.isArray(d.wall) ? d.wall : []).filter(x => typeof x === 'string').slice(0, FOLK.wall), news: (Array.isArray(d.news) ? d.news : []).filter(n => n && num(n.t) && typeof n.x === 'string').slice(0, 30) });
  for (const p of ppl.list) { p.sk = (p.sk ?? p.k) % 5; p.j = (p.j || 0) % FOLK_JOBS.length; p.h = (p.h || 0) % 4; p.m ||= 0; p.c ||= 0; p.lk ||= 0; }
  folkCatchUp(t);
}
/** The time the app was closed (or asleep) is lived through in steps of ten minutes, at most ten days of it. */
function folkCatchUp(t) {
  const gap = t - ppl.at; if (gap < 9e4) return;
  const was = { n: ppl.news.length ? ppl.news[0].t : 0, born: 0, died: 0, wed: 0 }, count = () => ppl.news.filter(n => n.t > was.n);
  for (let at = Math.max(ppl.at, t - 10 * FOLK.day); at < t;) { const next = Math.min(t, at + 6e5); folkSim(next, (next - at) / 6e4, false); at = next; }
  const news = count(), n = w => news.filter(x => x.x.includes(w)).length, parts = [[n('was born'), 'born'], [n('died'), 'died'], [n('got married'), 'married']].filter(x => x[0]).map(([k, w]) => `${k} ${w}`);
  if (parts.length && gap > 12e5) ppl.away = `While you were away: ${parts.join(', ')}`;
  folkSave();
}

// ---------- People out for a walk ----------
function folkLook(p) { const l = lookFor('t' + p.k, 'c' + p.k % 8), s = folkStage(p); l.skin = p.sk; if (s === 'old') l.hair = 5; if (s === 'child') l.beard = l.glasses = false; return l; }
function folkSpawn(p) {
  const had = ppl.out.get(p.i); if (had) return had;
  townPlan(); const s = folkStage(p), job = s === 'adult' ? FOLK_JOBS[p.j] : '', x = townHouses[HOME.houses[p.h % 4]].x * T + 80;
  const w = { id: 't' + p.i, town: p, name: p.n, look: folkLook(p), hat: FOLK_HATS[job] || '', kid: s === 'child', slow: s === 'old', job, place: 'street', x, y: HOME.in, hx: x, path: [], dir: 'down', walked: 0, phase: Math.random() * 9, goal: null, trip: null, state: 'stay', until: 0, stops: 1 + folkDice(3), hold: '', act: '' };
  ppl.out.set(p.i, w); return w;
}
function folkTaken(s, at) { for (const o of ppl.out.values()) if ((o.trip ? o.trip.to : o.place) === at && lifeSame(o.trip ? o.trip.goal : o.goal, s)) return true; return false; }
function folkSpot(to) {
  const h = place(to);
  if (to === 'street') { for (let n = 0; n < 14; n++) { const s = { x: 4 + folkDice(STREET_E - 6), y: [8, 15, 16][folkDice(3)], dir: 'down' }; if (!h.solid[s.y * h.w + s.x] && !lifeTaken(s, to)) return s; } return null; }
  const free = h.spots.filter(s => (!s.act || ['coffee', 'water', 'soda', 'grave'].includes(s.act)) && !s.pose && !lifeTaken(s, to));
  return free[folkDice(free.length)] || null;
}
function folkGo(w, to, s, secs, act = '') { w.state = 'walk'; w.stay = secs; w.act = act; w.stuck = 0; travel(w, to, s); }
function folkHome(w) { w.state = 'home'; w.hold = w.act = ''; w.stuck = 0; travel(w, 'street', { x: w.hx < 44 * T ? 2 : STREET_E, y: 8, dir: 'up' }); }
function folkNext(w) {
  if (w.role) return; if (w.stops-- <= 0) return folkHome(w);
  const r = Math.random();
  if (w.job === 'Postman' && r < .75) { w.round = (w.round ?? -1) + 1; if (w.round < FOLK_POST.length) { w.hold = 'box'; w.stops = Math.max(w.stops, 1); return folkGo(w, 'street', FOLK_POST[w.round], 3.5); } w.hold = ''; }
  if (w.job === 'Street musician' && r < .6) { const s = folkSpot('street'); if (s) return folkGo(w, 'street', s, folkRand(50, 90), 'music'); }
  const to = w.kid ? (r < .75 ? 'park' : 'street') : r < .38 ? 'park' : r < .58 ? 'cafe' : r < .9 ? 'street' : r < .97 ? 'cemetery' : 'police', s = folkSpot(to);
  if (!s) return folkHome(w); folkGo(w, to, s, folkRand(14, 45));
}
function folkArrive(w) {
  if (w.state === 'home') { w.state = 'in'; w.path = [{ x: w.hx, y: HOME.walk }, { x: w.hx, y: HOME.step }, { x: w.hx, y: HOME.in }]; return; }
  if (w.state === 'in') return void ppl.out.delete(w.town.i);
  w.state = 'stay'; w.until = w.role ? Infinity : now + w.stay;
  if (w.goal?.act === 'grave' && !w.role && ppl.graves.some(g => g.g === w.goal.n) && Math.random() < .5) say(w, 'Rest well.', 2.4);
}
/** Somebody or something that walks behind one of the people: a child, or the dog walker's dog. */
function folkTail(w, kind, p) { ppl.tails.push({ id: 'tail' + w.id + kind, kind, lead: w, p, name: p?.n, look: p && folkLook(p), kid: true, place: w.place, x: w.x, y: w.y, dir: 'down', path: [], walked: 0, phase: 0, moving: false }); }
const folkOut = () => [...ppl.out.values()];
const folkBusy = () => ppl.events.length > 0; // a stroll looks fine at the slow frame rate, so only a wedding or a funeral asks for the fast one
const folkNight = () => { const h = new Date().getHours(); return h >= 22 || h < 6; };

function folkStep(dt) {
  if (!world || typeof S === 'undefined' || !data) return;
  if (ppl.src !== S) folkLoad();
  if ((ppl.tick += dt) >= 2) { // the town's own clock is the real one
    ppl.tick = 0; const t = Date.now(), mins = (t - ppl.at) / 6e4;
    if (mins > 15 || mins < 0) { ppl.at = Math.min(ppl.at, t); folkCatchUp(t); } else if (mins >= 1) { folkSim(t, mins, true); folkSave(); if ($('townbox').open) drawTown(); }
    if (ppl.away && !hidden) { toast(ppl.away); ppl.away = null; } if (!$('townline').firstChild) folkLine();
  }
  if (calm.matches || hidden) { if (ppl.out.size) { ppl.out.clear(); ppl.tails = []; } ppl.events = []; return; } // nobody watches, or movement is switched off
  for (const w of ppl.out.values()) {
    if (w.path.length) { w.stuck = 0; if (!waits(w, dt) && advance(w, CONFIG.walk * dt * (w.role ? 1.5 : w.kid ? 1.2 : w.slow ? .6 : .9))) arrive(w); }
    else if (w.state === 'stay') { if (now > w.until) folkNext(w); }
    else if ((w.stuck += dt) > 3) ppl.out.delete(w.town.i); // lost its way: back home
  }
  ppl.tails = ppl.tails.filter(t => ppl.out.get(t.lead.town.i) === t.lead);
  for (const t of ppl.tails) {
    const w = t.lead; if (t.place !== w.place) { const [a, b] = shift(t.place, w.place); t.x += a; t.y += b; t.place = w.place; }
    const dx = w.x - t.x, dy = w.y - t.y, d = Math.hypot(dx, dy), gap = t.kind === 'dog' ? 19 : 15; t.moving = d > gap + 1;
    if (d > 240) { t.x = w.x; t.y = w.y; } else if (t.moving) { const s = Math.min(d - gap, CONFIG.walk * dt * 1.6); t.x += dx / d * s; t.y += dy / d * s; t.walked += s; t.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'; }
  }
  if ((ppl.spawn -= dt) < 0) {
    ppl.spawn = folkRand(2.5, 6); const want = folkNight() ? FOLK.night : Math.min(FOLK.out, Math.ceil(ppl.list.length / 4)), home = ppl.list.filter(p => !ppl.out.has(p.i) && !ppl.tails.some(t => t.p === p));
    if (ppl.out.size < want && home.length) {
      const p = home[folkDice(home.length)], w = folkSpawn(p); folkNext(w);
      if (w.job === 'Dog walker') folkTail(w, 'dog');
      else if (!w.kid && Math.random() < .4) { const c = folkKids(p).find(c => folkStage(c) === 'child' && home.includes(c)); if (c) folkTail(w, 'kid', c); }
    }
  }
  folkShows();
}

// ---------- Weddings and funerals ----------
const FOLK_WED = [{ x: 19, y: 14, ox: -7, dir: 'right' }, { x: 19, y: 14, ox: 7, dir: 'left' }, { x: 18, y: 16, dir: 'up' }, { x: 20, y: 16, dir: 'up' }, { x: 17, y: 15, dir: 'right' }, { x: 22, y: 16, dir: 'up' }];
function folkEvent(kind, who, more) {
  if (calm.matches || hidden || !who.length) return;
  let spots = FOLK_WED, to = 'park';
  if (kind === 'fun') { const h = place('cemetery'), s = h.spots.find(s => s.act === 'grave' && s.n === more.g); to = 'cemetery'; spots = [[0, 0], [-1, 0], [1, 0], [0, 1], [-1, 1], [1, 1]].map(([a, b]) => ({ x: s.x + a, y: s.y + b, dir: 'up' })).filter(q => q.x > 1 && q.y < h.h - 1 && !h.solid[q.y * h.w + q.x]); }
  const ws = who.slice(0, spots.length).map((p, i) => { const w = folkSpawn(p); ppl.tails = ppl.tails.filter(t => t.lead !== w); w.role = kind; w.stops = 0; w.hold = ''; w.seated = false; folkGo(w, to, spots[i], 0); return w; });
  ppl.events.push({ kind, ws, t0: now, show: 0, ...more });
}
function folkShows() {
  for (const e of [...ppl.events]) {
    const here_ = e.ws.filter(w => ppl.out.get(w.town.i) === w), lead = e.kind === 'wed' ? e.ws.slice(0, 2) : e.ws.slice(0, 1), end = () => { for (const w of here_) { w.role = null; w.stops = folkDice(2); w.until = now + folkRand(1, 5); } ppl.events.splice(ppl.events.indexOf(e), 1); };
    if (!lead.every(w => here_.includes(w))) { end(); continue; }
    if (!e.show) {
      if (!(lead.every(w => w.state === 'stay') || now - e.t0 > 150)) continue;
      for (const w of here_) if (w.state !== 'stay') { w.trip = null; w.path = []; w.place = e.kind === 'wed' ? 'park' : 'cemetery'; Object.assign(w, px(w.goal)); w.dir = w.goal.dir; w.state = 'stay'; w.until = Infinity; } // late: be there
      e.show = now;
      if (e.kind === 'wed') { say(lead[0], 'I do!', 3); lead[1].say = { text: 'I do!', from: now + 1.4, until: now + 4.5 }; if (you.place === 'park' || you.place === 'cemetery') chime('wedding'); for (const w of here_.slice(2)) w.hold = 'clap'; for (let i = 0; i < 40; i++) life.bits.push({ place: 'park', x: lead[0].x + 7, y: lead[0].y - 34, vx: folkRand(-50, 50), vy: folkRand(-90, -25), c: ['#f3f0e8', '#e0699f', '#f7cb74', '#bfa5ef'][i % 4], until: now + folkRand(1.4, 2.6) }); }
      else say(lead[0], `Goodbye, ${e.name}.`, 4);
    } else if (now - e.show > (e.kind === 'wed' ? 14 : 22)) end();
  }
}

// ---------- Drawing ----------
const folkStone = lazy(16, 22, p => { p('rgba(0,0,0,.25)', 1, 19, 15, 3); p(LINE, 2, 2, 12, 19); p(LINE, 4, 0, 8, 3); p('#8f8b7f', 3, 3, 10, 17); p('#8f8b7f', 5, 1, 6, 2); p('#aeaba0', 3, 3, 2, 15); p('#aeaba0', 5, 1, 3, 1); p('#5f5b53', 6, 6, 5, 1); p('#5f5b53', 5, 9, 6, 1); p('#5f5b53', 6, 12, 4, 1); p('#6d695f', 3, 18, 10, 2); });
const folkPosy = lazy(12, 7, p => { p('#446b2b', 2, 4, 8, 3); for (const [x, c] of [[1, '#e0699f'], [5, '#f3e2b8'], [8, '#9b78dc']]) { p(c, x, 1, 3, 3); p('#e8a93a', x + 1, 2, 1, 1); } });
function folkSmall(b, f) { ctx.save(); ctx.translate(Math.round(b.x), Math.round(b.y)); ctx.scale(.74, .74); ctx.translate(-Math.round(b.x), -Math.round(b.y)); f(); ctx.restore(); }
function folkDraw(at, s) {
  if (here.id === 'cemetery') for (const g of ppl.graves) { const q = here.plots[g.g]; if (q) at((q.y + 1) * T - 2, () => { img(folkStone(), q.x * T, (q.y + 1) * T - 23); if (Date.now() - g.d < FOLK.day) img(folkPosy(), q.x * T + 2, (q.y + 1) * T - 4); }); }
  for (const w of [...ppl.out.values(), ...ppl.tails]) if (w.place === here.id) at(w.y + 1, () => {
    const f = lifeFade(w); if (f <= 0) return; ctx.globalAlpha = f;
    if (w.kind === 'dog') { const c = petSprite('dog', w.dir === 'left' ? 'left' : 'right', 'walk', w.moving ? 1 + (w.walked / 7 | 0) % 2 : 0, ''); ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(w.x, w.y - 1, 9, 2.5, 0, 0, 7); ctx.fill(); img(c, Math.round(w.x) - 13, Math.round(w.y) - 19); }
    else if (w.kid) folkSmall(w, () => drawBot(w)); else drawBot(w);
    ctx.globalAlpha = 1; const x = Math.round(w.x), y = Math.round(w.y) - 34;
    if (w.town?.i === ppl.sel) { ctx.strokeStyle = LIME; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(w.x, w.y - .5, 12, 4.5, 0, 0, 7); ctx.stroke(); }
    if (w.act === 'music' && w.state === 'stay') for (const k of [0, 1]) { const t = (s * .6 + k / 2) % 1, nx = x + (k ? 13 : -17), ny = y + 6 - Math.round(t * 13), c = k ? '#f7cb74' : '#f3f0e8'; rect(c, nx, ny + 4, 3, 2); rect(c, nx + 2, ny, 1, 5); rect(c, nx + 3, ny, 2, 1); }
  });
  for (const e of ppl.events) if (e.kind === 'wed' && e.show && here.id === 'park') at(e.ws[0].y + 3, () => { for (const k of [0, 1, 2]) { const t = (s * .5 + k / 3) % 1, x = Math.round(e.ws[0].x + 7 + [-9, 0, 9][k] + Math.sin(t * 6 + k) * 2), y = Math.round(e.ws[0].y - 40 - t * 18); ctx.globalAlpha = 1 - t; rect('#e0699f', x - 2, y, 2, 2); rect('#e0699f', x + 1, y, 2, 2); rect('#e0699f', x - 2, y + 1, 5, 2); rect('#e0699f', x - 1, y + 3, 3, 1); rect('#e0699f', x, y + 4, 1, 1); } ctx.globalAlpha = 1; });
}
function folkTags() {
  if (here.id === 'street') { const b = here.items.find(i => i.kind === 'board'); if (b && ppl.list.length) tag(toX((b.x + .5) * T), toY((b.y + 1) * T - 36), many(ppl.list.length, 'person', 'people'), LIME); }
  for (const w of ppl.out.values()) if (w.place === here.id && lifeFade(w) > .9 && (cam.z >= 1.7 || w.town.i === ppl.sel)) tag(toX(w.x), toY(w.y - (w.kid ? 28 : 37)), w.name, '#6f8aa0', { on: w.town.i === ppl.sel });
}
function folkOver() { for (const w of ppl.out.values()) if (w.place === here.id && w.say && (w.say.from ?? 0) <= now && w.say.until > now) lifeBubble(toX(w.x), toY(w.y - 36) - clamp(cam.z * 6, 10, 14) * 1.65 - 2, w.say.text); }
/** A click on one of the people opens what is known about them. */
function folkPick(mx, my) {
  let hit = null, low = -1e9;
  for (const w of ppl.out.values()) { if (!joined(w.place) || !joined(you.place) || roofed(w.place)) continue; const [a, c] = w.place === you.place ? [0, 0] : shift(w.place, you.place), x = w.x + a, y = w.y + c; if (Math.abs(mx - toX(x)) < 12 * cam.z && my > toY(y - 36) && my < toY(y + 6) && y > low) { hit = w; low = y; } }
  if (!hit) return false; ppl.sel = hit.town.i; openTown(); return true;
}
function folkGrave(n) { const g = ppl.graves.find(g => g.g === n), d = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); toast(g ? `${g.n}. ${d(g.b)} to ${d(g.d)}, lived ${folkDays((g.d - g.b) / FOLK.day)}` : 'Nobody lies here yet'); }

// ---------- The town's book ----------
function folkLine() { const b = $('townline'); if (b && ppl.list.length) b.replaceChildren('Town: ', el('b', '', many(ppl.list.length, 'person', 'people')), `, ${ppl.born} born and ${ppl.died} died today`); }
function folkWhere(p) { const w = ppl.out.get(p.i), t = ppl.tails.find(t => t.p === p); return w ? (w.state === 'home' || w.state === 'in' ? 'walking home' : w.role === 'wed' ? 'at a wedding' : w.role === 'fun' ? 'at a funeral' : `out, ${w.place === 'street' ? 'on the street' : 'at the ' + PLACES[w.place].toLowerCase()}`) : t ? 'out with a parent' : 'at home'; }
function openTown(part) { if (ppl.src !== S) return; if (!$('townbox').open) $('townbox').showModal(); drawTown(); if (part) $('townbody').querySelector('#town-' + part)?.scrollIntoView(); }
function drawTown() {
  const body = $('townbody'), top = body.scrollTop, t = Date.now(), sum = el('div', 'sum'), sel = folkBy(ppl.sel);
  for (const [n, l] of [[ppl.list.length, 'people'], [ppl.born, 'born today'], [ppl.died, 'died today'], [ppl.wed, ppl.wed === 1 ? 'wedding today' : 'weddings today']]) { const d = el('div'); d.append(el('b', '', n), l); sum.append(d); }
  const line = p => `${{ child: 'Child', adult: FOLK_JOBS[p.j], old: 'Retired' }[folkStage(p, t)]}, ${folkDays(folkAge(p, t))} old`, names = l => l.map(p => p.n).join(', ');
  const row = (p, sub) => { const li = el('li'), d = el('div'); d.append(el('b', '', folkName(p)), el('small', '', sub)); li.append(d, btn('See', () => { ppl.sel = p.i; drawTown(); body.scrollTop = 0; }, 'link')); return li; };
  const out = [sum];
  if (sel) {
    const box = el('div', 'who'), mate = folkBy(sel.m), kids = folkKids(sel), pa = (sel.pa || []).map(folkBy).filter(Boolean), left = (sel.d - (t - sel.b)) / FOLK.day;
    box.append(el('h4', '', folkName(sel)), el('p', '', `${line(sel)}. Now ${folkWhere(sel)}.`), el('p', '', mate ? `Married to ${folkName(mate)}.` : folkStage(sel, t) === 'child' ? 'Still a child.' : 'Not married.'),
      ...(kids.length ? [el('p', '', `${kids.length === 1 ? 'Child' : 'Children'}: ${names(kids)}.`)] : []), ...(pa.length ? [el('p', '', `${pa.length === 1 ? 'Parent' : 'Parents'}: ${names(pa)}.`)] : []),
      el('p', '', `Lives in house ${sel.h + 1}. ${left < 1 ? 'Very old now.' : `About ${folkDays(left)} of life left.`}`));
    out.push(box);
  } else out.push(el('p', 'hint', 'Everybody here lives at most ten days: child for two, old from day eight. Click a person on the map, or pick one below.'));
  const sites = hook('siteSummary'); if (sites) out.push(el('p', 'hint', sites));
  const all = el('ul'); all.append(...[...ppl.list].sort((a, b) => a.f.localeCompare(b.f) || a.b - b.b).map(p => row(p, `${line(p)}, ${folkWhere(p)}`)));
  const news = el('ul'); news.append(...ppl.news.slice(0, 12).map(n => { const li = el('li'), d = el('div'); d.append(el('b', '', n.x), el('small', '', new Date(n.t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))); li.append(d); return li; }));
  const dead = el('ul'); dead.append(...[...ppl.graves].reverse().map(g => { const li = el('li'), d = el('div'); d.append(el('b', '', g.n), el('small', '', `Lived ${folkDays((g.d - g.b) / FOLK.day)}, has a headstone`)); li.append(d); return li; }), ...ppl.wall.map(x => { const li = el('li'), d = el('div'); d.append(el('b', '', x.split(', ')[0]), el('small', '', `Lived ${x.split(', ')[1]}, name on the wall`)); li.append(d); return li; }));
  const h = (text, id) => { const e = el('h4', '', text); if (id) e.id = 'town-' + id; return e; };
  out.push(h('What happened'), news, h(`Everybody (${ppl.list.length})`), all, h(ppl.graves.length ? `Cemetery (${ppl.graves.length + ppl.wall.length})` : 'The cemetery is empty', 'wall'), ...(ppl.graves.length ? [dead] : []), btn('Go to the cemetery', () => { $('townbox').close(); visit('cemetery'); }, 'link'));
  body.replaceChildren(...out); body.scrollTop = top;
}
$('townbtn').onclick = () => { $('townbtn').blur(); ppl.sel = 0; openTown(); }; $('townline').onclick = () => { ppl.sel = 0; openTown(); };
$('townx').onclick = () => $('townbox').close(); $('townbox').addEventListener('pointerdown', e => { if (e.target === $('townbox')) $('townbox').close(); }); $('townbox').addEventListener('close', () => { ppl.sel = 0; document.activeElement?.blur?.(); });
