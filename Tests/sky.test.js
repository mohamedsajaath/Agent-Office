// The light must follow the clock without jumps, and each special day must fall on the right dates.
const fs = require('fs'), vm = require('vm'), path = require('path');
const g = new Proxy({}, { get: () => () => ({ addColorStop() {} }), set: () => true });
const c = vm.createContext({ document: { createElement: () => ({ getContext: () => g }) }, Intl, Date, S: { light: 'auto', day: 'auto', birthday: '', owned: [] } });
for (const f of ['sprites.js', 'world.js', 'places.js', 'sky.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '../Resources', f), 'utf8'), c);
const run = s => vm.runInContext(s, c); let bad = 0; const is = (what, got, want) => { if (got !== want) { bad++; console.log('wrong', what, got, 'wanted', want); } };
for (const [h, want] of [[0, 'night'], [7, 'morning'], [13, 'day'], [18, 'sunset'], [21, 'night'], [23.99, 'night']]) is(h, run(`skyAtHour(${h}).name`), want);
let was = run('skyAtHour(0)'); for (let m = 1; m < 1440; m++) { const n = run(`skyAtHour(${m / 60})`); if (!(n.dark >= 0 && n.dark <= 1) || Math.abs(n.dark - was.dark) > .02 || n.tint.concat(n.top, n.low).some(Number.isNaN)) { bad++; console.log('jump at minute', m); } was = n; }
const day = (y, m, d) => run(`skyDayOf(new Date(${y}, ${m - 1}, ${d}, 12))`);
for (const [y, m, d, want] of [[2026, 12, 29, ''], [2026, 12, 31, 'newyear'], [2027, 1, 1, 'newyear'], [2027, 1, 2, ''], [2027, 10, 31, 'halloween'], [2027, 3, 8, ''], [2027, 3, 9, 'eid'], [2027, 3, 11, 'eid'], [2027, 3, 12, ''], [2027, 5, 16, 'eid'], [2027, 5, 20, '']]) is([y, m, d], day(y, m, d), want);
c.S.birthday = '02-29'; is('leap birthday', day(2027, 2, 28), 'birthday'); is('leap year', day(2028, 2, 28), 'eid'); is('leap day', day(2028, 2, 29), 'birthday'); // Eid al-Fitr falls there in 2028
c.S.day = 'none'; is('off', run('specialDay()'), ''); c.S.day = 'eid'; is('chosen', run('specialDay()'), 'eid'); c.S.light = 'night'; is('chosen light', run('skyPhase().name'), 'night');
is('roof closed', run("breaks().includes('roof')"), false); c.S.owned = ['roof']; is('roof open', run("breaks().includes('roof')"), true);
console.log(`sky test: ${bad} failed`); process.exit(bad ? 1 : 0);
