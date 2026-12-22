// Great Thief Adventure — guns: buy them at Bay Arms in The Hood. Q draws or holsters, 1-9 / 0 picks a gun, X cycles,
// hold the mouse button (or the touch Drift button) to fire; Space jumps. Aiming (right mouse / L2) shows a crosshair (red when it's locked onto something).
// Cartoon rules: a hit knocks people flat and they get back up, cars take damage, launchers blow things up, and the cops don't like it.
'use strict';
(() => {
const W = G.world, V = G.veh, A = G.act, $ = id => document.getElementById(id);
// m: model (the Bren, or a part of 'Guns Low poly' by Satendra Saraswat, CC BY 4.0, in models/guns_low_poly.glb)
// grip/s/muzzle: where the hand holds it in the pack's own coordinates, its scale to metres, and the muzzle from the grip
const GUNS = [
  { id: 'pistol', name: 'Bay 9 Pistol', m: 'MSR', price: 600, auto: false, cool: 0.24, mag: 12, range: 34, dmg: 3, spread: 0.03, reload: 1.3, box: [48, 40], snd: 'pistol', desc: 'Semi-automatic sidearm. Cheap and handy' },
  { id: 'smg', name: 'Hornet SMG', m: 'MG3', price: 1800, auto: true, cool: 0.07, mag: 40, range: 30, dmg: 1.6, spread: 0.07, reload: 1.8, box: [120, 70], snd: 'smg', desc: 'Sprays fast at close range' },
  { id: 'carbine', name: 'Coyote Carbine', m: 'MG1', price: 2200, auto: true, cool: 0.12, mag: 30, range: 44, dmg: 2.4, spread: 0.04, reload: 2, box: [90, 70], snd: 'rifle', desc: 'Short assault rifle with a red-dot sight' },
  { id: 'mule', name: 'Mule Rifle', m: 'MG4', price: 2600, auto: true, cool: 0.13, mag: 30, range: 50, dmg: 2.8, spread: 0.03, reload: 2.1, box: [90, 80], snd: 'rifle', desc: 'Steady full-auto rifle' },
  { id: 'bren', name: 'Bren gun', m: 'bren', price: 3000, auto: true, cool: 0.11, mag: 30, range: 42, dmg: 2.2, spread: 0.035, reload: 2, box: [90, 80], snd: 'rifle', desc: 'Old-school light machine gun' },
  { id: 'a4', name: 'Palmera A4', m: 'MG5', price: 3200, auto: true, cool: 0.095, mag: 30, range: 50, dmg: 2.6, spread: 0.03, reload: 1.9, box: [90, 90], snd: 'rifle', desc: 'Fast, accurate assault rifle' },
  { id: 'dmr', name: 'Red Fox DMR', m: 'MG2', price: 3800, auto: false, cool: 0.22, mag: 20, range: 70, dmg: 6, spread: 0.012, reload: 2.2, box: [60, 90], snd: 'quiet', quiet: true, desc: 'Suppressed marksman rifle. Nobody hears it' },
  { id: 'sniper', name: 'Longshot Sniper', m: 'SNIPER1', price: 5000, auto: false, cool: 1.1, mag: 5, range: 150, dmg: 30, spread: 0, reload: 2.6, box: [20, 120], snd: 'sniper', desc: 'Bolt-action, huge range, wrecks a car in four' },
  { id: 'gl', name: 'Thumper Launcher', m: 'GL1', price: 7000, auto: false, cool: 0.75, mag: 6, range: 60, boom: 6, reload: 3, box: [12, 250], snd: 'thump', desc: 'Six-shot grenade launcher. Everything nearby goes up' },
  { id: 'rpg', name: 'Rocket Launcher', m: 'RPG', price: 9000, auto: false, cool: 1.2, mag: 1, range: 90, boom: 8.5, reload: 2.4, box: [5, 300], snd: 'rocket', desc: 'One rocket at a time. One is enough' },
];
const FIT = {
  GL1: { grip: [2.5286, 1.0085, 5.3076], s: 0.18678, muzzle: [0, 0.024, 0.723] }, MG1: { grip: [-2.3633, 1.0085, -0.1939], s: 0.22475, muzzle: [0, 0.1, 0.564] },
  MG2: { grip: [0.2991, 1.0085, -8.1061], s: 0.17955, muzzle: [0, 0.091, 0.674] }, MG3: { grip: [-2.3165, 1.0085, 6.2154], s: 0.187, muzzle: [0, 0.103, 0.538] },
  MG4: { grip: [0.4297, 1.0085, 6.5013], s: 0.21635, muzzle: [0, 0.113, 0.554] }, MG5: { grip: [0.4051, 1.0085, -0.6441], s: 0.20291, muzzle: [0, 0.106, 0.677] },
  MSR: { grip: [-2.3168, 1.009, -7.0607], s: 0.15817, muzzle: [0, 0.062, 0.219] }, RPG: { grip: [3.0205, 1.0085, -7.0332], s: 0.14415, muzzle: [0, 0.072, 0.456] },
  SNIPER1: { grip: [2.7595, 1.0085, -0.9659], s: 0.19525, muzzle: [0, 0.098, 0.896] },
};
const byId = Object.fromEntries(GUNS.map(g => [g.id, g]));
const Wp = G.weapon = { GUNS, byId, out: false, cool: 0, reload: 0, held: false, crimeT: 0, cur: null, pull: false };
const arms = () => (G.game.arms = G.game.arms || {});
const slot = () => Wp.cur && arms()[Wp.cur];
Object.defineProperty(Wp, 'mag', { get: () => (slot() ? slot().mag : 0) });

// ---------- models ----------
let holder = null, flash = null, light = null;
const meshes = {};          // gun id -> Group (origin at the grip, muzzle along +z, up +y)
const muzzles = {};
const tracers = [];
const buildBren = () => {
  const M = G.brenModel, grp = new THREE.Group();
  for (const q of M.parts) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(q.p.map(v => v / 1000), 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(q.n.map(v => v / 100), 3));
    g.setIndex(q.i);
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: q.c })); m.castShadow = true; grp.add(m);
  }
  const mz = M.muzzle.map(v => v / 1000); muzzles.bren = new THREE.Vector3(mz[0], mz[1], mz[2] + 0.05);
  return grp;
};
// the gun pack: a small glTF reader (one binary file, plain accessors, node matrices), so no loader library is needed
const loadPack = () => fetch('models/guns_low_poly.glb').then(r => r.arrayBuffer()).then(buf => {
  const dv = new DataView(buf), jl = dv.getUint32(12, true), J = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jl))), bin = 20 + jl + 8;
  const acc = i => {
    const a = J.accessors[i], bv = J.bufferViews[a.bufferView], n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
    const T = a.componentType === 5126 ? Float32Array : a.componentType === 5125 ? Uint32Array : Uint16Array, size = T.BYTES_PER_ELEMENT;
    const off = bin + (bv.byteOffset || 0) + (a.byteOffset || 0), stride = bv.byteStride || n * size, out = new T(a.count * n);
    if (stride === n * size) out.set(new T(buf.slice(off, off + a.count * n * size)));
    else for (let k = 0; k < a.count; k++) out.set(new T(buf.slice(off + k * stride, off + k * stride + n * size)), k * n);
    return out;
  };
  const img = J.images[0], ibv = J.bufferViews[img.bufferView];
  const url = URL.createObjectURL(new Blob([new Uint8Array(buf, bin + (ibv.byteOffset || 0), ibv.byteLength)], { type: img.mimeType }));
  const tex = new THREE.TextureLoader().load(url); tex.flipY = false; tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  const mat = new THREE.MeshLambertMaterial({ map: tex });
  // world matrix of every node
  const world = {}, M4 = THREE.Matrix4;
  const walk = (i, parent) => {
    const n = J.nodes[i], m = new M4();
    if (n.matrix) m.fromArray(n.matrix);
    else m.compose(new THREE.Vector3(...(n.translation || [0, 0, 0])), new THREE.Quaternion(...(n.rotation || [0, 0, 0, 1])), new THREE.Vector3(...(n.scale || [1, 1, 1])));
    world[i] = parent ? parent.clone().multiply(m) : m;
    for (const c of n.children || []) walk(c, world[i]);
  };
  for (const r of J.scenes[J.scene || 0].nodes) walk(r, null);
  // the pack's guns lie on their side, grip toward +x: turn them upright, muzzle to +z
  const upright = new M4().set(0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1);
  J.nodes.forEach((n, i) => {
    if (n.mesh == null) return;
    const key = n.name.replace(/_Grey_0$/, ''), F = FIT[key], gun = GUNS.find(g => g.m === key); if (!F || !gun) return;
    const pr = J.meshes[n.mesh].primitives[0], g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(acc(pr.attributes.POSITION), 3));
    if (pr.attributes.NORMAL != null) g.setAttribute('normal', new THREE.BufferAttribute(acc(pr.attributes.NORMAL), 3));
    if (pr.attributes.TEXCOORD_0 != null) g.setAttribute('uv', new THREE.BufferAttribute(acc(pr.attributes.TEXCOORD_0), 2));
    if (pr.indices != null) g.setIndex(new THREE.BufferAttribute(acc(pr.indices), 1));
    g.applyMatrix4(world[i]); g.translate(-F.grip[0], -F.grip[1], -F.grip[2]); g.applyMatrix4(upright); g.scale(F.s, F.s, F.s);
    const mesh = new THREE.Mesh(g, mat); mesh.castShadow = true;
    const grp = new THREE.Group(); grp.add(mesh); grp.visible = false; meshes[gun.id] = grp; muzzles[gun.id] = new THREE.Vector3(...F.muzzle).add(new THREE.Vector3(0, 0, 0.04));
    if (holder) holder.add(grp);
  });
  Wp.packReady = true; if (holder) showGun();
}).catch(e => { console.warn('gun pack failed to load', e); });
const packP = loadPack();
const build = () => {
  holder = new THREE.Group(); holder.visible = false;
  meshes.bren = buildBren(); meshes.bren.visible = false;
  for (const k in meshes) holder.add(meshes[k]);
  flash = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), new THREE.MeshBasicMaterial({ color: 0xffd35a, transparent: true, opacity: 0.95, depthWrite: false }));
  flash.scale.set(1, 1, 2.2); flash.visible = false; holder.add(flash);
  light = { intensity: 0, position: new THREE.Vector3() };   // no real light: a point light costs every pixel in the city, shooting or not
  return holder;
};
const showGun = () => {
  for (const k in meshes) meshes[k].visible = k === Wp.cur;
  const mz = muzzles[Wp.cur]; if (mz) { flash.position.set(mz.x, mz.y, mz.z + 0.08); light.position.copy(flash.position); }
};

