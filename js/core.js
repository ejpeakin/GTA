// Great Thief Adventure — core: math helpers, input, audio
'use strict';
const G = window.G = {};

G.rng = seed => { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
G.rand = Math.random;
G.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
G.lerp = (a, b, t) => a + (b - a) * t;
G.angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
G.d2 = (ax, az, bx, bz) => { const dx = ax - bx, dz = az - bz; return dx * dx + dz * dz; };
G.pick = (arr, r = Math.random) => arr[Math.floor(r() * arr.length)];
G.fmt = n => '$' + Math.round(n).toLocaleString('en-US');

// ---------- input ----------
G.keys = {};
G.pressed = {};
const BLOCK = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];
addEventListener('keydown', e => {
  if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;   // typing a post (js/feed.js), not playing
  if (!G.keys[e.code]) G.pressed[e.code] = true;
  G.keys[e.code] = true;
  if (BLOCK.includes(e.code) || (e.code === 'Tab' && G.game && G.game.started && !G.game.paused)) e.preventDefault();   // Tab: the weapon wheel
});
addEventListener('keyup', e => { G.keys[e.code] = false; });
addEventListener('blur', () => { G.keys = {}; });
G.hit = (...codes) => { let r = false; for (const c of codes) if (G.pressed[c]) { G.pressed[c] = false; r = true; } return r; };
G.down = (...codes) => codes.some(c => G.keys[c]);

G.padText = t => t;   // js/pad.js swaps key names for controller buttons in prompts
// unified controls: forward/back, left/right as -1..1
G.touch = { x: 0, y: 0, active: false };
G.ctrl = () => {
  let f = (G.down('KeyW', 'ArrowUp') ? 1 : 0) - (G.down('KeyS', 'ArrowDown') ? 1 : 0);
  let s = (G.down('KeyA', 'ArrowLeft') ? 1 : 0) - (G.down('KeyD', 'ArrowRight') ? 1 : 0);
  if (G.touch.active) { f = -G.touch.y; s = -G.touch.x; }
  const P = G.pad;
  if (P && P.on) {   // a controller: the left stick steers and walks; in a car (or the plane) R2 is the gas and L2 the brake
    const veh = (G.player && G.player.car) || (G.flight && G.flight.on), trig = P.r2 - P.l2;
    const pf = veh && Math.abs(trig) > 0.05 ? trig : -P.ly, ps = -P.lx;
    if (pf || ps) { f = pf; s = ps; }
  }
  const sw = G.body && G.body.sway ? G.body.sway() : 0;   // had a few too many: your steps (and your steering) wander
  if (sw && (f || s)) s = G.clamp(s + Math.sin(G.time * 1.7) * Math.sin(G.time * 0.63 + 1) * 0.6 * sw, -1, 1);
  return { f, s, hb: G.down('Space') || G.touch.hb, sprint: G.down('ShiftLeft', 'ShiftRight') || (G.touch.active && Math.hypot(G.touch.x, G.touch.y) > 0.9) };
};

// touch stick + buttons
(() => {
  const stick = document.getElementById('stick'), knob = stick.querySelector('i');
  let id = null;
  const move = e => {
    for (const t of e.changedTouches) if (t.identifier === id) {
      const r = stick.getBoundingClientRect();
      let x = (t.clientX - r.left - r.width / 2) / (r.width / 2), y = (t.clientY - r.top - r.height / 2) / (r.height / 2);
      const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
      G.touch.x = x; G.touch.y = y; G.touch.active = true;
      knob.style.transform = `translate(${x * 40}px,${y * 40}px)`;
    }
  };
  stick.addEventListener('touchstart', e => { e.preventDefault(); id = e.changedTouches[0].identifier; move(e); G.audio.init(); }, { passive: false });
  stick.addEventListener('touchmove', e => { e.preventDefault(); move(e); }, { passive: false });
  const end = e => { for (const t of e.changedTouches) if (t.identifier === id) { id = null; G.touch.active = false; G.touch.x = G.touch.y = 0; knob.style.transform = ''; } };
  stick.addEventListener('touchend', end); stick.addEventListener('touchcancel', end);
  const btn = (el, code, hold) => {
    const b = document.getElementById(el);
    b.addEventListener('touchstart', e => { e.preventDefault(); G.pressed[code] = true; if (hold) G.touch.hb = true; G.keys[code] = true; }, { passive: false });
    b.addEventListener('touchend', e => { e.preventDefault(); if (hold) G.touch.hb = false; G.keys[code] = false; }, { passive: false });
  };
  btn('tE', 'KeyE'); btn('tSp', 'Space', true); btn('tH', 'KeyH'); btn('tQ', 'KeyQ'); btn('tX', 'KeyX');
})();

