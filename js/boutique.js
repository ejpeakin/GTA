// Great Thief Adventure — inside Threads: the walk-in clothing store, with racks, mannequins and a checkout counter
'use strict';
(() => {
const BT = G.boutique = {};
const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t; };
// lit but never dark: the colour also glows a little, so the shop reads at any time of day
// (a light room needs far less glow than the dark arcade, or it washes out to white)
const mat = (col, glow = 0.2, map) => {
  const m = new THREE.MeshLambertMaterial({ color: col, map: map || null });
  m.emissive = new THREE.Color(col).multiplyScalar(glow); if (map) { m.emissiveMap = map; m.emissive.setScalar(glow); }
  return m;
};
const mats = {}, M = (col, glow) => mats[col + glow] || (mats[col + glow] = mat(col, glow));
let room, hemi;
const box = (x0, y0, z0, x1, y1, z1, m) => { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); const o = new THREE.Mesh(g, m); room.add(o); return o; };
const plane = (w, h, m, x, y, z, ry = 0, rx = 0) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(x, y, z); o.rotation.set(rx, ry, 0, 'YXZ'); room.add(o); return o; };
const solid = (x0, z0, x1, z1, h = 2.5) => G.world.addSolid(Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1), h);

// ---------- textures ----------
const planks = () => tex(256, 256, (g, w, h) => {
  const r = G.rng(5);
  for (let j = 0; j < 8; j++) for (let i = -1; i < 2; i++) { // staggered rows; the texture tiles, so overhanging planks wrap cleanly
    const v = 150 + Math.floor(r() * 30); g.fillStyle = `rgb(${v + 40},${v + 8},${v - 40})`;
    g.fillRect(i * 128 + (j % 2) * 64, j * 32, 128, 32);
    g.fillStyle = '#5a3a1c66'; g.fillRect(i * 128 + (j % 2) * 64, j * 32, 2, 32);
  }
  g.fillStyle = '#ffffff22'; for (let i = 0; i < 60; i++) g.fillRect(r() * w, r() * h, 20 + r() * 40, 1);
  g.strokeStyle = '#5a3a1c66'; g.lineWidth = 2; for (let j = 0; j <= 8; j++) { g.beginPath(); g.moveTo(0, j * 32); g.lineTo(w, j * 32); g.stroke(); }
});
const wallTex = () => tex(64, 256, (g, w, h) => {
  g.fillStyle = '#fbf1ea'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#ff5d8f'; g.fillRect(0, h - 70, w, 6);
  g.fillStyle = '#f3dccf'; g.fillRect(0, h - 64, w, 64);
  g.fillStyle = '#00000008'; g.fillRect(0, 0, 2, h);
});
const ceilTex = () => tex(128, 128, (g, w, h) => { g.fillStyle = '#f4efe9'; g.fillRect(0, 0, w, h); g.fillStyle = '#fffbe6'; g.beginPath(); g.arc(64, 64, 22, 0, 7); g.fill(); g.strokeStyle = '#e6dccf'; g.lineWidth = 3; g.stroke(); });
const label = (text, w, h, bg, fg, font = 'Bungee, Impact, sans-serif') => tex(w, h, (g) => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  let s = h * 0.62; g.font = `${s}px ${font}`; while (g.measureText(text).width > w * 0.9 && s > 8) { s -= 2; g.font = `${s}px ${font}`; }
  g.shadowColor = fg; g.shadowBlur = h * 0.1; g.fillText(text, w / 2, h / 2 + 2);
});

