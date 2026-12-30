'use strict';
// Office life: arrivals and goodbyes, moods, the bell, trophies, gossip, naps, meetings, pets and what happens when the Mac gets hot.
const LIFE = {
  sweat: 20 * 60, bell: 60, helper: 20,             // seconds of work before sweating, a bell, a helper's coin
  gossip: [14, 40], meetFirst: 180, meetEvery: 600, meetFor: 26, // seconds
  match: .16, cone: .5, dog: 92, cat: 78, catRest: 34, // chances, walking speeds, how close the cat stays
};
const life = { home: new Map(),
  start: new Map(), event: new Map(), hour: new Map(), asked: new Set(), bits: [], lines: [], ring: -9, counted: 0, saved: 0,
  nextTalk: 12, nextMeet: LIFE.meetFirst, all: null, wasHot: false, fire: null, van: null, follow: false,
};
const lifeRand = (a, b) => a + Math.random() * (b - a);
const lifeStill = b => !b.path.length && !b.trip && !b.leaving && !(b.pause > now);
const lifeBots = f => [...bots.values()].filter(f);
function setMood(b, kind, secs) { b.mood = { kind, until: now + secs }; }
/** A speech bubble over a person or a pet. */
function say(b, text, secs = 3) { b.say = { text, until: now + secs, from: now }; hook('speak', b, text); }
const lifeSame = (g, s) => g && g.x === s.x && g.y === s.y && (g.ox || 0) === (s.ox || 0);
const lifeTaken = (s, at) => lifeBots(o => o.goal).some(o => (o.trip ? o.trip.to : o.place) === at && lifeSame(o.trip ? o.trip.goal : o.goal, s)) || (you.place === at && lifeSame(you.goal, s)) || !!hook('folkTaken', s, at);

// ---------- Coming and going ----------
function lifeHire(b) {
  const d = lifeDoor(b); b.place = 'street'; b.x = d; b.y = HOME.in; b.hold = 'pack'; // out of the front door
}
// Everybody lives in one of the four houses on the pavement of the office. The doors are beyond the ends of the street's own tiles.
const HOME = { in: 104, step: 122, walk: 8 * T + 14, houses: [0, 1, 2, 3] }; // map rows: inside the door, on the step, the pavement
const lifeHouse = b => HOME.houses[hash(b.id + 'home') % 4];
function lifeDoor(b) { townPlan(); return townHouses[lifeHouse(b)].x * T + 80; }
const lifeEnd = x => px({ x: x < 44 * T ? 2 : STREET_E, y: 8 }); // the last tile of the street on that side
/** The way back onto the street's tiles for somebody who is at the houses. */
function lifeOutside(b) { return b.place === 'street' && (b.x < 2 * T || b.x > (STREET_E + 2) * T) ? [...(b.y < HOME.walk ? [{ x: b.x, y: HOME.walk }] : []), lifeEnd(b.x)] : null; }
function lifeFade(b) { if (b.jail?.state === 'car') return 0; if (b.aboard) return clamp((9 * T + 22 - b.y) / 8, 0, 1); return b.place === 'street' && b.y < HOME.step && (b.x < 2 * T || b.x > (STREET_E + 2) * T) ? clamp((b.y - HOME.in) / 14, 0, 1) : 1; }
function lifeWayHome(b) { const x = b.homeX = lifeDoor(b); b.path = [{ x, y: HOME.walk }, { x, y: HOME.step }, { x, y: HOME.in }]; }
function lifeLeave(b) {
  hook('jailGone', b);
  b.trip = null; b.path = []; b.homeX = undefined; b.aboard = false; b.waits = 0; b.ride = !calm.matches && !hidden && Math.random() < .5; b.meet = b.bell = b.nap = 0; b.mode = 'leaving'; b.hold = 'box'; b.mood = null; b.packing = true; b.pause = now + (b.place === 'office' ? 1.6 : 0);
  if (b.place === 'office') setMood(b, 'pack', 1.6);
}
function lifeArrive(b) {
  if (b.town) return hook('folkArrive', b); if (b.cop) return hook('policeArrive', b); if (b.jail && !b.leaving) return hook('jailArrive', b);
  if (b.leaving) {
    if (b.aboard) { life.cab && life.cab.in.push(b.look.skin); if (S.sound && !hidden && you.place === 'street') sfx('door', 1); return void bots.delete(b.id); }
    if (b.ride && b.place === 'street' && b.homeX === undefined) { b.waits ||= now; return; } // at the kerb, looking out for the taxi
    if (b.homeX === undefined && b.place === 'street') return lifeWayHome(b); // at the end of the street: on to the front door
    life.home.set(lifeHouse(b), now + 90); if (S.sound && !hidden && you.place === 'street') sfx('door', 1); return void bots.delete(b.id);
  }
  if (b.hold === 'pack') b.hold = '';
  const s = b.goal; b.rush = false; if (s.stand && !b.meet) b.next = 0;
  if (b.bell) { b.bell = 0; if (world.bell && b.place === 'office' && lifeSame(s, world.bell)) return ringBell(b); }
  if (s.cone) { b.cone = now + 45; b.next = now + 9; return; }
  if (['coffee', 'water', 'soda'].includes(s.act)) b.cup = now + 50;
  b.nap = b.mode === 'idle' && s.sit && b.place !== 'gym' && Math.random() < .45 ? 1 : 0;
  if (b.nap) b.next = Math.max(b.next || 0, now + lifeRand(25, 50));
}
/** True when it sent the agent somewhere itself. */
function lifeChoose(b, instant) {
  if (hook('jailHolds', b, instant) || hook('meetHolds', b, instant)) return true; if (b.goAt > now && !instant) return true; b.goAt = 0;
  b.meet = b.bell = b.nap = 0;
  if (b.mode !== 'idle' || instant) { if (instant) b.hold = ''; return false; }
  if (hot && !(b.cone > now) && Math.random() < LIFE.cone) {
    const s = VANSPOTS.find(s => !lifeTaken(s, 'street')); if (s) { b.desk = -1; b.next = now + 60; travel(b, 'street', s); return true; }
  }
  if (Math.random() < LIFE.match) { // table tennis takes two
    const ends = place('games').spots.filter(s => s.act === 'play' && s.y === 10), mate = lifeBots(o => o !== b && o.mode === 'idle' && lifeStill(o) && !o.meet && !o.jail && !o.bell && !(o.mood?.until > now))[0];
    if (mate && ends.length === 2 && !ends.some(s => lifeTaken(s, 'games'))) {
      [b, mate].forEach((o, i) => { o.desk = -1; o.nap = 0; o.next = now + lifeRand(45, 70); travel(o, 'games', ends[i]); }); return true;
    }
  }
  return false;
}