// ---------- audio ----------
G.audio = {
  ctx: null, on: false,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    try {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      const ctx = this.ctx = new C();
      this.master = ctx.createGain(); this.master.gain.value = 0.7; this.master.connect(ctx.destination);
      // noise buffer
      const nb = this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = nb.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      // engine
      this.eng = ctx.createOscillator(); this.eng.type = 'sawtooth'; this.eng.frequency.value = 40;
      this.eng2 = ctx.createOscillator(); this.eng2.type = 'square'; this.eng2.frequency.value = 20;
      this.engF = ctx.createBiquadFilter(); this.engF.type = 'lowpass'; this.engF.frequency.value = 400;
      this.engG = ctx.createGain(); this.engG.gain.value = 0;
      const e2g = ctx.createGain(); e2g.gain.value = 0.4;
      this.eng.connect(this.engF); this.eng2.connect(e2g); e2g.connect(this.engF); this.engF.connect(this.engG); this.engG.connect(this.master);
      this.eng.start(); this.eng2.start();
      // siren
      this.sir = ctx.createOscillator(); this.sir.type = 'triangle'; this.sir.frequency.value = 700;
      this.sirG = ctx.createGain(); this.sirG.gain.value = 0;
      this.sir.connect(this.sirG); this.sirG.connect(this.master); this.sir.start();
      // radio bus
      this.radioG = ctx.createGain(); this.radioG.gain.value = 0; this.radioG.connect(this.master);
      this.on = true;
    } catch (e) { this.ctx = null; }
  },
  engine(rpm, load, active) {
    if (!this.on) return;
    const t = this.ctx.currentTime;
    this.eng.frequency.setTargetAtTime(38 + rpm * 120, t, 0.05);
    this.eng2.frequency.setTargetAtTime(19 + rpm * 60, t, 0.05);
    this.engF.frequency.setTargetAtTime(250 + rpm * 900 + load * 400, t, 0.05);
    this.engG.gain.setTargetAtTime(active ? 0.07 + load * 0.05 : 0, t, 0.1);
  },
  siren(vol, time) {
    if (!this.on) return;
    const t = this.ctx.currentTime;
    this.sir.frequency.setTargetAtTime(650 + Math.sin(time * 4.2) * 260, t, 0.03);
    this.sirG.gain.setTargetAtTime(vol * 0.06, t, 0.1);
  },
  tone(freq, dur, type = 'sine', vol = 0.15, slide = 0, delay = 0) {
    if (!this.on) return;
    const c = this.ctx, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.05);
  },
  burst(dur, freq, vol = 0.3, q = 1) {
    if (!this.on) return;
    const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  },
  sfx(name, k = 1) {
    if (!this.on) return;
    if (name === 'crash') { this.burst(0.35, 600, Math.min(0.5, 0.12 * k), 0.7); this.tone(90, 0.25, 'square', Math.min(0.2, 0.05 * k), -40); }
    else if (name === 'cash') { this.tone(988, 0.08, 'square', 0.06); this.tone(1319, 0.18, 'square', 0.06, 0, 0.08); }
    else if (name === 'door') { this.burst(0.08, 1800, 0.15, 2); this.tone(160, 0.08, 'square', 0.05); }
    else if (name === 'horn') { this.tone(415, 0.35, 'square', 0.05); this.tone(523, 0.35, 'square', 0.05); }
    else if (name === 'boom') { this.burst(1.2, 120, 0.7, 0.4); this.tone(60, 0.9, 'sawtooth', 0.25, -40); }
    else if (name === 'thud') { this.burst(0.15, 300, 0.25, 1); }
    else if (name === 'job') { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.25, 'triangle', 0.12, 0, i * 0.1)); }
    else if (name === 'fail') { [392, 330, 262].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.12, 0, i * 0.15)); }
    else if (name === 'skid') { this.burst(0.25, 2500, 0.04 * k, 3); }
    else if (name === 'heat') { this.tone(880, 0.12, 'square', 0.05); this.tone(660, 0.12, 'square', 0.05, 0, 0.12); }
  },
};

