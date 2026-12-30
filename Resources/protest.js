'use strict';
// Protests: when something real is wrong (the plan almost used up, the Mac too hot, an agent kept waiting, somebody long in jail),
// a few townspeople gather at the office door with signs. They go home when the cause is gone, when you have talked to them,
// or when they have had enough. Nothing here changes anything real: it is only a reminder you can see.
const PROTEST = {
  check: 3, limit: 90, waitMins: 15, jailMins: 20, // seconds between looks at the causes; what counts as wrong
  gap: 10, quiet: 30, lasts: 12 * 60,             // minutes between protests, minutes of peace after a talk, seconds a protest lasts at most
  min: 4, max: 8, out: 13,                        // people in it, and how many townspeople may be out in all once it has started
  spots: [43, 46, 42, 47, 41, 48, 40, 49], row: 8, cops: [38, 51], chant: [3.5, 7],
};
const protest = { on: null, tick: 0, lastEnd: -Infinity, quiet: {}, jailed: new Map(), cops: [] };
const PROTEST_COPS = [{ team: 'police', skin: 0, hair: 2, cut: 0, legs: 2, glasses: false, beard: false }, { team: 'police', skin: 4, hair: 1, cut: 4, legs: 2, glasses: true, beard: false }];

/** What is wrong right now, the most pressing first: [{ key, title, signs, chants, lines }]. */
function protestCauses() {
  const out = [], t = Date.now();
  for (const [id, since] of protest.jailed) if (!bots.get(id)?.jail) protest.jailed.delete(id);
  for (const b of bots.values()) {
    if (b.jail?.state !== 'in') continue; if (!protest.jailed.has(b.id)) protest.jailed.set(b.id, t);
    if (!(S.jail[b.id] > 8e15) && t - protest.jailed.get(b.id) < PROTEST.jailMins * 6e4) continue;
    out.push({ key: 'jail:' + b.id, title: `they want ${b.name} out of jail`, signs: ['FREE THEM', 'LET GO', 'NO JAIL', 'OPEN UP'], chants: [`Free ${b.name}!`, 'Open the cell!', `Let ${b.name} out!`],
      lines: [`We are here for ${b.name}. That is long enough in a cell.`, 'You can let them out at the police station, or on their card.', 'Now you have heard us. We are going home.'] });
  }
  if (hot) out.push({ key: 'hot', title: 'the Mac is too hot', signs: ['TOO HOT', 'COOL IT', 'FANS ON', 'WE MELT'], chants: ['Cool the Mac!', 'Too hot to work!', 'Fans on!'],
    lines: ['The Mac is far too hot. The whole town can feel it.', 'Put a fan on it, or pause a few agents until it cools down.', 'Now you have heard us. We are going home.'] });
  const waiting = data?.agents.find(a => a.status === 'waiting' && t - a.since > PROTEST.waitMins * 6e4);
  if (waiting) out.push({ key: 'wait', title: 'an agent has waited too long for you', signs: ['ANSWER!', 'REPLY', 'WAITING', 'HELLO?'], chants: ['Answer your agents!', `${waiting.name} is waiting!`, 'Say something!'],
    lines: [`${waiting.name} has been waiting for you for ${Math.round((t - waiting.since) / 6e4)} minutes.`, 'Nobody likes to be left without an answer.', 'Now you have heard us. We are going home.'] });
  const l = mainLimit();
  if (l && l.percent > PROTEST.limit) out.push({ key: 'tokens', title: 'the plan is almost used up', signs: ['TOO MANY', 'TOKENS!', 'SLOW DOWN', 'SAVE SOME'], chants: ['Too many tokens!', 'Slow down!', 'Leave some for tomorrow!'],
    lines: [`${Math.round(l.percent)}% of the plan is used. At this pace nothing is left.`, 'Pause what can wait, and let the big jobs run later.', 'Now you have heard us. We are going home.'] });
  return out;
}
const protestFolk = () => protest.on ? protest.on.ws.filter(w => w.role === 'protest' && ppl.out.get(w.town.i) === w) : [];
const protestBusy = () => !!protest.on && (protest.on.ws.some(w => w.path.length > 0) || protest.cops.some(c => c.path.length > 0));

