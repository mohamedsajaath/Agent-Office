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
  police: ['Police', '#2c3e6b', '#1d2a4a', '#4a63a0'],
  c0: ['Town', '#b5533c', '#8a3c2a', '#d47a63'], c1: ['Town', '#5b7f95', '#426073', '#82a5ba'], c2: ['Town', '#c9a24b', '#9b7a31', '#e3c47a'], c3: ['Town', '#6d8a4e', '#516a38', '#93b072'],
  c4: ['Town', '#8a6aa8', '#674d80', '#ad90c8'], c5: ['Town', '#d9d3c3', '#aaa594', '#f1ecdf'], c6: ['Town', '#44474f', '#303239', '#6a6e78'], c7: ['Town', '#c77f9a', '#9a5c75', '#e3a6bc'],
};
// Colours for your own T-shirt. The first one is the standard "you".
const MYSHIRTS = { cream: 'you', lime: 'you-lime', sky: 'you-sky', coral: 'you-coral', violet: 'you-violet', amber: 'you-amber', black: 'you-black' };
Object.assign(TEAMS, {
  'you-lime': ['You', '#c1ff72', '#8fc744', '#e2ffbb'], 'you-sky': ['You', '#7cc4ee', '#5593ba', '#b2def7'], 'you-coral': ['You', '#ff8a7a', '#c75f52', '#ffb9ae'],
  'you-violet': ['You', '#a78bfa', '#7a60c9', '#cdbcff'], 'you-amber': ['You', '#ffc25c', '#c98f33', '#ffdd9f'], 'you-black': ['You', '#4a4a52', '#33333a', '#66666f'],
});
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
    const raised = ['cheer', 'clap', 'wave', 'palm'].includes(hold) ? hold : '', pack = hold === 'pack'; if (raised || pack) hold = ''; // arms, not things in the hands
    const [, shirt, dark, lit] = TEAMS[o.team], [skin, skinD] = SKINS[o.skin], [hair, hairL] = HAIRS[o.hair], [leg, legD] = TROUSERS[o.legs], cut = CUTS[o.cut];
    const y = step ? 1 : 2; // the body rises a little mid-step
    if (dir === 'right') {
      const [a, b] = step === 1 ? [6, 13] : step === 2 ? [7, 12] : [9, 10];
      p(legD, a, 25, 4, 7); p('#d8d4ca', a, 32, 5, 2);
      p(leg, b, 25, 4, 7); p(INK, b, 32, 5, 2);
      if (cut === 'long') p(hair, 5, y + 8, 4, 8);
      p(shirt, 8, y + 14, 8, 10); p(dark, 8, y + 14, 2, 10); p(lit, 14, y + 15, 1, 8);
      if (pack) { p('#a5602c', 3, y + 14, 6, 9); p('#c67f45', 3, y + 14, 6, 2); p('#7c4520', 3, y + 19, 5, 1); p('#7c4520', 10, y + 14, 1, 5); }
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
    if (!raised || raised === 'wave' || raised === 'palm') { p(skin, 4, y + 18, 2, 7 + l); p(shirt, 4, y + 15, 2, 4); p(dark, 4, y + 18, 2, 1); }
    if (!raised) { p(skin, 18, y + 18, 2, 7 + r); p(dark, 18, y + 15, 2, 4); }
    if (raised === 'cheer') { p(shirt, 3, y + 13, 3, 4); p(skin, 2, y + 5, 2, 9); }
    if (raised === 'cheer' || raised === 'wave') { p(dark, 18, y + 13, 3, 4); p(skin, 20, y + 5, 2, 9); }
    if (raised === 'clap') { p(shirt, 4, y + 15, 2, 4); p(dark, 18, y + 15, 2, 4); }
    if (raised === 'palm') p(dark, 18, y + 14, 2, 4);
    p(shirt, 6, y + 14, 12, 10); p(lit, 6, y + 14, 12, 1); p(dark, 16, y + 15, 2, 9); p(dark, 6, y + 23, 12, 1);
    if (pack && !back) { p('#7c4520', 7, y + 14, 2, 8); p('#7c4520', 15, y + 14, 2, 8); }
    if (pack && back) { p('#a5602c', 6, y + 14, 12, 10); p('#c67f45', 6, y + 14, 12, 2); p('#7c4520', 8, y + 18, 8, 5); p('#c67f45', 11, y + 19, 2, 1); }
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
    if (raised === 'clap') { p(skin, 6, y + 18, 3, 2); p(skin, 15, y + 18, 3, 2); p(skin, 9, y + 16, 3, 4); p(skinD, 12, y + 16, 3, 4); }
    if (raised === 'palm') { p(skin, 17, y + 9, 3, 6); p(skin, 9, y + 5, 8, 5); for (let i = 0; i < 3; i++) p(skinD, 9, y + 6 + i, 6, 1 - i % 2); p(skinD, 9, y + 9, 8, 1); }
    if (hold === 'fan') { page(p, hold, 14, y + 8); p(skin, 16, y + 17, 3, 3); return; } // held up beside the face
    if (hold) { page(p, hold, 8, y + 16); p(skin, 6, y + 19, 2, 3); p(skin, 16, y + 19, 2, 3); }
  }));