// ---------- News from the scanner ----------
const lifeWeek = (d = new Date()) => { const m = new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getDay() + 6) % 7); return `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}-${String(m.getDate()).padStart(2, '0')}`; };
function lifeUpdate(prev, next, wasFirst) {
  const t = Date.now(), was = new Map((prev?.agents || []).map(a => [a.id, a])), live = new Set(next.agents.map(a => a.id));
  // minutes worked this week, for Employee of the week
  const key = lifeWeek(), gap = life.counted ? Math.min(10, (t - life.counted) / 1000) : 0; life.counted = t;
  if (S.week.key !== key) {
    const top = Object.values(S.week.by).sort((a, b) => b.mins - a.mins)[0];
    if (S.week.key) S.best = top && top.mins >= 1 ? { name: top.name, look: top.look, mins: Math.round(top.mins), week: S.week.key } : null;
    S.week.key = key; S.week.by = {}; save();
  }
  for (const a of next.agents) {
    const p = was.get(a.id), b = bots.get(a.id);
    if (a.status === 'working') { const w = S.week.by[a.id] ||= { name: a.name, look: lookFor(a.id, teamOf(a)), mins: 0 }; w.name = a.name; w.mins += gap / 60; }
    if (a.status !== 'idle') { if (!life.start.has(a.id)) life.start.set(a.id, a.status === 'working' && a.since > 0 ? Math.min(t, a.since) : t); }
    else if (life.start.has(a.id)) {
      const secs = (t - life.start.get(a.id)) / 1000; life.start.delete(a.id);
      if (p && !wasFirst && a.kind === 'lead' && !a.paused && secs >= LIFE.bell) finished(a, b);
    }
    const id = a.event?.id || '', seen = life.event.has(a.id), old = life.event.get(a.id); life.event.set(a.id, id);
    if (seen && id && id !== old && b && !b.meet) { if (a.event.kind === 'error') setMood(b, 'palm', 2.6); else if (a.event.kind === 'pass') { setMood(b, 'dance', 5); say(b, 'Tests pass!', 2.6); } }
    const h = a.status === 'working' ? Math.max(0, (t - a.since) / 36e5 | 0) : 0, hour = life.hour.get(a.id); life.hour.set(a.id, h);
    if (hour != null && h > hour && b) setMood(b, 'stretch', 3.4);
  }
  for (const [id, from] of life.start) if (!live.has(id)) { // gone while busy: a helper that is done
    life.start.delete(id); const a = was.get(id);
    if (a?.kind === 'sub' && (t - from) / 1000 >= LIFE.helper) { countDone(); earn(1, `${a.name} finished`); }
  }
  for (const m of [life.event, life.hour]) for (const id of m.keys()) if (!live.has(id)) m.delete(id);
  if (t - life.saved > 6e4) { life.saved = t; save(); }
}
function countDone() {
  const d = new Date(), day = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  if (S.today.day !== day) { S.today.day = day; S.today.done = 0; } S.today.done++; S.done++;
}
function finished(a, b) {
  countDone(); S.trophies[a.project] = (S.trophies[a.project] || 0) + 1; earn(3, `${a.name} finished`);
  if (!b || b.mode !== 'idle' || !world.bell || life.all || b.jail) return;
  b.meet = b.nap = 0; b.next = now + 90; b.desk = -1; b.bell = 1; travel(b, 'office', world.bell); // rings when it gets there
}
function ringBell(b) {
  life.ring = now; chime('bell'); setMood(b, 'cheer', 3.2); say(b, 'Done!', 2.6); b.pause = now + 3.2; b.next = now + 4.5;
  for (let i = 0; i < 34 && !calm.matches; i++) life.bits.push({ place: 'office', x: b.x, y: b.y - 30, vx: lifeRand(-46, 46), vy: lifeRand(-85, -25), c: [LIME, AMBER, '#4f8fe0', '#e0699f', INK][i % 5], until: now + lifeRand(1.2, 2.2) });
  for (const o of lifeBots(o => o !== b && o.project === b.project && o.place === 'office' && lifeStill(o))) setMood(o, 'clap', 3.2);
}

