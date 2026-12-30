'use strict';
// Talking to agents, two small games, coffee runs and rubber ducks.
let playTalk = null;     // { who, look, lines, n, shown, bot, keep, dir }
let playGame = null;     // { kind, g, bot, name, end, wait }
let playBoxes = [];      // buttons drawn on the canvas: { box, run }
let playHearts = [];     // { bot, t }
let playMouse = null;    // pointer position while a game is open
const playGiven = new Map(); // agent id -> when a coffee last earned a coin
const playPad = sheet(240, 150, () => {}), playPen = pen(playPad.getContext('2d'));
const playing = () => !!(playTalk || playGame);

// ---------- Words ----------
const playEnd = s => /[.!?…]$/.test(s) ? s : s + '.';
const playLow = s => /^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s;
function playSpan(ms) {
  const m = Math.max(0, ms / 60000 | 0), h = m / 60 | 0, d = h / 24 | 0, n = (v, w) => `${v} ${w}${v === 1 ? '' : 's'}`;
  return m < 1 ? 'less than a minute' : m < 60 ? n(m, 'minute') : h < 24 ? n(h, 'hour') + (m % 60 && h < 6 ? ` and ${n(m % 60, 'minute')}` : '') : n(d, 'day');
}
// What an agent says. Everything comes from the latest scan.
function talkLines(a, projects, agents, time) {
  const p = projects.find(p => p.id === a.project)?.name || 'this project', boss = agents.find(o => o.id === a.parent), steps = [...(a.steps || [])], out = [];
  out.push(a.kind === 'sub' ? `Hi, I’m on the ${TEAMS[teamOf(a)][0]} team. ${boss ? `I’m helping “${boss.name}”` : 'I’m helping'} on ${p}.` : a.tool === 'Codex' ? `Hi, I’m a Codex session. I’m on ${p}.` : `Hi, I’m running the work on ${p}.`);
  const job = a.task && a.task !== a.name ? `My task is called “${a.task}”. ` : '';
  if (a.status === 'waiting') out.push(playEnd(`${job}I need you. ${a.text}`) + (a.app ? ` You can answer in ${a.app}.` : ''));
  else if (a.status === 'idle') out.push(`${job}I’m on a break.` + (steps.length ? ` The last thing I did: ${playEnd(playLow(steps.shift()))}` : ''));
  else out.push(playEnd(`${job}Right now: ${playLow(a.text)}`));
  if (steps.length) out.push(playEnd('Before that: ' + steps.slice(0, 3).map(playLow).join(', then ')));
  const w = { working: 'I’ve been at it for', waiting: 'I’ve been waiting for', idle: 'I’ve been resting for' }[a.status];
  out.push(`${w} ${playSpan(time - a.since)}.` + (a.today ? ` I’ve used ${short(a.today)} tokens today.` : '') + (a.status === 'working' && a.event ? a.event.kind === 'pass' ? ' My last test run passed.' : ' One of my last steps failed.' : ''));
  return out;
}
function talk(b) {
  const a = data.agents.find(a => a.id === b.id);
  playOpen(b.name, b.look, a ? talkLines(a, data.projects, data.agents, Date.now()) : ['I’m all done here. See you!'], b);
}
function playOpen(who, look, lines, bot) {
  playClose(); you.path = []; you.moving = false; if (!you.seated && !you.goal?.pose) you.goal = null;
  playTalk = { who, look, lines, n: 0, shown: calm.matches ? 1e4 : 0, bot, dir: bot?.dir };
  if (bot) {
    const dx = you.x - bot.x, dy = you.y - bot.y, side = Math.abs(dx) > Math.abs(dy);
    bot.dir = bot.seated ? 'down' : side ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
    if (!you.seated) you.dir = side ? (dx > 0 ? 'left' : 'right') : dy > 0 ? 'up' : 'down';
  }
}
function playNext() {
  const t = playTalk; if (!t) return;
  if (t.shown < t.lines[t.n].length) t.shown = 1e4; else if (++t.n >= t.lines.length) playClose(); else t.shown = calm.matches ? 1e4 : 0;
}
function playClose() {
  if (playTalk?.bot) { const b = playTalk.bot; b.pause = 0; if (!b.path.length) b.dir = playTalk.dir; }
  playTalk = null; playBoxes = [];
}
function readPortrait() {
  const best = S.best, lead = Object.values(S.week?.by || {}).sort((a, b) => b.mins - a.mins)[0], mins = v => playSpan(v * 60000);
  playOpen('Employee of the week', (best || (lead?.mins >= 1 && lead) || null)?.look, [
    best ? `${best.name} was the busiest agent last week, with ${mins(best.mins)} of work.` : 'No portrait here yet. The busiest agent’s picture goes up on Monday.',
    ...(lead && lead.mins >= 1 ? [`This week ${lead.name} is ahead, with ${mins(lead.mins)} so far.`] : [])]);
}

