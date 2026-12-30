'use strict';
// "My office": your look, the shop, badges and settings.
const BOOK_TABS = { you: 'You', shop: 'Shop', badges: 'Badges', settings: 'Settings' };
const CAT_COLOURS = { ginger: ['Ginger', '#d9893b'], black: ['Black', '#34343c'], white: ['White', '#f0ece2'], grey: ['Grey', '#8f9299'], brown: ['Brown', '#7d5a3c'] };
const HAIR_NAMES = ['Dark brown', 'Black', 'Brown', 'Copper', 'Blond', 'Grey'], SKIN_NAMES = ['Light', 'Fair', 'Tan', 'Brown', 'Dark'], LEG_NAMES = ['Navy', 'Khaki', 'Charcoal'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
let bookTab = 'you', bookFrom = null, bookSaid = '';
const bookBox = document.getElementById('book'), bookOpen = () => bookBox.open;
const bookEl = (t, props = {}, ...kids) => { const e = Object.assign(document.createElement(t), props); e.append(...kids.filter(k => k != null)); return e; };

// Your character on the floor follows what is chosen here
function applyLook() { if (typeof you === 'undefined') return; you.look = { ...S.look, team: TEAMS[S.look.shirt] ? S.look.shirt : 'you' }; you.hat = S.hat; }
addEventListener('load', () => { applyLook(); drawPurse(); });
function drawPurse() { const b = document.getElementById('purse'); if (!b) return; b.lastChild.textContent = S.coins; b.setAttribute('aria-label', `${S.coins} coins. Open the shop`); if (bookOpen() && bookTab === 'shop' && !bookBox.contains(document.activeElement)) drawBook(); }
let issuesKey = '';
function drawIssues() {
  const list = (typeof data !== 'undefined' && data.issues) || []; if (typeof data !== 'undefined') checkBadges(data, typeof hot !== 'undefined' && hot);
  const key = list.join('|'); if (key === issuesKey) return; issuesKey = key; document.getElementById('issues').replaceChildren(...list.map(t => bookEl('p', { textContent: t })));
}

function openBook(tab) {
  if (BOOK_TABS[tab]) bookTab = tab; bookSaid = '';
  if (!bookOpen()) { bookFrom = document.activeElement; bookBox.showModal(); }
  drawBook(); document.getElementById('tab-' + bookTab).focus();
}
function closeBook() { if (bookOpen()) bookBox.close(); }
bookBox.addEventListener('close', () => { saveNow(); if (bookFrom?.isConnected && bookFrom !== document.body) bookFrom.focus(); bookFrom = null; });
bookBox.addEventListener('pointerdown', e => { if (e.target === bookBox) closeBook(); }); // outside the panel

function drawBook() {
  const at = document.activeElement?.dataset?.key, body = document.getElementById('bookbody'), top = body.scrollTop, same = body.dataset.tab === bookTab;
  document.getElementById('booktabs').replaceChildren(...Object.entries(BOOK_TABS).map(([id, name]) => {
    const b = bookEl('button', { id: 'tab-' + id, type: 'button', textContent: name, tabIndex: id === bookTab ? 0 : -1, onclick: () => { bookTab = id; bookSaid = ''; drawBook(); } });
    b.dataset.key = 'tab-' + id; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', id === bookTab); b.setAttribute('aria-controls', 'bookbody');
    b.onkeydown = e => { const k = Object.keys(BOOK_TABS), d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); openBook(k[(k.indexOf(id) + d + k.length) % k.length]); } }; return b;
  }));
  document.getElementById('bookcoins').textContent = `${S.coins} ${S.coins === 1 ? 'coin' : 'coins'}`;
  body.dataset.tab = bookTab; body.setAttribute('aria-labelledby', 'tab-' + bookTab);
  body.replaceChildren(...{ you: bookYou, shop: bookShop, badges: bookBadges, settings: bookSettings }[bookTab]());
  body.scrollTop = same ? top : 0;
  if (at) bookBox.querySelector(`[data-key="${CSS.escape(at)}"]`)?.focus({ preventScroll: true });
}
const bookSet = f => { f(); applyLook(); save(); drawBook(); };