// a low back, so the T-shirt shows
const lowChair = sheet(24, 24, p => {
  p(LINE, 3, 6, 18, 10); p('#33342e', 4, 7, 16, 8); p('#44463d', 4, 7, 16, 2); p('#292a25', 6, 11, 12, 1);
  p('#1c1c19', 10, 16, 4, 4); p('#1c1c19', 5, 20, 14, 2); p(LINE, 5, 22, 2, 1); p(LINE, 17, 22, 2, 1);
});
const page = (p, kind, x, y) => kind === 'fan' ? (p('#8a6c4c', x + 3, y + 5, 2, 5), p('#ff8a7a', x, y - 1, 8, 6), p('#ffb9ae', x, y - 1, 8, 1), p('#c75f52', x + 2, y + 1, 1, 4), p('#c75f52', x + 5, y + 1, 1, 4))
  : kind === 'cone' ? (p('#f7c8dc', x + 1, y - 3, 6, 5), p('#ffffff', x + 2, y - 3, 2, 1), p('#d9a441', x + 2, y + 2, 4, 3), p('#b57d1f', x + 3, y + 5, 2, 2))
  : kind === 'extinguisher' ? (p('#d65246', x + 1, y, 6, 10), p('#ee8278', x + 2, y + 1, 1, 8), p(INK, x + 2, y + 4, 4, 2), p('#24241f', x + 2, y - 2, 4, 2), p('#24241f', x + 6, y - 1, 3, 1))
  : kind === 'cup' ? (p(LINE, x - 1, y + 1, 6, 7), p(INK, x, y + 2, 4, 5), p('#5d3a20', x, y + 2, 4, 1), p('#6f9a3a', x, y + 4, 4, 1)) : kind === 'box'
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
Object.assign(F, {
  bell: lazy(18, 40, p => { p(LINE, 7, 3, 4, 35); p('#7d6246', 8, 4, 2, 33); p(LINE, 3, 35, 12, 5); p('#5b4631', 4, 36, 10, 3); p(LINE, 0, 2, 18, 4); p('#96785a', 1, 3, 16, 2); }),
  neon: lazy(50, 34, p => {
    p(LINE, 5, 20, 4, 14); p(LINE, 41, 20, 4, 14); p('#4c493f', 6, 20, 2, 13); p('#4c493f', 42, 20, 2, 13); p(LINE, 0, 0, 50, 22); p('#1b1b18', 1, 1, 48, 20); p('#33342e', 1, 1, 48, 1);
  }),
  aquarium: lazy(48, 38, p => {
    p(LINE, 0, 0, 48, 38); p('#4d4e46', 1, 1, 46, 3); p('#1d4a5e', 2, 4, 44, 19); p('#276079', 2, 4, 44, 5); p('#c9b27c', 2, 20, 44, 3); p('#a8925e', 8, 21, 5, 1); p('#a8925e', 29, 21, 7, 1);
    [[6, 11], [9, 14], [37, 10], [40, 13]].forEach(([x, y]) => { p('#446b2b', x, y, 2, 21 - y); p('#5d8f38', x, y, 1, 3); }); p('#8b8f8a', 20, 16, 8, 5); p('#24241f', 22, 18, 4, 3);
    p('#5b4631', 1, 24, 46, 13); p('#7d6246', 1, 24, 46, 2); p('#4a3827', 23, 27, 1, 9); p(AMBER, 20, 31, 2, 1); p(AMBER, 26, 31, 2, 1);
  }),
});

