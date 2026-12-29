// The overheating alert must switch on at 90, stay on until below 85, and follow macOS's own verdict.
const src = require('fs').readFileSync(require('path').join(__dirname, '../Resources/office.js'), 'utf8');
const line = src.match(/hot = (!!heat && .*);/)[1], CONFIG = { hotOn: 90, hotOff: 85 }; let hot = false;
const step = heat => (hot = eval(line)); let bad = 0;
for (const [chip, level, want] of [[60, 0, false], [89, 0, false], [90, 0, true], [86, 0, true], [84, 0, false], [88, 0, false], [70, 2, true], [70, 1, false], [null, 3, true], [null, 0, false]])
  if (step({ chip, level }) !== want) { bad++; console.log('wrong at', chip, level); }
if (step(undefined) !== false) bad++;
console.log(`alert test: ${bad} failed`); process.exit(bad ? 1 : 0);