// ---------- pieces ----------
const OUT = () => G.shops.OUTFITS;
// a shirt on a hanger; `along` is the rail direction ('x' or 'z')
const shirt = (x, y, z, col, along) => {
  const t = 0.07, w = 0.5;
  if (along === 'z') box(x - w / 2, y - 0.72, z - t / 2, x + w / 2, y - 0.08, z + t / 2, M(col, 0.2));
  else box(x - t / 2, y - 0.72, z - w / 2, x + t / 2, y - 0.08, z + w / 2, M(col, 0.2));
  box(x - 0.02, y - 0.08, z - 0.02, x + 0.02, y, z + 0.02, M('#c9ccd1', 0.15));
};
const rail = (x0, z0, x1, z1, y, cols) => {
  const chrome = M('#c9ccd1', 0.15), along = Math.abs(x1 - x0) > Math.abs(z1 - z0) ? 'x' : 'z';
  box(Math.min(x0, x1) - 0.03, y - 0.03, Math.min(z0, z1) - 0.03, Math.max(x0, x1) + 0.03, y + 0.03, Math.max(z0, z1) + 0.03, chrome);
  for (const [px, pz] of [[x0, z0], [x1, z1]]) box(px - 0.03, 0.28, pz - 0.03, px + 0.03, y, pz + 0.03, chrome);
  const len = Math.hypot(x1 - x0, z1 - z0), n = Math.floor(len / 0.16);
  for (let i = 1; i < n; i++) { const k = i / n; shirt(x0 + (x1 - x0) * k, y, z0 + (z1 - z0) * k, cols[i % cols.length], along); }
};
// a store dummy wearing one of the outfits you can buy, on a little stand
const mannequin = (x, z, o, h = 0) => {
  const skin = M('#e9e4dc', 0.18), base = M('#2b2d42', 0.15);
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = h; room.add(g);
  const add = (geo, m, px, py, pz) => { const o2 = new THREE.Mesh(geo, m); o2.position.set(px, py, pz); g.add(o2); return o2; };
  add(new THREE.CylinderGeometry(0.55, 0.6, 0.22, 20), base, 0, 0.39, 0);
  add(new THREE.BoxGeometry(0.16, 0.8, 0.18), M(o.pants, 0.2), -0.11, 0.9, 0); add(new THREE.BoxGeometry(0.16, 0.8, 0.18), M(o.pants, 0.2), 0.11, 0.9, 0);
  add(new THREE.BoxGeometry(0.5, 0.62, 0.26), M(o.shirt, 0.2), 0, 1.61, 0);
  add(new THREE.BoxGeometry(0.13, 0.56, 0.15), M(o.shirt, 0.2), -0.33, 1.6, 0); add(new THREE.BoxGeometry(0.13, 0.56, 0.15), M(o.shirt, 0.2), 0.33, 1.6, 0);
  add(new THREE.SphereGeometry(0.17, 14, 10), skin, 0, 2.1, 0);
  if (o.cap) { add(new THREE.CylinderGeometry(0.18, 0.18, 0.1, 14), M(o.cap, 0.2), 0, 2.22, 0); add(new THREE.BoxGeometry(0.2, 0.03, 0.16), M(o.cap, 0.2), 0, 2.19, 0.16); }
  solid(x - 0.6, z - 0.6, x + 0.6, z + 0.6);
};
// a shelf unit with folded clothes, against a wall at z (facing +z)
const shelves = (xa, xb, z) => {
  const wood = M('#e7d3bb', 0.15), d = 0.55, r = G.rng(Math.round(xa * 7));
  box(xa, 0.28, z, xb, 2.5, z + 0.05, wood);
  for (const sx of [xa, xb - 0.05]) box(sx, 0.28, z, sx + 0.05, 2.5, z + d, wood);
  for (const y of [0.35, 1.0, 1.65, 2.3]) {
    box(xa, y, z, xb, y + 0.05, z + d, wood);
    if (y > 2) continue;
    for (let x = xa + 0.2; x < xb - 0.4; x += 0.5) { const c = G.pick(OUT(), r); for (let k = 0; k < 3; k++) box(x, y + 0.05 + k * 0.09, z + 0.1, x + 0.38, y + 0.13 + k * 0.09, z + 0.45, M(k === 1 ? c.pants : c.shirt, 0.2)); }
  }
  solid(xa, z, xb, z + d);
};