// ---------- Every moment ----------
function lifeStep(dt) {
  const costume = typeof specialDay === 'function' ? { halloween: 'witch', birthday: 'party', newyear: 'party' }[specialDay()] || '' : '';
  for (const b of bots.values()) {
    b.hat = costume;
    if (b.leaving && b.packing && now >= b.pause) { b.packing = false; travel(b, 'street', b.ride ? cabSpot(b) : { x: lifeDoor(b) < 0 ? 2 : STREET_E, y: 8, dir: 'up' }); }
    else if (b.leaving && b.homeX !== undefined && b.homeX !== lifeDoor(b)) lifeWayHome(b); // the office grew and the houses moved
    else if (b.leaving && b.trip?.next === 'street' && b.path.length === 2 && !b.waved) { b.waved = true; b.pause = now + 1.2; setMood(b, 'wave', 1.2); say(b, 'Bye!', 1.2); }
    if (b.meet && now > b.meet) { b.meet = 0; if (b.mode === 'working') choose(b); }
  }
  for (const e of life.bits) { e.vy += 130 * dt; e.x += e.vx * dt; e.y += e.vy * dt; } if (life.bits.length) life.bits = life.bits.filter(e => e.until > now);
  while (life.lines.length && life.lines[0].at <= now) { const l = life.lines.shift(); if (bots.get(l.b.id) === l.b && lifeStill(l.b)) say(l.b, l.text, 3.6); }
  hook('meetStep'); hook('hrStep'); hook('policeStep', dt);
  if (now > life.nextTalk && !life.all) { life.nextTalk = now + 4; gossip(); }
  if (now > life.nextMeet && !life.all) { life.nextMeet = now + (meeting() ? LIFE.meetEvery : 30); }
  cabStep(dt); heatDrama(dt); for (const p of pets) petStep(p, dt);
}

// Two people near each other on a break talk about what is really going on.
function lifeFacts() {
  const out = [], mins = ms => Math.floor((Date.now() - ms) / 6e4), name = id => data.projects.find(p => p.id === id)?.name;
  const long = data.agents.filter(a => a.status === 'working' && a.since > 0).sort((a, b) => a.since - b.since)[0], waiting = data.agents.filter(a => a.status === 'waiting'), busy = data.agents.filter(a => a.status === 'working').length;
  if (long && mins(long.since) >= 5) { const m = mins(long.since); out.push([`${long.name} has been at it for ${m < 60 ? m + ' minutes' : m < 120 ? 'over an hour' : (m / 60 | 0) + ' hours'}.`, ['Impressive.', 'Someone bring them a coffee.', 'Wow, still going?']]); }
  if (waiting.length) out.push([waiting.length === 1 ? `${waiting[0].name} is waiting for an answer.` : `${waiting.length} of us are waiting for an answer.`, ['The boss will be right there.', 'Biscuit is on it.'.replace('Biscuit', S.dog.name)]]);
  const l = mainLimit(); if (l) out.push([`We have used ${Math.round(l.percent)}% of the plan.`, [l.percent > 75 ? 'Better go easy, then.' : 'Plenty left.']]);
  if (data.heat?.chip) { const c = Math.round(data.heat.chip); out.push([`It is ${c}°C in here.`, [c >= 85 ? 'I need an ice cream.' : c >= 65 ? 'Getting warm.' : 'Nice and cool.']]); }
  const mac = hook('macAdvice'); if (mac?.[0]) out.push([mac[1] + '.', ['Somebody tell the boss.', 'Good idea.']], [mac[1] + '.', ['I was about to say that.']]);
  if (data.usage?.today > 1000) out.push([`${short(data.usage.today)} tokens today.`, ['That is a lot of typing.', 'No wonder I need a break.']]);
  const d = new Date(); if (S.today.day === `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}` && S.today.done > 1) out.push([`${S.today.done} jobs finished today.`, ['Not bad at all.', 'Did you hear the bell?']]);
  if (busy > 1) out.push([`${busy} people are at work right now.`, ['Then we had better be quick.']]);
  for (const p of data.projects) if (p.servers.length) out.push([`${p.name} is up on port ${p.servers[0].port}.`, ['I will take a look later.']]);
  const top = Object.entries(S.trophies).sort((a, b) => b[1] - a[1])[0]; if (top && top[1] > 2 && name(top[0])) out.push([`${name(top[0])} has ${top[1]} trophies.`, ['Their shelf is getting full.']]);
  return out;
}
function gossip() {
  if (life.lines.length || !here || calm.matches) return;
  const free = lifeBots(b => b.place === here.id && b.mode === 'idle' && lifeStill(b) && !b.nap && !b.jail && !(b.say?.until > now) && !b.goal?.pose);
  for (const a of free) for (const b of free) if (a !== b && Math.hypot(a.x - b.x, a.y - b.y) < 62) {
    const facts = lifeFacts().filter(f => f[0] !== life.lastFact); if (!facts.length) return;
    const [line, answers] = facts[Math.random() * facts.length | 0]; life.lastFact = line; life.nextTalk = now + lifeRand(...LIFE.gossip);
    for (const [o, w] of [[a, b], [b, a]]) { o.next = Math.max(o.next || 0, now + 8); if (!o.seated && Math.abs(w.x - o.x) > 8) o.dir = w.x > o.x ? 'right' : 'left'; }
    life.lines.push({ at: now, b: a, text: line }, { at: now + 3.2, b, text: answers[Math.random() * answers.length | 0] }); return;
  }
}
// Teams of three or more on one project sit down together now and then.
function meeting() {
  for (const p of data.projects) {
    const team = lifeBots(b => b.project === p.id && b.mode === 'working' && b.place === 'office' && b.seated && lifeStill(b) && !(b.mood?.until > now)); if (team.length < 3) continue;
    const seats = place('meeting').spots.filter(s => (s.sit || s.tuck) && !lifeTaken(s, 'meeting')); if (seats.length < 3) return false;
    team.slice(0, seats.length).forEach((b, i) => { b.desk = -1; b.meet = now + LIFE.meetFor + 12; travel(b, 'meeting', seats[i]); }); return true;
  }
  return false;
}