function protestStart(cause) {
  const h = place('street'), spots = PROTEST.spots.map(x => ({ x, y: PROTEST.row, dir: 'down' })).filter(s => !h.solid[s.y * h.w + s.x]);
  const grown = p => folkStage(p) === 'adult', out = [...ppl.out.values()].filter(w => !w.role && !w.kid && grown(w.town) && w.state !== 'in'), home = ppl.list.filter(p => grown(p) && !ppl.out.has(p.i)).sort(() => Math.random() - .5);
  const want = Math.min(spots.length, PROTEST.max, PROTEST.min + 1 + folkDice(PROTEST.max - PROTEST.min)), who = out.slice(0, want).map(w => w.town);
  for (let n = ppl.out.size; who.length < want && home.length && n < PROTEST.out; n++) who.push(home.pop());
  if (who.length < PROTEST.min) return false;
  const ws = who.map((p, i) => { const w = folkSpawn(p); w.role = 'protest'; w.stops = 0; w.hold = ''; w.seated = false; w.sign = i % 4 === 0 || i % 4 === 3 ? cause.signs[(i / 2 | 0) % cause.signs.length] : ''; folkGo(w, 'street', spots[i], 0); return w; });
  protest.on = { cause, ws, t0: now, chant: now + 8, talk: '', asked: false };
  protest.cops = PROTEST.cops.map((x, i) => { const from = { x: x + (i ? 5 : -5), y: PROTEST.row }, c = { id: 'protestcop' + i, cop: true, name: 'Officer', look: PROTEST_COPS[i], hat: 'police', place: 'street', path: [], dir: i ? 'left' : 'right', walked: 0, phase: i * 2, goal: null, born: now, leave: 0, ...px(from) }; if (!h.solid[PROTEST.row * h.w + x]) go(c, { x, y: PROTEST.row, dir: i ? 'left' : 'right' }); return c; });
  toast(`People are protesting at the office door: ${cause.title}`); folkNews(Date.now(), `A protest began at the office: ${cause.title}`); return true;
}
/** why: 'gone' (the cause is over), 'talk' (you spoke to them), 'tired' (they had enough), or '' (nobody is watching). */
function protestEnd(why) {
  const on = protest.on; if (!on) return; protest.on = null; protest.lastEnd = Date.now();
  for (const w of on.ws) if (w.role === 'protest') { w.role = null; w.until = now + Math.random() * 2; w.stops = 0; w.hold = ''; w.sign = ''; }
  for (const c of protest.cops) { c.leave = now; go(c, { x: Math.round((c.x - 8) / T) + (c.x < 44 * T ? -5 : 5), y: PROTEST.row }); }
  if (why !== 'gone') protest.quiet[on.cause.key] = Date.now() + PROTEST.quiet * 6e4;
  if (!why) return;
  const text = { gone: 'The protest is over: what it was about has been put right', talk: 'The protesters have gone home after talking to you', tired: 'The protesters have gone home for now' }[why];
  toast(text); folkNews(Date.now(), text);
}
function protestTalk(w) {
  const on = protest.on; if (!on || playing() || fade) return false;
  const dx = you.x - w.x, dy = you.y - w.y; if (you.place === 'street' && !w.path.length) w.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
  playOpen(w.name, w.look, on.cause.lines); on.talk = w.name; on.asked = true; return true;
}
function protestStep(dt) {
  const P = protest, quiet = calm.matches || hidden;
  for (const c of P.cops) if (c.path.length && !waits(c, dt) && advance(c, CONFIG.walk * dt)) arrive(c);
  if (P.cops.length && (quiet || P.cops.every(c => c.leave && (!c.path.length || now - c.leave > 6)))) P.cops = [];
  const on = P.on;
  if (on) {
    if (quiet) return protestEnd('');
    on.ws = protestFolk(); if (on.ws.length < 2) return protestEnd('tired'); // the others were called away
    if (on.talk) { if (!playTalk || playTalk.who !== on.talk) protestEnd('talk'); return; }
    if (now - on.t0 > PROTEST.lasts) return protestEnd('tired');
    const there = on.ws.filter(w => w.state === 'stay' && !w.path.length);
    if (now > on.chant && there.length) { on.chant = now + folkRand(...PROTEST.chant); say(there[folkDice(there.length)], on.cause.chants[folkDice(on.cause.chants.length)], 2.6); for (const w of there) if (!w.sign) w.hold = Math.random() < .5 ? 'cheer' : ''; }
    if (!on.asked && you.place === 'street' && !you.path.length && !you.moving && !playing() && !fade) { const w = there.find(w => Math.hypot(w.x - you.x, w.y - you.y) < 22); if (w) protestTalk(w); }
  }
  if ((P.tick += dt) < PROTEST.check) return; P.tick = 0;
  if (!world || !data || typeof ppl === 'undefined' || ppl.src !== S) return;
  const causes = protestCauses(), t = Date.now();
  if (on) { if (!causes.some(c => c.key === on.cause.key)) protestEnd('gone'); return; }
  const next = causes.find(c => !(P.quiet[c.key] > t)); if (!next || t - P.lastEnd < PROTEST.gap * 6e4 || now < 20) return;
  if (quiet) { if (!hidden) toast(`People in town are unhappy: ${next.title}`); P.lastEnd = t; P.quiet[next.key] = t + PROTEST.quiet * 6e4; return; }
  if (ppl.events.length) return; // not during a wedding or a funeral
  protestStart(next);
}