// ---------- Parts ----------
const bookGroup = (title, ...kids) => bookEl('fieldset', {}, bookEl('legend', { textContent: title }), ...kids);
// One choice from a row. options: [value, label, colour or picture, note, locked]
function bookPick(name, options, value, set) {
  return bookEl('div', { className: 'opts' }, ...options.map(([v, label, art, note, off]) => {
    const i = bookEl('input', { type: 'radio', name, checked: v === value, disabled: !!off, onchange: () => bookSet(() => set(v)) }); i.dataset.key = name + v;
    const l = bookEl('label', { className: 'opt' + (typeof art === 'string' ? ' dot' : art ? ' pic' : ''), title: label }, i);
    if (typeof art === 'string') { const s = bookEl('i'); s.style.background = art; l.append(s, bookEl('span', { className: 'hide', textContent: label })); } else { if (art) l.append(art); l.append(bookEl('span', { textContent: label }), ...(note ? [bookEl('small', { textContent: note })] : [])); }
    return l;
  }));
}
function bookSwitch(key, label, hint, on, set) {
  const i = bookEl('input', { type: 'checkbox', checked: on, onchange: () => bookSet(() => set(i.checked)) }); i.dataset.key = key;
  return bookEl('label', { className: 'switch' }, i, bookEl('b'), bookEl('span', {}, label, ...(hint ? [bookEl('small', { textContent: hint })] : [])));
}
function bookText(key, label, value, set) {
  const i = bookEl('input', { type: 'text', value, maxLength: 24, autocomplete: 'off', spellcheck: false, onchange: () => { const v = i.value.trim(); if (v) { set(v); save(); } else i.value = value; } }); i.dataset.key = key;
  return bookEl('label', { className: 'field' }, label, i);
}
// Copies a sprite so it can be shown larger
function bookArt(src, k = 2) {
  const s = typeof src === 'function' ? src() : src; if (!s) return null;
  const c = bookEl('canvas', { className: 'art', width: s.width, height: s.height }); c.getContext('2d').drawImage(s, 0, 0); c.style.width = s.width * k + 'px'; c.style.height = s.height * k + 'px'; c.setAttribute('aria-hidden', 'true'); return c;
}
const bookHat = id => { try { return hatSprite(id, 'down'); } catch { return null; } };
function bookPortrait(dir) {
  const c = bookEl('canvas', { className: 'art', width: 24, height: 46 }), g = c.getContext('2d'); c.setAttribute('aria-hidden', 'true'); c.style.width = '96px'; c.style.height = '184px';
  g.drawImage(figure({ ...S.look, team: TEAMS[S.look.shirt] ? S.look.shirt : 'you' }, dir), 0, 10); const h = S.hat && (() => { try { return hatSprite(S.hat, dir); } catch { return null; } })(); if (h) g.drawImage(h, 12 - h.width / 2, 18 - h.height); return c;
}