// ---------- Coffee ----------
function giveCoffee(b) {
  const t = Date.now(), coin = !(t - (playGiven.get(b.id) ?? -1e15) < 36e5);
  you.carry = ''; you.cup = 0; b.cup = now + 90; S.coffees = (S.coffees || 0) + 1;
  if (coin) { playGiven.set(b.id, t); earn(1, `Coffee for ${b.name}`); }
  window.say?.(b, coin ? 'Thank you! Just what I needed.' : 'Another one? You’re the best.', 4);
  playHearts.push({ bot: b, t: now }); window.chime?.('coin'); if (S.coffees >= 10) badge('barista'); save();
}

// ---------- Rubber ducks ----------
const DUCKS = [
  { id: 'office', place: 'office' }, { id: 'meeting', place: 'meeting', x: 23, y: 12 }, { id: 'beanbags', place: 'games', x: 12, y: 5 }, { id: 'pooltable', place: 'games', x: 20, y: 12 },
  { id: 'cafe', place: 'cafe', x: 22, y: 13 }, { id: 'gym', place: 'gym', x: 20, y: 12 }, { id: 'cornershop', place: 'street', x: 82, y: 8 }, { id: 'westtree', place: 'street', x: 3, y: 16 }, { id: 'easttree', place: 'street', x: 56, y: 16 },
  { id: 'pond', place: 'park', x: 3, y: 15 }, { id: 'parkcorner', place: 'park', x: 32, y: 20 }, { id: 'woods', place: 'park', x: 25, y: 4 },
];
const duckTiles = new WeakMap(); // place -> { duck id: tile }
// The nearest floor tile to the wanted one that you can walk to and nobody sits on
function duckTile(d, w = place(d.place)) {
  let all = duckTiles.get(w); if (!all) duckTiles.set(w, all = {});
  if (d.id in all) return all[d.id];
  const from = w.entrance || w.doors[0].in, wx = d.x ?? w.mine.x + 10, wy = d.y ?? w.mine.y + 4, tiles = [];
  for (let y = 0; y < w.h; y++) for (let x = 0; x < w.w; x++) if (!w.solid[y * w.w + x] && !w.spots.some(s => s.x === x && s.y === y) && !w.doors.some(o => Math.abs(o.x - x) < 3 && Math.abs(o.y - y) < 2)) tiles.push([Math.hypot(x - wx, y - wy), x, y]);
  tiles.sort((a, b) => a[0] - b[0]);
  const t = tiles.slice(0, 60).find(([, x, y]) => route(w, from.x, from.y, x, y));
  return all[d.id] = t ? { x: t[1], y: t[2] } : null;
}
const duckAt = d => { const t = duckTile(d); return t && { x: t.x * T + 11, y: t.y * T + 13 }; };
const ducksHere = () => DUCKS.filter(d => d.place === here?.id && !S.ducks.includes(d.id));
function takeDuck(d) {
  if (S.ducks.includes(d.id)) return;
  S.ducks.push(d.id); const n = S.ducks.length, hat = (typeof HATS === 'undefined' ? [] : HATS).find(h => h.ducks === n);
  earn(2, `Rubber duck ${n} of ${DUCKS.length}`); if (hat) toast(`New hat: ${hat.name}. Put it on in My office.`);
  if (n >= DUCKS.length) badge('ducks'); window.chime?.('win'); save();
}
const duckArt = lazy(14, 13, p => { p(LINE, 5, 0, 7, 7); p(LINE, 0, 5, 13, 8); p(LINE, 11, 3, 3, 3); p('#ffd23f', 6, 1, 5, 6); p('#ffd23f', 1, 6, 11, 6); p('#ffe88a', 6, 1, 3, 1); p('#ffe88a', 2, 7, 4, 1); p('#dba520', 1, 11, 11, 1); p('#ff8c3a', 11, 4, 2, 1); p(K, 9, 3, 1, 1); });

