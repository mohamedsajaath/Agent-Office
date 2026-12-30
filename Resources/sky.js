'use strict';
// Light, weather and special days. Everything follows the Mac's own clock, or the choice in Settings.
// hour, top of the sky, bottom of the sky, how dark it is, tint over the ground [r, g, b, strength]
const SKY_KEYS = [
  [0, [9, 13, 25], [27, 36, 62], 1, [16, 22, 62, .34]], [5, [11, 15, 30], [38, 44, 76], 1, [16, 22, 62, .34]],
  [6.4, [62, 74, 122], [236, 164, 124], .45, [120, 70, 70, .16]], [8, [104, 154, 206], [243, 214, 176], .06, [255, 196, 120, .1]],
  [10, [84, 148, 212], [184, 219, 238], 0, [255, 246, 222, .06]], [16, [84, 148, 212], [190, 218, 232], 0, [255, 240, 210, .06]],
  [17.6, [82, 106, 168], [246, 176, 98], .16, [255, 140, 60, .13]], [18.4, [62, 50, 104], [228, 106, 76], .46, [226, 84, 60, .16]],
  [19.5, [17, 22, 44], [52, 48, 84], .9, [40, 32, 84, .3]], [20.5, [9, 13, 25], [27, 36, 62], 1, [16, 22, 62, .34]], [24, [9, 13, 25], [27, 36, 62], 1, [16, 22, 62, .34]],
];
const SKY_HOUR = { morning: 7.6, day: 13, sunset: 18.1, night: 22 };
let skyCache = null;
const skyTime = () => calm.matches ? 0 : now;
const skyRgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const skyMix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
function skyAtHour(h) {
  let i = 1; while (SKY_KEYS[i][0] < h) i++;
  const a = SKY_KEYS[i - 1], b = SKY_KEYS[i], t = (h - a[0]) / (b[0] - a[0]);
  return { hour: h, name: h < 5.5 || h >= 19 ? 'night' : h < 10 ? 'morning' : h < 16.5 ? 'day' : 'sunset', top: skyMix(a[1], b[1], t), low: skyMix(a[2], b[2], t), dark: a[3] + (b[3] - a[3]) * t, tint: skyMix(a[4], b[4], t) };
}
function skyPhase() {
  const d = new Date(), h = SKY_HOUR[S.light] ?? d.getHours() + d.getMinutes() / 60;
  if (skyCache?.hour !== h) skyCache = skyAtHour(h);
  return skyCache;
}

