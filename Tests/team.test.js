// Every agent type must land in the right team.
const fs = require('fs'), src = fs.readFileSync(require('path').join(__dirname, '../Resources/sprites.js'), 'utf8');
const teamOf = eval('(' + src.match(/function teamOf[\s\S]*?\n}/)[0] + ')'); let bad = 0;
const want = { developer: 'dev', 'app-frontend-dev': 'dev', 'app-backend-dev': 'dev', 'liquid-dev': 'dev', qa: 'qa', creative: 'creative', security: 'security', 'team-leader': 'lead', 'web-fetch': 'research', Explore: 'research', Plan: 'research', 'claude-code-guide': 'research', 'general-purpose': 'helper', fork: 'helper', 'workflow-subagent': 'helper', '': 'helper' };
for (const [type, team] of Object.entries(want)) if (teamOf({ kind: 'sub', tool: 'Claude', type }) !== team) { bad++; console.log('wrong team', type, teamOf({ kind: 'sub', type })); }
if (teamOf({ kind: 'lead', tool: 'Claude', type: '' }) !== 'lead' || teamOf({ kind: 'lead', tool: 'Codex' }) !== 'codex') bad++;
console.log(`team test: ${bad} failed`); process.exit(bad ? 1 : 0);