// Hats. The canvas is 24 x 18; row 10 is the top row of the person, so draw it 10 above them.
const HATS = [{ id: 'cap', name: 'Cap', ducks: 1 }, { id: 'beanie', name: 'Beanie', ducks: 3 }, { id: 'party', name: 'Party hat', ducks: 5 }, { id: 'chef', name: 'Chef’s hat', ducks: 7 }, { id: 'wizard', name: 'Wizard hat', ducks: 9 }, { id: 'crown', name: 'Crown', ducks: 12 }];
const hatMade = {};
const hatSprite = (id, dir = 'down') => hatMade[id + dir] ||= dir === 'left' ? sheet(24, 18, (p, g) => { g.scale(-1, 1); g.drawImage(hatSprite(id, 'right'), -24, 0); }) : outlined(sheet(24, 18, p => {
  const side = dir === 'right', up = dir === 'up';
  if (id === 'cap') { p('#d65246', 7, 10, 10, 5); p('#ee8278', 8, 10, 7, 1); if (side) p('#9f352c', 15, 14, 7, 2); else if (!up) p('#9f352c', 6, 15, 12, 2); else p('#9f352c', 10, 14, 4, 1); }
  if (id === 'helmet') { p('#e8a93a', 7, 10, 10, 5); p('#f7cb74', 8, 10, 6, 1); p('#b57d1f', 6, 14, 12, 2); if (side) p('#b57d1f', 15, 14, 5, 2); }
  if (id === 'police') { p('#1d2a4a', 7, 9, 10, 6); p('#2c3e6b', 8, 9, 7, 1); p('#12110f', 7, 13, 10, 2); if (side) { p('#12110f', 15, 14, 6, 2); p('#e8a93a', 15, 10, 2, 2); } else if (!up) { p('#12110f', 6, 15, 12, 2); p('#e8a93a', 11, 10, 2, 3); } }
  if (id === 'beanie') { p('#3fb0a2', 7, 9, 10, 5); p('#78d3c8', 8, 9, 6, 1); p('#288075', 6, 13, 12, 3); for (let x = 7; x < 18; x += 2) p('#3fb0a2', x, 13, 1, 3); p(INK, 10, 6, 4, 3); }
  if (id === 'party') { for (let i = 0; i < 6; i++) p(['#e0699f', '#ffc25c', '#4f8fe0'][i >> 1], 12 - i, 4 + i * 2, i * 2 || 1, 2); p('#e0699f', 6, 14, 12, 1); p(LIME, 10, 2, 4, 3); }
  if (id === 'chef') { p('#e6e1d4', 8, 9, 8, 6); p(INK, 6, 4, 12, 6); p(INK, 8, 2, 8, 3); p('#cfc8b8', 9, 6, 1, 4); p('#cfc8b8', 14, 6, 1, 4); p('#bdb7a6', 8, 14, 8, 1); }
  if (id === 'wizard' || id === 'witch') {
    const [a, b, c] = id === 'witch' ? ['#33313a', '#4b4855', '#e8a93a'] : ['#6f50a8', '#9b78dc', '#ffc25c'];
    p(a, 3, 14, 18, 2); p(a, 8, 10, 8, 4); p(a, 9, 6, 6, 4); p(a, 11, 3, 4, 3); p(a, 14, 1, 3, 3); p(b, 9, 7, 1, 6); p(c, 8, 12, 8, 2); if (id === 'wizard') { p(c, 11, 8, 2, 2); p(INK, 14, 10, 1, 1); } else if (!up) p(INK, 11, 12, 2, 2);
  }
  if (id === 'crown') { p('#e8a93a', 7, 11, 10, 4); p('#f7cb74', 7, 11, 10, 1); [7, 11, 15].forEach(x => { p('#e8a93a', x, 8, 2, 3); p('#f7cb74', x, 7, 2, 1); }); p(RED, 11, 12, 2, 2); p('#4f8fe0', 8, 12, 1, 1); p('#4f8fe0', 15, 12, 1, 1); }
}));