// ---------- shots ----------
const tracerMat = new THREE.LineBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0.9 });
const tracer = (a, b) => {
  let t = tracers.find(t => t.life <= 0);
  if (!t) {
    if (tracers.length > 8) return;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(6), 3));
    t = { line: new THREE.Line(g, tracerMat.clone()), life: 0 }; t.line.frustumCulled = false; G.scene.add(t.line); tracers.push(t);
  }
  const P = t.line.geometry.attributes.position; P.setXYZ(0, a.x, a.y, a.z); P.setXYZ(1, b.x, b.y, b.z); P.needsUpdate = true;
  t.life = 0.07; t.line.visible = true;
};
const sound = (gun) => {
  const au = G.audio; if (!au.on) return;
  const k = gun.snd;
  if (k === 'pistol') { au.burst(0.1, 1100 + Math.random() * 300, 0.3, 0.6); au.tone(220, 0.05, 'square', 0.07, -120); }
  else if (k === 'smg') { au.burst(0.08, 900 + Math.random() * 300, 0.24, 0.6); au.tone(180, 0.05, 'square', 0.06, -100); }
  else if (k === 'quiet') { au.burst(0.07, 2400, 0.12, 0.4); }
  else if (k === 'sniper') { au.burst(0.35, 420, 0.5, 0.9); au.tone(90, 0.25, 'square', 0.12, -40); }
  else if (k === 'thump') { au.tone(110, 0.18, 'sine', 0.22, -60); au.burst(0.12, 300, 0.15, 0.5); }
  else if (k === 'rocket') { au.burst(0.6, 260, 0.35, 0.9); au.tone(70, 0.4, 'sawtooth', 0.08, 30); }
  else { au.burst(0.13, 700 + Math.random() * 300, 0.32, 0.7); au.tone(140, 0.07, 'square', 0.08, -90); }
};
// distance a shot travels before a wall stops it (low things like water, benches and lamp posts don't)
const wallDist = (x, z, dx, dz, max) => {
  for (let t = 0.8; t < max; t += 0.7) {
    const px = x + dx * t, pz = z + dz * t;
    for (const o of W.near(px, pz)) if (!o.circle && !o.walk && o.h > 1.2 && px > o.x0 && px < o.x1 && pz > o.z0 && pz < o.z1) return t;
  }
  return max;
};
// along / sideways distance from the shot line to a point
const onLine = (x, z, dx, dz, qx, qz) => { const rx = qx - x, rz = qz - z; return [rx * dx + rz * dz, Math.abs(rx * dz - rz * dx)]; };
// where a shot fired now would go: gentle auto-aim snaps to the closest person or car in a narrow cone
const aim = (gun) => {
  const lk = Wp.lockAim && Wp.lockAim(gun); if (lk) return lk;   // held aim: locked onto one target (js/combat.js)
  const p = G.player; let h = p.h, best = null, bs = 1e9;
  const cand = (x, z, w, o) => {
    const [al, lat] = onLine(p.x, p.z, Math.sin(h), Math.cos(h), x, z);
    if (al < 1 || al > gun.range || lat > al * 0.16 + 0.5) return;
    const s = al + lat * 6; if (s < bs) { bs = s; best = { x, z, w, o }; }
  };
  for (const q of A.peds) if (q.down <= 0) cand(q.x, q.z, 1, q);
  for (const c of V.list) if (!c.dead && c !== p.car) cand(c.x, c.z, 2, c);
  const hel = G.flight && G.flight.heliAim(); if (hel) cand(hel.x, hel.z, 3, hel);
  if (best) {
    const d = Math.hypot(best.x - p.x, best.z - p.z) || 1;
    if (wallDist(p.x, p.z, (best.x - p.x) / d, (best.z - p.z) / d, gun.range) >= d - 1) h = Math.atan2(best.x - p.x, best.z - p.z); else best = null;
  }
  return { h, best };
};
// explosions from the launchers: cars nearby go up in flames, people get thrown, and so do you if you're too close
const boom = (x, z, r) => {
  const g = G.game, p = G.player;
  for (let n = 0; n < 10; n++) V.fx.puff(x + (Math.random() - 0.5) * r * 0.5, 0.8 + Math.random(), z + (Math.random() - 0.5) * r * 0.5, n < 6 ? 0xff7a1a : 0x3a3a3a, n < 6 ? 1 : 0, 2.5 + Math.random() * 2, 3);
  G.audio.sfx('boom'); G.shake = Math.max(G.shake, 0.9);
  for (const c of V.list) {
    if (c.dead) continue; const d = Math.hypot(c.x - x, c.z - z); if (d > r) continue;
    const k = 1 - d / r, dx = (c.x - x) / (d || 1), dz = (c.z - z) / (d || 1);
    c.vx += dx * 9 * k; c.vz += dz * 9 * k; c.av += (Math.random() - 0.5) * 3 * k;
    if (k > 0.35 && c.type !== 'armored') { c.health = 0; c.burn = Math.max(c.burn || 0, 3.2); } else V.damage(c, 70 * k);
    if (c.type === 'armored') G.crime.hitTruck(c);
    if (c.ai && c.ai.cop) g.crime('cop');
  }
  for (const q of A.peds) { const d = Math.hypot(q.x - x, q.z - z); if (d < r) { q.down = 5; q.vx = (q.x - x) / (d || 1) * 8; q.vz = (q.z - z) / (d || 1) * 8; } }
  if (!p.car) { const d = Math.hypot(p.x - x, p.z - z); if (d < r) { g.hurt(70 * (1 - d / r), 'blast'); p.down = 1.6; p.vx = (p.x - x) / (d || 1) * 7; p.vz = (p.z - z) / (d || 1) * 7; } }
  g.crime('boom');
};
const fire = (gun) => {
  Wp.shotT = G.time;
  const p = G.player, g = G.game;
  let { h } = aim(gun);
  h += (Math.random() - 0.5) * (gun.spread || 0);
  const dx = Math.sin(h), dz = Math.cos(h);
  let end = wallDist(p.x, p.z, dx, dz, gun.range), hitPed = null, hitCar = null;
  for (const q of A.peds) {
    if (q.down > 0) continue;
    const [al, lat] = onLine(p.x, p.z, dx, dz, q.x, q.z);
    if (al > 0.5 && al < end && lat < 0.5) { end = al; hitPed = q; hitCar = null; }
  }
  for (const c of V.list) {
    if (c.dead || c === p.car) continue;
    const fx = Math.sin(c.h), fz = Math.cos(c.h);
    for (const s of c.offs.length > 2 ? [1, 0.5, 0, -0.5, -1] : [1, -1, 0]) {
      const [al, lat] = onLine(p.x, p.z, dx, dz, c.x + fx * c.off * s, c.z + fz * c.off * s);
      if (al > 0.5 && lat < c.r) { const a2 = al - Math.sqrt(c.r * c.r - lat * lat); if (a2 < end) { end = a2; hitCar = c; hitPed = null; } }
    }
  }
  // the police chopper overhead (judged from above: it flies over walls)
  const hh = G.flight && G.flight.heliHit(p.x, p.z, dx, dz, gun.range); let hitHeli = null;
  if (hh && (hh.d < end || !hitPed && !hitCar)) { end = hh.d; hitHeli = hh; hitPed = hitCar = null; }
  // effects
  holder.updateMatrixWorld(true);
  const from = holder.localToWorld(muzzles[gun.id].clone()), to = new THREE.Vector3(p.x + dx * end, hitHeli ? hitHeli.y : hitPed ? 1.2 : from.y - 0.1, p.z + dz * end);
  sound(gun);
  if (gun.boom) {
    // a rocket or grenade: a smoke trail to where it lands, then the blast (it goes off at the end of its range too)
    for (let t = 0.1; t < 1; t += 0.12) V.fx.puff(G.lerp(from.x, to.x, t), G.lerp(from.y, to.y, t), G.lerp(from.z, to.z, t), 0xbdbdbd, 0, 0.6, 0.3);
    if (hitHeli) { G.flight.heliDamage(999); V.fx.puff(to.x, to.y, to.z, 0xff7a1a, 1, 4, 1); } else boom(to.x - dx * 0.5, to.z - dz * 0.5, gun.boom);
  } else {
    tracer(from, to);
    if (end < gun.range - 0.5 && !hitPed) V.fx.puff(to.x, to.y, to.z, hitCar ? 0xffcf70 : 0xcfc6b8, 0, 0.35, 0.6);
  }
  if (!gun.quiet) { flash.visible = true; flash.rotation.z = Math.random() * 3; light.intensity = gun.boom ? 3 : 2.2; Wp.flashT = 0.05; }
  G.shake = Math.max(G.shake, gun.boom || gun.id === 'sniper' ? 0.3 : 0.12);
  if (gun.boom) return;
  // what got hit
  const blame = (kind, victim) => { if (Wp.crimeT <= 0) { g.crime(kind, victim); Wp.crimeT = 2.5; } };
  if (hitHeli) G.flight.heliDamage(gun.dmg);
  else if (hitPed) {
    hitPed.down = hitPed.cop ? 3 : 4.5; hitPed.vx = dx * 4; hitPed.vz = dz * 4; hitPed.flee = 0;
    G.audio.sfx('thud'); V.fx.puff(hitPed.x, 1.1, hitPed.z, 0xffffff, 0, 0.5, 1);
    blame(hitPed.cop ? 'cop' : 'ped', hitPed); A.scare(hitPed.x, hitPed.z, 25);
  } else if (hitCar) {
    V.damage(hitCar, gun.dmg); if (V.smash && !hitCar.dead && Math.random() < 0.25) V.smash(hitCar);   // bullets break windows (js/custom.js)
    if (hitCar.type === 'armored') G.crime.hitTruck(hitCar);
    if (hitCar.ai && hitCar.ai.cop) blame('cop'); else if (hitCar.ai) hitCar.ai.panic = 3;
  }
  // gunfire scares everyone close by, and anyone who sees it calls it in (not the suppressed rifle)
  if (gun.quiet) return;
  A.scare(p.x, p.z, 30);
  if ((hitPed && hitPed.mugger) || (hitCar && hitCar.fleeing)) return;   // stopping a mugger or a getaway car (js/life.js): nobody calls that in
  const near = (x, z) => G.d2(x, z, p.x, p.z) < 900;
  if (g.heat < 1 && (A.peds.some(q => !q.cop && q.down <= 0 && near(q.x, q.z)) || V.list.some(c => c.ai && !c.ai.cop && !c.dead && near(c.x, c.z)))) g.crime('shots');   // someone has to see it and call (js/game.js)
};

