'use strict';
// Sounds made on the spot, with no sound files, and a voice for each agent. All of it follows the Sounds switch.
Object.assign(CHIMES, {
  call: [[784, 0, .5], [659, .22, .5], [523, .44, .9], [1047, .44, .5]],           // the intercom: everybody to the meeting room
  begin: [[196, 0, .09], [147, .01, .12], [196, .2, .09], [147, .21, .14]],          // two knocks on the table
  warm: [[523, 0, .18], [466, .2, .18], [392, .4, .4]], pause: [[660, 0, .09], [440, .1, .16]], resume: [[440, 0, .09], [660, .1, .16]], sent: [[880, 0, .06], [1175, .06, .1]],
});
// Filtered noise: [start, length, filter Hz, end Hz, loudness, filter width]
const NOISES = {
  door: [[0, .16, 500, 1500, .05, .8], [.17, .05, 260, 180, .12, 1.2]],
  chair: [[0, .11, 420, 240, .1, 2.2], [.09, .07, 700, 380, .05, 3]],
  steps: [...Array(9)].map((_, i) => [i * .13 + (i % 2) * .03, .04, 300 + i % 3 * 60, 170, .09, 1.6]),
  clap: [...Array(60)].map((_, i) => [(i * .037 + (i * 7919 % 97) / 900) % 2.3, .035, 1300 + i * 331 % 1400, 1100, .055 * (i % 5 ? 1 : .6), 1.1]),
};
let noiseBuf = null, soundHum = null, soundLast = {};
const soundCtx = () => { chimeCtx ||= new AudioContext(); if (chimeCtx.state === 'suspended') chimeCtx.resume(); return chimeCtx; };
function noiseIn(c) { if (noiseBuf?.sampleRate === c.sampleRate) return noiseBuf; const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return noiseBuf = b; }
function noisePlay(c, kind, out = c.destination) {
  for (const [at, len, hz, to, loud, q] of NOISES[kind]) {
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + at; s.buffer = noiseIn(c); f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(hz, t); f.frequency.linearRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(loud * 4, t + Math.min(.012, len / 4)); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(f).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + len + .02);
  }
}
/** A sound by name. The same one never plays twice within a moment, so a crowd does not roar. */
function sfx(kind, gap = .12) {
  if (!S.sound || hidden || now - (soundLast[kind] ?? -9) < gap) return; soundLast[kind] = now;
  if (CHIMES[kind]) return chime(kind);
  try { noisePlay(soundCtx(), kind); } catch { /* no sound on this Mac */ }
}
// A low murmur while the meeting room fills up
function murmur(on) {
  on = on && S.sound && !hidden; if (on === !!soundHum) return;
  try {
    const c = soundCtx(); if (!on) { soundHum.g.gain.linearRampToValueAtTime(0, c.currentTime + .6); soundHum.stop.forEach(n => n.stop(c.currentTime + .7)); soundHum = null; return; }
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), l = c.createOscillator(), d = c.createGain(); s.buffer = noiseIn(c); s.loop = true; f.type = 'bandpass'; f.frequency.value = 330; f.Q.value = 1.4; g.gain.setValueAtTime(0, c.currentTime); g.gain.linearRampToValueAtTime(.05, c.currentTime + 1); l.frequency.value = 2.7; d.gain.value = .018; l.connect(d).connect(g.gain); s.connect(f).connect(g).connect(c.destination); s.start(); l.start(); soundHum = { g, stop: [s, l] };
  } catch { soundHum = null; }
}

// ---------- Voices ----------
const VOICES = 24, voiceOf = new Map(); // agent id -> voice number, picked from the id and never shared while there are enough
function voiceFor(id) {
  if (voiceOf.has(id)) return voiceOf.get(id);
  for (const k of voiceOf.keys()) if (!bots.has(k)) voiceOf.delete(k);
  let v = hash(id + 'voice') % VOICES; const used = new Set(voiceOf.values()); for (let i = 0; i < VOICES && used.has(v); i++) v = (v + 7) % VOICES;
  voiceOf.set(id, v); return v;
}
/** Says it aloud with a voice from this Mac. A plain browser gets short talking sounds in the same pitch instead. */
function speak(b, text) {
  if (!S.sound || !S.voices || hidden || !b?.look || b === you || b.place !== you.place) return;
  const v = voiceFor(b.id), words = String(text).replace(/[“”"`]/g, '').replace(/(\w)\.(\w)/g, '$1 dot $2').slice(0, 220);
  if (saveHost()) return void saveHost().postMessage({ type: 'speak', text: words, voice: String(v) });
  try { const c = soundCtx(), n = Math.min(14, words.length / 4 | 0); for (let i = 0; i < n; i++) { const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + i * .075; o.type = v % 2 ? 'square' : 'triangle'; o.frequency.value = 130 + v * 17 + (words.charCodeAt(i * 3) % 7) * 9; g.gain.setValueAtTime(.03, t); g.gain.exponentialRampToValueAtTime(.0001, t + .06); o.connect(g).connect(c.destination); o.start(t); o.stop(t + .07); } } catch { /* silent */ }
}
const hushVoices = () => { if (saveHost()) saveHost().postMessage({ type: 'hush' }); };
function soundButton() { const b = $('sound'); if (b) { b.textContent = S.sound ? 'Sound on' : 'Sound off'; b.setAttribute('aria-pressed', String(!!S.sound)); } }
function toggleSound() { S.sound = !S.sound; save(); soundButton(); if (S.sound) chime('coin'); else { murmur(false); hushVoices(); } }
