'use strict';
// The dashboard rings, the small menus over the bar, talking to Claude sessions, pausing and the project library.
const tellApp = m => { const h = saveHost(); if (h) h.postMessage(m); return !!h; };
const btn = (text, go, cls = '') => { const b = el('button', cls, text); b.type = 'button'; b.onclick = go; return b; };
const many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`;

// ---------- Rings ----------
const NS = 'http://www.w3.org/2000/svg';
const svgEl = (t, a) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); return e; };
/** Rings inside each other, the first one outside. v is 0 to 100, or null when it is not known. */
function rings(list, size, thick, centre, label) {
  const s = svgEl('svg', { viewBox: `0 0 ${size} ${size}`, width: size, height: size, role: 'img', 'aria-label': label });
  list.forEach((r, i) => {
    const R = size / 2 - thick / 2 - i * (thick + 2), len = 2 * Math.PI * R, base = { cx: size / 2, cy: size / 2, r: R, fill: 'none', 'stroke-width': thick };
    s.append(svgEl('circle', { ...base, class: 'back' }));
    if (r.v > 0) s.append(svgEl('circle', { ...base, class: 'arc ' + (r.cls || ''), 'stroke-linecap': 'round', 'stroke-dasharray': `${Math.max(.01, Math.min(1, r.v / 100) * len - (r.v < 100 ? thick * .5 : 0))} ${len}`, transform: `rotate(-90 ${size / 2} ${size / 2})` }));
  });
  if (centre) { const t = svgEl('text', { x: size / 2, y: size / 2, 'text-anchor': 'middle', 'dominant-baseline': 'central' }); t.textContent = centre; s.append(t); }
  return s;
}
const resetShort = ms => { const d = new Date(ms), days = (new Date(d).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 864e5; return 'Resets ' + (days < .9 ? d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : days < 7 ? d.toLocaleDateString([], { weekday: 'long' }) : d.toLocaleDateString([], { day: 'numeric', month: 'short' })); };
let asking = false; // a fresh look at the plan limits is on its way
function drawUsage() {
  const u = data.usage; if (!u) return $('usage').replaceChildren();
  const tools = [{ name: 'Claude', limits: u.limits, fetched: u.fetched }, ...(u.others || [])], grid = el('div', 'tools' + (tools.length === 1 ? ' one' : ''));
  for (const t of tools) {
    const live = t.limits.slice(0, 3).map(l => ({ ...l, old: expired(l) })), top = live.filter(l => !l.old).sort((a, b) => b.percent - a.percent)[0], box = el('div', 'tool'), text = el('div', 'lines'), name = el('strong', '', t.name);
    text.append(name);
    for (const [i, l] of live.entries()) { const r = el('p', 'r' + i), k = el('span', '', l.label), v = el('b', '', l.old ? 'reset' : Math.round(l.percent) + '%'); r.title = `${l.label}: ${l.old ? 'has reset, the new figure comes when it next runs' : Math.round(l.percent) + '% used. ' + (l.resets ? resetText(l.resets) : '')}`; r.append(k, v); text.append(r); }
    if (!live.length) text.append(el('p', '', 'No limits saved yet')); else if (top?.resets) text.append(el('small', '', resetShort(top.resets)));
    box.append(rings(live.length ? live.map((l, i) => ({ v: l.old ? 0 : l.percent, cls: (level(l.percent) || 'ok') + ' i' + i })) : [{ v: null }], 74, live.length > 2 ? 6 : 8, top ? Math.round(top.percent) + '%' : live.length ? '0%' : '–', `${t.name}: ${live.map(l => `${l.label} ${l.old ? 'has reset' : Math.round(l.percent) + '%'}`).join(', ') || 'no limits known'}`), text); grid.append(box);
  }
  const foot = el('div', 'foot'), p = el('p'), again = btn('', () => { asking = tellApp({ type: 'limits' }); listKey = ''; drawList(); }, 'again' + (asking ? ' busy' : ''));
  if (u.today == null) p.textContent = 'Counting today’s tokens…'; else p.append(el('b', '', short(u.today)), ' tokens today');
  again.textContent = asking ? 'Checking…' : !u.fetched ? 'Check limits' : ago(u.fetched) === 'now' ? 'Just updated' : `${ago(u.fetched)} old, refresh`; again.disabled = asking; again.title = 'Asks Claude Code for the newest limits. Uses none of your plan';
  foot.append(p, again); $('usage').replaceChildren(grid, foot);
}

// ---------- This Mac ----------
const heatLog = []; // [ms, °C]
function heatRise() { // degrees gained in the last three minutes
  const t = Date.now(), c = data.heat?.chip; if (c == null) return 0; const old = heatLog.filter(h => t - h[0] > 9e4 && t - h[0] < 2.4e5).map(h => h[1]).sort((a, b) => a - b); return old.length < 5 ? 0 : Math.round(c - old[old.length >> 1]);
}
function heatNote() { const t = Date.now(), c = data.heat?.chip; if (c != null && t - (heatLog.at(-1)?.[0] || 0) > 1500) heatLog.push([t, c]); while (heatLog.length && t - heatLog[0][0] > 2.4e5) heatLog.shift(); }
/** The one thing worth knowing about the Mac now: [how bad 0-2, what to do]. */
function macAdvice(m = data.machine || {}, h = data.heat || {}, rise = heatRise()) {
  const at = h.chip == null ? '' : ` (${Math.round(h.chip)}°C)`, top = m.top && m.topCpu > 60 && !/^(kernel_task|WindowServer)$/.test(m.top) ? m.top : '';
  if (h.level >= 2 || h.chip >= CONFIG.hotOn) return [2, `Too hot${at}. Put a fan on it, or pause some agents`];
  if (m.memLevel >= 2) return [2, 'Memory is full. Close an app or pause some agents'];
  if (rise >= 8 && h.chip >= 65) return [1, `Heating up, ${rise}° in 3 minutes. Put the fan on`];
  if (h.level === 1 || h.chip >= CONFIG.hotOn - 8) return [1, `Getting hot${at}. Put the fan on`];
  if (m.battery != null && m.battery <= 20 && !m.charging) return [m.battery <= 10 ? 2 : 1, `Battery at ${m.battery}%. Plug it in`];
  if (m.diskFree != null && m.diskFree < 15) return [1, `Only ${Math.round(m.diskFree)} GB of disk left. Clear some space`];
  if (m.memLevel === 1) return [1, 'Memory is filling up. Close what you do not need'];
  if (m.cpu >= 85) return [1, top ? `Working hard. ${top} uses the most` : 'Working hard'];
  return [0, 'All good'];
}
function drawHeat() {
  const h = data.heat, m = data.machine, box = $('heat'); if (!h && !m) return box.replaceChildren(); heatNote();
  const [bad, text] = macAdvice(), cls = p => p >= 90 ? 'full' : p >= 75 ? 'warn' : 'ok', row = el('div', 'gauges');
  const add = (name, v, centre, c, tip) => { const d = el('div'); d.title = tip; d.append(rings([{ v, cls: c }], 52, 5, centre, `${name}: ${tip}`), el('span', '', name)); row.append(d); };
  if (m?.cpu != null) add('CPU', m.cpu, Math.round(m.cpu) + '%', cls(m.cpu), `${Math.round(m.cpu)}% busy${m.top && m.topCpu > 20 ? `. ${m.top} uses the most` : ''}`);
  if (m?.memUsed != null) { const p = m.memUsed / m.memTotal * 100; add('Memory', p, Math.round(p) + '%', ['ok', 'warn', 'full'][m.memLevel], `${m.memUsed.toFixed(1)} of ${Math.round(m.memTotal)} GB used`); }
  if (m?.diskFree != null && m.diskTotal) { const p = (1 - m.diskFree / m.diskTotal) * 100; add('Disk', p, Math.round(p) + '%', m.diskFree < 15 ? 'full' : m.diskFree < 40 ? 'warn' : 'ok', `${Math.round(m.diskFree)} of ${Math.round(m.diskTotal)} GB free`); }
  if (h?.chip != null) add('Chip', clamp((h.chip - 30) / 70 * 100, 2, 100), Math.round(h.chip) + '°', hot || h.level > 1 ? 'full' : h.level === 1 || h.chip >= CONFIG.hotOn - 8 ? 'warn' : 'ok', `${Math.round(h.chip)}°C${h.battery == null ? '' : `, battery ${Math.round(h.battery)}°C`}`);
  box.replaceChildren(row, el('p', 'l' + bad, text));
}

// ---------- Small menus over the bar ----------
let popFrom = null;
const popOpen = () => !$('pop').hidden;
function popup(from, title, ...kids) {
  const p = $('pop'); if (popOpen() && popFrom === from && from) return popClose();
  popFrom = from; p.replaceChildren(el('h3', '', title), ...kids); p.hidden = false; p.setAttribute('aria-label', title);
  const r = (from || $('call')).getBoundingClientRect?.() || { left: 0, width: 0 }, w = p.offsetWidth || 280; p.style.left = clamp(r.left + r.width / 2 - w / 2, 14, Math.max(14, innerWidth - w - 14)) + 'px'; p.style.bottom = innerHeight - (r.top || innerHeight - 60) + 10 + 'px';
  p.querySelector('button,input,select')?.focus();
}
function popClose() { if (!popOpen()) return; $('pop').hidden = true; popFrom?.focus?.(); popFrom?.blur?.(); popFrom = null; }
addEventListener('pointerdown', e => { if (popOpen() && !e.target.closest?.('#pop') && !popFrom?.contains?.(e.target)) popClose(); }, true);

/** Who can be called: everyone, the team leads, or one role. Only what is in the office now. */
const roleName = a => a.tool === 'Codex' ? 'Codex helpers' : { 'general-purpose': 'General helpers', explore: 'Explorers', plan: 'Planners', agent: 'Helpers', '': 'Helpers' }[(a.type || '').toLowerCase()] || (t => t.length < 3 ? t.toUpperCase() : t[0].toUpperCase() + t.slice(1))(a.type.replace(/^.*:/, '').replace(/[-_]+/g, ' '));
const MEET_WHO = { all: () => true, lead: a => a.kind === 'lead' };
const meetWants = (key, a) => MEET_WHO[key] ? MEET_WHO[key](a) : a.kind !== 'lead' && 'role ' + roleName(a) === key;
function meetGroups() {
  const n = new Map(); for (const a of data.agents) if (a.kind !== 'lead') { const k = roleName(a); n.set(k, (n.get(k) || 0) + 1); }
  const leads = data.agents.filter(MEET_WHO.lead).length;
  return [['all', 'Everyone', data.agents.length], ...(leads && n.size ? [['lead', 'Team leads', leads]] : []), ...[...n].sort((a, b) => b[1] - a[1]).map(([k, c]) => ['role ' + k, k, c])];
}
function meetMenu() {
  if (!data?.agents.length) return toast('Nobody is in the office yet');
  popup($('call'), 'Call to the meeting room', ...meetGroups().map(([key, name, n]) => { const b = btn('', () => { popClose(); callMeeting(key); }, 'item'); b.append(el('span', '', name), el('b', '', n)); return b; }), el('p', '', 'They tell you what they are doing. Their real work carries on.'));
}

// ---------- Pausing ----------
const clockText = ms => { const d = new Date(ms), day = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 864e5); return `${day === 0 ? 'today' : day === 1 ? 'tomorrow' : d.toLocaleDateString([], { weekday: 'long' })} at ${d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`; };
function pauseText() {
  const p = data?.pause; if (!p) return ''; const r = p.rules, out = [];
  if (p.why) return `${p.why}. ${p.until ? `They carry on ${clockText(p.until)}` : 'They wait until you resume them'}.`;
  if (p.next) out.push(`Next pause ${clockText(p.next)}`); if (r.limit) { const l = data.usage?.limits.filter(l => !expired(l)).sort((a, b) => b.percent - a.percent)[0]; out.push(`Pauses at ${r.limit}% of the plan${l ? `, now ${Math.round(l.percent)}%` : ''}`); }
  return out.join('. ') + (out.length ? '.' : '');
}
function pauseMenu() {
  if (!data) return; const claude = data.agents.filter(a => a.tool === 'Claude'), leads = claude.filter(a => a.kind === 'lead'), busy = leads.filter(a => !a.paused && (a.status === 'working' || claude.some(s => s.parent === a.id && s.status === 'working'))).length, asleep = leads.filter(a => a.paused).length, r = data.pause?.rules || { days: 'daily' };
  const now_ = el('div', 'pair'), p1 = btn(busy ? `Pause ${busy === 1 ? 'the working agent' : `all ${busy} working`}` : 'Nobody is working', () => { popClose(); tellApp({ type: 'pause', id: 'all' }); }, 'go'); p1.disabled = !busy; now_.append(p1);
  if (asleep) now_.append(btn(`Resume ${asleep === 1 ? 'it' : 'all ' + asleep}`, () => { popClose(); tellApp({ type: 'resume', id: 'all' }); }, 'go'));
  const f = el('div', 'rules'), input = (label, type, value) => { const l = el('label', 'field', label), i = el('input'); i.type = type; i.value = value || ''; l.append(i); f.append(l); return i; };
  const pickOne = (label, value, opts) => { const l = el('label', 'field', label), s = el('select'); for (const [v, t] of opts) { const o = el('option', '', t); o.value = v; s.append(o); } s.value = String(value ?? ''); l.append(s); f.append(l); return s; };
  const leave = input('Leave time', 'time', r.leave), back = input('Carry on at', 'time', r.back), days = pickOne('Repeat', r.days, [['daily', 'Every day'], ['weekdays', 'Weekdays'], ['once', 'Only once']]), limit = pickOne('Or at plan limit', r.limit || '', [['', 'Never'], ...[50, 60, 70, 75, 80, 85, 90, 95].map(n => [String(n), n + '%'])]);
  if (r.limit && limit.value !== String(r.limit)) { const o = el('option', '', r.limit + '%'); o.value = r.limit; limit.append(o); limit.value = String(r.limit); }
  const state = el('p', 'state', pauseText()); state.id = 'pausestate';
  for (const i of [leave, back, days, limit]) i.onchange = () => { tellApp({ type: 'rules', leave: leave.value, back: back.value, days: days.value, limit: limit.value }); };
  popup($('pause'), 'Pause agents', now_, f, state, el('p', '', 'For Claude sessions on this Mac. They stop where they are and carry on later. Agent Office must stay open: quitting it wakes them all. Leave “Carry on at” empty to resume them yourself.'));
}
function pauseDone(count, on, tried) {
  if (count) { toast(on ? `${many(count, 'agent')} paused` : `${many(count, 'agent')} back at work`); hook('sfx', on ? 'pause' : 'resume'); } else toast(tried ? 'That did not work. It may have just closed' : on ? 'Nobody is working' : 'Nobody is paused');
}

// ---------- Project library ----------
let libBooks = [], bookAt = '', libFrom = null, libFind = '';
const KINDS = { Laravel: '#ff8a7a', PHP: '#a9a6e8', WordPress: '#7cc4ee', 'Shopify theme': '#a8d97a', 'Shopify app': '#8fc744', Hydrogen: '#8fd6c4', 'Next.js': '#e6dcc6', React: '#86d8f0', Vue: '#8fdcae', Svelte: '#ffab85', 'Node.js': '#b9d98a', Electron: '#a5c8f5', Tauri: '#ffd27a', Swift: '#ffb27a', Python: '#ffe08a', Rust: '#dba577', Website: '#f29cc2', 'Browser extension': '#bfa5ef', Code: '#c9c4b5', Folder: '#a39c88' };
const libOpen = () => $('lib').open;
function openLibrary() { if (!data) return; if (!libOpen()) { libFrom = document.activeElement; $('lib').showModal(); } tellApp({ type: 'library' }); drawLibrary(); $('libfind').focus(); }
function setLibrary(json) { libBooks = JSON.parse(json) || []; drawLibrary(); }
const alive = b => data?.projects.find(p => p.path === b.path);
function drawLibrary() {
  if (!libOpen()) return; const words = libFind.toLowerCase().split(/\s+/).filter(Boolean), list = libBooks.filter(b => words.every(w => `${b.name} ${b.kind} ${b.shelf} ${b.about || ''}`.toLowerCase().includes(w))), shelves = new Map(); for (const b of list) { if (!shelves.has(b.shelf)) shelves.set(b.shelf, []); shelves.get(b.shelf).push(b); }
  $('libcount').textContent = libBooks.length ? many(libBooks.length, 'project') : '';
  const focus = document.activeElement?.dataset?.path, top = $('shelves').scrollTop;
  $('shelves').replaceChildren(...[...shelves].map(([name, bs]) => { const s = el('section'), row = el('div', 'plank');
    for (const b of bs) { const h = hash(b.path), t = btn('', () => { bookAt = b.path; drawLibrary(); }, 'spine' + (b.path === bookAt ? ' sel' : '') + (alive(b) ? ' alive' : '')); t.style.cssText = `--c:${KINDS[b.kind] || '#c9c4b5'};height:${128 + h % 5 * 8}px;width:${34 + (h >>> 5) % 3 * 5}px`; t.dataset.path = b.path; t.title = `${b.name}, ${b.kind}`; t.setAttribute('aria-pressed', String(b.path === bookAt)); t.append(el('span', '', b.name)); const slot = el('div', 'slot'); slot.append(t); row.append(slot); }
    s.append(el('h4', '', name), row); return s; }));
  if (!list.length) $('shelves').append(el('p', '', !libBooks.length ? saveHost() ? 'Looking through your folders…' : 'No projects found' : 'No project matches that'));
  $('shelves').scrollTop = top; if (focus) $('shelves').querySelector(`[data-path="${CSS.escape(focus)}"]`)?.focus();
  const b = libBooks.find(b => b.path === bookAt), d = $('libbook'); if (!b) return d.replaceChildren(el('h4', '', 'Take a book off the shelf'), el('p', '', 'Every project on this Mac is here, sorted by folder. Colours show what it is built with. A green dot means it is running or an agent is working on it.'), btn('Pick one for me', libPick, 'go'));
  const on = alive(b), use = how => () => tellApp({ type: 'book', path: b.path, how }), acts = el('div', 'acts'), ports = on?.servers || [];
  for (const s of ports) acts.append(btn(`Open localhost:${s.port}`, () => openPort(s.port), 'go'));
  if (b.run && !ports.length) acts.append(btn('Run it', () => { use('run')(); toast(`Starting ${b.name} in Terminal`); }, 'go'));
  acts.append(btn('Start Claude here', () => { $('lib').close(); chatOpen('new:' + b.path); }, b.run || ports.length ? '' : 'go'), btn('Open in editor', use('code')), btn('Show in Finder', use('finder')));
  d.replaceChildren(el('h4', '', b.name), el('p', '', `${b.kind}. ${b.worked ? `Last touched ${since(b.worked)}` : ''}`), ...(b.about ? [el('p', 'about', b.about)] : []), el('p', 'path', b.path.replace(/^\/Users\/[^/]+/, '~')), ...(b.run && !ports.length ? [el('p', 'cmd', b.run)] : !b.run ? [el('p', '', /^(Shopify|Hydrogen)/.test(b.kind) ? 'Run this one yourself with Shopify’s own tool: it connects to a shop.' : 'No start command found in this folder.')] : []), acts, btn('Pick another for me', libPick, 'link'));
}
const since = ms => { const d = Math.floor((Date.now() - ms) / 864e5); return d < 1 ? 'today' : d < 2 ? 'yesterday' : d < 60 ? `${d} days ago` : `${Math.round(d / 30.4)} months ago`; };
/** Something that has been left alone for a while, if there is any. */
function libPick() { const old = libBooks.filter(b => b.path !== bookAt && !alive(b) && Date.now() - b.worked > 12096e5), from = old.length ? old : libBooks.filter(b => b.path !== bookAt), b = from[Math.random() * from.length | 0]; if (!b) return; bookAt = b.path; libFind = $('libfind').value = ''; drawLibrary(); $('shelves').querySelector('.sel')?.scrollIntoView({ block: 'center' }); hook('sfx', 'coin'); }

// Runs with every update from the app
function drawPanels() {
  drawHeat();
  if (popOpen() && $('pausestate')) $('pausestate').textContent = pauseText(); if (chatId) drawChat(); if (libOpen() && !$('lib').matches(':focus-within input')) drawLibrary();
  const n = data.agents.filter(a => a.paused && a.kind === 'lead').length; $('pause').textContent = n ? `Paused (${n})` : 'Pause'; $('pause').classList.toggle('on', !!n);
}
$('pause').onclick = pauseMenu; $('projects').onclick = openLibrary; $('libx').onclick = () => $('lib').close(); $('libfind').oninput = () => { libFind = $('libfind').value; drawLibrary(); };
$('lib').addEventListener('close', () => { libFrom?.isConnected && libFrom.focus?.(); libFrom?.blur?.(); libFrom = null; }); $('lib').addEventListener('pointerdown', e => { if (e.target === $('lib')) $('lib').close(); });
addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (popOpen()) { popClose(); e.stopImmediatePropagation(); } else if (chatId && e.target.closest?.('#chat')) { chatClose(); e.stopImmediatePropagation(); } }, true);
Object.assign(window.office, { computer: on => { deskOn = !!on; }, library: setLibrary, limitsDone: () => { asking = false; listKey = ''; if (data) drawList(); }, pauseDone });
