'use strict';
// Plants, shelves and the first version of the people come from the office scene on sajaath.com (assets/systems/office.js).
// The furniture below them is drawn to match.
const T = 16, LIME = '#c1ff72', AMBER = '#ffb84d', RED = '#ff6b5e', INK = '#f3f0e8', K = '#0d0d0c', LINE = '#12110f';
const pen = g => (c, x, y, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const sheet = (w, h, draw) => {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(pen(g), g);
  return c;
};
// a dark line around a sprite, so it stands out from the floor
const outlined = c => sheet(c.width, c.height, (p, g) => {
  [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([x, y]) => g.drawImage(c, x, y));
  g.globalCompositeOperation = 'source-in';
  p('#12110f', 0, 0, c.width, c.height);
  g.globalCompositeOperation = 'source-over';
  g.drawImage(c, 0, 0);
});
// same "random" numbers on every visit
const dice = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// T-shirt colours: [main, shade, light]
const TEAMS = {
  lead: ['Leads', '#a9e25c', '#7db336', '#cdf794'],
  dev: ['Developers', '#4f8fe0', '#3569ad', '#83b5f2'],
  qa: ['QA', '#e8a93a', '#b57d1f', '#f7cb74'],
  creative: ['Creative', '#e0699f', '#aa4474', '#f29cc2'],
  security: ['Security', '#d65246', '#9f352c', '#ee8278'],
  research: ['Research', '#9b78dc', '#6f50a8', '#bfa5ef'],
  helper: ['Helpers', '#3fb0a2', '#288075', '#78d3c8'],
  codex: ['Codex', '#dfe3e6', '#a5adb3', '#ffffff'],
  staff: ['Staff', '#4a5a3a', '#36432a', '#65784f'],
  you: ['You', '#e6dcc6', '#bfb399', '#f6efdf'],
};
function teamOf(a) {
  if (a.tool === 'Codex') return 'codex';
  if (a.kind === 'lead') return 'lead';
  const t = (a.type || '').toLowerCase();
  if (/lead|manager/.test(t)) return 'lead';
  if (/secur/.test(t)) return 'security';
  if (/\bqa\b|test|verif|review/.test(t)) return 'qa';
  if (/creat|design|market|copy/.test(t)) return 'creative';
  if (/dev|engineer|code(?!x|-guide)/.test(t)) return 'dev';
  if (/web|explor|research|plan|guide/.test(t)) return 'research';
  return 'helper';
}
// Looks are picked from the agent's id, so the same agent always looks the same.
const SKINS = [['#f0c39c', '#cf9b74'], ['#dba577', '#b88054'], ['#c98f63', '#a8714a'], ['#9a6540', '#774a2c'], ['#6f452c', '#52301d']];
const HAIRS = [['#2b1d15', '#46301f'], ['#17161a', '#33313a'], ['#5d3a20', '#7c5231'], ['#a5602c', '#c67f45'], ['#d3a857', '#e9c67e'], ['#8d8a86', '#aeaba6']];
const CUTS = ['short', 'long', 'curly', 'bun', 'crop', 'bob'];
const TROUSERS = [['#3c4250', '#2d323d'], ['#4a4438', '#38332a'], ['#34383a', '#26292b']];
function lookFor(id, team) {
  const h = hash(id + 'look');
  return { team, skin: h % 5, hair: (h >>> 4) % 6, cut: (h >>> 8) % 6, legs: (h >>> 12) % 3, glasses: (h >>> 16) % 4 === 0, beard: (h >>> 20) % 4 === 0 && ![1, 3, 5].includes((h >>> 8) % 6) };
}
const YOU = { team: 'you', skin: 2, hair: 0, cut: 0, legs: 0, glasses: false, beard: false };
const made = {};
// dir: down | up | right | left; step: 0 stands, 1 and 2 walk; hold: carries a page or a box
const figure = (o, dir, step = 0, hold = '') => made[[o.team, o.skin, o.hair, o.cut, o.legs, o.glasses, o.beard, dir, step, hold]] ||= dir === 'left'
  ? sheet(24, 36, (p, g) => { g.scale(-1, 1); g.drawImage(figure(o, 'right', step, hold), -24, 0); })
  : outlined(sheet(24, 36, p => {
    const [, shirt, dark, lit] = TEAMS[o.team], [skin, skinD] = SKINS[o.skin], [hair, hairL] = HAIRS[o.hair], [leg, legD] = TROUSERS[o.legs], cut = CUTS[o.cut];
    const y = step ? 1 : 2; // the body rises a little mid-step
    if (dir === 'right') {
      const [a, b] = step === 1 ? [6, 13] : step === 2 ? [7, 12] : [9, 10];
      p(legD, a, 25, 4, 7); p('#d8d4ca', a, 32, 5, 2);
      p(leg, b, 25, 4, 7); p(INK, b, 32, 5, 2);
      if (cut === 'long') p(hair, 5, y + 8, 4, 8);
      p(shirt, 8, y + 14, 8, 10); p(dark, 8, y + 14, 2, 10); p(lit, 14, y + 15, 1, 8);
      p(skin, 7, y + 3, 10, 9); p(skin, 8, y + 2, 8, 1); p(skinD, 8, y + 12, 8, 1); p(skinD, 10, y + 13, 4, 1);
      p(hair, 7, y + 1, 9, 3); p(hairL, 9, y + 1, 5, 1); p(hair, 6, y + 3, 4, cut === 'crop' ? 4 : 7);
      if (cut === 'long' || cut === 'bob') p(hair, 6, y + 4, 5, 8);
      if (cut === 'curly') { p(hair, 6, y, 10, 3); p(hair, 5, y + 2, 5, 8); p(hairL, 7, y, 2, 1); p(hairL, 12, y, 2, 1); }
      if (cut === 'bun') { p(hair, 3, y + 2, 4, 4); p(hairL, 4, y + 2, 2, 1); }
      p(K, 14, y + 7, 1, 1); if (o.glasses) { p('#24241f', 12, y + 6, 5, 1); p('#24241f', 12, y + 8, 5, 1); p('#24241f', 12, y + 7, 1, 1); p('#24241f', 16, y + 7, 1, 1); }
      if (o.beard) { p(hair, 10, y + 10, 7, 3); p(skinD, 15, y + 10, 1, 1); }
      const s = hold || !step ? 0 : step === 1 ? 2 : -2;
      if (hold) { p(dark, 11, y + 15, 4, 3); p(skin, 13, y + 17, 5, 2); page(p, hold, 16, y + 13); }
      else { p(dark, 11 + s / 2, y + 15, 3, 4); p(skin, 11 + s, y + 19, 3, 5); }
      return;
    }
    const [l, r] = step === 1 ? [-2, 0] : step === 2 ? [0, -2] : [0, 0], back = dir === 'up';
    p(leg, 7, 25, 4, 7 + l); p(INK, 7, 32 + l, 4, 2);
    p(legD, 13, 25, 4, 7 + r); p('#d8d4ca', 13, 32 + r, 4, 2);
    // short sleeves, bare arms
    p(skin, 4, y + 18, 2, 7 + l); p(skin, 18, y + 18, 2, 7 + r); p(shirt, 4, y + 15, 2, 4); p(dark, 18, y + 15, 2, 4); p(dark, 4, y + 18, 2, 1);
    p(shirt, 6, y + 14, 12, 10); p(lit, 6, y + 14, 12, 1); p(dark, 16, y + 15, 2, 9); p(dark, 6, y + 23, 12, 1);
    p(skinD, 10, y + 12, 4, 2);
    p(skin, 7, y + 3, 10, 9); p(skin, 8, y + 2, 8, 1); p(skinD, 8, y + 12, 8, 1); p(skinD, 16, y + 4, 1, 8);
    if (back) {
      p(hair, 7, y + 1, 10, cut === 'crop' ? 7 : 10); p(hair, 6, y + 3, 12, cut === 'crop' ? 4 : 6); p(hairL, 9, y + 2, 5, 1);
      if (cut === 'long') { p(hair, 6, y + 4, 12, 13); p(hairL, 8, y + 6, 1, 9); p(hairL, 14, y + 7, 1, 8); }
      if (cut === 'bob') p(hair, 6, y + 4, 12, 9);
      if (cut === 'curly') { p(hair, 5, y + 1, 14, 9); p(hair, 7, y - 1, 10, 3); [[7, 1], [12, 0], [15, 3], [9, 5], [6, 6], [13, 7]].forEach(([a, b]) => p(hairL, a, y + b, 2, 1)); }
      if (cut === 'bun') { p(hair, 9, y - 2, 6, 5); p(hairL, 10, y - 2, 3, 1); p(HAIRS[o.hair][0], 9, y + 3, 6, 1); }
      return;
    }
    p(skinD, 10, y + 14, 4, 1); // neckline
    if (cut === 'long') { p(hair, 5, y + 4, 3, 13); p(hair, 16, y + 4, 3, 13); }
    if (cut === 'bob') { p(hair, 5, y + 4, 3, 8); p(hair, 16, y + 4, 3, 8); }
    p(hair, 7, y + 1, 10, 3); p(hairL, 9, y + 1, 5, 1);
    if (cut !== 'crop') { p(hair, 6, y + 2, 2, 5); p(hair, 16, y + 2, 2, 5); }
    if (cut === 'curly') { p(hair, 5, y + 1, 3, 8); p(hair, 16, y + 1, 3, 8); p(hair, 7, y - 1, 10, 4); [[7, 0], [12, -1], [15, 1], [10, 2], [5, 4], [17, 5]].forEach(([a, b]) => p(hairL, a, y + b, 2, 1)); }
    if (cut === 'bun') { p(hair, 9, y - 2, 6, 4); p(hairL, 10, y - 2, 3, 1); }
    p(hair, 9, y + 6, 2, 1); p(hair, 13, y + 6, 2, 1); p(K, 10, y + 7, 1, 1); p(K, 13, y + 7, 1, 1);
    if (o.glasses) { p('#24241f', 8, y + 6, 4, 1); p('#24241f', 13, y + 6, 4, 1); p('#24241f', 8, y + 8, 4, 1); p('#24241f', 13, y + 8, 4, 1); [8, 11, 13, 16].forEach(x => p('#24241f', x, y + 7)); p('#24241f', 12, y + 7); }
    if (o.beard) { p(hair, 7, y + 9, 2, 3); p(hair, 15, y + 9, 2, 3); p(hair, 8, y + 11, 8, 2); p(hair, 10, y + 9, 4, 1); }
    p(o.beard ? '#e9c3b0' : skinD, 11, y + 10, 2, 1);
    if (hold) { page(p, hold, 8, y + 16); p(skin, 6, y + 19, 2, 3); p(skin, 16, y + 19, 2, 3); }
  }));
// a low back, so the T-shirt shows
const lowChair = sheet(24, 24, p => {
  p(LINE, 3, 6, 18, 10); p('#33342e', 4, 7, 16, 8); p('#44463d', 4, 7, 16, 2); p('#292a25', 6, 11, 12, 1);
  p('#1c1c19', 10, 16, 4, 4); p('#1c1c19', 5, 20, 14, 2); p(LINE, 5, 22, 2, 1); p(LINE, 17, 22, 2, 1);
});
const page = (p, kind, x, y) => kind === 'cup' ? (p(LINE, x - 1, y + 1, 6, 7), p(INK, x, y + 2, 4, 5), p('#5d3a20', x, y + 2, 4, 1), p('#6f9a3a', x, y + 4, 4, 1)) : kind === 'box'
  ? (p('#a98a5c', x - 1, y - 1, 10, 9), p('#c3a473', x - 1, y - 1, 10, 2), p('#e6dcc6', x + 3, y - 1, 2, 9))
  : (p(INK, x, y, 8, 9), p('#8f8b7d', x + 1, y + 2, 5, 1), p('#8f8b7d', x + 1, y + 4, 6, 1), p('#6f9a3a', x + 1, y + 6, 4, 1));

const plant = (p, x, y, tall = 0) => { // x, y = middle of the pot's foot
  p('#12110f', x - 6, y - 9, 12, 10); p('#8b8473', x - 5, y - 8, 10, 8); p('#a59d8a', x - 5, y - 8, 10, 2); p('#6b6558', x + 3, y - 6, 2, 6);
  const t = y - 9 - tall;
  [['#2f4a20', -9, -7, 18, 8], ['#2f4a20', -6, -14, 12, 10], ['#446b2b', -8, -6, 6, 5], ['#446b2b', 2, -8, 6, 6], ['#446b2b', -4, -13, 6, 8], ['#5d8f38', -7, -5, 3, 2], ['#5d8f38', 3, -7, 3, 2], ['#5d8f38', -3, -12, 3, 3], ['#78ad4a', 1, -10, 2, 2]].forEach(([c, a, b, w, h]) => p(c, x + a, t + b, w, h));
  if (tall) p('#5b4a35', x - 1, t + 1, 2, tall);
};
const shelf = (p, x, y, w, h, fill) => {
  p('#12110f', x - w / 2 - 1, y - h - 1, w + 2, h + 2); p('#5b5446', x - w / 2, y - h, w, h); p('#776e5c', x - w / 2, y - h, w, 2);
  for (let r = y - h + 4; r < y - 8; r += 13) { p('#24211b', x - w / 2 + 2, r, w - 4, 11); fill(x - w / 2 + 2, r, w - 4, 11); }
};
const books = (p, roll) => (x, y, w, h) => {
  const C = ['#8f8b7d', '#6f9a3a', '#b9b2a1', '#7d5a3c', '#55604a', '#a39887', '#4f5860'];
  for (let i = x + 1; i < x + w - 2;) { const n = 2 + (roll() * 2 | 0), up = roll() * 3 | 0; if (roll() > .12) p(C[roll() * C.length | 0], i, y + 1 + up, n, h - 1 - up); i += n + (roll() > .8 ? 1 : 0); }
};


function hash(s) { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; }
const lazy = (w, h, draw) => { let c; return () => c ||= sheet(w, h, draw); };

// Drawn with the bottom edge on the bottom of its tiles, and centred on them.
const F = {
  desk: lazy(56, 40, p => {
    p(LINE, 0, 3, 56, 30); p('#b9b2a1', 1, 4, 54, 22); p('#cdc6b5', 1, 4, 54, 2); p('#857e6e', 1, 26, 54, 6); p('#6d6759', 1, 31, 54, 1);
    [2, 50].forEach(x => { p(LINE, x - 1, 32, 5, 8); p('#4c493f', x, 32, 3, 7); });
    p('#34352f', 3, 10, 50, 3); p('#4d4e46', 3, 10, 50, 1);
    p('#24241f', 26, 17, 4, 3); p(LINE, 16, 1, 24, 16); p('#3b3c36', 17, 2, 22, 14);
    p('#2a2b26', 18, 21, 20, 4); p('#4d4e46', 19, 22, 18, 1);
    p(INK, 5, 16, 6, 8); p('#8f8b7d', 6, 18, 4, 1); p('#8f8b7d', 6, 20, 3, 1); p('#6f9a3a', 46, 17, 4, 5); p(LINE, 47, 17, 2, 1);
  }),
  rack: lazy(26, 54, p => {
    p(LINE, 0, 0, 26, 54); p('#2a2b27', 1, 1, 24, 52); p('#4d4e46', 1, 1, 24, 2); p('#1a1b18', 3, 5, 20, 45);
    for (let y = 7; y < 48; y += 5) { p('#33352f', 4, y, 18, 3); p('#232420', 9, y + 1, 11, 1); }
  }),
  meter: lazy(26, 52, p => { // plan usage, filled in live
    p(LINE, 0, 0, 26, 52); p('#4d4e46', 1, 1, 24, 50); p('#5c5d55', 1, 1, 24, 1); p('#171a13', 3, 3, 20, 33); p('#34352f', 1, 39, 24, 12); p('#24241f', 6, 43, 14, 2);
  }),
  plant: lazy(24, 30, p => plant(p, 12, 28)),
  tallplant: lazy(24, 38, p => plant(p, 12, 36, 8)),
  shelf: lazy(34, 48, p => shelf(p, 17, 47, 32, 46, books(p, dice(77)))),
  board: lazy(34, 38, p => {
    p(LINE, 0, 0, 34, 38); p('#e6e1d4', 1, 1, 32, 36);
    [['#6f9a3a', 0], ['#d9a441', 1], ['#8f8b7d', 2]].forEach(([c, n]) => { p('#bdb7a6', 3 + n * 10, 4, 8, 1); for (let r = 0; r < 4 - n; r++) p(c, 3 + n * 10, 8 + r * 7, 8, 5); });
  }),
  sofa: lazy(66, 25, p => {
    p(LINE, 0, 0, 66, 25); p('#6d7264', 1, 1, 64, 11); p('#858b7a', 1, 1, 64, 2); p('#5c6154', 5, 12, 56, 9); p('#6d7264', 5, 12, 27, 7); p('#6d7264', 34, 12, 27, 7); p('#4a4f43', 1, 9, 5, 14); p('#4a4f43', 60, 9, 5, 14);
  }),
  table: lazy(38, 17, p => { p(LINE, 0, 0, 38, 17); p('#b9b2a1', 1, 1, 36, 11); p('#cdc6b5', 1, 1, 36, 1); p('#857e6e', 1, 12, 36, 4); p(INK, 7, 3, 9, 6); p('#6f9a3a', 25, 4, 4, 4); }),
  counter: lazy(66, 40, p => {
    p(LINE, 0, 11, 66, 29); p('#b9b2a1', 1, 12, 64, 11); p('#cdc6b5', 1, 12, 64, 2); p('#57534a', 1, 23, 64, 15); p('#46433a', 1, 36, 64, 2); for (let x = 5; x < 64; x += 6) p('#4d4a41', x, 25, 1, 10); p('#6f9a3a', 1, 23, 64, 1);
    p(LINE, 5, 0, 17, 18); p('#3b3c36', 6, 1, 15, 16); p('#4d4e46', 6, 1, 15, 2); p(LIME, 8, 4, 2, 1); p('#171815', 9, 7, 9, 8); p(INK, 12, 12, 3, 3);
    [28, 33, 38].forEach(x => { p(LINE, x - 1, 13, 5, 6); p(INK, x, 14, 3, 4); }); p(LINE, 47, 14, 13, 6); p('#7d5a3c', 48, 15, 11, 4); p('#d9a441', 49, 13, 4, 3); p('#6f9a3a', 54, 12, 4, 4);
  }),
  mydesk: lazy(86, 34, p => {
    p(LINE, 0, 0, 86, 34); p('#7d6246', 1, 1, 84, 20); p('#96785a', 1, 1, 84, 2); p('#6d553c', 1, 10, 84, 1); p('#5b4631', 1, 21, 84, 11); p('#4a3827', 42, 22, 2, 9);
    p('#24241f', 33, 0, 20, 12); p('#4d4e46', 34, 1, 18, 10); p('#8f8b7d', 42, 5, 2, 2); p(INK, 11, 5, 9, 11); p('#8f8b7d', 13, 8, 5, 1); p('#8f8b7d', 13, 10, 5, 1); p('#6f9a3a', 65, 7, 5, 6); p('#d9c58f', 73, 1, 8, 5); p('#24241f', 76, 6, 2, 8);
  }),
};
const highBack = lazy(26, 30, p => { p(LINE, 0, 0, 26, 30); p('#4a3527', 1, 1, 24, 28); p('#5e4533', 1, 1, 24, 2); });