// Small things for your desk, at most 10 x 12
const DESKART = {
  cactus: lazy(10, 12, p => { p(LINE, 1, 7, 8, 5); p('#c67f45', 2, 8, 6, 3); p('#446b2b', 4, 1, 3, 7); p('#5d8f38', 4, 1, 1, 6); p('#446b2b', 1, 3, 2, 3); p('#446b2b', 7, 2, 2, 3); p('#e0699f', 4, 0, 2, 1); }),
  photo: lazy(10, 12, p => { p(LINE, 0, 1, 10, 10); p('#d9a441', 1, 2, 8, 8); p('#7cc4ee', 2, 3, 6, 6); p('#5d8f38', 2, 7, 6, 2); p('#dba577', 4, 4, 2, 2); p('#d65246', 3, 6, 4, 2); }),
  rubberduck: lazy(10, 12, p => { p(LINE, 0, 5, 10, 7); p(LINE, 4, 1, 6, 6); p('#ffd23f', 1, 6, 8, 5); p('#ffd23f', 5, 2, 4, 5); p('#fff0a8', 5, 2, 2, 1); p(K, 7, 3, 1, 1); p('#ff8a3a', 9, 4, 1, 2); p('#d9a828', 2, 9, 5, 1); }),
  globe: lazy(10, 12, p => { p(LINE, 1, 0, 8, 9); p('#4f8fe0', 2, 1, 6, 7); p('#5d8f38', 3, 2, 3, 2); p('#5d8f38', 5, 5, 2, 2); p('#b2def7', 2, 1, 2, 1); p('#7d6246', 4, 9, 2, 1); p('#7d6246', 2, 10, 6, 2); }),
  candle: lazy(10, 12, p => { p('#ffc25c', 4, 0, 2, 3); p('#fff6df', 4, 1, 1, 1); p(LINE, 2, 3, 6, 9); p('#e6dcc6', 3, 4, 4, 7); p('#f6efdf', 3, 4, 1, 7); }),
  tinytrophy: lazy(10, 12, p => { p(LINE, 0, 0, 10, 8); p('#e8a93a', 2, 1, 6, 6); p('#f7cb74', 2, 1, 2, 5); p('#e8a93a', 1, 2, 8, 2); p(LINE, 2, 7, 6, 5); p('#b57d1f', 4, 7, 2, 2); p('#7d6246', 3, 9, 4, 2); }),
};

