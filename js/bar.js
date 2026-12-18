// Great Thief Adventure — the Velvet Lounge: a walk-in bar (the back bar, counter and stools from 'Bar' by Vladyslav Holhanov,
// CC BY 4.0, in barmodel.js) with drinks and food, two pool tables and a jukebox.
// Hanging out earns XP (2 every 5 seconds inside), but the longer you stay the more it wears you down: your health
// slowly drops, faster the longer you're there (never below 15). Step out for a while and you're back to a fresh start.
'use strict';
(() => {
const BR = G.bar = { tables: [] };
const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t; };
// lit but never dark: the colour also glows a little, so the bar reads at any hour without lamps of its own
const mat = (col, glow = 0.2, map) => {
  const m = new THREE.MeshLambertMaterial({ color: col, map: map || null });
  m.emissive = new THREE.Color(col).multiplyScalar(glow); if (map) { m.emissiveMap = map; m.emissive.setScalar(glow); }
  return m;
};
const mats = {}, M = (col, glow = 0.2) => mats[col + glow] || (mats[col + glow] = mat(col, glow));
const basic = (col) => mats['b' + col] || (mats['b' + col] = new THREE.MeshBasicMaterial({ color: col }));
let room, hemi;
const box = (x0, y0, z0, x1, y1, z1, m, parent = room) => { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); const o = new THREE.Mesh(g, m); parent.add(o); return o; };
const plane = (w, h, m, x, y, z, ry = 0, rx = 0) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(x, y, z); o.rotation.set(rx, ry, 0, 'YXZ'); room.add(o); return o; };
const cyl = (r0, r1, h, m, x, y, z, seg = 12) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m); o.position.set(x, y, z); room.add(o); return o; };
const solid = (x0, z0, x1, z1, h = 2.5) => G.world.addSolid(Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1), h);

// ---------- textures ----------
const planks = () => tex(256, 256, (g, w, h) => {
  const r = G.rng(11);
  for (let j = 0; j < 8; j++) for (let i = -1; i < 2; i++) {
    const v = 70 + Math.floor(r() * 25); g.fillStyle = `rgb(${v + 38},${v + 12},${v - 18})`;
    g.fillRect(i * 128 + (j % 2) * 64, j * 32, 128, 32);
    g.fillStyle = '#1a0d0566'; g.fillRect(i * 128 + (j % 2) * 64, j * 32, 2, 32);
  }
  g.fillStyle = '#ffffff10'; for (let i = 0; i < 60; i++) g.fillRect(r() * w, r() * h, 20 + r() * 40, 1);
  g.strokeStyle = '#1a0d0588'; g.lineWidth = 2; for (let j = 0; j <= 8; j++) { g.beginPath(); g.moveTo(0, j * 32); g.lineTo(w, j * 32); g.stroke(); }
});
// dark wood panelling to waist height, deep red velvet above with a brass rail
const wallTex = () => tex(64, 256, (g, w, h) => {
  g.fillStyle = '#5a1030'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#00000018'; for (let y = 0; y < h - 90; y += 8) g.fillRect(0, y, w, 1);
  g.fillStyle = '#c8963e'; g.fillRect(0, h - 92, w, 5);
  g.fillStyle = '#5a3420'; g.fillRect(0, h - 87, w, 87);
  g.fillStyle = '#3e2214'; g.fillRect(0, h - 87, 3, 87); g.fillRect(30, h - 87, 3, 87);
});
const ceilTex = () => tex(64, 64, (g, w, h) => { g.fillStyle = '#2a1a12'; g.fillRect(0, 0, w, h); g.fillStyle = '#1c110b'; g.fillRect(0, 0, w, 6); g.fillRect(0, 0, 6, h); });
const label = (text, w, h, bg, fg, font = 'Bungee, Impact, sans-serif', blur = 0.12) => tex(w, h, (g) => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  let s = h * 0.62; g.font = `${s}px ${font}`; while (g.measureText(text).width > w * 0.9 && s > 8) { s -= 2; g.font = `${s}px ${font}`; }
  g.shadowColor = fg; g.shadowBlur = h * blur; g.fillText(text, w / 2, h / 2 + 2); g.fillText(text, w / 2, h / 2 + 2);
});

