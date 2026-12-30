// The save must survive bad data, and coins and badges must add up.
const fs = require('fs'), vm = require('vm'), path = require('path');
function fresh(stored) {
  const kept = { v: stored ?? null }, c = vm.createContext({ setTimeout: () => 1, clearTimeout() {}, addEventListener() {}, document: { getElementById: () => null }, localStorage: { getItem: () => kept.v, setItem: (k, v) => { kept.v = v; } } });
  c.window = c; vm.runInContext(fs.readFileSync(path.join(__dirname, '../Resources/save.js'), 'utf8'), c); return { run: s => vm.runInContext(s, c), kept };
}
let bad = 0, n = 0; const ok = (what, v) => { n++; if (!v) { bad++; console.log('failed:', what); } };
const base = fresh().run('JSON.stringify(blankSave())');
for (const junk of [null, '', '{', '[]', '5', '"x"', 'null', '{"coins":"many","look":7,"ducks":{},"week":[],"badges":null,"cat":[],"names":3}', '{"coins":-4,"done":null,"best":{"name":3}}']) ok('defaults after ' + junk, fresh(junk).run('JSON.stringify(S)') === base);
let o = fresh(JSON.stringify({ coins: 12, extra: 1, look: { skin: 99, shirt: 'you-red' }, owned: ['cactus', 'yacht'], desk: ['cactus', 'cactus', 'globe'], cat: { name: 'Tom' }, names: { a: 'Bob', b: 4 }, birthday: 'soon', light: 'purple', week: { key: 'w', by: { a: { name: 'A', mins: 3 }, b: 2 } } }));
ok('keeps good values', o.run(`S.coins === 12 && S.look.shirt === 'you-red' && S.cat.name === 'Tom' && S.cat.colour === 'ginger' && S.names.a === 'Bob' && S.week.by.a.mins === 3`));
ok('drops bad values', o.run(`S.look.skin === 4 && S.owned.length === 1 && S.desk.length === 1 && !('extra' in S) && !('b' in S.names) && !('b' in S.week.by) && S.birthday === '' && S.light === 'auto'`));
o = fresh();
o.run(`earn(4, 'test'); earn(-3); earn(NaN)`); ok('earn', o.run('S.coins') === 4);
ok('too dear', o.run(`buy('cactus')`) === 'You need 1 more coins' || o.run(`buy('cactus')`) === 'You need 1 more coin'); ok('nothing taken', o.run('S.coins === 4 && !S.owned.length'));
o.run('earn(100)'); ok('buys', o.run(`buy('roof') === '' && S.coins === 24 && S.owned.includes('roof')`)); ok('not twice', o.run(`buy('roof') !== '' && S.coins === 24`)); ok('unknown', o.run(`buy('yacht') !== '' && S.coins === 24`));
o.run(`['cactus', 'photo', 'globe', 'candle'].forEach(buy)`); ok('three on the desk', o.run('S.desk.length === 3 && S.owned.length === 5 && S.coins === 4'));
ok('badge once', o.run(`badge('owl') && !badge('owl') && !badge('nope')`));
o.run(`S.done = 1; checkBadges({ agents: [] }, false, new Date(2026, 0, 5, 12))`); ok('first finish', o.run('!!S.badges.first && !S.badges.hundred && !S.badges.full'));
o.run(`for (let m = 0; m <= 481; m++) checkBadges({ agents: [] }, m === 100, new Date(2026, 0, 6, 8, m))`); ok('no cool head after a hot spell', !o.run('S.badges.cool'));
o.run(`for (let m = 0; m <= 481; m++) checkBadges({ agents: [] }, false, new Date(2026, 0, 7, 8, m))`); ok('cool head', o.run('!!S.badges.cool'));
o.run('saveNow()'); ok('comes back the same', fresh(o.kept.v).run('JSON.stringify(S)') === o.run('JSON.stringify(S)'));
console.log(`save test: ${n} checks, ${bad} failed`); process.exit(bad ? 1 : 0);