// ---------- the room ----------
BT.build = (scene, hemiLight) => {
  hemi = hemiLight;
  const S = G.world.boutique; if (!S) return;
  const R = S.R, t = R.wall, cx = R.cx, H = 4.6, x0 = R.x0 + t, x1 = R.x1 - t, z0 = R.z0 + t, z1 = R.z1 - t, W = x1 - x0, D = z1 - z0;
  BT.R = { x0, x1, z0, z1, H, cx, door: R.door, front: R.z1 };
  room = BT.group = new THREE.Group(); scene.add(room);
  // floor, ceiling, walls (all facing into the room)
  const fl = planks(); fl.wrapS = fl.wrapT = THREE.RepeatWrapping; fl.repeat.set(W / 4, D / 4);
  plane(W, D, mat('#ffffff', 0.25, fl), cx, 0.28, (z0 + z1) / 2, 0, -Math.PI / 2);
  const ct = ceilTex(); ct.wrapS = ct.wrapT = THREE.RepeatWrapping; ct.repeat.set(W / 3, D / 3);
  plane(W, D, mat('#ffffff', 0.4, ct), cx, H, (z0 + z1) / 2, 0, Math.PI / 2);
  const wt = (len) => { const m = wallTex(); m.wrapS = THREE.RepeatWrapping; m.repeat.set(len / 1.2, 1); return mat('#ffffff', 0.3, m); };
  plane(W, H, wt(W), cx, H / 2, z0, 0);
  plane(D, H, wt(D), x0, H / 2, (z0 + z1) / 2, Math.PI / 2);
  plane(D, H, wt(D), x1, H / 2, (z0 + z1) / 2, -Math.PI / 2);
  const fw = W / 2 - R.door, fm = wt(fw), zf = z1 - 0.015;
  plane(fw, H, fm, x0 + fw / 2, H / 2, zf, Math.PI); plane(fw, H, fm, x1 - fw / 2, H / 2, zf, Math.PI);
  plane(R.door * 2, H - 3, wt(R.door * 2), cx, 3 + (H - 3) / 2, zf, Math.PI);
  // close the gap between the inner ceiling and the outer wall above the doorway
  box(cx - R.door, 3, R.z1 - t - 0.02, cx + R.door, 3.05, R.z1, M('#fbf1ea', 0.25));
  // pink door frame, inside and out
  const pink = new THREE.MeshBasicMaterial({ color: '#ff5d8f' });
  for (const z of [R.z1 + 0.03, z1 - 0.03]) { box(cx - R.door - 0.12, 0.2, z - 0.03, cx - R.door, 3.12, z + 0.03, pink); box(cx + R.door, 0.2, z - 0.03, cx + R.door + 0.12, 3.12, z + 0.03, pink); box(cx - R.door - 0.12, 3, z - 0.03, cx + R.door + 0.12, 3.12, z + 0.03, pink); }
  // welcome rug
  plane(3, 1.5, M('#ff5d8f', 0.18), cx, 0.29, z1 - 1, 0, -Math.PI / 2);

  // ---------- checkout counter at the back ----------
  const cz = z0 + 1.0;
  box(cx - 2.4, 0.28, cz, cx + 2.4, 1.1, cz + 0.8, M('#ff5d8f', 0.18));
  box(cx - 2.5, 1.1, cz - 0.05, cx + 2.5, 1.17, cz + 0.85, M('#ffffff', 0.22));
  box(cx + 0.8, 1.17, cz + 0.15, cx + 1.4, 1.45, cz + 0.6, M('#2b2d42', 0.15)); // register
  box(cx + 0.85, 1.45, cz + 0.2, cx + 1.35, 1.7, cz + 0.25, M('#7ee8fa', 0.3));
  box(cx - 1.6, 1.17, cz + 0.2, cx - 0.9, 1.35, cz + 0.6, M('#f4d35e', 0.18)); // a folded stack waiting to be bagged
  solid(cx - 2.5, z0, cx + 2.5, cz + 0.85, 1.2);
  plane(6, 1.1, new THREE.MeshBasicMaterial({ map: label('THREADS', 512, 96, '#fbf1ea', '#ff5d8f') }), cx, 3.4, z0 + 0.02);
  plane(2.2, 0.42, new THREE.MeshBasicMaterial({ map: label('CHECKOUT', 256, 48, '#2b2d42', '#ffffff', '700 30px Barlow, sans-serif') }), cx, 2.4, z0 + 0.02);

  // ---------- shelves of folded clothes on the back wall ----------
  shelves(x0 + 0.4, cx - 3.2, z0); shelves(cx + 3.2, x1 - 0.4, z0);

  // ---------- a long rail of shirts down the left wall ----------
  const cols = OUT().map(o => o.shirt).concat(OUT().map(o => o.pants));
  rail(x0 + 0.45, z0 + 2.6, x0 + 0.45, z1 - 2.2, 1.95, cols);
  solid(x0, z0 + 2.5, x0 + 0.85, z1 - 2.1);

  // ---------- fitting rooms and a mirror on the right wall ----------
  const fz0 = z0 + 2.8, booth = 1.6, curt = M('#7b2ff7', 0.18), wallM = M('#f3dccf', 0.22);
  for (let i = 0; i < 2; i++) {
    const a = fz0 + i * (booth + 0.1), b = a + booth;
    box(x1 - 1.7, 0.28, a - 0.05, x1, 2.6, a + 0.05, wallM); box(x1 - 1.7, 0.28, b - 0.05, x1, 2.6, b + 0.05, wallM);
    box(x1 - 1.72, 2.5, a, x1 - 1.68, 2.56, b, M('#c9ccd1', 0.15));
    box(x1 - 1.72, 0.4, a + 0.05, x1 - 1.66, 2.5, b - 0.05, curt);
    solid(x1 - 1.75, a - 0.05, x1, b + 0.05, 2.6);
  }
  plane(2.6, 0.45, new THREE.MeshBasicMaterial({ map: label('FITTING ROOMS', 256, 44, '#fbf1ea', '#7b2ff7', '700 30px Barlow, sans-serif') }), x1 - 0.02, 3.1, fz0 + booth + 0.05, -Math.PI / 2);
  const mz = z1 - 3.2; BT.mirror = { x: x1 - 1.5, z: mz };
  box(x1 - 0.12, 0.35, mz - 0.75, x1, 2.6, mz + 0.75, M('#d9b98c', 0.18));
  plane(1.3, 2.05, new THREE.MeshBasicMaterial({ color: '#cfe7f2' }), x1 - 0.13, 1.47, mz, -Math.PI / 2);
  box(x1 - 0.14, 1.0, mz - 0.6, x1 - 0.13, 2.0, mz - 0.5, new THREE.MeshBasicMaterial({ color: '#ffffff' }));

  // ---------- round racks in the middle, and mannequins by the door ----------
  for (const ox of [-5, 5]) {
    const rx = cx + ox, rz = z0 + 5.2, r = 0.8, chrome = M('#c9ccd1', 0.15);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.03, 6, 28), chrome); ring.rotation.x = Math.PI / 2; ring.position.set(rx, 1.6, rz); room.add(ring);
    box(rx - 0.04, 0.28, rz - 0.04, rx + 0.04, 1.6, rz + 0.04, chrome);
    box(rx - 0.4, 0.28, rz - 0.4, rx + 0.4, 0.33, rz + 0.4, chrome);
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, sx = rx + Math.cos(a) * r, sz = rz + Math.sin(a) * r, m = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.62, 0.06), M(cols[(i + (ox > 0 ? 3 : 0)) % cols.length], 0.2)); m.position.set(sx, 1.24, sz); m.rotation.y = -a; room.add(m); }
    solid(rx - r - 0.3, rz - r - 0.3, rx + r + 0.3, rz + r + 0.3);
  }
  const o = OUT();
  mannequin(cx - 4.2, z1 - 2.2, o[5], 0.3); mannequin(cx - 6.2, z1 - 2.6, o[3], 0.1);
  mannequin(cx + 4.2, z1 - 2.2, o[4], -0.3); mannequin(cx + 6.2, z1 - 2.6, o[2], -0.1);
  // potted plants in the front corners
  for (const px of [x0 + 0.6, x1 - 0.6]) {
    const pz = z1 - 0.7, pot = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.24, 0.55, 12), M('#c8664a', 0.15)); pot.position.set(px, 0.55, pz); room.add(pot);
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), M('#3a9d5d', 0.15)); leaf.position.set(px, 1.25, pz); leaf.scale.y = 1.3; room.add(leaf);
    solid(px - 0.35, pz - 0.35, px + 0.35, pz + 0.35);
  }
  room.traverse(m => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = false; } });
};