// ---------- Table tennis: first to 5 ----------
const PONG = { w: 240, h: 150, top: 22, low: 138, half: 13, me: 27, them: 211, you: 150, bot: 98, first: 118, most: 235, to: 5 };
function pongNew(roll = Math.random) { const g = { me: 80, them: 80, scoreMe: 0, scoreThem: 0, over: '', roll, err: 0, hits: 0 }; pongServe(g, roll() < .5 ? 1 : -1); return g; }
function pongServe(g, way) { Object.assign(g, { x: PONG.w / 2, y: 80, wait: .9, hits: 0, vx: way * PONG.first, vy: (g.roll() - .5) * 120 }); g.err = (g.roll() - .5) * 20; }
// input: { move: -1..1 } or { aim: y }
function pongStep(g, dt, input = {}) {
  if (g.over) return g; const P = PONG, keep = y => Math.max(P.top + P.half, Math.min(P.low - P.half, y));
  const toward = (from, to, s) => from + Math.max(-s, Math.min(s, to - from));
  g.me = keep(input.aim != null ? toward(g.me, input.aim, P.you * 1.5 * dt) : g.me + (input.move || 0) * P.you * dt);
  g.them = keep(toward(g.them, g.vx > 0 ? g.y + g.err : 80, P.bot * dt)); g.hit = '';
  if (g.wait > 0) { g.wait -= dt; return g; }
  for (let left = dt; left > 0; left -= .01) {
    const s = Math.min(.01, left); g.x += g.vx * s; g.y += g.vy * s;
    if (g.y < P.top + 3) { g.y = P.top + 3; g.vy = Math.abs(g.vy); } if (g.y > P.low - 3) { g.y = P.low - 3; g.vy = -Math.abs(g.vy); }
    for (const [who, x, way] of [['me', P.me, 1], ['them', P.them, -1]]) if (g.vx * way < 0 && (g.x - x) * way < 5 && (g.x - x) * way > -4 && Math.abs(g.y - g[who]) < P.half + 4) {
      const v = Math.min(P.most, P.first * (1 + .07 * ++g.hits)), a = (g.y - g[who]) / P.half; g.vx = way * v; g.vy = a * v * .8; g.x = x + way * 5; g.err = (g.roll() - .5) * (24 + g.hits * 1.6); g.hit = who;
    }
    if (g.x < 4 || g.x > P.w - 4) {
      const mine = g.x > P.w / 2; mine ? g.scoreMe++ : g.scoreThem++; g.hit = mine ? 'point' : 'lost';
      if (Math.max(g.scoreMe, g.scoreThem) >= P.to) g.over = mine ? 'win' : 'lose'; else pongServe(g, mine ? 1 : -1); break;
    }
  }
  return g;
}

