'use strict';
// The builders. When the town is nearly full they fence off an empty lot and put up a house: about two real hours of work,
// which goes on while the app is closed. Every finished home makes room for five more people, twelve homes at most.
// Game rules only. The finished homes join the city's own buildings, so they are drawn (and lit at night) like every other house.
const SITE = { hours: 2, room: 5, most: 12, spare: 4, w: 10, h: 9, lots: 18 }; // h: eight tiles of house and one in front, where the builders stand
const SITE_SAYS = ['Pass me the hammer.', 'Mind your head!', 'Two more rows of bricks.', 'Who took my tape measure?', 'Looks straight to me.', 'Lunch at twelve.', 'Careful with that beam.', 'A family is waiting for this one.'];
const site = { src: null, city: null, cand: [], homes: [], job: null, crew: [], talk: 8, tagged: true, said: true, shown: -9 };
const siteHouse = () => CITYART.findIndex(a => a.house);
const siteDone = (t = Date.now()) => site.job ? clamp((t - site.job.t0) / (SITE.hours * 36e5), 0, 1) : 0;
const siteWorld = () => typeof world !== 'undefined' && !!world;

// ---------- What is saved ----------
function siteLoad() {
  site.src = S; site.homes = []; site.job = null; site.crew = []; site.city = null; const ok = q => q && Number.isInteger(q.x) && Number.isInteger(q.y) && Math.abs(q.x) < 5000 && Math.abs(q.y) < 5000;
  let d = null; try { d = JSON.parse(S.sites || 'null'); } catch { /* start clean */ }
  if (!d || !Array.isArray(d.homes) || !d.homes.every(ok)) return;
  site.homes = d.homes.slice(0, SITE.most).map(q => ({ x: q.x, y: q.y, k: Math.abs(q.k | 0) % 3 }));
  if (ok(d.job) && Number.isFinite(d.job.t0) && site.homes.length < SITE.most) site.job = { x: d.job.x, y: d.job.y, k: Math.abs(d.job.k | 0) % 3, t0: Math.min(d.job.t0, Date.now()) };
}
function siteSave() { S.sites = JSON.stringify({ v: 1, homes: site.homes.map(({ x, y, k }) => ({ x, y, k })), job: site.job && { x: site.job.x, y: site.job.y, k: site.job.k, t0: site.job.t0 } }); save(); }
function siteReady() { if (site.src !== S) siteLoad(); if (siteWorld() && site.city !== cityPlan()) sitePlan(); }

// ---------- Empty lots ----------
/** Works out where homes can stand in this city: always the same places, nearest to the main street first. */
function sitePlan() {
  const c = cityPlan(), W = SITE.w, H = SITE.h, all = []; site.city = c;
  townBlocks = townBlocks.filter(b => !b.site); for (let i = c.lots.length; i--;) if (c.lots[i].site) c.lots.splice(i, 1); // planned before for this same city
  const road = (x, y) => c.onRoad(x * T + 8, y * T + 8);
  for (let y = c.N - 24; y + H <= c.S + 26; y++) for (let x = c.x0 - 26; x + W <= c.x5 + 26; x++) { // a little past where the window's middle can go: still in sight
    if (y + H > 3 && y < 22 && x + W > c.wx - 3 && x < c.ex + 3) continue; // the main street and its broad pavements
    if (!townBlocks.every(([l, t, a, b]) => x > l + a || x + W < l || y > t + b || y + H < t)) continue;
    let free = true; for (let j = y; j < y + H && free; j++) for (let i = x; i < x + W && free; i++) free = !road(i, j);
    if (!free || c.lamps.some(([a, b]) => a > x * T - 8 && a < (x + W) * T + 8 && b > y * T - 4 && b < (y + H) * T + 40)) continue;
    let near = false; for (let d = 2; d < 9 && !near; d++) for (let q = 0; q <= W && !near; q += 2) near = road(x + q, y + H + d) || road(x + q, y - d) || road(x - d, y + Math.min(q, H)) || road(x + W + d, y + Math.min(q, H));
    all.push({ x, y, d: Math.hypot(x + W / 2 - STREET_DOOR, (y + H / 2 - 12) * 1.4) + (near ? 0 : 60) }); // by a road if there is room, behind other houses if not
  }
  all.sort((a, b) => a.d - b.d || a.x - b.x || a.y - b.y); site.cand = [];
  for (const q of all) { if (site.cand.length >= SITE.lots) break; if (site.cand.every(o => q.x > o.x + W || q.x + W < o.x || q.y > o.y + H || q.y + H < o.y)) site.cand.push({ x: q.x, y: q.y }); }
  // what was built before the city changed stays where it still fits, and moves to the next free lot where it does not
  const used = new Set(), key = q => q.x + ',' + q.y, list = [...site.homes, ...(site.job ? [site.job] : [])];
  for (const q of list) { q.off = true; if (site.cand.some(o => o.x === q.x && o.y === q.y) && !used.has(key(q))) { q.off = false; used.add(key(q)); } }
  for (const q of list) if (q.off) { const o = site.cand.find(o => !used.has(key(o))); if (o) { q.x = o.x; q.y = o.y; q.k = townDice(o.x, o.y) % 3; q.off = false; used.add(key(o)); } }
  if (site.job?.off) site.job = null;
  for (const h of site.homes) if (!h.off) siteStand(h, true); if (site.job) siteStand(site.job, false);
  site.crew = []; siteFresh();
}
/** Keeps trees off a lot, and puts a finished home among the city's buildings. */
function siteStand(q, done) { townBlocks.push(Object.assign([q.x, q.y, SITE.w, SITE.h], { site: true })); if (done) site.city.lots.push({ x: q.x * T, y: q.y * T, n: siteHouse() + q.k, site: true }); }
function siteFresh() { cityTiles.clear(); townDecor.clear(); }
const siteNext = () => site.cand.find(o => !site.homes.some(h => !h.off && h.x === o.x && h.y === o.y));

