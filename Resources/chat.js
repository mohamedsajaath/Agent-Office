'use strict';
// Talking to a Claude session: the conversation, laid out like a page you can read, and the box to write in.
let chatId = '', chatData = null, chatDraft = new Map(), chatEdits = false, chatWide = false, chatShown = [], chatList = [], chatAsking = false, chatName = '', chatTail = '';
const chatAgent = () => data?.agents.find(a => a.id === chatId), chatBook = () => chatId.startsWith('new:') ? { name: libBooks.find(b => b.path === chatId.slice(4))?.name || chatId.split('/').pop() } : null;
const CHATICON = { grow: 'M10 2h4v4M14 2 9 7M6 14H2v-4M2 14l5-5', close: 'M3 3l10 10M13 3 3 13', send: 'M8 14V2M3 7l5-5 5 5', stop: 'M4 4h8v8H4z', down: 'M8 2v12M3 9l5 5 5-5' };
function chatIcon(d) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 16 16'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', CHATICON[d]); s.append(p); return s; }
function chatButton(icon, label, f, cls = 'x') { const b = btn('', f, cls); b.append(chatIcon(icon)); b.setAttribute('aria-label', label); b.title = label; return b; }

function chatOpen(id) {
  if (chatId === id) return $('say')?.focus(); if (chatId) tellApp({ type: 'chat', how: 'close', id: chatId });
  chatId = id; chatData = null; chatShown = []; chatTail = ''; chatAsking = false; const c = $('chat'), a = chatAgent(), n = chatBook(); chatName = a?.name || chatList.find(t => t.id === id)?.name || (n ? `New session in ${n.name}` : 'Claude session'); pick(null); c.hidden = false; document.body.classList.add('chatting');
  const head = el('header'), t = el('div', 'who'), title = el('h3', '', chatName), info = el('p', 'info'); title.id = 'chatname'; info.id = 'chatinfo'; t.append(title, info);
  head.append(t, chatButton('grow', 'Wider or narrower', () => { chatWide = !chatWide; c.classList.toggle('wide', chatWide); }), chatButton('close', 'Close', chatClose)); c.classList.toggle('wide', chatWide);
  const mid = el('div', 'mid'), log = el('div', 'log'); log.id = 'log'; log.tabIndex = 0; log.setAttribute('role', 'log'); log.onscroll = chatJump; const jump = chatButton('down', 'Go to the newest message', () => { log.scrollTo({ top: log.scrollHeight, behavior: calm.matches ? 'auto' : 'smooth' }); }, 'jump'); jump.id = 'chatjump'; jump.hidden = true; mid.append(log, jump);
  const box = el('div', 'box'), ask = el('div', 'ask'); ask.id = 'chatask'; ask.hidden = true; const say_ = el('textarea'); say_.id = 'say'; say_.rows = 1; say_.placeholder = 'Reply to Claude'; say_.setAttribute('aria-label', 'Prompt'); say_.value = chatDraft.get(id) || '';
  say_.oninput = () => { chatDraft.set(chatId, say_.value); chatGrow(); drawChat(); }; say_.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); chatSend(); } };
  const row = el('div', 'row'), edits = el('label', 'switch'), i = el('input'); i.type = 'checkbox'; i.checked = chatEdits; i.onchange = () => { chatEdits = i.checked; }; edits.title = 'In this project folder. Off: Claude only reads and answers'; edits.append(i, el('b'), el('span', '', 'May change files')); const live = el('span', 'live'); live.id = 'chatlive'; const go_ = el('span'); go_.id = 'chatgo'; row.append(edits, live, go_); box.append(say_, row);
  c.replaceChildren(head, mid, ask, box); drawChat(); chatGrow(); say_.focus();
  if (!tellApp({ type: 'chat', how: 'open', id })) { chatData = { id, name: '', lines: [], busy: false, open: false }; drawChat(); }
}
function chatClose() { if (!chatId) return; tellApp({ type: 'chat', how: 'close', id: chatId }); chatId = ''; chatData = null; $('chat').hidden = true; document.body.classList.remove('chatting'); }
function chatGrow() { const s = $('say'); s.style.height = 'auto'; s.style.height = Math.min(s.scrollHeight, 200) + 'px'; }
const chatLow = () => { const l = $('log'); return l.scrollHeight - l.scrollTop - l.clientHeight < 80; };
function chatJump() { $('chatjump').hidden = chatLow(); }
/** way: how to go on when the session is open in another app. Without one, that is asked first. */
function chatSend(way) {
  const text = $('say').value.trim(), d = chatData; if (!text || !d || d.busy || d.queued) return;
  if (d.open && !way) { chatAsking = true; drawChat(); $('chatask').querySelector('button')?.focus(); return; }
  if (tellApp({ type: 'chat', how: 'send', id: chatId, text, edits: chatEdits ? 'yes' : 'no', way: way || 'same' })) { chatAsking = false; chatDraft.delete(chatId); $('say').value = ''; chatGrow(); $('log').scrollTop = 1e9; $('say').focus(); hook('sfx', 'sent'); }
}
function drawChat() {
  if (!chatId) return; const d = chatData, a = chatAgent(), fresh = chatId.startsWith('new:'), text = $('say').value.trim(), where = a?.app || 'another app';
  if (a?.name || d?.name) chatName = a?.name || d.name; if ($('chatname').textContent !== chatName) $('chatname').textContent = chatName;
  const info = fresh ? 'Starts Claude in this project folder' : d?.open ? `Open in ${where}${d.openBusy ? ', working' : ''}` : d?.busy ? 'Claude is working' : 'Carries on in this session'; if ($('chatinfo').textContent !== info) $('chatinfo').textContent = info;
  const ask = $('chatask'), k = JSON.stringify([chatAsking && d?.open, d?.openBusy, d?.queued, where]); if (ask.dataset.key !== k) {
    ask.dataset.key = k; ask.hidden = !(d?.queued || (chatAsking && d?.open)); const pair = el('div', 'pair');
    if (d?.queued) { pair.append(btn('Take it back', () => { const t = d.queued; tellApp({ type: 'chat', how: 'stop', id: chatId }); if (!$('say').value) { $('say').value = t; chatDraft.set(chatId, t); chatGrow(); } }, 'link')); ask.replaceChildren(el('b', '', 'Waiting for its turn'), el('p', '', `Claude is still working in ${where}. When it is done, the session closes there and your prompt goes in here.`), pair); }
    else if (chatAsking) { pair.append(btn(d?.openBusy ? 'Send when it is done' : 'Close it there and send', () => chatSend('take'), 'go'), btn('Use a copy', () => chatSend('copy'), 'link'), btn('Cancel', () => { chatAsking = false; drawChat(); $('say').focus(); }, 'link')); ask.replaceChildren(el('b', '', `This session is open in ${where}`), el('p', '', `To keep one thread, it closes there first and carries on here. ${where === 'another app' ? 'The other app' : where} shows the new messages when you open the session again. Commands it left running in the background stop.`), pair); }
  }
  const go = $('chatgo'), gk = d?.busy ? 'stop' : text && d && !d.queued ? 'send' : 'off'; if (go.dataset.key !== gk) { go.dataset.key = gk; const b = gk === 'stop' ? chatButton('stop', 'Stop', () => tellApp({ type: 'chat', how: 'stop', id: chatId }), 'round') : chatButton('send', 'Send', () => chatSend(), 'round'); b.disabled = gk === 'off'; go.replaceChildren(b); }
  const live = d?.busy ? (d.live || 'Working') + '…' : ''; if ($('chatlive').textContent !== live) $('chatlive').textContent = live;
  drawLog(d, fresh);
}
// Only what changed is drawn again, so a long conversation stays smooth and a selection or an opened list survives.
function drawLog(d, fresh) {
  const log = $('log'), low = chatLow(), first = !chatShown.length, lines = d?.lines || []; let keep = 0;
  const keys = lines.map(l => l.who + l.at + l.text.length + l.text.slice(-60) + (l.steps?.length || '')); if (chatShown.length && keys[0] !== chatShown[0]) { const at = chatShown.indexOf(keys[0]); if (at > 0) { for (let i = 0; i < at; i++) log.children[0].remove(); chatShown.splice(0, at); } } // the oldest lines fall away
  while (keep < keys.length && keys[keep] === chatShown[keep]) keep++;
  while (chatShown.length > keep) { log.children[chatShown.length - 1].remove(); chatShown.pop(); }
  const tail = log.children[keep] || null; for (let i = keep; i < lines.length; i++) { log.insertBefore(chatLine(lines[i]), tail); chatShown.push(keys[i]); }
  const t = JSON.stringify([d?.partial, d?.error, !d, lines.length, d?.busy, d?.queued]); if (t !== chatTail) {
    chatTail = t; while (log.children.length > lines.length) log.lastChild.remove();
    if (d?.partial) { const m = el('div', 'msg claude'); m.append(...chatText(d.partial)); log.append(m); } else if (d?.busy) { const m = el('div', 'dots'); m.append(el('i'), el('i'), el('i')); log.append(m); }
    if (d?.queued) log.append(el('div', 'msg you later', d.queued)); if (d?.error) log.append(el('div', 'msg error', d.error));
    if (!d) log.append(el('p', 'none', 'Opening the conversation…')); else if (!lines.length && !d.error && !d.busy && !d.partial) log.append(el('p', 'none', fresh ? 'What should Claude do in this project?' : 'Nothing written here yet.'));
  }
  if (low || first) log.scrollTop = log.scrollHeight; chatJump();
}
function chatLine(l) {
  if (l.who === 'step') { const n = l.steps?.length || 1; if (n < 2) return el('div', 'msg step', l.text); const d = el('details', 'msg step'), u = el('ul'); d.append(el('summary', '', `${n} steps`), u); d.ontoggle = () => { if (d.open && !u.children.length) u.append(...l.steps.slice(-60).map(s => el('li', '', s))); }; return d; }
  const m = el('div', 'msg ' + l.who); if (l.who === 'claude') { m.append(...chatText(l.text)); return m; }
  const long = l.text.length > 600 || l.text.split('\n').length > 10, t = el('div', long ? 'clip' : '', l.text); m.append(t); if (long) { const b = btn('Show all', () => { const c = t.classList.toggle('clip'); b.textContent = c ? 'Show all' : 'Show less'; }, 'more'); m.append(b); } return m;
}

