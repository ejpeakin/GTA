// Great Thief Adventure — weather: clear skies, clouds, rain and thunderstorms that roll through every few minutes.
// Clouds dim the sun and grey the sky and fog; rain falls around the camera (not indoors) with its own hiss; the
// roads get wet and slippery (less grip, a darker sheen) and take a while to dry. Storms bring lightning and
// thunder, a storm warning, and clear the beach.
'use strict';
(() => {
const WX = G.weather = { kind: 'clear', cloud: 0, rain: 0, wet: 0, grip: 1, flash: 0 };
const KIND = { clear: { cloud: 0, rain: 0, t: [200, 380] }, cloudy: { cloud: 0.55, rain: 0, t: [120, 220] }, rain: { cloud: 0.82, rain: 0.72, t: [120, 220] }, storm: { cloud: 1, rain: 1, t: [90, 160] } };
const NEXT = { clear: [['cloudy', 1]], cloudy: [['clear', 0.35], ['rain', 0.45], ['storm', 0.2]], rain: [['cloudy', 0.5], ['storm', 0.3], ['clear', 0.2]], storm: [['rain', 0.6], ['cloudy', 0.4]] };
const ICON = { clear: '☀', cloudy: '☁', rain: '🌧', storm: '⛈' };
let until = 150;   // the first change comes a couple of minutes in
const g = () => G.game, A = G.act, $ = id => document.getElementById(id);
const rooms = () => [G.palace, G.boutique, G.showroom, G.bar, G.bank].filter(Boolean);
WX.icon = () => WX.kind === 'clear' && G.tod.isNight() ? '☾' : ICON[WX.kind];
WX.set = (kind, quiet) => {
  const was = WX.kind; WX.kind = kind; const K = KIND[kind]; until = G.time + K.t[0] + Math.random() * (K.t[1] - K.t[0]);
  if (quiet || !g().started) return;
  if (kind === 'storm') { g().toast('⚠ Storm warning: the beach is closed. Stay off the water'); G.feed && G.feed.post('storm'); stormT = 6; }
  else if (kind === 'rain' && was !== 'storm') g().toast('It\'s starting to rain. Roads get slippery');
  else if (was === 'storm') g().toast('The storm is passing');
};
const pick = (list) => { let r = Math.random(); for (const [k, w] of list) { if ((r -= w) <= 0) return k; } return list[0][0]; };
// ---------- sky, light and fog: on top of the time of day ----------
let hemi = null, sun = null;
G.scene.traverse(o => { if (o.isHemisphereLight && !hemi) hemi = o; if (o.isDirectionalLight && !sun) sun = o; });
const gray = new THREE.Color(0x8a929c), dark = new THREE.Color(0x2b3036), tmp = new THREE.Color();
const orig = G.tod.apply; let overlaid = false;
G.tod.apply = (force) => {
  const c = WX.cloud, need = c > 0.004 || overlaid; overlaid = c > 0.004;
  orig(force || need);
  if (!need && WX.flash <= 0) return;
  const n = G.tod.night || 0; tmp.copy(gray).lerp(dark, Math.max(n, (c - 0.6) * 0.6));   // storms are darker
  if (sun) sun.intensity *= 1 - 0.78 * c;
  if (hemi) { hemi.intensity = hemi.intensity * (1 - 0.3 * c) + WX.flash * 1.4; hemi.color.lerp(tmp, 0.5 * c); }
  const f = G.scene.fog; f.color.lerp(tmp, 0.75 * c); f.near *= 1 - 0.65 * c; f.far *= 1 - 0.5 * c;
  const bg = G.scene.background; if (bg && bg.image && c > 0.004) { const x = bg.image.getContext('2d'); x.globalAlpha = Math.min(0.92, 0.95 * c); x.fillStyle = '#' + tmp.getHexString(); x.fillRect(0, 0, bg.image.width, bg.image.height); x.globalAlpha = 1; bg.needsUpdate = true; }
};
// ---------- rain: streaks in a box that follows the camera ----------
const N = 2200, BOX = 34, HGT = 24, pos = new Float32Array(N * 6), drops = [];
for (let i = 0; i < N; i++) drops.push({ x: (Math.random() - 0.5) * 2 * BOX, y: Math.random() * HGT, z: (Math.random() - 0.5) * 2 * BOX, v: 17 + Math.random() * 6 });
const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
const rain = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xd4dde8, transparent: true, opacity: 0.5, depthWrite: false }));
rain.frustumCulled = false; rain.visible = false; G.scene.add(rain);
// the ground darkens as it gets wet
const groundMat = G.world.groundMat, roadMat = G.world.roadMat;
// ---------- the sound: a hiss of rain, and thunder after the flash ----------
let hiss = null;
const sound = (inside) => {
  const Au = G.audio; if (!Au.ctx || !Au.on) return;
  if (!hiss) {
    const s = Au.ctx.createBufferSource(), f = Au.ctx.createBiquadFilter(), gn = Au.ctx.createGain();
    s.buffer = Au.noise; s.loop = true; f.type = 'highpass'; f.frequency.value = 2200; gn.gain.value = 0;
    s.connect(f); f.connect(gn); gn.connect(Au.master); s.start(); hiss = gn;
  }
  hiss.gain.setTargetAtTime(WX.rain * (inside ? 0.025 : 0.09), Au.ctx.currentTime, 0.4);
};
const thunder = (far) => { const Au = G.audio; if (!Au.on) return; Au.burst(far ? 3 : 2.2, far ? 70 : 110, far ? 0.35 : 0.6, 0.6); Au.tone(far ? 38 : 50, 1.6, 'sawtooth', far ? 0.04 : 0.07, -15); };
// ---------- every frame ----------
let prevT = 0, boltT = 8, stormT = 0;
const tick = () => {
  requestAnimationFrame(tick);
  const dt = G.clamp(G.time - prevT, 0, 0.2); prevT = G.time; const G2 = g();
  if (G2.paused || !G2.started && G.time > 0.5 && WX.kind === 'clear') return;
  if (G2.started && G.time > until) WX.set(pick(NEXT[WX.kind]));
  const K = KIND[WX.kind];
  WX.cloud += G.clamp(K.cloud - WX.cloud, -dt * 0.05, dt * 0.05);
  WX.rain += G.clamp(K.rain - WX.rain, -dt * 0.06, dt * 0.06);
  WX.wet = G.clamp(WX.wet + (WX.rain > 0.15 ? dt * 0.05 * WX.rain : -dt * 0.008), 0, 1);
  WX.grip = 1 - 0.38 * WX.wet;
  if (groundMat) groundMat.color.setScalar(1 - 0.12 * WX.wet);
  if (roadMat) { roadMat.color.setScalar(1 - 0.3 * WX.wet); roadMat.specular.setScalar(0.32 * WX.wet); }
  // lightning in a storm: a flash, then thunder a moment later (sooner when it's close)
  if (WX.kind === 'storm' && WX.rain > 0.7) {
    boltT -= dt;
    if (boltT <= 0) { boltT = 5 + Math.random() * 12; WX.flash = 1; const far = Math.random() < 0.6; setTimeout(() => thunder(far), (far ? 1400 : 300) + Math.random() * 600); }
  }
  if (WX.flash > 0) { WX.flash = Math.max(0, WX.flash - dt * 5); $('bolt').style.opacity = (WX.flash * 0.45).toFixed(3); G.tod.apply(true); }
  // rain around the camera, never indoors
  const p = G.player, cam = G.camera, inside = !p.car && rooms().some(r => r.inside(p.x, p.z));
  sound(inside);
  const n = Math.round(N * WX.rain);
  rain.visible = n > 0 && !inside;
  if (rain.visible) {
    const len = 0.9 + WX.rain * 0.5, wind = 0.12 + WX.rain * 0.18;
    rain.position.set(cam.position.x, Math.max(0, cam.position.y - HGT * 0.55), cam.position.z);
    for (let i = 0; i < n; i++) {
      const d = drops[i]; d.y -= d.v * dt; d.x += d.v * wind * dt;
      if (d.y < 0) { d.y += HGT; d.x = (Math.random() - 0.5) * 2 * BOX; d.z = (Math.random() - 0.5) * 2 * BOX; }
      if (d.x > BOX) d.x -= 2 * BOX;
      const k = i * 6; pos[k] = d.x; pos[k + 1] = d.y; pos[k + 2] = d.z; pos[k + 3] = d.x - wind * len; pos[k + 4] = d.y + len; pos[k + 5] = d.z;
    }
    geo.setDrawRange(0, n * 2); geo.attributes.position.needsUpdate = true;
    rain.material.opacity = 0.5 + 0.3 * WX.rain;
  }
  // the storm clears the beach: people head inland
  if (WX.kind === 'storm' && G.world.beach) {
    stormT -= dt;
    if (stormT <= 0) { stormT = 3; const z0 = G.world.beach.z0 - 2; for (const q of A.peds) if (!q.cop && q.z > z0 && q.down <= 0) { q.flee = Math.max(q.flee, 4); q.fx = q.x; q.fz = q.z + 40; } }
  }
};
requestAnimationFrame(tick);
})();