// ---------- The work ----------
function siteHomes() { if (typeof S === 'undefined') return 0; if (site.src !== S) siteLoad(); return site.homes.length * SITE.room; }
/** Called with the town's clock: finishes a house after two hours, and starts the next one when the town is nearly full. */
function siteSim(t, mins, live) {
  if (typeof S === 'undefined') return; siteReady(); const j = site.job;
  if (j && t - j.t0 >= SITE.hours * 36e5) {
    site.job = null; site.crew = []; site.homes.push({ x: j.x, y: j.y, k: j.k, off: !!j.off }); const n = site.homes.length;
    if (site.city && !j.off) { site.city.lots.push({ x: j.x * T, y: j.y * T, n: siteHouse() + j.k, site: true }); siteFresh(); }
    folkNews(Math.min(t, j.t0 + SITE.hours * 36e5), `The builders finished home ${n}: room for ${SITE.room} more people`);
    if (live) { toast(`A new home is finished: room for ${SITE.room} more people`); chime('coin'); } siteSave();
  }
  if (!site.job && site.homes.length < SITE.most && siteWorld() && ppl.list.length >= folkCap() - SITE.spare) {
    const o = siteNext(); if (!o) return;
    site.job = { x: o.x, y: o.y, k: townDice(o.x, o.y) % 3, t0: t }; siteStand(site.job, false); siteFresh(); site.crew = [];
    folkNews(t, 'The town is nearly full: the builders started a new home'); if (live) toast('The town is nearly full: the builders started a new home'); siteSave();
  }
}
function siteSummary() {
  if (typeof S === 'undefined') return ''; if (site.src !== S) siteLoad(); const n = site.homes.length, j = site.job, p = Math.round(siteDone() * 100);
  const built = n ? `${n} new ${n === 1 ? 'home' : 'homes'} built` : 'No new homes yet', room = `Room for ${folkCap()} people`;
  if (j) return `${built}, ${n ? 'one more' : 'the first one is'} going up (${p}% done). ${room}.`;
  if (n >= SITE.most) return `${built}: the town is as big as it gets. ${room}.`;
  return `${built}. ${room}; the builders start a home when the town is nearly full.`;
}

