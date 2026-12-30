'use strict';
// "Meeting": everyone, the team leads or one role come to the meeting room and report what they are really doing. Their work carries on.
const MEET = { wait: 30, each: 4.2, pause: 14, longest: 420, away: 20 }; // seconds
const meetSeats = () => place('meeting').spots.filter(s => s.act !== 'boss' && (s.sit || s.tuck || s.stand)).sort((a, b) => !!a.stand - !!b.stand);
const meetBoss = () => place('meeting').spots.find(s => s.act === 'boss');
// who: 'all', 'lead' or a role from the menu. Without it the menu opens, or the running meeting ends.
function callMeeting(who) {
  if (life.all) return endMeeting(); if (!world || !bots.size) return toast('Nobody is in the office yet'); if (!who) return meetMenu();
  life.all = { who, from: now, started: 0, next: 0, turn: 0, speaker: '', here: 0, seats: new Map(), seen: you.place === 'meeting' ? now : now + 3, told: new Map() };
  sfx('call'); if (typeof playClose === 'function') playClose();
  if (you.place !== 'meeting') { visit('meeting'); if (fade) fade.seat = meetBoss(); } else if (!you.seated) youGo('meeting', meetBoss());
  let i = 0; for (const b of [...bots.values()].sort((a, b) => (a.kind === 'sub') - (b.kind === 'sub') || a.project.localeCompare(b.project))) if (!b.leaving && meetAsked(b)) meetSend(b, i++ * .12);
  meetButton();
}
const meetAsked = b => { const a = data.agents.find(a => a.id === b.id); return !!a && !b.jail && meetWants(life.all.who, a); };
// Sends one agent to a free chair, or to stand at the back
function meetSend(b, wait = 0, instant) {
  const m = life.all, all = meetSeats(), used = new Set(m.seats.values()); let n = m.seats.get(b.id);
  if (n == null) { n = all.findIndex((_, i) => !used.has(i)); if (n < 0) n = all.length - 1 - m.seats.size % 20; m.seats.set(b.id, n); }
  Object.assign(b, { desk: -1, nap: 0, bell: 0, meet: Infinity, rush: true, cone: 0, next: Infinity, mood: null }); if (wait) b.pause = now + wait;
  travel(b, 'meeting', all[n], instant);
}
/** True while the meeting decides where this agent goes. */
function meetHolds(b, instant) {
  if (!life.all || b.leaving || !meetAsked(b)) return false; const at = b.trip ? b.trip.to : b.place, s = meetSeats()[life.all.seats.get(b.id)];
  if (!instant && b.meet && at === 'meeting' && s && lifeSame(b.trip ? b.trip.goal : b.goal, s)) return true;
  meetSend(b, 0, instant); return true;
}
function endMeeting() {
  const m = life.all; if (!m) return; life.all = null; hushVoices(); murmur(false); sfx('clap'); meetButton(); let i = 0;
  for (const b of bots.values()) { if (!b.meet) continue; b.meet = 0; b.say = null; if (b.leaving) continue; b.rush = b.mode !== 'idle'; if (b.place === 'meeting' && lifeStill(b)) setMood(b, 'clap', 2.2); b.goAt = now + 2 + i++ * .14; }
  if (m.started) toast('Meeting over. Back to work');
}
const MEET_SAY = {
  working: (a, p) => `${p}: ${playLow(a.text)}`, waiting: a => `I need you. ${a.text}`, idle: (a, p) => a.steps?.[0] ? `On a break. Last I was ${playLow(a.steps[0])}` : `Nothing to do on ${p} right now`,
};
function meetStep() {
  for (const b of bots.values()) if (b.goAt && now >= b.goAt) { b.goAt = 0; if (!b.leaving && !life.all) choose(b); }
  const m = life.all; if (!m) return; const crowd = [...bots.values()].filter(b => !b.leaving && meetAsked(b)), here_ = crowd.filter(b => b.place === 'meeting' && lifeStill(b)); if (here_.length > m.here && you.place === 'meeting') sfx('chair', .25); m.here = here_.length;
  for (const id of m.seats.keys()) if (!bots.has(id)) m.seats.delete(id);
  if (you.place === 'meeting') m.seen = Math.max(m.seen, now); murmur(you.place === 'meeting' && !m.started);
  if (now - m.from > MEET.longest || now - m.seen > MEET.away || !crowd.length) return endMeeting();
  if (!m.started) { if (here_.length && (here_.length === crowd.length || now - m.from > MEET.wait)) { m.started = now; m.next = now + 1.2; sfx('begin'); } return; }
  if (now < m.next || playing()) return;
  // everybody once, those who need you first; after that only news
  const news = here_.filter(b => m.told.get(b.id) !== b.status + b.text).sort((a, b) => (b.status === 'waiting') - (a.status === 'waiting') || m.told.has(a.id) - m.told.has(b.id)), b = news[0];
  if (!b) { m.speaker = ''; return; }
  const again = m.told.has(b.id), a = data.agents.find(a => a.id === b.id); if (!a) { m.told.set(b.id, b.status + b.text); return; }
  m.told.set(b.id, b.status + b.text); m.speaker = b.id; const text = playEnd(MEET_SAY[a.status](a, data.projects.find(p => p.id === a.project)?.name || 'this project')); say(b, text, 3.9);
  m.next = now + Math.max(MEET.each, text.length * .068 + 1.2) + (again ? MEET.pause * .4 : 0);
}
function meetButton() { const b = $('call'); if (b) { b.textContent = life.all ? 'End meeting' : 'Meeting'; b.classList.toggle('on', !!life.all); } }
