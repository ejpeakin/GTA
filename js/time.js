// Great Thief Adventure — day/night cycle: clock, sky, fog, sun and moon, city lights
'use strict';
(() => {
// one full day lasts 16 real minutes
const T = G.tod = { hour: 9.5, day: 1, rate: 24 / (16 * 60), night: 0 };
// hour, sky top, horizon, fog, hemi sky, hemi ground, hemi intensity, sun colour, sun intensity, night 0..1
const K = [
  [0, '#070d22', '#16213d', '#141c33', '#4a5a96', '#14141d', 0.34, '#9fb4ff', 0.2, 1],
  [5, '#0b1430', '#26304f', '#232b47', '#4a5a96', '#14141d', 0.34, '#9fb4ff', 0.2, 1],
  [6.3, '#4a6aa8', '#ff9e7a', '#e9a487', '#bcd0ff', '#5e5040', 0.48, '#ffa36b', 0.5, 0.35],
  [7.6, '#4fa3d9', '#ffd8b0', '#f3d7bd', '#cfe8ff', '#8a7a5e', 0.6, '#ffe7c6', 0.75, 0],
  [11, '#3f9be0', '#d2eaf7', '#cfe3ef', '#cfe8ff', '#8a7a5e', 0.64, '#fff4e2', 0.82, 0],
  [16.5, '#4fa3d9', '#ffd29a', '#ffcf9e', '#cfe8ff', '#8a7a5e', 0.62, '#ffe2b8', 0.78, 0],
  [18.6, '#3a5f9e', '#ff9a6a', '#f6a98a', '#ffd2b8', '#7a5e54', 0.5, '#ff9a5c', 0.6, 0.2],
  [19.8, '#1c2550', '#c95f6d', '#6a4a66', '#8a8ac8', '#2e2430', 0.4, '#ff7a5c', 0.32, 0.75],
  [21, '#070d22', '#16213d', '#141c33', '#4a5a96', '#14141d', 0.34, '#9fb4ff', 0.2, 1],
  [24, '#070d22', '#16213d', '#141c33', '#4a5a96', '#14141d', 0.34, '#9fb4ff', 0.2, 1],
];
const cache = {}, col = h => cache[h] || (cache[h] = new THREE.Color(h));
const tmp = Array.from({ length: 5 }, () => new THREE.Color());
let sky, skyCv, sun, hemi, stars, moon, last = -1;

T.init = (scene, hemiL, sunL) => {
  hemi = hemiL; sun = sunL;
  skyCv = document.createElement('canvas'); skyCv.width = 2; skyCv.height = 256;
  sky = new THREE.CanvasTexture(skyCv); scene.background = sky;
  // stars and moon live far away and follow the camera
  const pos = [], r = G.rng(99);
  for (let i = 0; i < 900; i++) { const a = r() * Math.PI * 2, e = 0.08 + r() * 1.4, R = 1300; pos.push(Math.cos(a) * Math.cos(e) * R, Math.sin(e) * R, Math.sin(a) * Math.cos(e) * R); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  stars = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
  const mc = document.createElement('canvas'); mc.width = mc.height = 64; const mg = mc.getContext('2d');
  const gr = mg.createRadialGradient(32, 32, 10, 32, 32, 32); gr.addColorStop(0, '#fffbe8'); gr.addColorStop(0.55, '#fff4d0'); gr.addColorStop(0.6, 'rgba(255,244,208,0.25)'); gr.addColorStop(1, 'rgba(255,244,208,0)');
  mg.fillStyle = gr; mg.fillRect(0, 0, 64, 64);
  moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(mc), fog: false, transparent: true, opacity: 0, depthWrite: false }));
  moon.scale.setScalar(90);
  stars.add(moon); moon.position.set(-500, 800, -700);
  scene.add(stars);
  T.apply(true);
};
T.update = dt => {
  T.hour += dt * T.rate;
  if (T.hour >= 24) { T.hour -= 24; T.day++; G.game.newDay && G.game.newDay(); }
};
T.set = h => { if (h < T.hour) { T.day++; G.game.newDay && G.game.newDay(); } T.hour = h; T.apply(true); };
T.clock = () => { const h = Math.floor(T.hour), m = Math.floor((T.hour - h) * 60 / 5) * 5; return `${(h % 12) || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
T.isNight = () => T.hour >= 20 || T.hour < 6;

T.apply = (force) => {
  const h = T.hour;
  let k = 0; while (k < K.length - 2 && K[k + 1][0] <= h) k++;
  const A = K[k], B = K[k + 1], t = (h - A[0]) / (B[0] - A[0]);
  const mix = i => tmp[i % 5].copy(col(A[i])).lerp(col(B[i]), t);
  const num = i => A[i] + (B[i] - A[i]) * t;
  const n = T.night = num(9);
  if (force || Math.abs(h - last) > 0.02) {
    last = h;
    const g = skyCv.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#' + mix(1).getHexString()); gr.addColorStop(0.62, '#' + mix(2).getHexString()); gr.addColorStop(1, '#' + mix(2).getHexString());
    g.fillStyle = gr; g.fillRect(0, 0, 2, 256); sky.needsUpdate = true;
  }
  G.scene.fog.color.copy(mix(3)); G.scene.fog.near = 150 - n * 40; G.scene.fog.far = 520 - n * 120;
  hemi.color.copy(mix(4)); hemi.groundColor.copy(mix(5)); hemi.intensity = num(6);
  sun.color.copy(mix(7)); sun.intensity = num(8);
  // sun arcs east to west by day; at night a cool moonlight from high up
  const day = h >= 6 && h <= 19.5, a = (h - 6) / 13.5 * Math.PI;
  T.sunDir = day ? [Math.cos(a) * 0.8, 0.25 + Math.sin(a) * 0.95, 0.45] : [-0.4, 1, -0.55];
  stars.material.opacity = n * 0.9; moon.material.opacity = n;
  for (const m of G.world.nightMats) m.emissiveIntensity = n * 0.95;
  for (const m of G.world.signMats || []) m.emissiveIntensity = 0.05 + n * 0.85;
  G.world.lampHeads.material.emissiveIntensity = n * 1.6;
  G.world.lampGlow.visible = n > 0.02; G.world.lampGlow.material.opacity = n * 0.75;
  G.veh.night(n);
};
T.follow = (cam) => { stars.position.copy(cam.position); };
})();