// ---------- The builders ----------
function siteCrew() {
  const j = site.job, X = j.x * T, Y = j.y * T;
  site.crew = [0, 1, 2].map(i => { const h = townDice(j.x + i * 7, j.y + i); return { id: 'siteb' + i, town: true, hat: 'helmet', look: { team: i === 1 ? 'c5' : 'c2', skin: h % 5, hair: (h >>> 4) % 5, cut: [0, 4, 0][i], legs: (h >>> 9) % 3, glasses: false, beard: (h >>> 12) % 3 === 0 }, x: X + 30 + i * 48, y: Y + 132 + (i % 2) * 6, dir: 'up', path: [], walked: 0, phase: i * 2.1, moving: false, hold: '', seated: false, goal: null, work: 2 + i * 1.7, tx: X + 30 + i * 48, carry: false }; });
}
const siteSeen = (j, m = 60) => view && j.x * T < view[2] + m && (j.x + SITE.w) * T > view[0] - m && j.y * T - 20 < view[3] + m && (j.y + SITE.h) * T + 16 > view[1] - m;
function siteStep(dt) {
  const j = site.job; if (!j || calm.matches || hidden || now - site.shown > .6) return; // only while the site is on screen
  if (!site.crew.length) siteCrew(); const X = j.x * T, p = siteDone();
  for (const b of site.crew) {
    const d = b.tx - b.x; b.moving = Math.abs(d) > 1;
    if (b.moving) { const s = Math.min(Math.abs(d), 38 * dt); b.x += Math.sign(d) * s; b.walked += s; b.dir = d > 0 ? 'right' : 'left'; b.hold = b.carry ? 'box' : ''; }
    else if ((b.work -= dt) > 0) { b.dir = 'up'; b.hold = p < .92 && (now * 3 + b.phase | 0) % 2 ? 'clap' : ''; } // hammering
    else { b.work = 3 + Math.random() * 7; b.tx = X + 14 + Math.random() * 132; b.carry = Math.random() < .4; }
  }
  if ((site.talk -= dt) < 0) { site.talk = 14 + Math.random() * 22; const b = site.crew[Math.random() * 3 | 0]; b.say = { text: SITE_SAYS[Math.random() * SITE_SAYS.length | 0], until: now + 3.2 }; }
}