// ---------- Which day is it? ----------
let skyEidDay = '', skyEidIs = false;
function skyEid(d) { // Eid al-Fitr is 1 to 3 Shawwal, Eid al-Adha 10 to 13 Dhu al-Hijjah. Moon sighting can move it a day.
  const key = d.toDateString(); if (key === skyEidDay) return skyEidIs;
  const n = {}; for (const p of new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric' }).formatToParts(d)) n[p.type] = +p.value;
  skyEidDay = key; return skyEidIs = (n.month === 10 && n.day <= 3) || (n.month === 12 && n.day >= 10 && n.day <= 13);
}
function skyDayOf(d) {
  const m = d.getMonth() + 1, n = d.getDate(), md = String(m).padStart(2, '0') + '-' + String(n).padStart(2, '0');
  if (S.birthday === md || (S.birthday === '02-29' && md === '02-28' && new Date(d.getFullYear(), 1, 29).getMonth() !== 1)) return 'birthday';
  return md === '12-31' || md === '01-01' ? 'newyear' : md === '10-31' ? 'halloween' : skyEid(d) ? 'eid' : '';
}
function specialDay() { return S.day === 'none' ? '' : S.day && S.day !== 'auto' ? S.day : skyDayOf(new Date()); }

// ---------- Sky ----------
const skyRow = lit => lazy(900, 80, p => {
  const roll = dice(29); let x = 0;
  while (x < 900) { const w = 22 + (roll() * 34 | 0), h = 18 + (roll() * 50 | 0); if (!lit) { p('#fff', x, 80 - h, w - 2, h); if (roll() > .6) p('#fff', x + (w >> 1), 72 - h, 2, 9); } else { roll(); }
    for (let b = 84 - h; b < 76; b += 7) for (let a = x + 4; a < x + w - 6; a += 6) { const on = roll() > .55; if (lit && on) p('#f0cf86', a, b, 2, 3); } x += w; }
});
const skyTown = skyRow(false), skyTownLit = skyRow(true), skyTinted = document.createElement('canvas'); let skyTownKey = '';
function skyBursts(x, y, w, h, s, n = 4) { // fireworks inside a box
  const C = [LIME, AMBER, RED, '#83b5f2', '#f29cc2', INK];
  for (let k = 0; k < n; k++) {
    const t = calm.matches ? 1.1 : (s + k * .83) / 2.6 % 1 * 2.6, seed = ((calm.matches ? 3 : (s + k * .83) / 2.6 | 0) * 97 + k * 53 + 11) * 7919 % 9973, bx = x + w * (.08 + .84 * (seed % 100) / 100), by = y + h * (.16 + .42 * (seed % 37) / 37), c = C[seed % 6], big = Math.min(46, h * .42) * (.7 + (seed % 5) / 10);
    if (t < .7) { const q = t / .7; for (let i = 0; i < 4; i++) rect(i ? '#8a7650' : '#fff1c9', bx, y + h - (y + h - by) * q + i * 4, 1.5, 3); continue; }
    const q = Math.min(1, (t - .7) / 1.3), out = 1 - (1 - q) ** 3; if (q >= 1) continue; ctx.globalAlpha = 1 - q * q;
    for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2 + seed, r = big * out * (i % 2 ? 1 : .58); rect(i % 4 ? c : INK, bx + Math.cos(a) * r, by + Math.sin(a) * r + q * q * 12, 2, 2); }
    ctx.globalAlpha = 1;
  }
}
const skyDisc = {}, skyBall = c => skyDisc[c] ||= sheet(16, 16, p => { for (let j = -7; j <= 7; j++) { const n = Math.round(Math.sqrt(52 - j * j)); p(c, 8 - n, 8 + j, n * 2, 1); } if (c === '#e9e6da') { p('#c9c5b6', 5, 6, 3, 3); p('#c9c5b6', 10, 10, 2, 2); p('#c9c5b6', 9, 4, 2, 1); } });
const skyFireworks = () => specialDay() === 'newyear' && (skyPhase().dark > .4 || S.day === 'newyear');
function skyPaint(x, y, w, h, x0 = x) { // one piece of sky; x0 lines the pieces up
  const f = skyPhase(), g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, skyRgb(f.top)); g.addColorStop(1, skyRgb(f.low)); ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  if (S.rain) { ctx.fillStyle = `rgba(74,82,94,${.62 - f.dark * .3})`; ctx.fillRect(x, y, w, h); }
}
function skyBehind() {
  const s = skyTime(), f = skyPhase();
  const x = view[0] - 2, y = Math.min(view[1], T) - 2, w = view[2] - view[0] + 4, h = here.sky - y; // only the roof has a sky, and it fills the window
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); skyPaint(x, y, w, h);
  if (!S.rain) {
    if (f.dark > .3) { for (let i = 0; i < w / 14; i++) { ctx.globalAlpha = (f.dark - .3) * (.55 + .45 * Math.sin(s * 1.4 + i * 2.3)); rect('#dfe6f5', x + i * 83 % w, y + i * 29 % (h - 26), i % 7 ? 1 : 2, i % 7 ? 1 : 2); } ctx.globalAlpha = 1; }
    const day = f.hour > 5.5 && f.hour < 19, q = day ? (f.hour - 5.5) / 13.5 : ((f.hour + 5) % 24) / 10.5, ox = Math.round(x + w * (.06 + .88 * clamp(q, 0, 1))), oy = Math.round(y + h * .78 - Math.sin(clamp(q, 0, 1) * Math.PI) * h * .58);
    img(skyBall(day ? f.dark > .1 ? '#ffc27a' : '#fff0b8' : '#e9e6da'), ox - 8, oy - 8);
  }
  if (f.dark < .7 || S.rain) for (let i = 0; i < Math.ceil(w / 150); i++) { const cx = Math.round(x + ((i * 171 + s * (2.5 + i % 3)) % (w + 90)) - 60), cy = y + 8 + i * 23 % 36; ctx.globalAlpha = S.rain ? .5 : .75 * (1 - f.dark); ctx.fillStyle = S.rain ? '#5d6570' : f.name === 'sunset' ? '#f6c9a8' : '#f4f6f4'; for (const [a, b, c, d] of [[6, 0, 20, 4], [0, 4, 40, 5], [16, -3, 14, 4]]) ctx.fillRect(cx + a, cy + b, c, d); ctx.globalAlpha = 1; }
  if (skyFireworks()) skyBursts(x, y, w, h + 20, s, 5);
  // far buildings
  const base = here.sky - (here.id === 'roof' ? 18 : 0), tone = skyRgb(skyMix(skyMix(f.low, [38, 46, 60], .62), [14, 18, 30], f.dark * .7)), key = tone; if (skyTownKey !== key) { skyTownKey = key; skyTinted.width = 900; skyTinted.height = 80; const g = skyTinted.getContext('2d'); g.drawImage(skyTown(), 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = tone; g.fillRect(0, 0, 900, 80); }
  const rows = (y0, o) => { for (let q = Math.floor((x - o) / 900) * 900 + o; q < x + w; q += 900) { img(skyTinted, q, y0 - 80); if (f.dark > .25) { ctx.globalAlpha = f.dark; img(skyTownLit(), q, y0 - 80); ctx.globalAlpha = 1; } } };
  rows(base, 0); ctx.restore();
  // the town below, down to the bottom of the window
  for (let k = 0, y0 = base; y0 < view[3] + 60; k++, y0 += 44) { rect(tone, x, y0 - 1, w, 46); rect(`rgba(0,0,0,${Math.min(.5, .1 + k * .06)})`, x, y0 - 1, w, 46); if (k) { ctx.globalAlpha = .8; rows(y0 + 44, k * 137 % 900 - 900); ctx.globalAlpha = 1; rect(`rgba(0,0,0,${Math.min(.35, k * .05)})`, x, y0 - 36, w, 80); } }
}