// Cat and dog, seen from the side. pose: walk | sit | sleep
const CATS = { ginger: ['#e08a3c', '#b5651f', '#f6cf9f'], black: ['#33333a', '#1d1d22', '#5a5a66'], grey: ['#8f9499', '#686d73', '#c3c8cc'], white: ['#ece7da', '#c2bba9', '#ffffff'], brown: ['#8a6242', '#61432b', '#c9a47e'] };
const petMade = {};
const petSprite = (kind, dir = 'right', pose = 'walk', step = 0, colour = '') => petMade[[kind, dir, pose, step, colour]] ||= dir === 'left' ? sheet(26, 20, (p, g) => { g.scale(-1, 1); g.drawImage(petSprite(kind, 'right', pose, step, colour), -26, 0); }) : outlined(sheet(26, 20, p => {
  if (kind === 'cat') {
    const [m, d, l] = CATS[colour] || CATS.ginger;
    if (pose === 'sleep') { p(m, 5, 12, 16, 7); p(m, 7, 10, 11, 2); p(d, 9, 10, 2, 4); p(d, 13, 10, 2, 3); p(m, 14, 11, 8, 6); p(m, 14, 9, 2, 2); p(m, 19, 9, 2, 2); p(K, 16, 14, 2, 1); p(K, 19, 14, 2, 1); p(l, 17, 15, 3, 2); p(d, 5, 17, 11, 2); return; }
    if (pose === 'sit') { p(m, 8, 9, 7, 10); p(l, 13, 11, 2, 7); p(d, 8, 11, 2, 1); p(d, 8, 14, 2, 1); p(m, 11, 3, 8, 7); p(m, 11, 1, 2, 2); p(m, 17, 1, 2, 2); p(K, 14, 5, 1, 2); p(K, 17, 5, 1, 2); p('#e0699f', 16, 7, 1, 1); p(d, 4, 17, 5, 2); return; }
    p(m, 6, 9, 12, 5); p(d, 8, 9, 1, 3); p(d, 11, 9, 1, 3); p(d, 14, 9, 1, 3); p(l, 8, 13, 9, 1); p(m, 15, 4, 8, 7); p(m, 15, 2, 2, 2); p(m, 21, 2, 2, 2); p(K, 20, 6, 1, 2); p('#e0699f', 22, 8, 1, 1); p(m, 3, 3 + step % 2, 2, 7); p(m, 4, 9, 3, 2);
    [[6, step === 1 ? 1 : 0], [9, step === 2 ? 1 : 0], [14, step === 2 ? 1 : 0], [17, step === 1 ? 1 : 0]].forEach(([x, u], i) => p(i % 2 ? d : m, x + u, 14, 2, 5 - u)); return;
  }
  const m = '#b9824e', d = '#8a5a30', l = '#ecd2a8';
  if (pose === 'sleep') { p(m, 3, 12, 18, 7); p(d, 5, 12, 6, 3); p(m, 15, 11, 9, 7); p(d, 15, 12, 3, 6); p(K, 19, 14, 2, 1); p(K, 23, 15, 2, 2); p(l, 20, 16, 4, 2); p(d, 2, 16, 5, 2); return; }
  p(m, 4, 8, 14, 6); p(d, 6, 8, 5, 3); p(l, 8, 13, 9, 1); p('#d65246', 15, 7, 2, 6); p(m, 15, 2, 8, 8); p(l, 20, 6, 5, 4); p(K, 24, 6, 1, 2); p(K, 20, 4, 1, 2); p(d, 14, 2, 3, 7);
  p(m, 2, 3 + (step === 1 ? 2 : 0), 2, 4); p(m, 3, 6 + (step === 1 ? 1 : 0), 3, 3);
  [[5, step === 1 ? 1 : 0], [8, step === 2 ? 1 : 0], [13, step === 2 ? 1 : 0], [16, step === 1 ? 1 : 0]].forEach(([x, u], i) => p(i % 2 ? d : m, x + u, 14, 2, 5 - u));
}));
const vanSprite = lazy(66, 48, p => {
  p('rgba(0,0,0,.35)', 4, 44, 58, 4); p(LINE, 0, 8, 66, 34); p('#f6efdf', 1, 9, 64, 24); p('#f7c8dc', 1, 28, 64, 11); p('#e0699f', 1, 28, 64, 1); p('#fff', 1, 9, 64, 1);
  p(LINE, 50, 13, 14, 12); p('#1d2a30', 51, 14, 12, 10); p('#46626e', 52, 15, 3, 8); p(LINE, 8, 14, 34, 15); p('#ffe9b8', 9, 15, 32, 13); p('#dba577', 21, 17, 7, 6); p('#5d3a20', 21, 16, 7, 2); p(INK, 19, 23, 11, 5); p(K, 23, 19, 1, 1); p(K, 26, 19, 1, 1);
  for (let x = 6; x < 44; x += 6) p((x / 6) % 2 ? '#e0699f' : INK, x, 11, 6, 5); p('#cbb98f', 7, 28, 36, 2);
  p(LINE, 20, 0, 12, 10); p('#f7c8dc', 22, 0, 8, 5); p('#fff', 23, 0, 3, 1); p('#d9a441', 23, 5, 6, 3); p('#b57d1f', 25, 7, 2, 2); p('#ffe9b8', 62, 30, 3, 4); p(RED, 1, 30, 2, 4);
  [11, 46].forEach(x => { p(LINE, x, 35, 12, 11); p('#8b8f90', x + 4, 39, 4, 4); });
});
const highBack = lazy(26, 30, p => { p(LINE, 0, 0, 26, 30); p('#4a3527', 1, 1, 24, 28); p('#5e4533', 1, 1, 24, 2); });