// ---------- owning, ammo, switching ----------
Wp.owned = () => GUNS.filter(g => arms()[g.id]);
Wp.has = (id) => id ? !!arms()[id] : Wp.owned().length > 0;
Wp.give = (id) => {
  const gun = byId[id], a = arms(); if (a[id]) return;
  const n = gun.box[0]; a[id] = { mag: Math.min(gun.mag, n), ammo: n - Math.min(gun.mag, n) };
  Wp.cur = id; Wp.reload = 0; if (holder) showGun();
};
Wp.addAmmo = (id, n) => { const s = arms()[id]; if (s) s.ammo += n; };
Wp.rounds = (id) => { const s = arms()[id]; return s ? s.ammo + s.mag : 0; };
Wp.select = (id, quiet) => {
  if (!arms()[id]) return;
  if (Wp.cur !== id) { Wp.cur = id; Wp.reload = 0; Wp.cool = 0.25; if (!quiet) G.audio.sfx('door'); }
  Wp.out = true; if (holder) showGun();
  const s = slot(); if (!s.mag && !s.ammo) G.game.toast(`${byId[id].name}: out of ammo. Bay Arms sells more`);
};
// put the gun away at once (the fitting room)
Wp.hide = () => { Wp.out = false; if (holder) holder.visible = false; };
Wp.toggle = () => {
  if (!Wp.has()) { G.game.toast('No gun. Bay Arms in The Hood sells them'); return; }
  if (Wp.out) { Wp.out = false; G.audio.sfx('door'); return; }
  if (!Wp.cur || !arms()[Wp.cur]) Wp.cur = Wp.owned()[0].id;
  Wp.select(Wp.cur, true); G.audio.sfx('door');
};
Wp.next = () => { const own = Wp.owned(); if (!own.length) return; const i = own.findIndex(g => g.id === Wp.cur); Wp.select(own[(i + 1) % own.length].id); };
// saving: what you own and how many rounds each gun has; older saves only had the Bren
Wp.save = () => ({ arms: arms(), gun: Wp.cur });
Wp.load = (d) => {
  const g = G.game;
  if (d.arms) g.arms = d.arms;
  else if (d.bren) { const n = d.ammo || 0, m = Math.min(byId.bren.mag, n); g.arms = { bren: { mag: m, ammo: n - m } }; }
  Wp.cur = d.gun && g.arms && g.arms[d.gun] ? d.gun : (Wp.owned()[0] || {}).id || null;
};