// ---------- Decorations ----------
const skyPumpkin = lazy(18, 16, p => { p(LINE, 1, 3, 16, 12); p(LINE, 3, 2, 12, 14); p('#e0792a', 2, 4, 14, 10); p('#f09a45', 4, 3, 3, 11); p('#b85a1c', 11, 4, 1, 10); p('#446b2b', 8, 0, 3, 4); p('#ffe08a', 4, 7, 3, 2); p('#ffe08a', 11, 7, 3, 2); p('#ffe08a', 5, 11, 8, 2); p('#e0792a', 7, 11, 1, 1); p('#e0792a', 10, 11, 1, 1); });
const skyLantern = ['#d9a441', '#3fb0a2', '#9b78dc', '#d65246'].map(c => lazy(13, 22, p => { p('#8b8473', 6, 0, 1, 4); p(LINE, 4, 3, 5, 3); p(LINE, 2, 5, 9, 3); p(LINE, 1, 7, 11, 11); p(LINE, 3, 17, 7, 3); p('#c9a24a', 5, 4, 3, 2); p('#c9a24a', 3, 6, 7, 2); p(c, 2, 8, 9, 9); p('#fff1c9', 5, 9, 3, 7); p('#c9a24a', 2, 12, 9, 1); p('#c9a24a', 4, 17, 5, 2); p('#c9a24a', 6, 19, 1, 3); }));
const skyCake = lazy(24, 24, p => { p(LINE, 1, 9, 22, 14); p('#f3e2b8', 2, 13, 20, 9); p('#f29cc2', 2, 10, 20, 4); p('#f29cc2', 4, 14, 2, 2); p('#f29cc2', 11, 14, 2, 3); p('#f29cc2', 18, 14, 2, 2); p('#aa4474', 2, 18, 20, 1); [5, 11, 17].forEach((x, i) => { p([LIME, '#83b5f2', AMBER][i], x, 5, 2, 5); }); });
const SKY_FLAGS = ['#a9e25c', '#e0699f', '#4f8fe0', '#e8a93a', '#9b78dc'];
const skySag = (x, a, b, d) => Math.sin((x - a) / (b - a) * Math.PI) * d;
function skyBunting(a, b, y) { for (let x = a; x < b; x += 2) rect('#8b8473', x, Math.round(y + skySag(x, a, b, 7)), 2, 1); for (let x = a + 5, i = 0; x < b - 8; x += 13, i++) { const t = Math.round(y + 1 + skySag(x + 4, a, b, 7)); ctx.fillStyle = SKY_FLAGS[i % 5]; ctx.fillRect(x, t, 8, 3); ctx.fillRect(x + 1, t + 3, 6, 2); ctx.fillRect(x + 2, t + 5, 4, 2); ctx.fillRect(x + 3, t + 7, 2, 2); } }
function skyBalloons(x, y, s, C = ['#d9a441', INK, LIME]) { C.forEach((c, i) => { const bx = Math.round(x + (i - 1) * 9 + Math.sin(s * .9 + i * 2) * 1.5), by = Math.round(y - 34 - (i === 1 ? 9 : 0) + Math.sin(s * 1.1 + i)); for (let k = 0; k < 20; k += 2) rect('#8b8473', Math.round(bx + 4 + (x - bx - 4) * k / 20), by + 12 + k, 1, 2); rect(LINE, bx, by - 1, 9, 13); rect(LINE, bx - 1, by + 1, 11, 9); rect(c, bx, by + 1, 9, 9); rect(c, bx + 1, by, 7, 11); rect('rgba(255,255,255,.55)', bx + 2, by + 2, 2, 3); }); }
function skyHang(x, y, i, s) { const g = Math.round(Math.sin(s * 1.2 + i * 1.7)); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .5; ctx.drawImage(skyWarm(), x - 26, y - 14, 52, 52); ctx.restore(); img(skyLantern[i % 4](), x - 6 + g, y); }