// ---------- pieces ----------
const BOTTLE = ['#7a4a12', '#2f6b2f', '#9fd3e0', '#b5651d', '#5a1f2b', '#e0c070'];
// a pool table along z, centred on (x, z): wooden body, green felt, rails, six pockets, a few balls and a lamp overhead
const BALLS = ['#f2c230', '#1f4fd8', '#d62828', '#6a1b9a', '#f77f00', '#1b7f3b', '#7b2d26', '#111111'];
const poolTable = (x, z, seed) => {
  const wood = M('#5a2e14', 0.22), felt = M('#1f7a4a', 0.32), rail = M('#4a2410', 0.22), hole = basic('#0a0a0a');
  const w = 1.5, l = 2.7, top = 0.86;
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(x + sx * (w / 2 - 0.2) - 0.08, 0.28, z + sz * (l / 2 - 0.25) - 0.08, x + sx * (w / 2 - 0.2) + 0.08, 0.7, z + sz * (l / 2 - 0.25) + 0.08, wood);
  box(x - w / 2, 0.62, z - l / 2, x + w / 2, top - 0.02, z + l / 2, wood);
  box(x - w / 2 + 0.1, top - 0.02, z - l / 2 + 0.1, x + w / 2 - 0.1, top, z + l / 2 - 0.1, felt);
  box(x - w / 2, top - 0.02, z - l / 2, x + w / 2, top + 0.07, z - l / 2 + 0.1, rail); box(x - w / 2, top - 0.02, z + l / 2 - 0.1, x + w / 2, top + 0.07, z + l / 2, rail);
  box(x - w / 2, top - 0.02, z - l / 2, x - w / 2 + 0.1, top + 0.07, z + l / 2, rail); box(x + w / 2 - 0.1, top - 0.02, z - l / 2, x + w / 2, top + 0.07, z + l / 2, rail);
  for (const [px, pz] of [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]]) {
    const o = new THREE.Mesh(new THREE.CircleGeometry(0.065, 12), hole); o.rotation.x = -Math.PI / 2;
    o.position.set(x + px * (w / 2 - 0.12), top + 0.075, z + pz * (l / 2 - 0.12)); room.add(o);
  }
  // a rack of balls at one end, the cue ball at the other
  const bg = new THREE.SphereGeometry(0.03, 10, 8), r = G.rng(seed);
  let k = 0; for (let row = 0; row < 4; row++) for (let i = 0; i <= row; i++) {
    const b = new THREE.Mesh(bg, M(BALLS[k++ % BALLS.length], 0.3)); b.position.set(x + (i - row / 2) * 0.062, top + 0.03, z - 0.55 - row * 0.054); room.add(b);
  }
  const cue = new THREE.Mesh(bg, M('#f4f1e8', 0.35)); cue.position.set(x + (r() - 0.5) * 0.4, top + 0.03, z + 0.7); room.add(cue);
  // a cue stick lying across the felt
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.016, 1.45, 6), M('#d9b98c', 0.25)); stick.rotation.set(Math.PI / 2, 0, 0.5); stick.rotation.order = 'YXZ'; stick.rotation.y = 0.35; stick.position.set(x + 0.15, top + 0.1, z + 0.35); room.add(stick);
  // the lamp: a long green shade on two chains, glowing underneath
  box(x - 0.25, 2.35, z - 0.85, x + 0.25, 2.5, z + 0.85, M('#1d5a3a', 0.25));
  box(x - 0.2, 2.33, z - 0.8, x + 0.2, 2.35, z + 0.8, basic('#fff1c4'));
  for (const s of [-0.6, 0.6]) box(x - 0.01, 2.5, z + s - 0.01, x + 0.01, 4.2, z + s + 0.01, M('#333333', 0.1));
  solid(x - w / 2, z - l / 2, x + w / 2, z + l / 2, 1.0);
  BR.tables.push({ x, z, r: 2.3, k: 'pool', name: 'Pool' });
};