// fire with the mouse while the pointer is captured
const cv = () => G.renderer && G.renderer.domElement;
addEventListener('pointerdown', e => { if (cv() && document.pointerLockElement === cv()) { if (e.button === 0) Wp.held = true; if (e.button === 2) Wp.aimHeld = true; } });
addEventListener('pointerup', e => { if (e.button === 2) Wp.aimHeld = false; else Wp.held = false; });
addEventListener('contextmenu', e => { if (G.game && G.game.started) e.preventDefault(); });
addEventListener('blur', () => { Wp.held = false; Wp.aimHeld = false; });

// ---------- crosshair: only while aiming (right mouse / L2; on a touch screen, while firing) ----------
// it sits straight ahead at a steady distance, or on the target you're locked onto (red), and glides between the two
// instead of jumping from one auto-aim pick or wall to the next
const xh = $('xhair'), V3 = new THREE.Vector3(), XH = { on: false, x: 0, y: 0 };
const crosshair = (gun, dt) => {
  const p = G.player, lk = Wp.lockAim && Wp.lockAim(gun);
  let x, z, y = 1.2;
  if (lk) { x = lk.best.x; z = lk.best.z; y = lk.best.w === 2 ? 0.9 : 1.2; }
  else { const d = Math.min(gun.range, 22); x = p.x + Math.sin(p.h) * d; z = p.z + Math.cos(p.h) * d; }
  V3.set(x, y + (p.baseY || 0), z).project(G.camera);
  if (V3.z > 1) { xh.style.display = 'none'; XH.on = false; return; }
  const r = cv().getBoundingClientRect(), tx = r.left + (V3.x + 1) / 2 * r.width, ty = r.top + (1 - V3.y) / 2 * r.height;
  if (!XH.on) { XH.x = tx; XH.y = ty; XH.on = true; }
  else { const k = Math.min(1, dt * 16); XH.x += (tx - XH.x) * k; XH.y += (ty - XH.y) * k; }
  xh.style.display = 'block';
  xh.style.transform = `translate(${XH.x.toFixed(1)}px, ${XH.y.toFixed(1)}px)`;
  xh.classList.toggle('lock', !!lk);
  xh.classList.toggle('big', !!gun.boom);
};
const hideXh = () => { xh.style.display = 'none'; XH.on = false; };