// ---------- procedural radio ----------
G.radio = {
  stations: [
    { name: '88.3 Palm FM', sub: 'beach synth', bpm: 104, scale: [0, 3, 5, 7, 10], root: 45, prog: [0, 5, 3, 4], wave: 'sawtooth' },
    { name: '101.7 Low Tide', sub: 'chill beats', bpm: 82, scale: [0, 2, 4, 7, 9], root: 50, prog: [0, 3, 5, 4], wave: 'triangle' },
    { name: '96.1 Bit Street', sub: 'chiptune', bpm: 140, scale: [0, 2, 4, 5, 7, 9, 11], root: 48, prog: [0, 5, 3, 4], wave: 'square' },
    { name: 'Radio off', off: true },
  ],
  idx: 0, step: 0, next: 0, timer: null, mel: [],
  hz: m => 440 * Math.pow(2, (m - 69) / 12),
  set(i) {
    this.idx = i; this.step = 0; const st = this.stations[i];
    const r = G.rng(i * 977 + 13);
    this.mel = Array.from({ length: 32 }, () => (r() < 0.55 ? st.scale && st.scale[Math.floor(r() * st.scale.length)] + 12 * Math.floor(r() * 2) : null));
  },
  start() {
    const A = G.audio; if (!A.on || this.timer) return;
    this.set(this.idx); this.next = A.ctx.currentTime + 0.1;
    this.timer = setInterval(() => this.tick(), 40);
  },
  volume(v) { const A = G.audio; if (A.on) A.radioG.gain.setTargetAtTime(v, A.ctx.currentTime, 0.3); },
  note(t, f, d, type, v, cut = 2000) {
    const c = G.audio.ctx, o = c.createOscillator(), g = c.createGain(), fl = c.createBiquadFilter();
    o.type = type; o.frequency.value = f; fl.type = 'lowpass'; fl.frequency.value = cut;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(fl); fl.connect(g); g.connect(G.audio.radioG); o.start(t); o.stop(t + d + 0.05);
  },
  drum(t, kind) {
    const A = G.audio, c = A.ctx;
    if (kind === 'k') { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.15); g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25); o.connect(g); g.connect(A.radioG); o.start(t); o.stop(t + 0.3); return; }
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = A.noise; f.type = kind === 'h' ? 'highpass' : 'bandpass'; f.frequency.value = kind === 'h' ? 7000 : 1800;
    const d = kind === 'h' ? 0.05 : 0.18; g.gain.setValueAtTime(kind === 'h' ? 0.12 : 0.3, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
    s.connect(f); f.connect(g); g.connect(A.radioG); s.start(t, Math.random() * 0.5); s.stop(t + d + 0.02);
  },
  tick() {
    const A = G.audio, st = this.stations[this.idx];
    if (!A.on) return;
    while (this.next < A.ctx.currentTime + 0.15) {
      const t = this.next, s16 = 60 / st.bpm / 4;
      this.next += s16;
      if (st.off) { this.step++; continue; }
      const s = this.step % 16, bar = Math.floor(this.step / 16) % 4, chord = st.prog[bar];
      const deg = i => st.scale[(chord + i) % st.scale.length] + 12 * Math.floor((chord + i) / st.scale.length);
      if (s % 4 === 0) this.drum(t, 'k');
      if (s === 4 || s === 12) this.drum(t, 's');
      if (s % 2 === 0) this.drum(t, 'h');
      if (s % 2 === 0) this.note(t, this.hz(st.root - 12 + deg(0) + (s % 4 === 2 ? 12 : 0)), s16 * 1.8, st.wave, 0.12, 500);
      if (s === 0) for (const i of [0, 2, 4]) this.note(t, this.hz(st.root + 12 + deg(i)), s16 * 15, 'triangle', 0.035, 1600);
      const m = this.mel[(this.step + bar * 3) % 32];
      if (m != null && s % 2 === 0) this.note(t, this.hz(st.root + 24 + m), s16 * 1.6, this.idx === 2 ? 'square' : 'triangle', 0.05, 3000);
      this.step++;
      if (this.step % 128 === 0) this.set(this.idx);
    }
  },
};