// ---------- The taxi ----------
// It stops at the kerb outside the front door, takes up to three agents home and drives off.
const CAB = { x: 38 * T, lane: 11.6, seats: 3, spots: [37, 38, 39, 36] };
function cabSpot(b) { const used = lifeBots(o => o !== b && o.leaving && o.ride).map(o => (o.trip ? o.trip.goal : o.goal)?.x), x = CAB.spots.find(x => !used.includes(x)) ?? CAB.spots[hash(b.id) % CAB.spots.length]; return { x, y: 9, dir: 'down' }; }
function cabStep(dt) {
  const cars = place('street').cars, c = life.cab, all = lifeBots(b => b.leaving && b.ride && !b.aboard), ready = all.filter(b => b.waits && !b.path.length), drop = () => { const i = cars.indexOf(c.car); if (i >= 0) cars.splice(i, 1); life.cab = null; };
  for (const b of ready) if (calm.matches || now - b.waits > 60) { b.ride = false; travel(b, 'street', { x: lifeDoor(b) < 0 ? 2 : STREET_E, y: 8, dir: 'up' }); } // no taxi today: walk
  if (!c) { if (all.some(b => b.place === 'street') && !calm.matches) { const car = cityEnter('cab', true, CAB.x); if (car) life.cab = { car, state: 'coming', in: [], since: 0 }; } return; }
  if (c.state === 'going') { if (cityLeft(c.car, dt)) drop(); return; }
  if (c.state === 'coming' && levelCar(c.car) && Math.abs(c.car.gy - MAIN + LANE) < 3 && c.car.x <= CAB.x) { if (!all.length) c.state = 'going'; else { c.car.hold = true; c.state = 'here'; c.since = now; } }
  if (c.state !== 'here') return;
  const boarding = lifeBots(b => b.aboard).length, room = CAB.seats - c.in.length - boarding;
  if (room > 0 && !boarding && ready.length && now - c.since > .6) { const b = ready[0]; b.aboard = true; say(b, 'Bye!', 1.2); b.path = [{ x: c.car.x - 6, y: 9 * T + 14 }, { x: c.car.x - 6, y: 9 * T + 22 }]; }
  else if (!boarding && now - c.since > 1.5 && (!room || now - c.since > 14 || !all.some(b => b.place === 'street'))) { c.car.hold = false; c.state = 'going'; }
}

// ---------- Heat ----------
const VANSPOTS = [47, 48, 49].map(x => ({ x, y: 17, dir: 'up', cone: true })), VAN = { x: 47.9 * T, lane: 13.6, spot: 16.7, tiles: [46, 15, 4, 2] };
function vanBlock(on) {
  const h = place('street'), [x, y, w, d] = VAN.tiles; for (let j = y; j < y + d; j++) for (let i = x; i < x + w; i++) h.solid[j * h.w + i] = on ? 1 : 0;
  if (on && here === h && !you.seated && !free(you.x, you.y)) standUp();
}
function vanStep(dt) {
  const seen = !calm.matches, v = life.van, cars = place('street').cars; // the street can always be in view
  const drop = () => { const h = built.street; if (h) { const i = h.cars.findIndex(c => c.k === 'van'); if (i >= 0) h.cars.splice(i, 1); } };
  if (!seen) { // nobody is looking: it is simply there, or gone
    if (hot && v?.state !== 'parked') { drop(); life.van = { state: 'parked', x: VAN.x, y: VAN.spot }; vanBlock(true); }
    if (!hot && v) { drop(); life.van = null; vanBlock(false); } return;
  }
  const clear = (x, r) => !cars.some(c => c.k !== 'van' && Math.abs(c.y - VAN.lane) < .7 && Math.abs(c.x - x) < r);
  if (!v) { if (hot) { const c = cityEnter('van', false, VAN.x); if (c) life.van = { state: 'coming', car: c, x: c.x, y: VAN.lane }; } return; }
  if (v.car) {
    if (v.state === 'going' && cityLeft(v.car, dt)) { drop(); life.van = null; return; }
    v.x = v.car.x;
    if (v.state === 'coming' && levelCar(v.car) && Math.abs(v.car.gy - MAIN - LANE) < 3 && v.x >= VAN.x && v.x < VAN.x + 60) { drop(); v.car = null; v.state = hot ? 'parking' : 'out'; if (!hot) v.y = VAN.lane; }
    return;
  }
  if (v.state === 'parking') { v.y = Math.min(VAN.spot, v.y + dt * 2); if (v.y >= VAN.spot) { v.state = 'parked'; vanBlock(true); } }
  if (v.state === 'parked' && !hot && clear(VAN.x, 130)) { v.state = 'out'; vanBlock(false); }
  if (v.state === 'out') { v.y = Math.max(VAN.lane, v.y - dt * 2); if (v.y <= VAN.lane && clear(VAN.x, 74)) { v.car = cityEnter('van', false, VAN.x, 0); if (v.car) v.state = 'going'; } }
}
const fireLook = { team: 'security', skin: 1, hair: 1, cut: 4, legs: 2, glasses: false, beard: false };
const fireSpots = () => { const y = world.lounge.y - 1, a = world.lounge.x + 4, b = world.mine.x + 5; return [{ x: (a + b) >> 1, y }, { x: a, y }, { x: b, y }]; };
function fireGo(f, t) { const p = route(world, clamp(f.x / T | 0, 0, world.w - 1), clamp((f.y - 6) / T | 0, 0, world.h - 1), t.x, t.y); f.path = p ? p.map(px) : []; return !!p; }
function heatDrama(dt) {
  if (hot !== life.wasHot) {
    life.wasHot = hot;
    if (hot) { const f = life.fire = { id: 'fire', look: fireLook, place: 'office', path: [], dir: 'up', walked: 0, phase: 0, hold: 'extinguisher', n: 0, wait: 0, ...px(world.entrance) }; fireGo(f, fireSpots()[0]); say(f, 'Coming through!', 2.4); }
    else if (life.fire) { life.fire.going = true; if (!fireGo(life.fire, world.entrance)) life.fire = null; }
  }
  const f = life.fire;
  if (f) {
    if (f.path.length) { if (advance(f, 125 * dt) && f.going) life.fire = null; else if (!f.path.length) f.wait = now + 5; }
    else if (f.going) life.fire = null;
    else { f.dir = 'down'; if (now > f.wait) { f.n = (f.n + 1) % 3; f.wait = now + 5; fireGo(f, fireSpots()[f.n]); } }
  }
  vanStep(dt);
}