// ---------- Drawing ----------
const siteDirt = lazy(160, 144, p => { const r = dice(53); p('#4a3b2b', 0, 4, 160, 138); p('#3b2f22', 0, 4, 160, 2); p('#3b2f22', 0, 140, 160, 2); for (let i = 0; i < 260; i++) p(i % 3 ? '#57462f' : '#3f3225', r() * 156 | 0, 6 + (r() * 132 | 0), 3, 1); for (let i = 0; i < 9; i++) { const x = 8 + (r() * 140 | 0), y = 14 + (r() * 118 | 0); p('#6b665a', x, y, 4, 3); p('#8b8473', x, y, 3, 1); } });
const siteScaffold = lazy(160, 128, p => { for (let x = 2; x < 160; x += 31) { p(LINE, x, 0, 4, 126); p('#8b9192', x + 1, 0, 1, 126); } for (const y of [28, 60, 92]) { p(LINE, 0, y, 160, 6); p('#a5824f', 0, y + 1, 160, 3); p('#c69c62', 0, y + 1, 160, 1); p('#6f5633', 0, y + 4, 160, 1); } for (let x = 4; x < 150; x += 31) for (const y of [34, 66]) for (let k = 0; k < 26; k += 2) p('#5d6263', x + 2 + k, y + k, 2, 1); });
const siteFence = lazy(16, 14, p => { p(LINE, 0, 2, 16, 8); for (let x = 0; x < 16; x += 8) { p('#e8a93a', x, 3, 4, 6); p('#f3f0e8', x + 4, 3, 4, 6); } p(LINE, 1, 0, 3, 14); p('#8b9192', 2, 1, 1, 12); });
const siteBricks = lazy(22, 14, p => { p('rgba(0,0,0,.25)', 1, 12, 21, 2); p(LINE, 0, 0, 22, 13); for (let y = 1; y < 12; y += 4) for (let x = 1 + (y % 8 ? 0 : 3); x < 21; x += 7) p(y % 8 ? '#a8483c' : '#8f3c32', x, y, 6, 3); });
const siteMixer = lazy(22, 20, p => { p('rgba(0,0,0,.25)', 1, 18, 21, 2); p(LINE, 3, 2, 16, 13); p('#e8a93a', 4, 3, 14, 11); p('#f7cb74', 4, 3, 14, 2); p('#b57d1f', 4, 11, 14, 3); p(LINE, 8, 5, 6, 6); p('#57534a', 9, 6, 4, 4); p(LINE, 2, 14, 3, 6); p(LINE, 17, 14, 3, 6); p(LINE, 9, 15, 5, 5); p('#3a3730', 10, 16, 3, 3); });
/** The site, on top of the ground. The canvas is in the street's pixels here. */
function siteGround() {
  site.tagged = site.said = false; if (typeof S === 'undefined' || !siteWorld()) return; if (site.src !== S || site.city !== city) siteReady();
  const j = site.job; if (!j || !siteSeen(j)) return; site.shown = now;
  const X = j.x * T, Y = j.y * T, p = siteDone(), art = townHouse[j.k](), s = calm.matches ? 0 : now;
  img(siteDirt(), X, Y - 2); for (let x = 0; x < 160; x += 16) img(siteFence(), X + x, Y - 6); // the fence at the back
  if (p >= .08) { rect(LINE, X + 5, Y + 116, 150, 9); rect('#8b8473', X + 6, Y + 117, 148, 6); rect('#a9a294', X + 6, Y + 117, 148, 1); } // foundation
  const wall = clamp((p - .2) / .4, 0, 1), roof = clamp((p - .6) / .3, 0, 1);
  if (wall > 0) { const top = Math.round(124 - wall * 46); ctx.drawImage(art, 0, top, 160, 128 - top, X, Y + top, 160, 128 - top); if (wall < 1) { rect(LINE, X + 6, Y + top - 1, 148, 2); for (let x = 10; x < 150; x += 12) rect('#a8483c', X + x, Y + top - 3, 8, 2); } }
  if (roof > 0) { const top = Math.round(82 - roof * 82); ctx.drawImage(art, 0, top, 160, 82 - top, X, Y + top, 160, 82 - top); if (roof < 1) for (let x = 4; x < 156; x += 22) { rect(LINE, X + x, Y + top - 4, 3, 6); rect('#a5824f', X + x + 1, Y + top - 4, 1, 5); } } // rafters ahead of the tiles
  if (p >= .2 && p < .92) { const top = Math.round(p < .6 ? 96 - wall * 40 : 56 - roof * 56); ctx.drawImage(siteScaffold(), 0, top, 160, 128 - top, X, Y + top, 160, 128 - top); }
  img(siteBricks(), X + 6, Y + 112); if (p < .9) img(siteMixer(), X + 132, Y + 106);
  if (p < .9 && !calm.matches) { const t = (s * 1.3) % 1; rect('#d9d3c3', X + 142 + Math.round(Math.sin(s * 5) * 2), Y + 102 - Math.round(t * 8), 2, 2); } // dust from the mixer
  if (!site.crew.length && !calm.matches) siteCrew();
  for (const b of calm.matches ? [] : [...site.crew].sort((a, c) => a.y - c.y)) { drawBot(b); if (b.hold === 'clap' && !b.moving) rect('#f7cb74', Math.round(b.x) + 7, Math.round(b.y) - 30, 2, 2); }
  for (const x of [0, 16, 32, 48, 112, 128, 144]) img(siteFence(), X + x, Y + 132); for (const y of [20, 52, 84, 116]) { img(siteFence(), X - 14, Y + y); img(siteFence(), X + 158, Y + y); } // front (with a gap for the gate) and sides
}
// Names and speech are drawn once a frame, from whichever place is drawn first: the site is measured from the street
function siteTags() {
  if (site.tagged) return; site.tagged = true; const j = site.job; if (!j || !joined(here.id) || cam.z < 1.1) return;
  const [a, b] = here.id === 'street' ? [0, 0] : shift('street', here.id), p = siteDone();
  tag(toX(j.x * T + 80 + a), toY(j.y * T - 10 + b), `New home, ${Math.round(p * 100)}% built`, AMBER);
}
function siteOver() {
  if (site.said) return; site.said = true; if (!site.job || !joined(here.id) || calm.matches) return;
  const [a, c] = here.id === 'street' ? [0, 0] : shift('street', here.id);
  for (const b of site.crew) if (b.say?.until > now) lifeBubble(toX(b.x + a), toY(b.y - 40 + c), b.say.text);
}