function skyDecor(at, s) {
  for (const [x, y, w, h] of here.windows || []) { // live glass
    ctx.save(); ctx.beginPath(); ctx.rect(x + 3, y + 3, w - 6, h - 6); ctx.clip(); const f = skyPhase(); skyPaint(x, y, w, h);
    if (skyFireworks()) skyBursts(x, y, w, h + 14, s + x, 2);
    for (let i = x + 4; i < x + w - 6; i += 8) { const t = 5 + i * 7 % 11; rect(skyRgb(skyMix(skyMix(f.low, [38, 46, 60], .65), [12, 16, 26], f.dark * .7)), i, y + h - 3 - t, 7, t); if (f.dark > .3 && i % 3) rect('#e8cb84', i + 2, y + h - t, 1, 2); }
    if (S.rain) for (let i = 0; i < 9; i++) rect('rgba(205,222,235,.5)', x + 4 + i * 31 % (w - 8), y + (i * 13 + s * 46) % h, 1, 5);
    ctx.restore(); rect('#8b8473', x + (w >> 1) - 1, y + 2, 2, h - 4);
  }
  for (const [a, b, y] of here.string || []) at(1e5, () => skyString(a, b, y, s));
  const day = specialDay(); if (!day) return;
  const office = here === world, l = world.lounge;
  if (office) {
    const rooms = Object.values(world.rooms), a = l.x * T + 4, b = (l.x + l.w) * T - 4, low = (l.y + 6) * T;
    if (day === 'halloween') { for (const r of rooms) for (const x of [r.door * T - 13, (r.door + 2) * T + 13]) at((r.y + r.h) * T + 4, () => img(skyPumpkin(), x - 9, (r.y + r.h) * T - 11)); for (const x of [world.door * T - 12, (world.door + 2) * T + 12]) at(low, () => img(skyPumpkin(), x - 9, low - 17)); }
    if (day === 'eid') { let i = 0; for (const r of rooms) for (const x of [r.door * T - 16, (r.door + 2) * T + 16]) { const n = i++; at((r.y + r.h) * T, () => skyHang(x, (r.y + r.h - 1) * T, n, s)); } at(1e5, () => { for (let x = a; x < b; x += 2) rect('#8b8473', x, Math.round(l.y * T - 12 + skySag(x, a, b, 6)), 2, 1); const n = Math.max(3, l.w / 4 | 0); for (let k = 0; k < n; k++) { const x = a + (b - a) * (k + .5) / n; skyHang(Math.round(x), Math.round(l.y * T - 12 + skySag(x, a, b, 6)), k, s); } }); }
    if (day === 'newyear' || day === 'birthday') { const C = day === 'birthday' ? ['#e0699f', '#83b5f2', AMBER] : undefined; at(1e5, () => skyBunting(a, b, l.y * T - 15)); for (const x of [l.x * T + 8, (l.x + l.w - 1) * T + 8]) at(low + 1, () => skyBalloons(x, low - 22, s, C)); }
    if (day === 'birthday') { const t = here.items.find(i => i.kind === 'table'); if (t) { const x = Math.round((t.x + t.w / 2) * T), y = (t.y + t.h) * T; at(y + 1, () => { img(skyCake(), x - 12, y - 29); [5, 11, 17].forEach((k, i) => rect(Math.sin(s * 9 + i * 2) > -.5 ? '#fff1c9' : AMBER, x - 12 + k, y - 27, 2, 3)); }); } }
  } else if (here.id === 'street') {
    if (day === 'halloween') for (const d of here.doors) if (d.y === 6) for (const x of [d.x * T - 13, (d.x + 2) * T + 13]) at(7 * T + 4, () => img(skyPumpkin(), x - 9, 7 * T - 9));
    const posts = here.items.filter(i => i.kind === 'lamp').map(i => i.x * T + 8).sort((a, b) => a - b);
    if (day !== 'halloween') for (let k = 1; k < posts.length; k++) at(1e5, () => { const [a, b] = [posts[k - 1] + 5, posts[k] - 5], y = 7 * T - 4; if (day !== 'eid') return skyBunting(a, b, y); for (let x = a; x < b; x += 2) rect('#8b8473', x, Math.round(y + skySag(x, a, b, 7)), 2, 1); const n = Math.max(1, (b - a) / 44 | 0); for (let i = 0; i < n; i++) { const x = a + (b - a) * (i + .5) / n; skyHang(Math.round(x), Math.round(y + skySag(x, a, b, 7)), i + k, s); } });
  } else if (here.id === 'roof') {
    if (day === 'halloween') [3, 14, 26].forEach(x => at(17 * T, () => img(skyPumpkin(), x * T, 17 * T - 19)));
    else if (day === 'eid') for (let k = 0; k < 6; k++) at(1e5, () => { const a = 2 * T, b = 27 * T, x = a + (b - a) * (k + .5) / 6; skyHang(Math.round(x), Math.round(9.2 * T + skySag(x, a, b, 14)), k, s); });
    else at(1e5, () => skyBunting(2 * T, 27 * T, 8 * T));
  }
}
function skyString(a, b, y, s) { // bulbs on a wire
  const on = skyPhase().dark > .12; for (let x = a; x < b; x += 2) rect('#2b2b26', x, Math.round(y + skySag(x, a, b, 14)), 2, 1);
  for (let x = a + 10, i = 0; x < b - 6; x += 20, i++) { const t = Math.round(y + 1 + skySag(x, a, b, 14)); rect(LINE, x - 1, t, 4, 5); rect(on ? Math.sin(s * 1.6 + i) > -.8 ? '#ffe3a1' : '#d9b262' : '#b9b2a1', x, t + 1, 2, 3); if (on) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .55; ctx.drawImage(skyWarm(), x - 25, t - 20, 52, 52); ctx.restore(); } }
}

