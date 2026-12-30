'use strict';
// What the office remembers between visits: coins, badges, ducks, your look and the settings.
// Swift keeps it in a small file on this Mac. In a plain browser it goes in localStorage.
const LOOK0 = { skin: 2, hair: 0, cut: 0, legs: 0, glasses: false, beard: false, shirt: 'you' };
const blankSave = () => ({
  v: 1, coins: 0, done: 0, today: { day: '', done: 0 }, trophies: {}, week: { key: '', by: {} }, best: null, badges: {}, ducks: [], owned: [], desk: [],
  look: { ...LOOK0 }, hat: '', names: {}, cat: { name: 'Pixel', colour: 'ginger', adopted: false }, dog: { name: 'Biscuit' }, birthday: '',
  light: 'auto', day: 'auto', rain: false, sound: false, voices: true, coffees: 0, wins: 0, best_bugs: 0, places: [], cool: { day: '', mins: 0, last: 0, hot: false },
  sites: '', storm: '', // the builders' work and what a disaster damaged, each as one piece of text (sites.js, storm.js)
  town: '', // the townspeople, as one piece of text (see folk.js)
  jail: {}, jailWhy: {}, jailPause: false, // agent id -> when it gets out (ms), and why it is in
});
const S = blankSave();

const SHOP = [
  { id: 'plants', name: 'More plants', price: 15, kind: 'office', text: 'Tall greenery along the hall' },
  { id: 'lights', name: 'String lights', price: 20, kind: 'office', text: 'Warm bulbs across the lounge' },
  { id: 'neon', name: 'Neon sign', price: 30, kind: 'office', text: 'A glowing sign in the lounge' },
  { id: 'aquarium', name: 'Aquarium', price: 45, kind: 'office', text: 'Fish for your own office' },
  { id: 'roof', name: 'Rooftop terrace', price: 80, kind: 'office', text: 'A new place to walk to, with a view' },
  { id: 'cactus', name: 'Cactus', price: 5, kind: 'desk' }, { id: 'photo', name: 'Framed photo', price: 5, kind: 'desk' },
  { id: 'rubberduck', name: 'Rubber duck', price: 5, kind: 'desk' }, { id: 'globe', name: 'Globe', price: 5, kind: 'desk' },
  { id: 'candle', name: 'Candle', price: 5, kind: 'desk' }, { id: 'tinytrophy', name: 'Tiny trophy', price: 5, kind: 'desk' },
];
const BADGES = [
  { id: 'first', name: 'First finish', text: 'An agent finished a piece of work', got: () => S.done >= 1 },
  { id: 'hundred', name: 'One hundred', text: '100 pieces of work finished', got: () => S.done >= 100, count: () => [S.done, 100] },
  { id: 'owl', name: 'Night owl', text: 'An agent worked between midnight and 5 am' },
  { id: 'full', name: 'Full house', text: '10 agents in the office at once' },
  { id: 'cool', name: 'Cool head', text: 'Open for 8 hours in one day without overheating', count: () => [S.cool.hot ? 0 : Math.floor(S.cool.mins / 60), 8] },
  { id: 'ducks', name: 'Duck hunter', text: 'Found all 12 rubber ducks', got: () => S.ducks.length >= 12, count: () => [S.ducks.length, 12] },
  { id: 'barista', name: 'Coffee run', text: 'Brought 10 coffees to agents', got: () => S.coffees >= 10, count: () => [S.coffees, 10] },
  { id: 'champion', name: 'Champion', text: 'Won a game of table tennis', got: () => S.wins >= 1 },
  { id: 'explorer', name: 'Explorer', text: 'Visited every place outside the office', got: () => ['meeting', 'games', 'street', 'cafe', 'gym', 'park'].every(p => S.places.includes(p)), count: () => [S.places.filter(p => p !== 'office' && p !== 'roof').length, 6] },
];