// ---------- Claude's formatting ----------
/** Markdown as elements. Everything is added as plain text, never as HTML. */
function chatText(text) {
  const out = [], lines = text.replace(/\r/g, '').split('\n'); let i = 0;
  const cells = r => r.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(c => c.trim().replace(/\\\|/g, '|')), item = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/, starts = l => /^\s*(```|~~~)/.test(l) || /^#{1,6}\s/.test(l) || item.test(l) || /^\s*>/.test(l) || /^\s*([-*_])(\s*\1){2,}\s*$/.test(l);
  while (i < lines.length) {
    const l = lines[i]; if (!l.trim()) { i++; continue }
    const f = l.match(/^\s*(```+|~~~+)\s*([\w+#.-]*)/); if (f) { const body = []; i++; while (i < lines.length && !lines[i].trim().startsWith(f[1])) body.push(lines[i++]); i++; out.push(chatCode(body.join('\n'), f[2])); continue; }
    const h = l.match(/^(#{1,6})\s+(.*)$/); if (h) { const e = el(h[1].length < 3 ? 'h4' : 'h5'); e.append(...chatInline(h[2].replace(/\s#+$/, ''))); out.push(e); i++; continue; }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) { out.push(el('hr')); i++; continue; }
    if (l.includes('|') && /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/.test(lines[i + 1] || '') && lines[i + 1].includes('-')) {
      const wrap = el('div', 'table'), t = el('table'), row = (r, tag, n) => { const e = el('tr'); const c = cells(r); for (let k = 0; k < (n || c.length); k++) { const x = el(tag); x.append(...chatInline(c[k] || '')); e.append(x); } return e; }, n = cells(l).length; t.append(row(l, 'th')); i += 2; while (i < lines.length && lines[i].includes('|') && lines[i].trim()) t.append(row(lines[i++], 'td', n)); wrap.append(t); out.push(wrap); continue;
    }
    if (/^\s*>/.test(l)) { const q = []; while (i < lines.length && /^\s*>/.test(lines[i])) q.push(lines[i++].replace(/^\s*>\s?/, '')); const b = el('blockquote'); b.append(...chatText(q.join('\n'))); out.push(b); continue; }
    if (item.test(l)) { // lists, with lists and paragraphs inside them
      const [, pad, mark] = l.match(item), list = el(/\d/.test(mark) ? 'ol' : 'ul'); if (/\d/.test(mark)) list.start = parseInt(mark, 10);
      while (i < lines.length) {
        const m = lines[i].match(item); if (!m || m[1].length > pad.length + 1 || m[1].length < pad.length || /\d/.test(m[2]) !== /\d/.test(mark)) break;
        const inner = [m[3]], deep = pad.length + 2; i++;
        while (i < lines.length) { const n = lines[i], space = n.match(/^\s*/)[0].length; if (!n.trim()) { if ((lines[i + 1] || '').match(/^\s*/)[0].length >= deep && lines[i + 1]?.trim()) { inner.push(''); i++; continue; } break; } if (space >= deep) inner.push(n.slice(Math.min(space, pad.length + m[2].length + 1))); else if (!starts(n) && inner.at(-1)) inner.push(n); else break; i++; }
        const li = el('li'); if (inner.length === 1) li.append(...chatInline(inner[0])); else li.append(...chatText(inner.join('\n'))); list.append(li);
        let k = i; while (k < lines.length && !lines[k].trim()) k++; if (k > i && k < lines.length && item.test(lines[k]) && lines[k].match(item)[1].length === pad.length) i = k; // blank lines between items
      }
      out.push(list); continue;
    }
    const p = [l]; i++; while (i < lines.length && lines[i].trim() && !starts(lines[i])) p.push(lines[i++]); const e = el('p'); e.append(...chatInline(p.join('\n'))); out.push(e);
  }
  return out;
}
function chatInline(s) {
  const out = [], re = /(`+)([\s\S]+?)\1(?!`)|\*\*([\s\S]+?)\*\*|~~([\s\S]+?)~~|(?<![\w*])\*(?!\s)([^*\n]+?)\*(?!\w)|(?<!\w)_(?!\s)([^_\n]+?)_(?!\w)|\[([^\]\n]+)\]\(<?([^)\s>]+)>?(?:\s+"[^"]*")?\)|(https?:\/\/[^\s<>)\]]*[^\s<>)\].,;:!?'"])/g; let at = 0, m;
  while ((m = re.exec(s))) {
    if (m.index > at) out.push(s.slice(at, m.index)); at = re.lastIndex;
    if (m[1]) out.push(el('code', '', m[2].trim())); else if (m[3] || m[4] || m[5] || m[6]) { const e = el(m[3] ? 'b' : m[4] ? 's' : 'em'); e.append(...chatInline(m[3] || m[4] || m[5] || m[6])); out.push(e); } else { const url = m[8] || m[9]; if (/^https?:\/\//i.test(url)) { const b = el('button', 'url', m[7] || url); b.title = url; b.onclick = () => tellApp({ type: 'chat', how: 'link', id: chatId, url }); out.push(b); } else { const c = el('span', 'file', m[7]); c.title = url; out.push(c); } }
  }
  if (at < s.length) out.push(s.slice(at)); return out;
}
function chatCode(code, lang) {
  const w = el('div', 'code'), top = el('div', 'top'), b = btn('Copy', () => { tellApp({ type: 'chat', how: 'copy', id: chatId, text: code }); b.textContent = 'Copied'; setTimeout(() => { b.textContent = 'Copy'; }, 1500); }, 'more'); top.append(el('span', '', lang || 'code'), b); w.append(top, el('pre', '', code)); return w;
}

// ---------- Chats you had here ----------
function chatMenu() {
  tellApp({ type: 'chat', how: 'list' }); const box = el('div'); box.id = 'chatmenu'; popup($('chats'), 'Your chats', box); drawChats();
}
function drawChats() {
  const box = $('chatmenu'); if (!box || !popOpen()) return; const ago = t => { const m = (Date.now() - t) / 6e4; return !t ? '' : m < 1 ? 'now' : m < 60 ? (m | 0) + 'm' : m < 1440 ? (m / 60 | 0) + 'h' : (m / 1440 | 0) + 'd'; };
  box.replaceChildren(...chatList.map(t => { const b = el('button', 'item'), s = el('span', '', t.name); s.append(el('small', '', t.folder.split('/').pop())); b.append(s, el('b', '', ago(t.at))); b.onclick = () => { popClose(); chatOpen(t.id); }; return b; }), ...(chatList.length ? [] : [el('p', '', 'Sessions you write to from here are kept in this list. Click an agent, or pick a project, to start one.')]));
}
Object.assign(window.office, {
  chat: json => { const d = JSON.parse(json); if (d?.id === chatId) { chatData = d; if (!d.open) chatAsking = false; drawChat(); } },
  chatMoved: (from, to) => { if (chatId !== from) return; chatId = to; if (chatDraft.has(from)) { chatDraft.set(to, chatDraft.get(from)); chatDraft.delete(from); } },
  chatList: json => { chatList = JSON.parse(json) || []; drawChats(); },
});
$('chats').onclick = chatMenu;