// ---------- Pets ----------
const pets = [
  { id: 'cat', kind: 'cat', get name() { return S.cat.name; }, x: 0, y: 0, place: '', dir: 'right', path: [], walked: 0, pose: 'sit', think: 0 },
  { id: 'dog', kind: 'dog', get name() { return S.dog.name; }, x: 0, y: 0, place: '', dir: 'left', path: [], walked: 0, pose: 'sleep', think: 0 },
];
const petCat = pets[0], petDog = pets[1];
const petTile = p => [clamp(p.x / T | 0, 0, place(p.place).w - 1), clamp((p.y - 6) / T | 0, 0, place(p.place).h - 1)];
function petGo(p, t) { // a tile, which may be a desk
  const [x, y] = petTile(p), way = route(place(p.place), x, y, t.x, t.y); p.up = false; if (!way) return false;
  p.goal = t; p.path = way.map(px); if (!p.path.length) petRest(p); return true;
}
function petRest(p) { if (!p.goal) return; if (p.goal.desk) { p.up = true; Object.assign(p, px(p.goal)); } p.pose = p.goal.pose || 'sit'; if (p.goal.dir) p.dir = p.goal.dir; }
function petHome(p) { p.place = 'office'; p.path = []; p.up = false; p.goal = null; p.think = 0; p.pose = 'sleep'; Object.assign(p, px({ x: world.lounge.x + (p === petCat ? 2 : 5), y: world.lounge.y + 4 })); }
function petStep(p, dt) {
  if (!world || !here) return;
  if (!p.place) petHome(p);
  if (p.path.length) {
    const before = p.dir; p.pose = 'walk';
    if (advance(p, (p.fast ? 1.5 : 1) * LIFE[p.kind] * dt)) petRest(p); if (p.dir === 'up' || p.dir === 'down') p.dir = before;
  }
  if (now < p.think) return;
  if (p === petDog) dogThink(p); else catThink(p);
}
function dogThink(p) {
  p.think = now + .6; const who = lifeBots(b => b.mode === 'waiting' && b.place === 'office' && !b.path.length && !b.trip)[0];
  for (const id of life.asked) if (bots.get(id)?.mode !== 'waiting') life.asked.delete(id);
  p.fast = !!who;
  if (who) {
    const [x, y] = [who.goal.x, who.goal.y], t = [[x + 2, y], [x - 1, y], [x, y + 1], [x + 1, y + 1], [x, y]].find(([a, b]) => !world.solid[b * world.w + a]);
    if (p.for !== who.id || (!p.path.length && Math.hypot(p.x - who.x, p.y - who.y) > 60)) { p.for = who.id; petGo(p, { x: t[0], y: t[1], pose: 'sit' }); return; }
    if (!p.path.length) { p.pose = 'walk'; p.dir = who.x > p.x ? 'right' : 'left'; say(p, 'Woof!', 1.3); p.think = now + (life.asked.has(who.id) ? 6 : 2); if (!life.asked.has(who.id)) { life.asked.add(who.id); chime('bark'); } }
    return;
  }
  p.for = null; if (p.path.length) return;
  if (!p.rest || now > p.rest) {
    p.rest = now + lifeRand(18, 45); const floor = []; for (let y = world.lounge.y + 2; y < world.lounge.y + 6; y++) for (let x = world.lounge.x; x < world.lounge.x + world.lounge.w; x++) if (!world.solid[y * world.w + x]) floor.push({ x, y });
    if (floor.length) petGo(p, { ...floor[Math.random() * floor.length | 0], pose: Math.random() < .6 ? 'sleep' : 'sit' });
  }
}
// The free desk in the room of whoever has been on a break the longest
function catDesk() {
  const used = new Set(lifeBots(b => b.desk >= 0).map(b => b.project + '|' + b.desk));
  for (const a of data.agents.filter(a => a.status === 'idle').sort((a, b) => a.since - b.since)) {
    const r = world.rooms[a.project], n = r ? r.desks.findIndex((_, i) => !used.has(a.project + '|' + i)) : -1;
    if (n >= 0) return { x: r.desks[n].x + 1, y: r.desks[n].y - 1, desk: a.project + '|' + n, pose: 'sleep', dir: 'left' };
  }
  return null;
}
function catThink(p) {
  if (life.follow) {
    p.think = now + .35; const d = Math.hypot(you.x - p.x, you.y - p.y);
    if (p.place !== you.place) { if (fade) return; p.place = you.place; p.path = []; p.up = false; p.goal = null; const side = [18, -18, 0].find(d => free(you.x + d, you.y)) ?? 0; p.x = you.x + side; p.y = you.y; p.dir = side > 0 ? 'left' : 'right'; p.pose = 'sit'; return; }
    if (d < LIFE.catRest) { if (p.path.length) { p.path = p.path.slice(0, 1); p.goal = { pose: 'sit' }; } return; }
    p.fast = d > 90;
    const [x, y] = [clamp(you.x / T | 0, 0, here.w - 1), clamp((you.y - 6) / T | 0, 0, here.h - 1)];
    if (!petGo(p, { x, y, pose: 'sit' })) { p.path = []; p.x = you.x; p.y = you.y; }
    else if (p.path.length > 1) p.path.pop(); // stop beside you
    return;
  }
  p.think = now + 3; p.fast = false; if (p.place !== 'office') petHome(p);
  const t = catDesk();
  if (t) { if (p.goal?.desk !== t.desk) petGo(p, t); }
  else if (p.goal?.desk || !p.goal) petGo(p, { x: world.lounge.x + 2, y: world.lounge.y + 4, pose: 'sleep' });
}
function petAct(p) {
  p = typeof p === 'string' ? pets.find(o => o.id === p) : p; if (!p) return; p.hearts = now + 1.8;
  if (p === petDog) { say(p, 'Woof!', 1.4); chime('bark'); return; }
  chime('meow'); life.follow = !life.follow; p.think = 0;
  if (life.follow && !S.cat.adopted) { S.cat.adopted = true; save(); toast(`${p.name} is your cat now`); }
  say(p, life.follow ? 'Meow!' : 'Purr…', 1.6);
}
function lifeRebuilt() { // the building changed shape
  for (const p of pets) if (!p.place || p.place === 'office') { if (p === petCat && life.follow && you.place === 'office') Object.assign(p, { place: 'office', path: [], goal: null, up: false, x: you.x, y: you.y }); else petHome(p); }
  hook('policeRebuilt'); life.bits = []; if (life.fire) { life.fire.path = []; life.fire.wait = 0; Object.assign(life.fire, px(fireSpots()[0])); }
}