function bookYou() {
  const L = S.look, shirts = Object.keys(TEAMS).filter(t => t.startsWith('you')), hats = typeof HATS === 'undefined' ? [] : HATS.filter(h => h.ducks), n = S.ducks.length;
  const art = typeof DESKART === 'undefined' ? {} : DESKART, mine = SHOP.filter(i => i.kind === 'desk' && S.owned.includes(i.id));
  const month = +S.birthday.slice(0, 2) || 0, day = +S.birthday.slice(3) || 0, days = month ? new Date(2024, month, 0).getDate() : 31;
  const choose = (key, label, opts, v, set) => { const s = bookEl('select', { onchange: () => bookSet(() => set(+s.value)) }, ...opts.map(([a, b]) => bookEl('option', { value: a, textContent: b, selected: a === v }))); s.dataset.key = key; return bookEl('label', { className: 'field' }, label, s); };
  const born = (m, d) => { S.birthday = m && d ? `${String(m).padStart(2, '0')}-${String(Math.min(d, new Date(2024, m, 0).getDate())).padStart(2, '0')}` : ''; };
  return [
    bookEl('div', { className: 'me' }, bookEl('div', { className: 'stand' }, bookPortrait('down'), bookPortrait('right')), bookEl('div', { className: 'mine' },
      bookGroup('T-shirt', bookPick('shirt', shirts.map(t => [t, t === 'you' ? 'Cream' : t.slice(4)[0].toUpperCase() + t.slice(5), TEAMS[t][1]]), L.shirt, v => { L.shirt = v; })),
      bookGroup('Skin', bookPick('skin', SKINS.map((c, i) => [i, SKIN_NAMES[i], c[0]]), L.skin, v => { L.skin = v; })),
      bookGroup('Hair colour', bookPick('hair', HAIRS.map((c, i) => [i, HAIR_NAMES[i], c[0]]), L.hair, v => { L.hair = v; })),
      bookGroup('Hair style', bookPick('cut', CUTS.map((c, i) => [i, c[0].toUpperCase() + c.slice(1)]), L.cut, v => { L.cut = v; })),
      bookGroup('Trousers', bookPick('legs', TROUSERS.map((c, i) => [i, LEG_NAMES[i], c[0]]), L.legs, v => { L.legs = v; })),
      bookSwitch('glasses', 'Glasses', '', L.glasses, v => { L.glasses = v; }), bookSwitch('beard', 'Beard', '', L.beard, v => { L.beard = v; }))),
    bookGroup('Hat', bookEl('p', { textContent: `Hidden rubber ducks unlock hats. You have found ${n} of 12.` }), bookPick('hat', [['', 'None'], ...hats.map(h => [h.id, h.name, bookArt(bookHat(h.id)), n < h.ducks ? `${h.ducks} ${h.ducks === 1 ? 'duck' : 'ducks'}` : '', n < h.ducks])], S.hat, v => { S.hat = v; })),
    bookGroup('On your desk', bookEl('p', { textContent: mine.length ? 'Choose up to three.' : 'Nothing to put out yet. The shop has small things for your desk.' }), bookEl('div', { className: 'opts' }, ...mine.map(i => {
      const on = S.desk.includes(i.id), c = bookEl('input', { type: 'checkbox', checked: on, disabled: !on && S.desk.length >= 3, onchange: () => bookSet(() => { S.desk = on ? S.desk.filter(d => d !== i.id) : [...S.desk, i.id]; }) }); c.dataset.key = 'desk' + i.id;
      return bookEl('label', { className: 'opt pic' }, c, bookArt(art[i.id]), bookEl('span', { textContent: i.name }));
    }))),
    bookGroup('Pets', bookEl('div', { className: 'two' }, bookText('cat', 'Cat’s name', S.cat.name, v => { S.cat.name = v; }), bookText('dog', 'Dog’s name', S.dog.name, v => { S.dog.name = v; })),
      bookPick('catcolour', Object.entries(CAT_COLOURS).map(([id, [t, c]]) => [id, `${t} cat`, c]), S.cat.colour, v => { S.cat.colour = v; }), bookEl('p', { textContent: S.cat.adopted ? `${S.cat.name} is following you. Press E beside the cat to change that.` : 'Press E beside the cat to adopt it. It will follow you around.' })),
    bookGroup('Your birthday', bookEl('p', { textContent: 'The office gets a cake on the day.' }), bookEl('div', { className: 'two' },
      choose('bmonth', 'Month', [[0, 'Not set'], ...MONTHS.map((m, i) => [i + 1, m])], month, v => born(v, day || 1)), choose('bday', 'Day', month ? Array.from({ length: days }, (_, i) => [i + 1, String(i + 1)]) : [[0, '–']], day, v => born(month, v)))),
  ];
}
function bookShop() {
  const row = i => {
    const has = S.owned.includes(i.id), short = i.price - S.coins, b = bookEl('button', { type: 'button', className: 'buy', textContent: has ? 'Yours' : `${i.price} coins`, disabled: has });
    b.dataset.key = 'buy' + i.id; b.setAttribute('aria-label', has ? `${i.name}, yours` : `Buy ${i.name} for ${i.price} coins`); if (!has && short > 0) b.setAttribute('aria-disabled', 'true');
    b.onclick = () => { const no = buy(i.id); bookSaid = no || (i.kind === 'desk' ? (S.desk.includes(i.id) ? `${i.name} is on your desk` : `${i.name} is yours. Your desk is full, so swap it in from the You tab`) : i.id === 'roof' ? 'The rooftop is open. Its door is on the left of the lounge' : `${i.name} will be in the office in a moment`); drawBook(); };
    const art = i.kind === 'desk' && typeof DESKART !== 'undefined' ? bookArt(DESKART[i.id]) : null;
    return bookEl('li', {}, ...(art ? [art] : []), bookEl('div', {}, bookEl('strong', { textContent: i.name }), i.text || (!has && short > 0) ? bookEl('p', { textContent: [i.text, !has && short > 0 ? `${short} more to go` : ''].filter(Boolean).join('. ') }) : null), b);
  };
  const said = bookEl('p', { className: 'said', textContent: bookSaid }); said.setAttribute('role', 'status');
  return [bookEl('p', { textContent: 'Agents earn coins by finishing work: 3 for a main session, 1 for a helper. Ducks, games and coffee runs earn some too.' }), said,
    bookEl('h4', { textContent: 'For the office' }), bookEl('ul', { className: 'shop' }, ...SHOP.filter(i => i.kind === 'office').map(row)), bookEl('h4', { textContent: 'For your desk' }), bookEl('ul', { className: 'shop' }, ...SHOP.filter(i => i.kind === 'desk').map(row))];
}
function bookBadges() {
  return [bookEl('p', { textContent: `${BADGES.filter(b => S.badges[b.id]).length} of ${BADGES.length} earned. ${S.done} ${S.done === 1 ? 'piece' : 'pieces'} of work finished in all.` }), bookEl('ul', { className: 'badges' }, ...BADGES.map(b => {
    const got = S.badges[b.id], [n, of] = b.count?.() || [], li = bookEl('li', { className: got ? 'got' : '' }, bookEl('i', { textContent: got ? '★' : '☆' }), bookEl('div', {}, bookEl('strong', { textContent: b.name }), bookEl('p', { textContent: b.text }), bookEl('small', { textContent: got ? `Earned ${new Date(got).toLocaleDateString([], { day: 'numeric', month: 'long', year: 'numeric' })}` : of ? `${Math.min(n, of)} of ${of}${b.id === 'cool' ? ' hours today' : ''}` : 'Not yet' })));
    li.firstChild.setAttribute('aria-hidden', 'true'); return li;
  }))];
}
function bookSettings() {
  return [
    bookGroup('Light', bookPick('light', [['auto', 'Follow the clock'], ['morning', 'Morning'], ['day', 'Day'], ['sunset', 'Sunset'], ['night', 'Night']], S.light, v => { S.light = v; })),
    bookGroup('Decorations', bookPick('day', [['auto', 'On the real day'], ['none', 'Never'], ['newyear', 'New Year'], ['eid', 'Eid'], ['halloween', 'Halloween'], ['birthday', 'Birthday']], S.day, v => { S.day = v; })),
    bookGroup('Weather and sound', bookSwitch('rain', 'Rain outside', 'The app does not go online, so this is not your real weather', S.rain, v => { S.rain = v; }), bookSwitch('sound', 'Sounds', 'The bell, doors, meetings, coins and pets', S.sound, v => { if (v !== S.sound) toggleSound(); }), bookSwitch('voices', 'Spoken voices', 'Each agent has its own voice from this Mac. Needs Sounds', S.voices, v => { S.voices = v; if (!v) hushVoices(); })),
    bookEl('p', { textContent: 'Notifications and opening at login are in the Agent Office menu at the top of your screen.' }),
  ];
}

// A nickname for an agent, used on its card. The same box is reused, so typing is not lost when the card redraws.
const nameFields = new Map();
function nameField(a) {
  let f = nameFields.get(a.id); if (f) return f;
  const i = bookEl('input', { type: 'text', maxLength: 24, value: S.names[a.id] || '', placeholder: 'Give a nickname', autocomplete: 'off', spellcheck: false }), done = () => { const v = i.value.trim(); if (v === (S.names[a.id] || '')) return; if (v) S.names[a.id] = v; else delete S.names[a.id]; save(); if (v) toast(`Now called ${v}`); };
  i.onchange = done; i.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter' || e.key === 'Escape') { if (e.key === 'Escape') i.value = S.names[a.id] || ''; i.blur(); } };
  f = bookEl('label', { className: 'field' }, 'Nickname', i); if (nameFields.size > 40) nameFields.clear(); nameFields.set(a.id, f); return f;
}
document.getElementById('bookx').onclick = closeBook;
document.getElementById('mine').onclick = () => openBook('you');
document.getElementById('purse').onclick = () => openBook('shop');
