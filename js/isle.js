// The island far out past the beach, for the secret mission (js/campaign.js): sand you can walk on, palms and rocks you
// bump into, a smoking blast site with a note on it, and a dark boat that slips away as you arrive.
// The models (js/island.js, js/boats.js: 2 MB) only load once the secret mission is unlocked.
'use strict';
(() => {
const W = G.world, V = G.veh;
const I = G.isle = { x: W.SIZE / 2, z: W.bounds.z1 + 260, ready: false, loading: false, raider: null };
const SITE = [0, -7];                 // the blast site, on the high ground (island metres)
I.landing = () => ({ x: I.x + 4, z: I.z - 23 });   // off the north shore, facing the city: as close as a boat gets
I.site = () => ({ x: I.x + SITE[0], z: I.z + SITE[1] });
I.siteY = () => I.groundAt(I.x + SITE[0], I.z + SITE[1]) || 0;

// ---------- loading ----------
I.need = (cb) => {
  if (I.ready) { if (cb) cb(); return; }
  (I.cbs = I.cbs || []).push(cb);
  if (I.loading) return;
  I.loading = true; let n = 0;
  const done = () => { if (++n < 2) return; build(); I.ready = true; for (const f of I.cbs) if (f) f(); I.cbs = []; };
  for (const f of ['js/island.js', 'js/boats.js']) {
    const s = document.createElement('script'); s.src = f + '?v=51'; s.dataset.game = '1'; s.onload = done; s.onerror = () => { I.loading = false; };
    document.head.appendChild(s);
  }
};
// base64 -> typed array; positions are in cm. Shaded flat: every triangle gets its own normal, like the originals
const dec = (b, T) => { const s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return new T(u.buffer); };
I.geos = (parts) => parts.map(q => {
  if (!q.g) {
    const p = dec(q.p, Int16Array), f = new Float32Array(p.length); for (let k = 0; k < p.length; k++) f[k] = p[k] / 100;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(f, 3)); g.setIndex(new THREE.BufferAttribute(dec(q.i, q.i32 ? Uint32Array : Uint16Array), 1));
    q.g = g.toNonIndexed(); q.g.computeVertexNormals(); g.dispose(); q.p = q.i = null;
  }
  return { g: q.g, col: q.col };
});
I.mesh = (parts, double) => {
  const grp = new THREE.Group();
  for (const q of I.geos(parts)) { const m = new THREE.Mesh(q.g, new THREE.MeshLambertMaterial({ color: q.col, side: double ? THREE.DoubleSide : THREE.FrontSide })); m.castShadow = true; m.receiveShadow = true; grp.add(m); }
  return grp;
};

// ---------- the ground: sand height under a point (null off the island) ----------
I.groundAt = (x, z) => {
  if (!I.ready) return null;
  const g = G.islandModel.ground, fx = (x - I.x - g.x0) / g.c, fz = (z - I.z - g.z0) / g.c;
  if (fx < 0 || fz < 0 || fx > g.nx - 1 || fz > g.nz - 1) return null;
  const i = Math.min(g.nx - 2, Math.floor(fx)), j = Math.min(g.nz - 2, Math.floor(fz)), u = fx - i, v = fz - j, h = g.h, n = g.nx;
  const a = h[j * n + i], b = h[j * n + i + 1], c = h[(j + 1) * n + i], d = h[(j + 1) * n + i + 1];
  if (a === -999 || b === -999 || c === -999 || d === -999) {   // the ragged edge: the nearest cell, if it has sand
    const k = h[Math.round(fz) * n + Math.round(fx)]; return k === -999 ? null : W.SEA_Y + k / 10;
  }
  return W.SEA_Y + ((a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v) / 10;
};
// palm trunks and rocks are solid
let posts = [];
I.collide = (p, r) => {
  if (!I.ready || Math.abs(p.x - I.x) > 70 || Math.abs(p.z - I.z) > 70) return null;
  let hit = null;
  for (const o of posts) {
    const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), rr = r + o.r;
    if (d >= rr || d < 1e-6) continue;
    const nx = dx / d, nz = dz / d; p.x += nx * (rr - d); p.z += nz * (rr - d); hit = { nx, nz, pen: rr - d };
  }
  return hit;
};

// ---------- building it ----------
let island = null, site = null, note = null, glow = null, embers = [], plume = [];
const build = () => {
  const M = G.islandModel, SY = W.SEA_Y;
  island = I.mesh(M.parts); island.position.set(I.x, SY, I.z); G.scene.add(island);
  posts = M.trunks.map(([x, z]) => ({ x: I.x + x, z: I.z + z, r: 0.35 })).concat(M.rocks.map(([x, z, r]) => ({ x: I.x + x, z: I.z + z, r })));
  // the blast site: a scorched patch, charred wreckage and a few embers still glowing
  site = new THREE.Group(); const s = I.site(), y = I.siteY(); site.position.set(s.x, y, s.z); G.scene.add(site);
  const soot = new THREE.Mesh(new THREE.CircleGeometry(4.2, 18), new THREE.MeshLambertMaterial({ color: 0x1c1714, transparent: true, opacity: 0.85, depthWrite: false }));
  soot.rotation.x = -Math.PI / 2; soot.position.y = 0.06; site.add(soot);
  const char = new THREE.MeshLambertMaterial({ color: 0x241e1a }), metal = new THREE.MeshLambertMaterial({ color: 0x4a4440 }), wood = new THREE.MeshLambertMaterial({ color: 0x3a2a1c });
  const bits = [[1.8, 0.5, 1.1, char, -1.4, 0.4, 0.6, 0.3], [1.2, 0.35, 0.9, metal, 1.6, 1.1, -0.5, -0.4], [2.6, 0.18, 0.4, wood, 0.4, -1.8, 1.2, 0.2], [0.9, 0.9, 0.9, char, -2.6, -1.4, 0.3, 0.5],
    [2.2, 0.12, 0.3, wood, 2.4, 1.8, -0.8, 0.6], [0.6, 1.4, 0.6, metal, -0.8, 2.2, 0.9, 0.9], [1.4, 0.25, 1.4, char, 2.9, -1.6, 0.4, 0.2], [1.6, 0.14, 0.35, wood, -2.9, 1.2, 2.1, 0.4]];
  for (const [w, h, d, m, x, z, ry, rz] of bits) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, h / 2 - 0.05, z); b.rotation.set(rz * 0.5, ry, rz); b.castShadow = true; site.add(b); }
  // a crate that made it through, with the note on top
  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.6, 0.6), new THREE.MeshLambertMaterial({ color: 0x6b4a2b })); crate.position.set(0.3, 0.3, 0.2); crate.rotation.y = 0.3; crate.castShadow = true; site.add(crate);
  note = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.42), new THREE.MeshBasicMaterial({ color: 0xfff6dc, side: THREE.DoubleSide }));
  note.rotation.set(-Math.PI / 2, 0, 0.5); note.position.set(0.3, 0.615, 0.2); site.add(note);
  glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: V.fx.tex, color: 0xfff0b0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.8 }));
  glow.position.set(0.3, 0.9, 0.2); glow.scale.set(1.4, 1.4, 1); site.add(glow);
  for (let k = 0; k < 7; k++) {
    const e = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.18), new THREE.MeshBasicMaterial({ color: 0xff6a1a }));
    const a = k * 0.9 + 0.4, r = 0.8 + (k % 3) * 0.9; e.position.set(Math.cos(a) * r, 0.1, Math.sin(a) * r); e.ph = Math.random() * 6; site.add(e); embers.push(e);
  }
  // the smoke: a slow, tall column you can see from the beach
  for (let k = 0; k < 16; k++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: V.fx.tex, color: 0x4a4644, transparent: true, depthWrite: false, opacity: 0 }));
    sp.t = k / 16; G.scene.add(sp); plume.push(sp);
  }
  // the dark boat in the cove on the far side, waiting
  const R = G.boatModels.raider;
  I.raiderMesh = I.mesh(R.parts, true); I.raiderMesh.visible = false; G.scene.add(I.raiderMesh);
};

