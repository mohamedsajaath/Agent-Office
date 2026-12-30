'use strict';
// HR: agents walk in with real complaints, requests and ideas, and HR brings them to you.
let hrData = null, hrQueue = [], hrOld = false;
const HR_KIND = { complaint: ['Complaint', 'has a complaint', '#ff8a7a'], request: ['Request', 'asks', '#ffb84d'], idea: ['Idea', 'has an idea', '#c1ff72'] };
const hrOpen = () => $('hr').open, hrWaiting = () => (hrData?.notes || []).filter(n => !n.done), hrPerson = () => place('hr').npcs[0];
/** News from the app. New notes are carried in by the agent itself, if it is still here. */
function hrNews(json) {
  const next = JSON.parse(json), known = new Set((hrData?.notes || []).map(n => n.id)), first = !hrData; hrData = next;
  if (!first) for (const n of next.notes) if (!known.has(n.id) && !n.done) { const b = bots.get(n.agent); if (b && !b.leaving && !b.meet && !b.jail && !life.all && b.mode !== 'waiting' && !calm.matches && !hidden) hrQueue.push(n); else hrTell(n); }
  const w = hrWaiting().length; $('hrbtn').textContent = w ? `HR (${w})` : 'HR'; $('hrbtn').classList.toggle('on', w > 0); if (hrOpen()) drawHR();
}
function hrTell(n) { // HR to you, wherever you are
  toast(`HR: ${cut(n.name, 160)} ${HR_KIND[n.kind][1]}. ${n.text}`, 'hr'); hook('sfx', 'begin'); if (S.sound && S.voices && !hidden) tellApp({ type: 'speak', text: `HR here. ${n.name} ${HR_KIND[n.kind][1]}. ${n.text}`, voice: '24' });
}
// Called for every step of the office
function hrStep() {
  if (hrQueue.length && ![...bots.values()].some(b => b.hr)) {
    const n = hrQueue.shift(), b = bots.get(n.agent), s = place('hr').spots.find(s => s.act === 'hr' && s.visitor);
    if (!b || b.leaving || b.meet || b.jail || life.all) hrTell(n); else { b.hr = n; b.hrBy = now + 45; b.desk = -1; b.nap = b.bell = 0; b.meet = now + 60; b.rush = true; travel(b, 'hr', s); }
  }
  for (const b of bots.values()) if (b.hr) {
    if (b.place === 'hr' && lifeStill(b)) { const n = b.hr; b.hr = null; b.meet = now + 9; say(b, n.text, 6); const p = hrPerson(); p.say = { text: 'I will tell the boss right away.', from: now + 4, until: now + 8 }; hrTell(n); }
    else if (now > b.hrBy || !b.meet) { hrTell(b.hr); b.hr = null; } // called away on the way there
  }
}
function openHR() { if (!data) return; if (!hrOpen()) $('hr').showModal(); drawHR(); }
function drawHR() {
  const d = hrData || { notes: [], on: false }, open = hrWaiting().reverse(), old = d.notes.filter(n => n.done).reverse().slice(0, 40), body = $('hrbody'), top = body.scrollTop;
  const card = n => { const li = el('li', n.done ? 'done' : ''), k = HR_KIND[n.kind], head = el('div', 'hrhead'), tag_ = el('b', '', k[0]); tag_.style.color = n.done ? '' : k[2]; head.append(tag_, el('span', '', n.name + (n.project ? ', ' + n.project : '')), el('time', '', ago(n.at))); li.append(head, el('p', '', n.text), el('small', '', n.own ? 'Written by the agent' : 'HR read this in its recent work'));
    const acts = el('div', 'pair'), a = data.agents.find(a => a.id === n.agent), mine = a && a.tool === 'Claude' && a.kind === 'lead'; if (!n.done && mine) acts.append(btn('Answer', () => { $('hr').close(); chatDraft.set(a.id, `You told HR: “${n.text}” `); chatOpen(a.id); const t = $('say'); t.setSelectionRange?.(t.value.length, t.value.length); }, 'go'));
    acts.append(btn(n.done ? 'Open again' : 'Done', () => tellApp({ type: 'hr', how: n.done ? 'open' : 'done', id: n.id }), 'link')); li.append(acts); return li; };
  const ask = btn(d.busy ? 'HR is asking around…' : 'Ask everyone now', () => { hrData.busy = tellApp({ type: 'hr', how: 'ask' }); drawHR(); }, 'go'); ask.disabled = !!d.busy;
  const sw = bookSwitch('hron', 'Let every Claude session write to HR', 'Adds a small prompt to new Claude Code sessions on this Mac. Turn it off to remove it', d.on, v => tellApp({ type: 'hr', how: v ? 'on' : 'off' }));
  const list = el('ul'); list.append(...open.map(card)); const past = el('ul'); past.append(...old.map(card));
  body.replaceChildren(ask, el('p', 'hint', 'HR reads the end of each Claude conversation and asks the smallest Claude model what that agent would tell you. It uses a tiny bit of your plan.'), sw, ...(d.error ? [el('p', 'bad', d.error)] : []), el('h4', '', open.length ? many(open.length, 'thing') + ' for you' : 'Nothing waiting'), ...(open.length ? [list] : [el('p', 'hint', d.asked ? 'Everybody is happy, or says so.' : 'Nobody has complained yet.')]), ...(old.length ? [el('h4', '', 'Done'), past] : [])); body.scrollTop = top;
}
$('hrbtn').onclick = openHR; $('hrx').onclick = () => $('hr').close(); $('hr').addEventListener('pointerdown', e => { if (e.target === $('hr')) $('hr').close(); }); $('hr').addEventListener('close', () => document.activeElement?.blur?.());
window.office.hr = hrNews;