// ---------- the room ----------
BR.build = (scene, hemiLight) => {
  hemi = hemiLight;
  const S = G.world.barRoom; if (!S) return;
  const R = S.R, t = R.wall, cx = R.cx, H = 4.2, x0 = R.x0 + t, x1 = R.x1 - t, z0 = R.z0 + t, z1 = R.z1 - t, W = x1 - x0, D = z1 - z0;
  BR.R = { x0, x1, z0, z1, H, cx, door: R.door, front: R.z1 };
  room = BR.group = new THREE.Group(); scene.add(room);
  const fl = planks(); fl.wrapS = fl.wrapT = THREE.RepeatWrapping; fl.repeat.set(W / 4, D / 4);
  plane(W, D, mat('#ffffff', 0.3, fl), cx, 0.28, (z0 + z1) / 2, 0, -Math.PI / 2);
  const ct = ceilTex(); ct.wrapS = ct.wrapT = THREE.RepeatWrapping; ct.repeat.set(W / 1.5, D / 1.5);
  plane(W, D, mat('#ffffff', 0.35, ct), cx, H, (z0 + z1) / 2, 0, Math.PI / 2);
  const wt = (len) => { const m = wallTex(); m.wrapS = THREE.RepeatWrapping; m.repeat.set(len / 1.2, 1); return mat('#ffffff', 0.35, m); };
  plane(W, H, wt(W), cx, H / 2, z0, 0);
  plane(D, H, wt(D), x0, H / 2, (z0 + z1) / 2, Math.PI / 2);
  plane(D, H, wt(D), x1, H / 2, (z0 + z1) / 2, -Math.PI / 2);
  const fw = W / 2 - R.door, fm = wt(fw), zf = z1 - 0.015;
  plane(fw, H, fm, x0 + fw / 2, H / 2, zf, Math.PI); plane(fw, H, fm, x1 - fw / 2, H / 2, zf, Math.PI);
  plane(R.door * 2, H - 3, wt(R.door * 2), cx, 3 + (H - 3) / 2, zf, Math.PI);
  box(cx - R.door, 3, R.z1 - t - 0.02, cx + R.door, 3.05, R.z1, M('#5a1030', 0.3));
  const brass = M('#c8963e', 0.3), glassM = M('#cfe7f2', 0.45);
  for (const z of [R.z1 + 0.03, z1 - 0.03]) { box(cx - R.door - 0.12, 0.2, z - 0.03, cx - R.door, 3.12, z + 0.03, brass); box(cx + R.door, 0.2, z - 0.03, cx + R.door + 0.12, 3.12, z + 0.03, brass); box(cx - R.door - 0.12, 3, z - 0.03, cx + R.door + 0.12, 3.12, z + 0.03, brass); }
  plane(2.6, 1.4, M('#7a1f1f', 0.2), cx, 0.29, z1 - 0.9, 0, -Math.PI / 2);   // doormat

  // ---------- the bar: back cabinet with shelves of bottles, the counter, stools and lamps (G.barModel) ----------
  const BM = G.barModel, bz = z0 + 0.02, cz = bz + 1.45;   // the model's back wall sits on ours; its counter front faces into the room
  BR.staff = [];
  if (BM) {
    const COL = { cabinet: ['#4a2814', 0.22], post: ['#3e1f0e', 0.22], shelf: ['#6b3d1e', 0.25], counter: ['#3e1f0e', 0.22], panel: ['#5a3420', 0.25], top: ['#7a4a22', 0.3], seat: ['#7a1f1f', 0.28], chrome: ['#9aa0a6', 0.22], lamp: ['#c8963e', 0.4] };
    for (const [k, part] of Object.entries(BM.parts)) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(part.p.map(v => v / 1000), 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(part.n.map(v => v / 100), 3));
      g.setIndex(part.i);
      const o = new THREE.Mesh(g, M(...(COL[k] || ['#777777', 0.2]))); o.position.set(cx, 0.28, bz); room.add(o);
    }
    // the bottles: one simple turned bottle per place in the model, all in one mesh with a colour each
    const prof = [[0, 0], [1, 0], [1, 0.62], [0.82, 0.7], [0.38, 0.78], [0.36, 1], [0, 1]].map(([r, y]) => new THREE.Vector2(r, y));
    const tpl = new THREE.LatheGeometry(prof, 8).toNonIndexed(), tp = tpl.attributes.position.array, tn = tpl.attributes.normal.array;
    const pos = [], nor = [], col = [], c = new THREE.Color(), rnd = G.rng(17);
    for (const [x, y, z, h, r] of BM.bottles) {
      c.set(BOTTLE[Math.floor(rnd() * BOTTLE.length)]);
      for (let i = 0; i < tp.length; i += 3) { pos.push(cx + x + tp[i] * r, 0.28 + y + tp[i + 1] * h, bz + z + tp[i + 2] * r); nor.push(tn[i], tn[i + 1], tn[i + 2]); col.push(c.r, c.g, c.b); }
    }
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); bg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const bm = new THREE.MeshLambertMaterial({ vertexColors: true }); bm.emissive = new THREE.Color('#ffffff').multiplyScalar(0.12);
    room.add(new THREE.Mesh(bg, bm));
    // the lamps hang on cords from our (taller) ceiling, with a warm glow under each
    for (const lx of [-1.33, 0.01, 1.35]) { box(cx + lx - 0.008, 3.2, cz + 0.6 - 0.008, cx + lx + 0.008, H, cz + 0.6 + 0.008, M('#222222', 0.1)); box(cx + lx - 0.12, 2.42, cz + 0.48, cx + lx + 0.12, 2.44, cz + 0.72, basic('#fff1c4')); }
    // a mirror behind the bottles, the taps and a few glasses on the counter
    box(cx - 1.75, 1.25, bz - 0.01, cx + 1.75, 2.3, bz + 0.01, M('#a9c4cc', 0.3));
    const brass = M('#c8963e', 0.3);
    for (let i = 0; i < 3; i++) { const x = cx - 0.5 + i * 0.5; box(x - 0.025, 1.49, cz + 0.25, x + 0.025, 1.85, cz + 0.3, brass); box(x - 0.045, 1.8, cz + 0.22, x + 0.045, 1.9, cz + 0.33, M(BOTTLE[i], 0.4)); }
    for (const gx of [-1.5, -1.1, 1.2]) cyl(0.04, 0.035, 0.14, glassM, cx + gx, 1.56, cz + 0.75, 8);
    // keep out of the back bar and the counter (the bartender stands between them)
    solid(cx - 2.1, z0, cx + 2.1, bz + 0.85, 2.5);
    solid(cx - 1.9, cz, cx + 1.9, cz + 1.2, 1.3);
    if (G.act && G.act.hero) {
      const m = G.act.hero({ npc: true, shirt: '#f4f1e8', pants: '#1b1b1b', body: '#e2ddd2' }); m.root.position.set(cx - 0.3, 0.27, bz + 1.12); m.root.rotation.y = 0; room.add(m.root);
      m.root.traverse(o => { if (o.isMesh) o.castShadow = false; }); BR.staff.push(m);
    }
  }
  plane(3.6, 0.7, new THREE.MeshBasicMaterial({ map: label('VELVET LOUNGE', 512, 96, '#3a0a22', '#ffcf6b') }), cx, 3.45, z0 + 0.03);
  box(cx - 2.0, 3.04, z0, cx + 2.0, 3.08, z0 + 0.04, basic('#ffcf6b'));
  // high-top tables either side of the bar, for standing about
  for (const sx of [-1, 1]) for (const dz of [1.2, 3.0]) {
    const hx = cx + sx * 3.4, hz = z0 + dz;
    cyl(0.4, 0.4, 0.05, M('#7a4a22', 0.3), hx, 1.3, hz, 16); cyl(0.04, 0.04, 1.0, M('#222222', 0.15), hx, 0.8, hz, 6); cyl(0.3, 0.32, 0.04, M('#222222', 0.15), hx, 0.3, hz, 12);
    cyl(0.04, 0.035, 0.14, M('#cfe7f2', 0.45), hx + 0.1, 1.4, hz - 0.08, 8);
    solid(hx - 0.42, hz - 0.42, hx + 0.42, hz + 0.42, 1.3);
  }

  // ---------- two pool tables ----------
  const tz = z0 + 6.6;
  poolTable(cx - 5.4, tz, 3); poolTable(cx + 5.4, tz, 8);
  // cue racks on the side walls
  for (const [wx, s] of [[x0 + 0.06, 1], [x1 - 0.06, -1]]) {
    box(wx - 0.04, 0.6, tz - 0.9, wx + 0.04, 0.7, tz + 0.9, M('#5a3420', 0.25)); box(wx - 0.04, 1.9, tz - 0.9, wx + 0.04, 2.0, tz + 0.9, M('#5a3420', 0.25));
    for (let i = 0; i < 6; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.017, 1.5, 6), M('#d9b98c', 0.25)); c.position.set(wx + s * 0.07, 1.4, tz - 0.75 + i * 0.3); c.rotation.z = s * 0.05; room.add(c); }
  }
  // a chalkboard of house rules by the left table
  plane(1.6, 1.0, new THREE.MeshBasicMaterial({ map: tex(256, 160, (g, w, h) => {
    g.fillStyle = '#1e2a24'; g.fillRect(0, 0, w, h); g.strokeStyle = '#8a5a2b'; g.lineWidth = 10; g.strokeRect(0, 0, w, h);
    g.fillStyle = '#f4f1e8'; g.textAlign = 'center'; g.font = '700 26px Barlow, sans-serif'; g.fillText('POOL $5 A RACK', w / 2, 46);
    g.font = '600 19px Barlow, sans-serif'; g.fillText('Sink 5 to win $25', w / 2, 84); g.fillText('No scratching!', w / 2, 114);
  }) }), x0 + 0.03, 2.2, z0 + 3.4, Math.PI / 2);

  // ---------- the jukebox and a booth by the door ----------
  const jx = x0 + 1.0, jz = z1 - 1.0;
  box(jx - 0.5, 0.28, jz - 0.35, jx + 0.5, 1.5, jz + 0.35, M('#7a1f1f', 0.3));
  box(jx - 0.4, 0.6, jz + 0.35, jx + 0.4, 1.35, jz + 0.37, new THREE.MeshBasicMaterial({ map: tex(64, 64, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#ff2fd6'); gr.addColorStop(0.5, '#ffb347'); gr.addColorStop(1, '#2ff3ff'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#00000055'; for (let y = 6; y < h; y += 10) g.fillRect(6, y, w - 12, 3); }) }));
  const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.7, 16, 1, false, -Math.PI / 2, Math.PI), M('#ffb347', 0.45)); dome.rotation.x = Math.PI / 2; dome.rotation.z = Math.PI / 2; dome.position.set(jx, 1.5, jz); room.add(dome);
  solid(jx - 0.55, jz - 0.4, jx + 0.55, jz + 0.4, 1.8);
  const bx = x1 - 1.6, by_ = z1 - 1.6, seat = M('#7a1f1f', 0.25);
  box(bx - 0.45, 0.28, by_ - 0.45, bx + 0.45, 0.95, by_ + 0.45, M('#3e1f0e', 0.22)); box(bx - 0.6, 0.95, by_ - 0.6, bx + 0.6, 1.0, by_ + 0.6, M('#7a4a22', 0.28));
  for (const s of [-1, 1]) { box(bx - 0.7, 0.28, by_ + s * 1.0 - 0.25, bx + 0.7, 0.72, by_ + s * 1.0 + 0.25, seat); box(bx - 0.7, 0.72, by_ + s * 1.25 - 0.08, bx + 0.7, 1.5, by_ + s * 1.25 + 0.08, seat); }
  cyl(0.04, 0.035, 0.14, glassM, bx + 0.2, 1.07, by_ - 0.1, 8); cyl(0.04, 0.035, 0.14, glassM, bx - 0.25, 1.07, by_ + 0.15, 8);
  solid(bx - 0.75, by_ - 1.35, bx + 0.75, by_ + 1.35, 1.0);
  room.traverse(m => { if (m.isMesh && !m.isSkinnedMesh) { m.castShadow = false; m.receiveShadow = false; } });
};

// ---------- in the room ----------
BR.camLimit = (x, z, dx, dz) => {
  const R = BR.R, m = 0.35; let t = Infinity;
  if (dx > 1e-6) t = Math.min(t, (R.x1 - m - x) / dx); else if (dx < -1e-6) t = Math.min(t, (R.x0 + m - x) / dx);
  if (dz > 1e-6) t = Math.min(t, (R.z1 - m - z) / dz); else if (dz < -1e-6) t = Math.min(t, (R.z0 + m - z) / dz);
  return Math.max(0.3, t);
};
BR.inside = (x, z) => { const R = BR.R; return !!R && x > R.x0 - 0.3 && x < R.x1 + 0.3 && z > R.z0 - 0.3 && z < R.front - 0.1; };
// a pool table within reach
BR.near = () => {
  const p = G.player; if (p.car || !BR.inside(p.x, p.z)) return null;
  for (const t of BR.tables) if (G.d2(p.x, p.z, t.x, t.z) < t.r * t.r) return t;
  return null;
};
BR.use = () => {
  const g = G.game; if (g.money < 5) { g.toast('Insufficient funds'); G.audio.sfx('fail'); return; }
  g.addMoney(-5); G.audio.sfx('cash'); G.arcade.start('pool');
};
// XP for hanging out, and the slow toll of a long night: the drain grows the longer you stay (0.03 HP/s at first,
// up to 0.15 HP/s after four minutes), and it never takes you below 15 health. Outside, the clock winds back down.
BR.XP_EVERY = 5; BR.XP = 2; BR.FLOOR = 15;
BR.stay = 0; let xpT = 0, warnT = 0;
BR.drain = () => 0.03 + 0.03 * Math.min(4, BR.stay / 60);
BR.update = (dt) => {
  const p = G.player, g = G.game, inside = !p.car && BR.inside(p.x, p.z) && g.over <= 0;
  if (BR.group && BR.group.visible) for (const m of BR.staff || []) if (G.act && G.act.animate) G.act.animate(m, 0, dt);
  if (!inside) { BR.stay = Math.max(0, BR.stay - dt * 2); xpT = 0; return; }
  BR.stay += dt; xpT += dt;
  if (xpT >= BR.XP_EVERY) { xpT -= BR.XP_EVERY; g.addXp(BR.XP, 'at the bar'); }
  if (p.health > BR.FLOOR) {
    p.health = Math.max(BR.FLOOR, p.health - BR.drain() * dt);
    if (p.health <= BR.FLOOR && warnT <= 0) { g.toast('You\'ve had a long night. Time to head home and rest'); warnT = 60; }
  }
  if (warnT > 0) warnT -= dt;
};
})();