// ---------- the boat that leaves ----------
I.stageRaider = () => {   // tied up off the east shore, bow out to sea
  if (!I.ready) return null;
  const h = Math.atan2(0.62, 0.78);
  I.raider = { x: I.x + 24, z: I.z + 6, h, v: 0, go: false, t: 0 };
  I.raiderMesh.visible = true; I.raiderMesh.position.set(I.raider.x, W.SEA_Y, I.raider.z); I.raiderMesh.rotation.set(0, h, 0);
  return I.raiderMesh;
};
I.raiderGo = () => { if (I.raider) I.raider.go = true; };
I.clearRaider = () => { I.raider = null; if (I.raiderMesh) I.raiderMesh.visible = false; };
I.showNote = (on) => { if (note) { note.visible = on; glow.visible = on; } };

// ---------- every frame ----------
I.tick = (dt) => {
  if (!I.ready) return;
  const cam = G.camera.position, near = G.d2(cam.x, cam.z, I.x, I.z);
  island.visible = site.visible = near < 900 * 900;
  const smoking = G.game.secret === 1, t = G.time;
  // the column rises, spreads and drifts downwind; it thins out once the mission is done
  const s = I.site(), y0 = I.siteY();
  for (const sp of plume) {
    sp.visible = smoking && island.visible; if (!sp.visible) continue;
    sp.t = (sp.t + dt / 14) % 1; const k = sp.t;
    sp.position.set(s.x + k * k * 26 + Math.sin(k * 9 + t * 0.3) * 1.2, y0 + 1 + k * 70, s.z + Math.cos(k * 7) * 1.5);
    const sz = 3 + k * 20; sp.scale.set(sz, sz, 1); sp.material.opacity = Math.min(1, k * 8) * (1 - k) * 0.75;
  }
  for (const e of embers) { e.visible = smoking; e.material.color.setHSL(0.06, 1, 0.35 + 0.25 * Math.max(0, Math.sin(t * 5 + e.ph))); }
  if (glow && glow.visible) glow.material.opacity = 0.45 + 0.35 * Math.sin(t * 3);
  if (smoking && near < 120 * 120 && Math.random() < dt * 3) V.fx.puff(s.x + (Math.random() - 0.5) * 3, y0 + 0.4, s.z + (Math.random() - 0.5) * 3, 0x333333, Math.random() < 0.3 ? 1 : 0, 2, 2.6);
  // the dark boat: bobbing, then flat out and away, throwing a wake
  const r = I.raider;
  if (r) {
    if (r.go) { r.v = Math.min(34, r.v + 9 * dt); r.t += dt; r.h += Math.sin(r.t * 0.7) * 0.08 * dt; }
    const fx = Math.sin(r.h), fz = Math.cos(r.h); r.x += fx * r.v * dt; r.z += fz * r.v * dt;
    const m = I.raiderMesh; m.position.set(r.x, W.SEA_Y + Math.sin(t * 1.7) * 0.06 + Math.min(0.25, r.v * 0.01), r.z); m.rotation.set(-Math.min(0.09, r.v * 0.004) + Math.sin(t * 1.3) * 0.015, r.h, Math.sin(t * 1.1) * 0.02);
    if (r.v > 4 && Math.random() < dt * 20) V.fx.puff(r.x - fx * 4.6 + (Math.random() - 0.5), W.SEA_Y + 0.2, r.z - fz * 4.6, 0xffffff, 0, 1.6, 0.8);
    if (G.d2(r.x, r.z, I.x, I.z) > 480 * 480) I.clearRaider();
  }
};
})();