// ---------- Bug Squash: three waves, three lives ----------
const BUGS = { w: 240, h: 150, speed: 170, floor: 134, waves: [10, 15, 20] };
function bugsNew(roll = Math.random) { return { x: 120, bugs: [], shots: [], bits: [], score: 0, lives: 3, wave: 0, left: BUGS.waves[0], spawn: 1.6, shot: 0, t: 0, over: '', roll, banner: 1.5 }; }
function bugsStep(g, dt, input = {}) {
  if (g.over) return g; const B = BUGS, s = B.speed * dt; g.t += dt; g.banner -= dt; g.hit = '';
  g.x = Math.max(12, Math.min(B.w - 12, input.aim != null ? g.x + Math.max(-s * 1.5, Math.min(s * 1.5, input.aim - g.x)) : g.x + (input.move || 0) * s));
  if ((g.shot -= dt) <= 0) { g.shot = .26; g.shots.push({ x: g.x, y: B.floor - 12 }); }
  if (g.left && (g.spawn -= dt) <= 0) { g.left--; g.spawn = [.95, .75, .58][g.wave] * (.7 + g.roll() * .6); g.bugs.push({ x: 20 + g.roll() * (B.w - 40), y: 14, v: [15, 20, 25][g.wave] * (.8 + g.roll() * .5), p: g.roll() * 6, k: g.roll() * 3 | 0 }); }
  for (const b of g.bugs) { b.y += b.v * dt; b.x = Math.max(8, Math.min(B.w - 8, b.x + Math.sin(g.t * 2 + b.p) * 26 * dt)); if (b.y > B.floor) { b.gone = true; g.lives--; g.hit = 'lost'; g.bits.push({ x: b.x, y: B.floor, t: .5, c: RED }); } }
  for (const o of g.shots) { o.y -= 190 * dt; if (o.y < 12) o.gone = true; const b = g.bugs.find(b => !b.gone && Math.abs(b.x - o.x) < 9 && Math.abs(b.y - o.y) < 9); if (b) { b.gone = o.gone = true; g.score += 10 * (g.wave + 1); g.hit = 'squash'; g.bits.push({ x: b.x, y: b.y, t: .35, c: LIME }); } }
  g.bugs = g.bugs.filter(b => !b.gone); g.shots = g.shots.filter(b => !b.gone); g.bits = g.bits.filter(b => (b.t -= dt) > 0);
  if (g.lives <= 0) g.over = 'lose';
  else if (!g.left && !g.bugs.length) { if (g.wave === 2) g.over = 'win'; else { g.wave++; g.left = B.waves[g.wave]; g.spawn = 1.6; g.banner = 1.5; } }
  return g;
}

// ---------- Playing them ----------
function startGame(kind, bot) {
  playClose(); held.clear(); tapped.clear(); playMouse = null; you.path = []; you.moving = false; let name = '';
  if (kind === 'tennis') {
    const idle = [...bots.values()].filter(b => b.mode === 'idle' && !b.leaving); bot ||= idle.find(b => b.place === 'games') || idle[0]; name = bot?.name || 'Practice wall';
    if (bot && you.place === 'games') { const s = place('games').spots.filter(s => playKind(place('games'), s) === 'tennis').find(s => !(you.goal && s.x === you.goal.x && s.y === you.goal.y)); if (s) { bot.pause = 0; if (bot.place === 'games' || !place('games').doors[0]) travel(bot, 'games', s); else { bot.trip = null; bot.place = 'games'; Object.assign(bot, px(place('games').doors[0].in)); travel(bot, 'games', s); } } }
  } else bot = null;
  playGame = { kind, g: kind === 'tennis' ? pongNew() : bugsNew(), bot, name, end: null };
}
function endGame() {
  const { kind, g, bot, name } = playGame, win = g.over === 'win', best = kind === 'bugs' && g.score > (S.best_bugs || 0); let coins = 0;
  if (kind === 'tennis' && win && bot) { coins = 2; S.wins = (S.wins || 0) + 1; }
  if (kind === 'bugs') { if (win) coins = 3; if (best) { S.best_bugs = g.score; coins++; } }
  if (coins) earn(coins, kind === 'tennis' ? 'Won at table tennis' : win ? 'Cleared Bug Squash' : 'New best score'); if (kind === 'tennis' && win && bot) badge('champion');
  if (bot) window.say?.(bot, win ? 'Good game!' : 'Rematch any time.', 4); window.chime?.(win ? 'win' : 'hit'); save();
  playGame.end = { title: kind === 'tennis' ? (win ? 'You win' : `${bot ? name : 'The wall'} wins`) : win ? 'All bugs squashed' : 'The bugs got through', coins,
    sub: kind === 'tennis' ? `${g.scoreMe} to ${g.scoreThem}` : `${g.score} points. ${best ? 'That’s your new best' : `Your best is ${S.best_bugs || 0}`}` };
}
function playAgain() { if (!playGame) return; const { kind, bot } = playGame; startGame(kind, bot && bots.get(bot.id) === bot && bot.mode === 'idle' && !bot.leaving ? bot : undefined); }
function leaveGame() { if (playGame?.bot) { playGame.bot.next = now + 3; } playGame = null; playBoxes = []; held.clear(); tapped.clear(); if (you.goal?.pose) you.goal = null; }
const playKind = (w, s) => { const i = s.act === 'play' && w.items.find(i => s.x >= i.x - 1 && s.x <= i.x + i.w && s.y >= i.y && s.y <= i.y + i.h && ['arcade', 'pingpong'].includes(i.kind)); return !i ? '' : i.kind === 'arcade' ? 'bugs' : 'tennis'; };
// Called when you take a spot. True when this file dealt with it.
function playUse(s) {
  if (s.act === 'portrait') { you.goal = null; readPortrait(); return true; }
  if (s.act === 'coffee') { you.goal = null; if (you.carry) { you.carry = ''; you.cup = 0; toast('That was good'); } else { you.carry = 'coffee'; toast('Coffee in hand. Take it to a busy agent.'); } return true; }
  const k = playKind(here, s); if (k) { you.goal = s; startGame(k); return true; }
  return false;
}
function playStep(dt) {
  if (!S.places.includes(you.place)) { S.places.push(you.place); if (['office', 'meeting', 'games', 'street', 'cafe', 'gym', 'park'].every(p => S.places.includes(p))) badge('explorer'); save(); }
  if (you.carry) you.cup = now + 1;
  playHearts = playHearts.filter(h => now - h.t < 2.5);
  const t = playTalk; if (t) { t.shown += dt * 55; if (t.bot) { t.bot.pause = now + .5; if (bots.get(t.bot.id) !== t.bot || t.bot.place !== you.place) playClose(); } }
  const p = playGame; if (!p || p.end) return;
  if (p.bot) { if (bots.get(p.bot.id) !== p.bot || p.bot.leaving || p.bot.mode !== 'idle') { p.end = { title: `${p.name} has to go`, sub: 'New work came in, so this one doesn’t count', coins: 0 }; return; } p.bot.next = now + 9; }
  const tennis = p.kind === 'tennis', on = (...k) => k.some(k => held.has(k) || tapped.has(k)), m = tennis ? on('ArrowDown', 'KeyS') - on('ArrowUp', 'KeyW') : on('ArrowRight', 'KeyD') - on('ArrowLeft', 'KeyA'); tapped.clear();
  if (m) playMouse = null;
  const f = playFrame(), aim = playMouse && (tennis ? (playMouse.y - f.y) / f.k : (playMouse.x - f.x) / f.k);
  (tennis ? pongStep : bugsStep)(p.g, dt, playMouse ? { aim } : { move: m });
  if (p.g.hit === 'squash' || p.g.hit === 'me' || p.g.hit === 'them') window.chime?.('hit');
  if (p.g.over) endGame();
}