// ---------- Drawing ----------
function protestDraw(at, s) {
  if (here.id !== 'street') return;
  for (const c of protest.cops) at(c.y + 1, () => { const a = c.leave ? clamp(1 - (now - c.leave - 1.2) / .8, 0, 1) : clamp((now - c.born) / .6, 0, 1); if (a <= 0) return; ctx.globalAlpha = a; drawBot(c); ctx.globalAlpha = 1; });
  for (const w of protestFolk()) if (w.sign && w.state === 'stay' && !w.path.length) at(w.y + 2, () => rect('#6b5236', Math.round(w.x), Math.round(w.y) - 50, 2, 18)); // the stick; the board is drawn over the name tags
}
function protestTags() {
  if (here.id !== 'street') return; const names = cam.z >= 1.7, f = clamp(cam.z * 6, 10, 14), s = calm.matches ? 0 : now;
  if (names) for (const c of protest.cops) if (!c.leave && now - c.born > .6) tag(toX(c.x), toY(c.y - 37), c.name, '#8f8b7d');
  for (const w of protestFolk()) if (w.sign && w.state === 'stay' && !w.path.length) { // a board on a stick, above the name
    const k = clamp(cam.z * 4.6, 8, 15); ctx.font = `700 ${k}px ${BODY}`; const bw = Math.ceil(ctx.measureText(w.sign).width + k), bh = Math.round(k * 1.7), x = toX(w.x + 1), y = toY(w.y - 38) - (names ? f * 1.65 + 3 : 0) - bh + Math.round(Math.sin(s * 4 + w.phase) * cam.z);
    ctx.fillStyle = LINE; ctx.fillRect(x - bw / 2 - 2, y - 2, bw + 4, bh + 4); ctx.fillStyle = '#f3f0e8'; ctx.fillRect(x - bw / 2, y, bw, bh);
    ctx.fillStyle = w.phase % 2 < 1 ? '#b5332a' : '#1d1d1b'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(w.sign, x, y + bh / 2 + 1);
  }
}
function protestOver() { /* the chants are the walkers' own speech bubbles, which folk.js draws */ }
/** A click on a protester starts the talk. */
function protestPick(mx, my) {
  if (!protest.on || !joined(you.place)) return false; const [a, c] = you.place === 'street' ? [0, 0] : shift('street', you.place); let hit = null, low = -1e9;
  for (const w of protestFolk()) { if (w.place !== 'street') continue; const x = w.x + a, y = w.y + c; if (Math.abs(mx - toX(x)) < 12 * cam.z && my > toY(y - 60) && my < toY(y + 6) && y > low) { hit = w; low = y; } }
  return !!hit && (protestTalk(hit) || true);
}