// ---------- Light and rain over everything ----------
const skyWarm = lazy(192, 192, (p, g) => { const l = g.createRadialGradient(96, 96, 0, 96, 96, 96); l.addColorStop(0, 'rgba(255,184,98,.2)'); l.addColorStop(.5, 'rgba(255,170,84,.07)'); l.addColorStop(1, 'rgba(255,160,70,0)'); g.fillStyle = l; g.fillRect(0, 0, 192, 192); });
const skyGlow = (x, y, r, a) => { ctx.globalAlpha = a; ctx.drawImage(skyWarm(), x - r, y - r, r * 2, r * 2); };
function skyOver(s) {
  const f = skyPhase(), out = here.outdoor, x = here.bx * T, y = out && here.sky ? here.sky : here.by * T, w = here.BW * T, h = (here.by + here.BH) * T - y, [r, g, b, a] = f.tint;
  ctx.save(); ctx.beginPath(); ctx.rect(x, here.by * T, w, here.BH * T); ctx.clip();
  // outdoors the sun lifts the whole ground; indoors the change is gentler, so names and screens stay clear
  if (out && f.dark < .9) { ctx.globalCompositeOperation = 'color-dodge'; const k = (1 - f.dark) * (S.rain ? .14 : here.id === 'roof' ? .22 : .36) * 255 | 0; ctx.fillStyle = `rgb(${k},${k},${k * .92 | 0})`; ctx.fillRect(x, y - (here.id === 'roof' ? 19 : 0), w, h + (here.id === 'roof' ? 19 : 0)); }
  ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = `rgba(${r | 0},${g | 0},${b | 0},${a * (out ? 1 : .62)})`; ctx.fillRect(x, here.by * T, w, here.BH * T);
  if (!out && !S.rain && (f.name === 'morning' || f.name === 'sunset') && f.dark < .5) { // low sun across the floor
    const n = Math.ceil(w / 150), lean = f.name === 'morning' ? 46 : -46, low = here === world ? world.lounge.y * T : y + 48, H = here === world ? 5.6 * T : h - 56; ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = f.name === 'morning' ? 'rgba(255,206,130,.075)' : 'rgba(255,136,70,.085)';
    for (let i = 0; i < n; i++) for (const o of [0, 22]) { const q = x + 30 + i * 150 + o; ctx.beginPath(); ctx.moveTo(q, low); ctx.lineTo(q + 16, low); ctx.lineTo(q + 16 + lean, low + H); ctx.lineTo(q + lean, low + H); ctx.fill(); }
  }
  if (f.dark > .15) { // lamps
    ctx.globalCompositeOperation = 'lighter'; ctx.imageSmoothingEnabled = true; const k = f.dark;
    for (const [i, j] of here.lights || []) skyGlow((i + .5) * T, (j + .5) * T, 84, k);
    for (const i of here.items) if (i.kind === 'lamp') { skyGlow((i.x + .5) * T, (i.y + 1) * T - 58, 36, k * 2 > 1 ? 1 : k * 2); skyGlow((i.x + .5) * T, (i.y + 1) * T - 4, 60, k); } else if (i.kind === 'firepit') skyGlow((i.x + 1) * T, i.y * T, 74 + 3 * Math.sin(s * 7), k);
    if (here === world) { for (const q of Object.values(world.rooms)) for (let c = 0; c < q.cols * SEAT; c += 6) skyGlow((q.x + 3 + c) * T, (q.y + q.h / 2 + .5) * T, 90, k); for (let c = world.lounge.x + 4; c < world.mine.x; c += 9) skyGlow(c * T, (world.lounge.y + 2) * T, 90, k); skyGlow(world.you.x, world.you.y + 14, 90, k); }
    if (here.glow) { ctx.fillStyle = `rgba(255,190,96,${.3 * k})`; for (const q of here.glow) ctx.fillRect(...q); }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.imageSmoothingEnabled = false;
  }
  if (out && S.rain) {
    ctx.fillStyle = 'rgba(178,204,224,.34)'; const top = here.by * T, H = here.BH * T, n = w * H / 1500 | 0;
    for (let i = 0; i < n; i++) { const v = 250 + i % 5 * 26, yy = (i * 71.3 + s * v) % (H + 20) - 10, xx = ((i * 137.7 - s * v * .16) % w + w) % w; ctx.fillRect(x + xx, top + yy, 1, 8); }
    for (let i = 0; i < n / 5; i++) { const t = (s * 1.7 + i * .37) % 1, q = (s * 1.7 + i * .37 | 0) * 61 + i * 97; ctx.globalAlpha = .5 * (1 - t); ctx.fillStyle = '#b8cfdf'; const xx = x + q * 13 % w, yy = y + 6 + q * 7 % (h - 10), z = 1 + t * 5; ctx.fillRect(xx - z, yy, z * 2, 1); } ctx.globalAlpha = 1;
  }
  ctx.restore();
}
// Daylight, lamps, rain and fireworks over all the open ground at once. "holes" are the buildings, which have their own light.
function skyOpen(s, holes) {
  const f = skyPhase(), [x, y, x1, y1] = view, w = x1 - x, h = y1 - y, [r, g, b, a] = f.tint;
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); for (const q of holes) ctx.rect(...q); ctx.clip('evenodd');
  if (f.dark < .9) { ctx.globalCompositeOperation = 'color-dodge'; const k = (1 - f.dark) * (S.rain ? .14 : .36) * 255 | 0; ctx.fillStyle = `rgb(${k},${k},${k * .92 | 0})`; ctx.fillRect(x, y, w, h); ctx.globalCompositeOperation = 'source-over'; }
  ctx.fillStyle = skyRgb([r, g, b], a); ctx.fillRect(x, y, w, h);
  if (f.dark > .15) {
    const k = f.dark; ctx.globalCompositeOperation = 'lighter'; townLights(k); ctx.imageSmoothingEnabled = true;
    const glow = (a, b, r, n) => { if (a + r > x && a - r < x1 && b + r > y && b - r < y1) skyGlow(a, b, r, n); };
    for (const id of ['street', 'park', 'cemetery']) { const p = place(id), [ox, oy] = townOff[id]; for (const [i, j] of p.lights) glow((ox + i + .5) * T, (oy + j + .5) * T, 84, k); for (const i of p.items) if (i.kind === 'lamp') { glow((ox + i.x + .5) * T, (oy + i.y + 1) * T - 58, 36, Math.min(1, k * 2)); glow((ox + i.x + .5) * T, (oy + i.y + 1) * T - 4, 60, k); } }
    for (const [a, b, c, d] of holes) for (const q of [.2, .5, .8]) glow(a + c * q, b > 200 ? b + 6 : b + d - 4, 70, k * .8); // light from the windows
    for (const c of place('street').cars) glow(c.x + Math.cos(c.h) * 50, c.gy + Math.sin(c.h) * 42, 34, k);
    for (const [a, b] of city.lamps) { glow(a, b - 42, 36, Math.min(1, k * 2)); glow(a, b, 60, k); }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.imageSmoothingEnabled = false;
  }
  if (S.rain) {
    ctx.fillStyle = 'rgba(178,204,224,.34)'; const n = Math.min(900, w * h / 1500 | 0), wrap = (v, m) => ((v % m) + m) % m;
    for (let i = 0; i < n; i++) { const v = 250 + i % 5 * 26; ctx.fillRect(x + wrap(i * 137.7 - s * v * .16 - x, w), y + wrap(i * 71.3 + s * v - y, h + 20) - 10, 1, 8); }
    ctx.fillStyle = '#b8cfdf'; for (let i = 0; i < n / 5; i++) { const t = (s * 1.7 + i * .37) % 1, q = (s * 1.7 + i * .37 | 0) * 61 + i * 97, z = 1 + t * 5; ctx.globalAlpha = .5 * (1 - t); ctx.fillRect(x + wrap(q * 13 - x, w) - z, y + wrap(q * 7 - y, h), z * 2, 1); } ctx.globalAlpha = 1;
  }
  if (skyFireworks()) skyBursts(x, y, w, h, s, 6);
  ctx.restore();
}