// ---------- Poses ----------
function lifePose(b) {
  if (b.town) return b.hold ? { hold: b.hold } : null;
  const m = b.mood && b.mood.until > now ? b.mood.kind : '', s = calm.matches ? 0 : now, walking = b.path.length > 0 && !(b.pause > now);
  if (b.packing || m === 'pack') return { hold: 'box', dir: 'down' };
  if (m && !walking) {
    if (m === 'dance') return { hold: (s * 3 | 0) % 2 ? 'cheer' : 'wave', dir: 'down', dx: Math.round(Math.sin(s * 9)), dy: -Math.abs(Math.round(Math.sin(s * 9) * 2)) };
    return { hold: { palm: 'palm', stretch: 'cheer', cheer: 'cheer', wave: 'wave', clap: (s * 6 | 0) % 2 ? 'clap' : '', pack: 'box' }[m] ?? '', dir: 'down', dy: m === 'cheer' ? -Math.abs(Math.round(Math.sin(s * 8) * 2)) : 0 };
  }
  if (b.hold) return { hold: b.hold };
  if (b === you) return null;
  if (b.cone > now && b.dir !== 'up') return { hold: 'cone' };
  if (hot && b.mode && !walking && !b.goal?.pose && !(b.say?.until > now) && (s + b.phase * 3) % 9 < 4) return { hold: 'fan', dir: 'down', dx: 0, dy: 0 };
  return null;
}