// ---------- in the room ----------
// while you're inside, the camera stays inside too (it never slips out through the door)
BT.camLimit = (x, z, dx, dz) => {
  const R = BT.R, m = 0.35; let t = Infinity;
  if (dx > 1e-6) t = Math.min(t, (R.x1 - m - x) / dx); else if (dx < -1e-6) t = Math.min(t, (R.x0 + m - x) / dx);
  if (dz > 1e-6) t = Math.min(t, (R.z1 - m - z) / dz); else if (dz < -1e-6) t = Math.min(t, (R.z0 + m - z) / dz);
  return Math.max(0.3, t);
};
BT.inside = (x, z) => { const R = BT.R; return !!R && x > R.x0 - 0.3 && x < R.x1 + 0.3 && z > R.z0 - 0.3 && z < R.front - 0.1; };
// ---------- the fitting room ----------
// buying clothes: you step up to the mirror and the camera turns round to face you, wearing whatever outfit
// is picked in the list. Leave without buying and you change back into what you came in wearing.
const fit = BT.fit = { on: false };
BT.fitStart = () => {
  const p = G.player; if (!BT.mirror || p.car) return;
  Object.assign(fit, { on: true, t: 0, x: p.x, z: p.z, h: p.h, y: p.m.root.position.y });
  p.x = BT.mirror.x; p.z = BT.mirror.z; p.h = -Math.PI / 2; p.vx = p.vz = 0;   // back to the mirror, facing into the shop
  p.m.root.position.set(p.x, fit.y, p.z); p.m.root.rotation.set(0, p.h, 0);
  if (G.weapon && G.weapon.hide) G.weapon.hide();
};
BT.fitEnd = () => {
  if (!fit.on) return; fit.on = false;
  const p = G.player; p.x = fit.x; p.z = fit.z; p.h = fit.h;
  p.m.root.position.set(p.x, fit.y, p.z); p.m.root.rotation.set(0, p.h, 0);
  if (G.game.snapCam) G.game.snapCam();
};
// the camera in front of you, swinging slowly from side to side so you see the outfit from a few angles
BT.fitCam = (cam, dt) => {
  const p = G.player; fit.t += dt;
  const a = Math.sin(fit.t * 0.5) * 0.45, r = 3.6, fx = Math.sin(p.h), fz = Math.cos(p.h);
  const sx = fx * Math.cos(a) - fz * Math.sin(a), sz = fz * Math.cos(a) + fx * Math.sin(a);
  // aim a little to your right, so you stand in the right half of the screen, clear of the shop list on the left
  cam.position.set(p.x + sx * r, 1.6, p.z + sz * r); cam.lookAt(p.x - sz * 0.95, 1.12, p.z + sx * 0.95);
  if (Math.abs(cam.fov - 50) > 0.1) { cam.fov = 50; cam.updateProjectionMatrix(); }
  const an = p.m.anim; if (an) { an.lock = 0; an.play('idle'); an.mixer.update(dt); }
};
BT.update = () => {
  const p = G.player;
  if (hemi && !p.car && BT.inside(p.x, p.z)) hemi.intensity = Math.max(hemi.intensity, 0.85);
};
})();