// ---------- Mouse and keys. True when used here ----------
const playIn = (x, y, [a, b, w, h]) => x >= a && x <= a + w && y >= b && y <= b + h;
function playPointer(x, y, down) {
  if (!playing()) return false;
  if (playGame) playMouse = { x, y };
  if (down) { const b = playBoxes.find(b => playIn(x, y, b.box)); if (b) b.run(); else if (playTalk) playNext(); }
  return true;
}
function playKey(e) {
  if (!playing()) return false; const code = e.code, go = ['KeyE', 'Enter', 'Space', 'NumpadEnter'].includes(code);
  if (code === 'Escape') playGame ? leaveGame() : playClose();
  else if (go && !e.repeat) { if (playTalk) playNext(); else if (playGame.end) playAgain(); }
  else if (WAY[code] && playGame) { held.add(code); tapped.add(code); }
  else if (!go && !WAY[code]) return false;
  return true;
}

// ---------- Drawing ----------
function playDraw(at, s) {
  for (const d of ducksHere()) { const p = duckAt(d); if (p) at(p.y, () => { rect('rgba(0,0,0,.3)', p.x - 6, p.y - 1, 12, 2); img(duckArt(), p.x - 7, p.y - 13 - (Math.sin(s * 2.4 + p.x) > .8 ? 1 : 0)); }); }
  for (const h of playHearts) if (h.bot.place === here.id) at(1e6, () => { const k = calm.matches ? 0 : (now - h.t) * 7, x = Math.round(h.bot.x) + 11, y = Math.round(h.bot.y - 36 - k); for (const [c, o] of [[LINE, 1], ['#ff6f91', 0]]) { rect(c, x - o, y - o, 3 + 2 * o, 3 + 2 * o); rect(c, x + 4 - o, y - o, 3 + 2 * o, 3 + 2 * o); rect(c, x - o, y + 2 - o, 7 + 2 * o, 2 + 2 * o); rect(c, x + 1 - o, y + 4 - o, 5 + 2 * o, 1 + 2 * o); rect(c, x + 3 - o, y + 5 - o, 1 + 2 * o, 1 + 2 * o); } });
}
const playFrame = () => { const k = Math.min(4, (viewW() - 48) / 240, (viewH() - 230) / 150); return { k, x: (viewW() - 240 * k) / 2, y: 116 + (viewH() - 230 - 150 * k) / 2 }; };
function playButton(text, key, x, y, main, run) { // returns its width
  ctx.font = `600 14px ${BODY}`; const w = ctx.measureText(text).width + 62, box = [x, y, w, 36];
  pill(...box, 18, main ? LIME : 'rgba(243,240,232,.1)'); pill(x + 9, y + 8, 32, 20, 6, main ? K : 'rgba(243,240,232,.16)'); ctx.textBaseline = 'middle'; ctx.textAlign = 'center'; ctx.font = `600 11px ${MONO}`; ctx.fillStyle = main ? LIME : INK; ctx.fillText(key, x + 25, y + 18.5);
  ctx.font = `600 14px ${BODY}`; ctx.textAlign = 'left'; ctx.fillStyle = main ? K : INK; ctx.fillText(text, x + 48, y + 18.5); playBoxes.push({ box, run }); return w;
}
function playWrap(text, w) { const out = []; let l = ''; for (const word of text.split(' ')) { const n = l ? l + ' ' + word : word; if (l && ctx.measureText(n).width > w) { out.push(l); l = word; } else l = n; } out.push(l); return out; }
function playOver() {
  if (!playing()) return; playBoxes = []; ctx.letterSpacing = '0px'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  playTalk ? drawTalk(playTalk) : drawGame(playGame);
}
function drawTalk(t) {
  const w = Math.min(680, viewW() - 32), x = (viewW() - w) / 2, inner = w - 158, font = `500 17px ${BODY}`; ctx.font = font;
  const h = 114 + Math.max(2, ...t.lines.map(l => playWrap(l, inner).length)) * 25, y = toY(t.bot?.y ?? you.y) > viewH() * .6 ? here === world ? 18 : 60 : viewH() - h - 68, text = t.lines[t.n];
  pill(x, y, w, h, 24, 'rgba(20,20,18,.97)', 'rgba(243,240,232,.22)');
  pill(x + 18, y + 18, 96, 96, 18, '#2a2b26'); if (t.look) { ctx.save(); ctx.beginPath(); ctx.roundRect(x + 18, y + 18, 96, 96, 18); ctx.clip(); ctx.imageSmoothingEnabled = false; ctx.drawImage(figure(t.look, 'down'), 0, 0, 24, 24, x + 18, y + 22, 96, 96); if (t.bot?.hat && window.hatSprite) { const c = hatSprite(t.bot.hat, 'down'); if (c) ctx.drawImage(c, x + 18, y - 2, c.width * 4, c.height * 4); } ctx.restore(); }
  ctx.textAlign = 'left'; ctx.fillStyle = INK; ctx.font = `600 21px ${HEAD}`; ctx.letterSpacing = '-0.03em'; ctx.fillText(cut(t.who, inner), x + 134, y + 34); ctx.letterSpacing = '0px';
  ctx.font = font; ctx.fillStyle = 'rgba(243,240,232,.86)'; let left = t.shown | 0; playWrap(text, inner).forEach((l, i) => { if (left > 0) ctx.fillText(l.slice(0, left), x + 134, y + 66 + i * 25); left -= l.length + 1; });
  const last = t.n === t.lines.length - 1, by = y + h - 48, a = playButton(last ? t.bot ? 'Bye' : 'Close' : 'Next', 'E', x + 134, by, true, playNext); if (!last) playButton('Close', 'Esc', x + 142 + a, by, false, playClose);
  ctx.textAlign = 'right'; ctx.font = `500 13px ${BODY}`; ctx.fillStyle = 'rgba(243,240,232,.5)'; ctx.fillText(`${t.n + 1} of ${t.lines.length}`, x + w - 24, by + 18);
}
function drawGame(p) {
  const { k, x, y } = playFrame(), g = p.g, W = 240 * k, H = 150 * k, tennis = p.kind === 'tennis'; (tennis ? paintTennis : paintBugs)(p);
  ctx.fillStyle = 'rgba(13,13,12,.78)'; ctx.fillRect(0, 0, viewW(), viewH());
  pill(x - 12, y - 56, W + 24, H + 104, 24, '#141412', 'rgba(243,240,232,.22)');
  ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, W, H, 12); ctx.clip(); ctx.imageSmoothingEnabled = false; ctx.drawImage(playPad, x, y, W, H); ctx.restore();
  ctx.textBaseline = 'middle'; ctx.letterSpacing = '-0.03em'; ctx.fillStyle = INK; ctx.font = `600 22px ${HEAD}`; ctx.textAlign = 'left'; const mid = `600 24px ${HEAD}`;
  if (tennis) { ctx.fillText('You', x + 8, y - 27); ctx.textAlign = 'right'; ctx.fillText(cut(p.name, W / 2 - 70), x + W - 8, y - 27); ctx.textAlign = 'center'; ctx.font = mid; ctx.fillStyle = LIME; ctx.fillText(`${g.scoreMe} : ${g.scoreThem}`, x + W / 2, y - 27); }
  else { ctx.fillText('Bug Squash', x + 8, y - 27); ctx.textAlign = 'center'; ctx.font = mid; ctx.fillStyle = LIME; ctx.fillText(String(g.score), x + W / 2, y - 27); ctx.textAlign = 'right'; ctx.font = `600 16px ${BODY}`; ctx.fillStyle = 'rgba(243,240,232,.68)'; ctx.fillText(`Wave ${g.wave + 1} of 3   ${g.lives} ${g.lives === 1 ? 'life' : 'lives'}`, x + W - 8, y - 27); }
  ctx.letterSpacing = '0px'; ctx.textAlign = 'left'; ctx.font = `500 13px ${BODY}`; ctx.fillStyle = 'rgba(243,240,232,.6)'; const narrow = W < 480;
  ctx.fillText(cut(tennis ? narrow ? 'Up and down, or the mouse' : 'Up and down keys, or move the mouse. First to 5.' : narrow ? 'Left and right, or the mouse' : 'Left and right keys, or move the mouse. It fires by itself.', W - 120), x + 8, y + H + 25);
  if (!p.end) { ctx.font = `600 14px ${BODY}`; const w = ctx.measureText('Leave').width + 62; playButton('Leave', 'Esc', x + W - w - 2, y + H + 7, false, leaveGame); return; }
  ctx.fillStyle = 'rgba(13,13,12,.9)'; ctx.beginPath(); ctx.roundRect(x, y, W, H, 12); ctx.fill(); ctx.textAlign = 'center'; ctx.fillStyle = INK; const f = Math.min(40, W / 12); ctx.font = `600 ${f}px ${HEAD}`; ctx.letterSpacing = '-0.04em'; const cx = x + W / 2, cy = y + H / 2;
  ctx.fillText(cut(p.end.title, W - 40), cx, cy - 58); ctx.letterSpacing = '0px'; ctx.font = `500 16px ${BODY}`; ctx.fillStyle = 'rgba(243,240,232,.8)'; ctx.fillText(p.end.sub, cx, cy - 20);
  if (p.end.coins) { ctx.fillStyle = LIME; ctx.font = `600 16px ${BODY}`; ctx.fillText(`+${p.end.coins} ${p.end.coins === 1 ? 'coin' : 'coins'}`, cx, cy + 6); }
  ctx.font = `600 14px ${BODY}`; const a = ctx.measureText('Play again').width + 62, b = ctx.measureText('Leave').width + 62; playButton('Play again', 'E', cx - (a + b + 8) / 2, cy + 28, true, playAgain); playButton('Leave', 'Esc', cx + (a - b + 8) / 2, cy + 28, false, leaveGame);
}
function paintTennis(p) {
  const g = p.g, q = playPen, c = playPad.getContext('2d'), P = PONG; q('#2b2838', 0, 0, 240, 150); for (let i = 0; i < 40; i++) q('#353045', (i * 53) % 240, (i * 31) % 150, 3, 2);
  q(LINE, 33, P.top - 2, 174, P.low - P.top + 8); q('#1f4b41', 34, P.low, 172, 5); q('#2f6a5c', 34, P.top - 1, 172, P.low - P.top + 1); q('#dfe3e6', 34, P.top - 1, 172, 1); q('#dfe3e6', 34, P.low - 1, 172, 1); q('#dfe3e6', 34, P.top, 1, P.low - P.top); q('#dfe3e6', 205, P.top, 1, P.low - P.top); q('#6fa396', 34, 79, 172, 1); q(LINE, 118, P.top - 5, 4, P.low - P.top + 10); q('#dfe3e6', 119, P.top - 4, 2, P.low - P.top + 7);
  const step = t => calm.matches ? 0 : [0, 1, 0, 2][(t / 5 | 0) % 4], man = (look, dir, x, y) => { c.drawImage(figure(look, dir, step(y)), x, Math.round(y) - 22); };
  man(you.look, 'right', 1, g.me); if (p.bot) man(p.bot.look, 'left', 215, g.them); else { q(LINE, 216, P.top - 2, 20, P.low - P.top + 6); q('#8a5a44', 217, P.top - 1, 18, P.low - P.top + 4); for (let y = P.top; y < P.low; y += 8) q('#6d4636', 217, y, 18, 1); }
  for (const [x, y, col] of [[P.me - 2, g.me, RED], [P.them - 2, g.them, '#4f8fe0']]) { q(LINE, x - 1, Math.round(y) - P.half - 1, 6, P.half * 2 + 2); q(col, x, Math.round(y) - P.half, 4, P.half * 2); }
  const x = Math.round(g.x), y = Math.round(g.y); q('rgba(0,0,0,.35)', x - 2, y + 4, 5, 2); q(LINE, x - 3, y - 3, 7, 7); q('#fff6df', x - 2, y - 2, 5, 5);
}
function paintBugs(p) {
  const g = p.g, q = playPen, B = BUGS; q('#0f1a14', 0, 0, 240, 150); for (let y = 0; y < 150; y += 10) q('#14231a', 0, y, 240, 1); for (let x = 0; x < 240; x += 10) q('#14231a', x, 0, 1, 150);
  q('#6f9a3a', 0, B.floor + 6, 240, 1); q('#1d2f1c', 0, B.floor + 7, 240, 10);
  for (const o of g.shots) q(LIME, Math.round(o.x) - 1, Math.round(o.y) - 3, 2, 6);
  for (const b of g.bugs) { const x = Math.round(b.x), y = Math.round(b.y), l = !calm.matches && (g.t * 8 | 0) % 2, c = ['#d65246', '#e8a93a', '#9b78dc'][b.k]; for (const n of [-4, 0, 4]) { q('#8f8b7d', x - 8, y + n + (l ? 1 : 0), 16, 1); } q(LINE, x - 6, y - 6, 12, 13); q(c, x - 5, y - 5, 10, 9); q('#24241f', x, y - 5, 1, 9); q('#24241f', x - 4, y + 4, 8, 3); q(INK, x - 3, y + 4, 2, 1); q(INK, x + 1, y + 4, 2, 1); }
  for (const b of g.bits) for (let i = 0; i < 6; i++) { const r = (.5 - b.t) * 34 + 3; q(b.c, Math.round(b.x + Math.cos(i * 1.05) * r), Math.round(b.y + Math.sin(i * 1.05) * r), 2, 2); }
  const x = Math.round(g.x), y = B.floor; q(LINE, x - 9, y - 6, 18, 11); q('#b6babb', x - 8, y - 5, 16, 9); q('#8b8f90', x - 8, y + 1, 16, 3); q(LINE, x - 3, y - 12, 6, 8); q(LIME, x - 2, y - 11, 4, 7); q('#24241f', x - 5, y - 2, 10, 2);
  for (let i = 0; i < 3; i++) q(i < g.lives ? RED : '#2b3320', 6 + i * 9, 6, 6, 5);
  if (g.banner > 0 && !p.end) { const c = playPad.getContext('2d'); c.font = `600 18px ${HEAD}`; c.textAlign = 'center'; c.fillStyle = INK; c.fillText(`Wave ${g.wave + 1}`, 120, 78); }
}