// ---------- Drawing ----------
const NEON = { S: '111100111001111', H: '101101111101101', I: '111010010010111', P: '111101111100100', T: '111010010010010' };
LIVE.bell = (x, y, i, s) => { const t = now - life.ring, a = t < 3 && !calm.matches ? Math.round(Math.sin(t * 16) * 3 * (1 - t / 3)) : 0; rect(LINE, x + 3 + a, y + 6, 12, 11); rect('#e8a93a', x + 5 + a, y + 6, 8, 8); rect('#e8a93a', x + 4 + a, y + 12, 10, 4); rect('#f7cb74', x + 6 + a, y + 7, 2, 6); rect('#b57d1f', x + 8 - a, y + 16, 3, 3); };
LIVE.neon = (x, y, i, s) => {
  const on = (s * 1.3 % 9) > .25 || (s * 14 | 0) % 2; let at = x + 4;
  for (const ch of 'SHIP IT') { if (ch === ' ') { at += 3; continue; } for (let k = 0; k < 15; k++) if (NEON[ch][k] === '1') rect(on ? (at > x + 30 ? '#ff8ac2' : LIME) : '#3a4a26', at + k % 3 * 2, y + 6 + (k / 3 | 0) * 2, 2, 2); at += 7; }
  if (on) { ctx.fillStyle = 'rgba(193,255,114,.07)'; ctx.fillRect(x - 5, y - 5, 60, 34); }
};
LIVE.aquarium = (x, y, i, s) => {
  [['#ff8a3a', 8, .7, 0], ['#ffd23f', 13, .5, 2], ['#e0699f', 17, .9, 4]].forEach(([c, dy, v, o]) => { const a = s * v + o, fx = Math.round(x + 23 + Math.sin(a) * 16), r = Math.cos(a) > 0, fy = y + dy + Math.round(Math.sin(s * 1.7 + o)); rect(c, fx, fy, 5, 3); rect(c, r ? fx - 2 : fx + 5, fy - 1, 2, 4); rect(K, r ? fx + 3 : fx + 1, fy, 1, 1); });
  for (let k = 0; k < 3; k++) { const t = (s * .4 + k / 3) % 1; rect('#b2def7', x + 25 + Math.round(Math.sin(t * 9 + k)), y + 16 - Math.round(t * 11), 1, 1); }
};
function drawPet(p) {
  const s = calm.matches ? 0 : now, step = p.path.length ? 1 + (p.walked / 7 | 0) % 2 : p.pose === 'walk' ? (s * 7 | 0) % 2 : 0, c = petSprite(p.kind, p.dir === 'left' ? 'left' : 'right', p.path.length ? 'walk' : p.kind === 'dog' && p.pose === 'sit' ? 'walk' : p.pose, step, p.kind === 'cat' ? S.cat.colour : '');
  const y = Math.round(p.y) - 19 - (p.up ? 14 : 0), x = Math.round(p.x) - 13; if (!p.up) { ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(p.x, p.y - 1, 9, 2.5, 0, 0, 7); ctx.fill(); }
  img(c, x, y + (p.pose === 'sleep' && !p.path.length ? Math.round(Math.sin(s * 1.6) * .5) : 0));
  if (p.hearts > now) { const h = p.y - 26 - (1.8 - p.hearts + now) * 8; for (const [a, b, w] of [[-3, 0, 2], [1, 0, 2], [-3, 1, 6], [-2, 3, 4], [-1, 4, 2]]) rect('#ff8ac2', Math.round(p.x) + a, Math.round(h) + b, w, w === 6 ? 2 : 1); }
}
function lifeDraw(at, s) {
  for (const p of pets) if (p.place === here.id) at(p.up ? (p.goal.y + 1) * T + .5 : p.y + 1, () => drawPet(p));
  for (const b of bots.values()) if (b.place === here.id) {
    const still = !b.path.length || b.pause > now, x = Math.round(b.x), y = Math.round(b.y) - 34, m = b.mood?.until > now ? b.mood.kind : '';
    if (b.mode === 'working' && b.seated && still && !m && Date.now() - b.since > LIFE.sweat * 1000 && (now + b.phase) % 7 < 3) at(b.y + 2, () => { for (const [k, dx] of [[0, 10], [.5, -12]]) { const t = calm.matches ? .3 : (now * .8 + k) % 1; rect('#8fd0ee', x + dx, y + 1 + Math.round(t * 11), 2, 3); rect('#d3ecf2', x + dx, y + 1 + Math.round(t * 11), 1, 1); } });
    if (m === 'palm' && still) at(b.y + 2, () => { rect(LINE, x + 11, y - 5, 4, 10); rect(RED, x + 12, y - 4, 2, 5); rect(RED, x + 12, y + 2, 2, 2); });
    if (m === 'dance' && still) at(b.y + 2, () => { for (const k of [0, 1]) { const t = (s * .7 + k / 2) % 1, nx = x + (k ? 13 : -17), ny = y + 4 - Math.round(t * 12); rect(k ? LIME : AMBER, nx, ny + 4, 3, 2); rect(k ? LIME : AMBER, nx + 2, ny, 1, 5); rect(k ? LIME : AMBER, nx + 3, ny, 2, 1); } });
  }
  if (life.bits.length) at(1e6, () => { for (const e of life.bits) if (e.place === here.id) rect(e.c, Math.round(e.x), Math.round(e.y), 2, 2); });
  if (here.id === 'street' && life.cab?.in.length) { const c = life.cab.car; at(c.gy + 11 + 12 * Math.abs(Math.sin(c.h)), () => life.cab.in.slice(0, 3).forEach((k, i) => { const n = [5, -4, -11][i]; rect('#2a211b', Math.round(c.x + Math.cos(c.h) * n) - 2, Math.round(c.gy + Math.sin(c.h) * n * .8) - 6, 4, 2); rect(SKINS[k % SKINS.length][0], Math.round(c.x + Math.cos(c.h) * n) - 2, Math.round(c.gy + Math.sin(c.h) * n * .8) - 4, 4, 3); })); }
  if (here.id === 'street' && life.van && !life.van.car) at(life.van.y * T + 4, () => { const x = Math.round(life.van.x) - 33, y = Math.round(life.van.y * T) - 42; img(vanSprite(), x, y); });
  if (here !== world) return;
  const f = life.fire;
  if (f) at(f.y + 1, () => { drawBot(f); if (!f.path.length) for (let k = 0; k < 8; k++) { const t = calm.matches ? k / 8 : (now * 1.4 + k / 8) % 1; ctx.fillStyle = `rgba(243,240,232,${.55 * (1 - t)})`; ctx.fillRect(Math.round(f.x + (k % 2 ? 1 : -1) * (4 + t * 20)), Math.round(f.y - 14 + t * 8 - (k % 3) * 2), 3 + t * 4, 3 + t * 4); } });
  for (const r of Object.values(world.rooms)) { // trophies on a wall shelf: a big one for every ten
    const n = S.trophies[r.id] || 0; if (!n) continue;
    const x = r.x * T + 18, y = r.y * T + (r.y === world.by ? 43 : 38), cups = [...Array(Math.min(5, n / 10 | 0)).fill(1), ...Array(n % 10).fill(0)];
    at(r.y * T + 47, () => { const w = cups.reduce((a, c) => a + (c ? 9 : 7), 4); rect(LINE, x - 1, y, w + 2, 4); rect('#96785a', x, y + 1, w, 2); let a = x + 3; for (const c of cups) if (c) { rect('#e8a93a', a, y - 9, 6, 5); rect('#f7cb74', a, y - 9, 2, 4); rect('#e8a93a', a - 1, y - 8, 8, 2); rect('#b57d1f', a + 2, y - 4, 2, 2); rect('#7d6246', a + 1, y - 2, 4, 2); a += 9; } else { rect('#e8a93a', a, y - 6, 4, 3); rect('#f7cb74', a, y - 6, 1, 3); rect('#b57d1f', a + 1, y - 3, 2, 1); rect('#7d6246', a, y - 2, 4, 2); a += 7; } });
  }
  if (world.frame) at(world.frame.y + 34, () => { // Employee of the week
    const { x, y } = world.frame, b = S.best; rect(LINE, x - 1, y - 1, 28, 34); rect('#b57d1f', x, y, 26, 32); rect('#e8a93a', x, y, 26, 1); rect('#e8a93a', x, y, 1, 32); rect('#cfc8b8', x + 3, y + 3, 20, 21); rect('#e6dcc6', x + 3, y + 3, 20, 9);
    if (b?.look && TEAMS[b.look.team]) { try { ctx.drawImage(figure(b.look, 'down'), 2, 1, 20, 21, x + 3, y + 3, 20, 21); } catch { /* an old look */ } } else { rect('#a39c8b', x + 9, y + 7, 8, 8); rect('#a39c8b', x + 6, y + 16, 14, 8); }
    rect('#7c4520', x + 3, y + 26, 20, 4); rect('#f7cb74', x + 6, y + 27, 14, 1);
  });
  if (S.owned.includes('lights')) at(9e5, () => {
    const x0 = world.lounge.x * T, x1 = (world.mine.x - 1) * T, y0 = world.lounge.y * T - 6, n = Math.max(1, Math.round((x1 - x0) / 64)), w = (x1 - x0) / n;
    for (let k = 0; k < n; k++) for (let q = 0; q < w; q += 2) { const u = q / w, x = Math.round(x0 + k * w + q), y = Math.round(y0 + 26 * u * (1 - u)); rect('#24241f', x, y, 2, 1); if (q % 12 === 6) { const on = (Math.sin(s * 1.8 + (k * w + q) * .3) > -.6), c = ['#ffd98a', '#ff9d8a', LIME, '#9fd8f5'][(q / 12 + k * 2 | 0) % 4]; if (on) { ctx.fillStyle = 'rgba(255,226,160,.13)'; ctx.fillRect(x - 3, y - 1, 8, 9); } rect(on ? c : '#5c5a51', x, y + 1, 2, 3); } }
  });
}
// Speech and sleep, over everything else
function lifeBubble(x, y, text) {
  const f = clamp(cam.z * 5.6, 11, 14); ctx.font = `600 ${f}px ${BODY}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  const t = cut(text, 300), w = ctx.measureText(t).width + f * 1.6, h = f * 1.9, l = clamp(x - w / 2, 8, Math.max(8, viewW() - w - 8)), top = Math.max(8, y - h - 7), tip = clamp(x, l + 12, l + w - 12);
  pill(l, top, w, h, f * .75, INK); ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(tip - 5, top + h - .5); ctx.lineTo(tip, top + h + 6); ctx.lineTo(tip + 5, top + h - .5); ctx.fill(); ctx.fillStyle = K; ctx.fillText(t, l + f * .8, top + h / 2 + .5);
}
function lifeOver() {
  const f = clamp(cam.z * 6, 10, 14), zed = (x, y, k) => { for (let i = 0; i < 2; i++) { const t = calm.matches ? .4 + i * .3 : (now * .45 + k + i / 2) % 1; ctx.globalAlpha = Math.sin(t * Math.PI); ctx.font = `600 ${f * (.8 + t * .5)}px ${HEAD}`; ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('z', toX(x + 8 + t * 7), toY(y - t * 13)); } ctx.globalAlpha = 1; };
  for (const p of pets) if (p.place === here.id) { if (p.pose === 'sleep' && !p.path.length) zed(p.x, p.y - 14 - (p.up ? 14 : 0), 0); if (p.say?.until > now) lifeBubble(toX(p.x), toY(p.y - 21 - (p.up ? 14 : 0)), p.say.text); }
  for (const n of [...(here.npcs || []), ...(hook('policeFolk') || [])]) if (n.say && (n.say.from ?? 0) <= now && n.say.until > now) lifeBubble(toX(n.x), toY(n.y - 36), n.say.text);
  if (life.fire && here === world && life.fire.say?.until > now) lifeBubble(toX(life.fire.x), toY(life.fire.y - 36), life.fire.say.text);
  hook('folkOver'); hook('protestOver'); hook('siteOver');
  for (const b of bots.values()) if (b.place === here.id) {
    if (b.nap && b.mode === 'idle' && lifeStill(b)) zed(b.x, b.y - 24, b.phase);
    if (b.say?.until > now) { const desk = b.desk >= 0 && !b.path.length, two = desk && cam.z >= 1.5 || b.id === selected || b.id === hover; lifeBubble(toX(b.x), toY(b.y - (desk ? 53 : b.seated ? 33 : 36)) - f * (two ? 2.75 : 1.65) - 2, b.say.text); }
  }
}