// ---------- Keeping it ----------
const saveHost = () => window.webkit?.messageHandlers?.office;
let saveTimer = 0, saveReady = false; // nothing is written until the old save has been read
function save() { if (saveReady && !saveTimer) saveTimer = setTimeout(saveNow, 700); }
function saveNow() {
  clearTimeout(saveTimer); saveTimer = 0; if (!saveReady) return; const json = JSON.stringify(S);
  try { if (saveHost()) saveHost().postMessage({ type: 'save', json }); else localStorage.setItem('agent-office', json); } catch { /* nowhere to keep it */ }
}
const saveObj = v => v && typeof v === 'object' && !Array.isArray(v), saveNum = v => Number.isFinite(v) && v >= 0;
/** Takes over every value of the right kind and leaves the rest at its default. */
function restore(json) {
  let d = null; try { d = JSON.parse(json || 'null'); } catch { /* start fresh */ }
  if (!saveObj(d)) d = {};
  const f = blankSave(), ids = v => [...new Set(v.filter(x => typeof x === 'string'))];
  for (const k in f) {
    const v = d[k], was = f[k];
    if (v === undefined || k === 'v' || k === 'best') continue;
    if (Array.isArray(was)) { if (Array.isArray(v)) f[k] = ids(v); }
    else if (saveObj(was)) {
      if (!saveObj(v)) continue;
      if (Object.keys(was).length && k !== 'week') { for (const n in was) if (typeof v[n] === typeof was[n] && (typeof v[n] !== 'number' || saveNum(v[n]))) was[n] = v[n]; }
      else if (k === 'week') { if (typeof v.key === 'string' && saveObj(v.by)) { was.key = v.key; for (const [n, w] of Object.entries(v.by)) if (saveObj(w) && saveNum(w.mins)) was.by[n] = w; } }
      else for (const [n, x] of Object.entries(v)) if (k === 'names' ? typeof x === 'string' : saveNum(x)) was[n] = x;
    } else if (typeof v === typeof was && (typeof v !== 'number' || saveNum(v))) f[k] = v;
  }
  if (saveObj(d.best) && typeof d.best.name === 'string' && saveNum(d.best.mins)) f.best = d.best;
  for (const [k, max] of [['skin', 4], ['hair', 5], ['cut', 5], ['legs', 2]]) f.look[k] = Math.min(max, f.look[k] | 0);
  const deskIds = SHOP.filter(i => i.kind === 'desk').map(i => i.id);
  f.owned = f.owned.filter(i => SHOP.some(s => s.id === i)); f.desk = f.desk.filter(i => deskIds.includes(i) && f.owned.includes(i)).slice(0, 3);
  if (!/^\d\d-\d\d$/.test(f.birthday)) f.birthday = '';
  if (!['auto', 'morning', 'day', 'sunset', 'night'].includes(f.light)) f.light = 'auto';
  if (!['auto', 'none', 'newyear', 'eid', 'halloween', 'birthday'].includes(f.day)) f.day = 'auto';
  for (const k in S) delete S[k];
  Object.assign(S, f); saveReady = true;
  window.applyLook?.(); window.drawPurse?.();
}

// ---------- Earning ----------
function earn(n, why = '') { if (!(n > 0)) return; S.coins += n; save(); toast(`+${n} ${n === 1 ? 'coin' : 'coins'}${why ? ', ' + why : ''}`, 'coin'); chime('coin'); window.drawPurse?.(); }
/** Buys something from the shop. Returns '' when it worked, or the reason it did not. */
function buy(id) {
  const i = SHOP.find(i => i.id === id); if (!i) return 'Not in the shop';
  if (S.owned.includes(id)) return 'You already have this';
  if (S.coins < i.price) return `You need ${i.price - S.coins} more ${i.price - S.coins === 1 ? "coin" : "coins"}`;
  S.coins -= i.price; S.owned.push(id); if (i.kind === 'desk' && S.desk.length < 3) S.desk.push(id);
  save(); chime('coin'); window.drawPurse?.(); return '';
}
function badge(id) {
  const b = BADGES.find(b => b.id === id); if (!b || S.badges[id]) return false;
  S.badges[id] = Date.now(); save(); toast(`New badge: ${b.name}`, 'badge'); chime('win'); return true;
}
/** Runs on every update from the scanner. */
function checkBadges(d, isHot, at = new Date()) {
  if (!saveReady) return;
  if (d.agents.length >= 10) badge('full');
  if (at.getHours() < 5 && d.agents.some(a => a.status === 'working')) badge('owl');
  const c = S.cool, day = `${at.getFullYear()}-${at.getMonth() + 1}-${at.getDate()}`, t = +at;
  if (c.day !== day) Object.assign(c, { day, mins: 0, last: t, hot: false });
  if (isHot) c.hot = true;
  const gap = t - c.last; if (gap >= 6e4 || gap < 0) { if (gap > 0 && gap < 3e5) c.mins += gap / 6e4; c.last = t; save(); } // a long gap means the Mac slept
  if (!c.hot && c.mins >= 480) badge('cool');
  for (const b of BADGES) if (b.got?.()) badge(b.id);
}

// ---------- Small messages and sounds ----------
function toast(text, kind = '') {
  const box = document.getElementById('toast'); if (!box) return;
  const e = document.createElement('div'); e.className = kind; e.textContent = text; box.append(e);
  while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => e.remove(), kind === 'hr' ? 9000 : kind === 'badge' ? 6000 : 3200);
}
let chimeCtx = null;
const CHIMES = { bell: [[1320, 0, .9], [1980, .02, .6]], coin: [[990, 0, .08], [1320, .07, .16]], bark: [[330, 0, .07], [240, .06, .08], [330, .24, .07], [240, .3, .08]], meow: [[620, 0, .12], [760, .1, .14], [540, .22, .18]], win: [[660, 0, .1], [830, .1, .1], [990, .2, .1], [1320, .3, .3]], hit: [[440, 0, .05]] };
function chime(kind) {
  if (!S.sound || !CHIMES[kind]) return;
  try {
    chimeCtx ||= new AudioContext(); if (chimeCtx.state === 'suspended') chimeCtx.resume();
    for (const [hz, at, len] of CHIMES[kind]) {
      const o = chimeCtx.createOscillator(), g = chimeCtx.createGain(), t = chimeCtx.currentTime + at; o.type = kind === 'bark' ? 'sawtooth' : 'triangle'; o.frequency.value = hz;
      g.gain.setValueAtTime(.09, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(chimeCtx.destination); o.start(t); o.stop(t + len);
    }
  } catch { /* no sound on this Mac */ }
}
addEventListener('pagehide', saveNow);
if (!saveHost()) { let old = ''; try { old = localStorage.getItem('agent-office'); } catch { /* blocked */ } restore(old); }