Wp.update = (dt) => {
  const p = G.player, g = G.game;
  if (!holder) { build(); p.m.body.add(holder); if (!Wp.cur) Wp.cur = (Wp.owned()[0] || {}).id || null; showGun(); }   // the hero places it in his hands every frame (p.m.holdGun)
  const free = !p.car && g.over <= 0 && !G.shops.open;
  if (G.hit('KeyQ') && free) { if (p.swim) g.toast('You can\'t use the gun while swimming'); else Wp.toggle(); }
  if (free && !p.swim) {
    if (G.hit('KeyX')) Wp.next();
    const own = Wp.owned();
    for (let n = 0; n < 10; n++) if (G.hit('Digit' + ((n + 1) % 10)) && own[n]) Wp.select(own[n].id);
  }
  const gun = Wp.cur && byId[Wp.cur], s = slot();
  if (!gun || !s) Wp.out = false;
  const ready = Wp.out && !p.car && !p.swim && p.down <= 0 && g.over <= 0;
  holder.visible = Wp.out && !p.swim && !!gun && !!meshes[Wp.cur];
  if (holder.visible && !p.car && p.m.holdGun) p.m.holdGun(holder);
  Wp.cool -= dt; Wp.crimeT -= dt;
  if (Wp.flashT > 0) { Wp.flashT -= dt; if (Wp.flashT <= 0) { flash.visible = false; light.intensity = 0; } }
  for (const t of tracers) if (t.life > 0) { t.life -= dt; t.line.material.opacity = Math.max(0, t.life / 0.07) * 0.9; if (t.life <= 0) t.line.visible = false; }
  if (Wp.reload > 0 && s) {
    Wp.reload -= dt;
    if (Wp.reload <= 0) { const n = Math.min(gun.mag - s.mag, s.ammo); s.mag += n; s.ammo -= n; }
  }
  const trigger = Wp.held || G.touch.hb || (G.pad && G.pad.fire);   // the mouse, the touch Drift button (Space jumps) or R2 on a controller
  if (ready) {
    // face where the camera looks
    if (Wp.lockH != null) p.h += G.angDiff(p.h, Wp.lockH) * Math.min(1, dt * 18);
    else if (G.mouseLook) p.h += G.angDiff(p.h, G.camYaw) * Math.min(1, dt * 14);
    // full-auto guns fire while the trigger is held; the others once per pull (a pull during the cooldown still counts)
    if (trigger && !Wp.pull) Wp.queued = true;
    const pull = gun.auto ? trigger : Wp.queued;
    if (pull && Wp.cool <= 0 && Wp.reload <= 0) {
      Wp.queued = false;
      if (s.mag > 0) { s.mag--; Wp.cool = gun.cool; fire(gun); if (!s.mag && s.ammo > 0) Wp.reload = gun.reload; }
      else if (s.ammo > 0) Wp.reload = gun.reload;
      else { Wp.cool = 0.4; G.audio.tone(900, 0.03, 'square', 0.05); }
    }
    if (Wp.aimHeld || (G.pad && G.pad.aim) || G.touch.hb) crosshair(gun, dt); else hideXh();
  } else { hideXh(); Wp.queued = false; }
  Wp.pull = trigger;
  const el = $('ammo');
  if (Wp.out && !p.car && !p.swim && gun) { el.style.display = ''; el.firstChild.nodeValue = Wp.reload > 0 ? 'Reloading' : s.mag; el.lastChild.textContent = Wp.reload > 0 ? gun.name : `${gun.name} · ${s.ammo} spare`; }
  else el.style.display = 'none';
};
})();
