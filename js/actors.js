// Great Thief Adventure — people (player, pedestrians, cops on foot) and AI drivers
'use strict';
(() => {
const A = G.act = { peds: [] };
const W = () => G.world, V = () => G.veh;
const skins = ['#f1c7a5', '#d9a47c', '#a86f4c', '#7a4a2e', '#ffdbbf'];
const shirts = ['#ff6b5b', '#ffd166', '#06d6a0', '#118ab2', '#f78fb3', '#ffffff', '#8338ec', '#fb8500', '#3a86ff', '#ef476f'];
const pantsC = ['#2b2d42', '#3d405b', '#6c584c', '#1d3557', '#495057', '#e9d8a6'];
const hairs = ['#2b1d14', '#5a3825', '#c99a5b', '#111111', '#8d5b3a', '#e3c16f'];

const limb = (w, h, d, mat) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(0, -h / 2, 0); const m = new THREE.Mesh(g, mat); m.castShadow = true; return m; };
A.person = (o = {}) => {
  const M = G.veh.mat, root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const shirt = M(o.shirt || G.pick(shirts)), pants = M(o.pants || G.pick(pantsC)), skin = M(o.skin || G.pick(skins)), hair = M(o.hair || G.pick(hairs));
  const legL = limb(0.22, 0.86, 0.24, pants), legR = limb(0.22, 0.86, 0.24, pants);
  legL.position.set(-0.13, 0.9, 0); legR.position.set(0.13, 0.9, 0);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.62, 0.3), shirt); torso.position.y = 1.22; torso.castShadow = true;
  const armL = limb(0.16, 0.66, 0.18, shirt), armR = limb(0.16, 0.66, 0.18, shirt);
  armL.position.set(-0.37, 1.5, 0); armR.position.set(0.37, 1.5, 0);
  const handL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.16), skin); handL.position.y = -0.7; armL.add(handL);
  const handR = handL.clone(); armR.add(handR);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.36, 0.34), skin); head.position.y = 1.73; head.castShadow = true;
  const hr = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.12, 0.37), hair); hr.position.y = 0.19; head.add(hr);
  let cap = null;
  if (o.cap) { cap = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.1, 0.5), M(o.cap)); cap.position.set(0, 0.24, 0.05); head.add(cap); }
  body.add(legL, legR, torso, armL, armR, head);
  return { root, body, legL, legR, armL, armR, torso, head, cap, phase: Math.random() * 6 };
};
// people from the '20 NPC Characters Pack' (js/npcs.js): body + swinging arms and legs on their pivots
const npcKit = [];
A.npcPerson = (k) => {
  const M = G.npcModels[k];
  if (!npcKit[k]) {
    const tex = new THREE.TextureLoader().load('img/npc/' + k + '.jpg'); tex.flipY = false;
    const geos = {};
    for (const [name, q] of Object.entries(M.parts)) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(q.p.map(v => v / 1000), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(q.n.map(v => v / 100), 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(q.u.map(v => v / 2048), 2)); g.setIndex(q.i); geos[name] = g;
    }
    npcKit[k] = { geos, mat: new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide }) };
  }
  const kit = npcKit[k], root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const part = name => {
    const q = M.parts[name], o = q ? new THREE.Mesh(kit.geos[name], kit.mat) : new THREE.Object3D();
    if (q) { o.position.set(q.o[0], q.o[1], q.o[2]); o.castShadow = true; }
    body.add(o); return o;
  };
  const torso = part('body'), armL = part('armL'), armR = part('armR'), legL = part('legL'), legR = part('legR');
  return { root, body, legL, legR, armL, armR, torso, head: torso, cap: null, phase: Math.random() * 6, npc: k };
};
A.npcPick = cop => {
  const list = G.npcModels.map((m, k) => k).filter(k => !!G.npcModels[k].cop === !!cop);
  return G.pick(list);
};
A.animate = (m, speed, dt) => {
  m.phase += dt * (2 + speed * 2.2);
  const a = Math.min(1, speed / 3) * 0.75;
  m.legL.rotation.x = Math.sin(m.phase) * a; m.legR.rotation.x = -Math.sin(m.phase) * a;
  m.armL.rotation.x = -Math.sin(m.phase) * a * 0.9; m.armR.rotation.x = Math.sin(m.phase) * a * 0.9;
  m.body.position.y = Math.abs(Math.sin(m.phase)) * 0.05 * Math.min(1, speed / 2);
};

// the player's own body ('Low Poly Male Character', js/hero.js): same parts as A.person, so walking,
// punching, the gun pose and outfits all work on it. Shirt, pants, skin, hair and shoes are separate materials.
let heroGeos = null;
A.hero = (o) => {
  const H = G.heroModel, lam = c => new THREE.MeshLambertMaterial({ color: c });
  if (!heroGeos) {
    heroGeos = {};
    for (const [k, q] of Object.entries(H.parts)) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(q.p.map(v => v / 1000), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(q.n.map(v => v / 100), 3)); g.setIndex(q.i);
      heroGeos[k] = g;
    }
    if (H.parts.hair) heroGeos.headC = [H.headC[0], 0, H.headC[1]];   // the model has its own hair
    else {
      // short hair: the top and back of the head, puffed out a little
      const hq = H.parts.head, hp = heroGeos.head.attributes.position.array, idx = hq.i, top = H.headTop, keep = [];
      const isHair = v => hp[v * 3 + 1] > top - 0.09 || (hp[v * 3 + 1] > top - 0.2 && hp[v * 3 + 2] < -0.03);
      for (let t = 0; t < idx.length; t += 3) if (isHair(idx[t]) && isHair(idx[t + 1]) && isHair(idx[t + 2])) keep.push(idx[t], idx[t + 1], idx[t + 2]);
      let cx = 0, cy = 0, cz = 0, n = hp.length / 3; for (let v = 0; v < n; v++) { cx += hp[v * 3]; cy += hp[v * 3 + 1]; cz += hp[v * 3 + 2]; } cx /= n; cy /= n; cz /= n;
      const g = new THREE.BufferGeometry(), pos = new Float32Array(hp.length);
      for (let v = 0; v < n; v++) { pos[v * 3] = cx + (hp[v * 3] - cx) * 1.07; pos[v * 3 + 1] = cy + (hp[v * 3 + 1] - cy) * 1.07; pos[v * 3 + 2] = cz + (hp[v * 3 + 2] - cz) * 1.07; }
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(keep); g.computeVertexNormals(); heroGeos.hair = g; heroGeos.headC = [cx, cy, cz];
    }
  }
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const mats = { shirt: lam(o.shirt), pants: lam(o.pants), skin: lam(o.skin), hair: lam(o.hair), shoes: lam('#2a2a2e') };
  const matOf = { torso: 'shirt', armL: 'shirt', armR: 'shirt', hips: 'pants', legL: 'pants', legR: 'pants', head: 'skin', handL: 'skin', handR: 'skin', footL: 'shoes', footR: 'shoes', hair: 'hair' };
  const pivots = {};
  const pivot = (k) => pivots[k] || (pivots[k] = (() => { const gr = new THREE.Group(); gr.position.set(...H.parts[k].o); body.add(gr); return gr; })());
  const meshes = { shirt: [], pants: [] };
  for (const [k, q] of Object.entries(H.parts)) {
    const mesh = new THREE.Mesh(heroGeos[k], mats[matOf[k]]); mesh.castShadow = true;
    (q.parent ? pivot(q.parent) : body).add(mesh);
    if (meshes[matOf[k]]) meshes[matOf[k]].push(mesh);
  }
  const head = body.children.find(c => c.geometry === heroGeos.head);
  if (!H.parts.hair) { const hair = new THREE.Mesh(heroGeos.hair, mats.hair); hair.castShadow = true; body.add(hair); }
  // a cap that sits on the head, brim forward
  const [hx, , hz] = heroGeos.headC, cap = new THREE.Group();
  const hr = H.headR || 0.135, crown = new THREE.Mesh(new THREE.CylinderGeometry(hr, hr + 0.01, 0.09, 14), lam(o.cap || '#ffffff')), brim = new THREE.Mesh(new THREE.BoxGeometry(hr * 1.6, 0.02, 0.14), crown.material);
  crown.position.y = 0.035; brim.position.set(0, -0.005, hr + 0.015); cap.add(crown, brim); cap.position.set(hx, H.headTop - 0.035, hz + 0.01); body.add(cap);
  cap.visible = !!o.cap; cap.castShadow = true; crown.castShadow = true;
  return { root, body, legL: pivot('legL'), legR: pivot('legR'), armL: pivot('armL'), armR: pivot('armR'), torso: head, head, cap, phase: 0, hero: { meshes, mats, crown } };
};

// ---------- player on foot ----------
A.makePlayer = (x, z) => {
  const look = { shirt: '#ff5d4a', pants: '#24364a', skin: '#c98e63', hair: '#1c1410', cap: '#ffb547' };
  const m = G.heroModel ? A.hero(look) : A.person(look);
  G.scene.add(m.root);
  return { x, z, h: Math.PI, vx: 0, vz: 0, health: 100, car: null, m, down: 0 };
};

// change the player's clothes (own materials so pedestrians keep theirs)
A.dress = (m, o) => {
  if (m.hero) {
    const h = m.hero; h.mats.shirt.color.set(o.shirt); h.mats.pants.color.set(o.pants);
    m.cap.visible = !!o.cap; if (o.cap) h.crown.material.color.set(o.cap);
    return;
  }
  const shirt = new THREE.MeshLambertMaterial({ color: o.shirt }), pants = new THREE.MeshLambertMaterial({ color: o.pants });
  m.torso.material = shirt; m.armL.material = shirt; m.armR.material = shirt; m.legL.material = pants; m.legR.material = pants;
  if (m.cap) { m.cap.visible = !!o.cap; if (o.cap) m.cap.material = new THREE.MeshLambertMaterial({ color: o.cap }); }
};
// push a walker out of cars; returns hitting car if struck hard
const carPush = (p, r) => {
  let struck = null;
  for (const c of V().list) {
    if (G.d2(p.x, p.z, c.x, c.z) > (c.offs.length > 2 ? 64 : 36)) continue;
    const fx = Math.sin(c.h), fz = Math.cos(c.h);
    for (const s of c.offs.length > 2 ? [1, 0.5, 0, -0.5, -1] : [1, -1, 0]) {
      const cx = c.x + fx * c.off * s, cz = c.z + fz * c.off * s, dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz), rr = r + c.r;
      if (d >= rr || d < 1e-5) continue;
      const nx = dx / d, nz = dz / d; p.x += nx * (rr - d); p.z += nz * (rr - d);
      const rel = (c.vx - (p.vx || 0)) * nx + (c.vz - (p.vz || 0)) * nz;
      if (rel > 4.5 && !struck) struck = { c, rel, nx, nz };
    }
  }
  return struck;
};
A.carPush = carPush;

A.updatePlayerFoot = (p, dt) => {
  const c = G.ctrl();
  if (p.down > 0) { p.down -= dt; p.vx *= 0.9; p.vz *= 0.9; p.x += p.vx * dt; p.z += p.vz * dt; W().collide(p, 0.4); syncPerson(p, dt, 0); return; }
  let tx, tz;
  if (G.mouseLook) { // camera-relative: W goes where the camera looks, A/D strafe
    const yaw = G.camYaw, fx = Math.sin(yaw), fz = Math.cos(yaw), mx = fx * c.f + fz * c.s, mz = fz * c.f - fx * c.s, m = Math.hypot(mx, mz);
    const spd = m > 0.1 ? (c.sprint && !G.game.tired ? 7.5 : 4.2) : 0;
    tx = m > 0.1 ? mx / m * spd : 0; tz = m > 0.1 ? mz / m * spd : 0;
    if (m > 0.1) p.h += G.angDiff(p.h, Math.atan2(mx, mz)) * Math.min(1, dt * 12);
  } else {
    p.h += c.s * 3.4 * dt;
    const spd = c.f > 0 ? (c.sprint && !G.game.tired ? 7.5 : 4.2) * c.f : c.f * 2.4;
    tx = Math.sin(p.h) * spd; tz = Math.cos(p.h) * spd;
  }
  p.vx = G.lerp(p.vx, tx, Math.min(1, dt * 10)); p.vz = G.lerp(p.vz, tz, Math.min(1, dt * 10));
  p.x += p.vx * dt; p.z += p.vz * dt;
  W().collide(p, 0.4);
  const hit = carPush(p, 0.4);
  if (hit) { p.down = 1.6; p.vx = hit.nx * hit.rel * 0.8; p.vz = hit.nz * hit.rel * 0.8; G.game.hurt(hit.rel * 2.5); G.audio.sfx('thud'); }
  syncPerson(p, dt, Math.hypot(p.vx, p.vz));
};
const syncPerson = (p, dt, speed) => {
  p.m.root.position.set(p.x, 0, p.z); p.m.root.rotation.y = p.h;
  p.m.root.rotation.x = G.lerp(p.m.root.rotation.x, p.down > 0 ? -Math.PI / 2 : 0, Math.min(1, dt * 10));
  p.m.root.position.y = p.down > 0 ? 0.25 : 0;
  A.animate(p.m, p.down > 0 ? 0 : speed, dt);
};

// ---------- pedestrians ----------
const ring = b => ({ x0: b.x0 + 1.7, z0: b.z0 + 1.7, x1: b.x1 - 1.7, z1: b.z1 - 1.7 });
const ringPos = (R, t) => {
  const w = R.x1 - R.x0, d = R.z1 - R.z0, P = 2 * (w + d); t = ((t % P) + P) % P;
  if (t < w) return { x: R.x0 + t, z: R.z0, h: Math.PI / 2 };
  if (t < w + d) return { x: R.x1, z: R.z0 + t - w, h: 0 };
  if (t < 2 * w + d) return { x: R.x1 - (t - w - d), z: R.z1, h: -Math.PI / 2 };
  return { x: R.x0, z: R.z1 - (t - 2 * w - d), h: Math.PI };
};
const ringT = (R, x, z) => {
  const w = R.x1 - R.x0, d = R.z1 - R.z0;
  const c = [[Math.abs(z - R.z0), G.clamp(x - R.x0, 0, w)], [Math.abs(x - R.x1), w + G.clamp(z - R.z0, 0, d)], [Math.abs(z - R.z1), w + d + G.clamp(R.x1 - x, 0, w)], [Math.abs(x - R.x0), 2 * w + d + G.clamp(R.z1 - z, 0, d)]];
  c.sort((a, b) => a[0] - b[0]); return c[0][1];
};
A.spawnPed = (x, z, o = {}) => {
  const b = W().blockAt(x, z) || W().blocks[0], R = ring(b);
  const m = G.npcModels ? A.npcPerson(A.npcPick(o.cop)) : A.person(o.cop ? { shirt: '#1f3b73', pants: '#1a2238', cap: '#1a2238' } : {});
  G.scene.add(m.root);
  const ped = { x, z, h: 0, vx: 0, vz: 0, m, b, R, t: ringT(R, x, z), dir: Math.random() < 0.5 ? 1 : -1, speed: 1.2 + Math.random() * 0.5, flee: 0, down: 0, cop: !!o.cop, fx: 0, fz: 0, hp: 2 };
  A.peds.push(ped); return ped;
};
A.removePed = p => { G.scene.remove(p.m.root); const i = A.peds.indexOf(p); if (i >= 0) A.peds.splice(i, 1); };
A.scare = (x, z, rad) => { for (const p of A.peds) if (!p.cop && G.d2(p.x, p.z, x, z) < rad * rad && p.down <= 0) { p.flee = 3 + Math.random() * 3; p.fx = x; p.fz = z; } };

A.updatePeds = (dt) => {
  const pl = G.player, cx = pl.car ? pl.car.x : pl.x, cz = pl.car ? pl.car.z : pl.z;
  // spawn / despawn
  for (const p of A.peds.slice()) if (G.d2(p.x, p.z, cx, cz) > 110 * 110) A.removePed(p);
  let tries = 6;
  while (A.peds.filter(p => !p.cop).length < 34 && tries-- > 0) {
    const s = W().sidewalkPoint(); const dd = G.d2(s.x, s.z, cx, cz);
    if (dd > 25 * 25 && dd < 100 * 100) A.spawnPed(s.x, s.z);
  }
  for (const p of A.peds) {
    let speed = 0;
    if (p.down > 0) {
      p.down -= dt; p.x += p.vx * dt; p.z += p.vz * dt; p.vx *= 0.92; p.vz *= 0.92; W().collide(p, 0.35);
      if (p.down <= 0) { p.flee = 5; p.fx = cx; p.fz = cz; }
    } else if (p.cop) {
      const tx = pl.car ? pl.car.x : pl.x, tz = pl.car ? pl.car.z : pl.z, dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz) || 1;
      p.h = Math.atan2(dx, dz); speed = d > 1.1 ? 5.4 : 0;
      p.vx = dx / d * speed; p.vz = dz / d * speed; p.x += p.vx * dt; p.z += p.vz * dt; W().collide(p, 0.35);
    } else if (p.flee > 0) {
      p.flee -= dt;
      let dx = p.x - p.fx, dz = p.z - p.fz; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
      speed = 5.5; p.h = Math.atan2(dx, dz); p.vx = dx * speed; p.vz = dz * speed;
      p.x += p.vx * dt; p.z += p.vz * dt; W().collide(p, 0.35);
      if (p.flee <= 0) { const b = W().blockAt(p.x, p.z); if (b) { p.b = b; p.R = ring(b); } p.t = ringT(p.R, p.x, p.z); }
    } else {
      p.t += p.dir * p.speed * dt;
      const q = ringPos(p.R, p.t), dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz);
      if (d > 0.05) { const k = Math.min(1, (p.speed * 1.6 * dt) / d); p.x += dx * k; p.z += dz * k; p.h = Math.atan2(dx, dz); }
      p.vx = dx / Math.max(dt, 1e-3); p.vz = dz / Math.max(dt, 1e-3); speed = p.speed;
      // react to fast cars nearby
      for (const c of V().list) {
        if (c.driver !== 'player' && !c.siren) continue;
        const sp = V().speed(c); if (sp < 7 || G.d2(c.x, c.z, p.x, p.z) > 100) continue;
        p.flee = 2 + Math.random() * 2; p.fx = c.x; p.fz = c.z;
      }
    }
    if (p.down <= 0) {
      const hit = carPush(p, 0.35);
      if (hit && !p.cop) {
        p.down = 3.5; p.vx = hit.nx * hit.rel * 0.9; p.vz = hit.nz * hit.rel * 0.9; G.audio.sfx('thud');
        if (hit.c.driver === 'player') G.game.crime('ped', p);
        A.scare(p.x, p.z, 18);
      } else if (hit && p.cop) { p.down = 1.5; p.vx = hit.nx * hit.rel; p.vz = hit.nz * hit.rel; if (hit.c.driver === 'player') G.game.crime('cop'); }
    }
    p.m.root.position.set(p.x, p.down > 0 ? 0.25 : 0, p.z); p.m.root.rotation.y = p.h;
    p.m.root.rotation.x = G.lerp(p.m.root.rotation.x, p.down > 0 ? -Math.PI / 2 : 0, Math.min(1, dt * 10));
    A.animate(p.m, speed, dt);
  }
};

// ---------- AI drivers ----------
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const valid = (i, j) => i >= 0 && j >= 0 && i < W().N && j < W().N;
const chooseNext = (ai) => {
  const [dx, dz] = ai.dir, opts = [];
  const cand = [[dx, dz, 3], [dz, -dx, 1], [-dz, dx, 1]];
  for (const [a, b, w] of cand) if (valid(ai.bi + a, ai.bj + b)) for (let k = 0; k < w; k++) opts.push([a, b]);
  ai.next = opts.length ? G.pick(opts) : [-dx, -dz];
};
A.trafficFromCar = c => {
  const n = W().nearestNode(c.x, c.z), fx = Math.sin(c.h), fz = Math.cos(c.h);
  const ds = DIRS.filter(([a, b]) => valid(n.i + a, n.j + b)).sort((p, q) => (q[0] * fx + q[1] * fz) - (p[0] * fx + p[1] * fz));
  return A.newTrafficAI(n.i, n.j, ds[0]);
};
A.newTrafficAI = (ai, aj, dir) => { const ai2 = { bi: ai + dir[0], bj: aj + dir[1], dir, lane: 1.9 }; chooseNext(ai2); return ai2; };
A.laneTarget = (c, ai) => {
  const CELL = W().CELL, Bx = ai.bi * CELL, Bz = ai.bj * CELL, [dx, dz] = ai.dir, rx = -dz, rz = dx;
  const s = (Bx - c.x) * dx + (Bz - c.z) * dz;
  const [nx, nz] = ai.next, nrx = -nz, nrz = nx;
  const q = (c.x - Bx) * nx + (c.z - Bz) * nz;
  const turning = nx !== dx || nz !== dz;
  if ((turning && q > 2.5 && s < 6) || (!turning && s < -1)) { // entered next segment
    ai.dir = ai.next; ai.bi += nx; ai.bj += nz;
    if (!valid(ai.bi, ai.bj)) { ai.bi -= nx * 2; ai.bj -= nz * 2; ai.dir = [-nx, -nz]; }
    chooseNext(ai); return A.laneTarget(c, ai);
  }
  if (s > 10 || !turning) return { x: Bx + rx * ai.lane - dx * (s - 8), z: Bz + rz * ai.lane - dz * (s - 8), s, turning };
  return { x: Bx + nrx * ai.lane + nx * 6, z: Bz + nrz * ai.lane + nz * 6, s, turning };
};
const blockedAhead = (c, range) => {
  const fx = Math.sin(c.h), fz = Math.cos(c.h); let best = range;
  const chk = (x, z, lat) => { const rx = x - c.x, rz = z - c.z, al = rx * fx + rz * fz; if (al <= 0 || al > best) return; const la = Math.abs(rx * fz - rz * fx); if (la < lat) best = al; };
  for (const o of V().list) if (o !== c) chk(o.x, o.z, 2.1);
  for (const p of A.peds) if (p.down <= 0) chk(p.x, p.z, 1.6);
  if (!G.player.car) chk(G.player.x, G.player.z, 1.6);
  return best;
};
A.driveTraffic = (c, dt) => {
  const ai = c.ai, t = A.laneTarget(c, ai);
  const want = Math.atan2(t.x - c.x, t.z - c.z);
  const steer = G.clamp(G.angDiff(c.h, want) * 2.2, -1, 1);
  let target = ai.cruise || 12;
  if (t.turning && t.s < 22) target = 6.5;
  const free = blockedAhead(c, 16);
  if (free < 16) target = Math.min(target, Math.max(0, (free - 5.5) * 1.1));
  if (ai.panic > 0) { ai.panic -= dt; target = 17; }
  const vf = c.vx * Math.sin(c.h) + c.vz * Math.cos(c.h);
  const f = target < 0.3 && vf < 0.6 ? 0 : G.clamp((target - vf) * 0.6, -1, 1);
  if (free < 7 && vf > 2 && Math.random() < dt * 0.6 && G.d2(c.x, c.z, G.player.x, G.player.z) < 900) G.audio.sfx('horn');
  V().drive(c, { f, s: steer, hb: false }, dt);
};
A.drivePolice = (c, dt) => {
  const pl = G.player, tx0 = pl.car ? pl.car.x : pl.x, tz0 = pl.car ? pl.car.z : pl.z;
  const pv = pl.car || pl, CELL = W().CELL, ai = c.ai;
  const d = Math.hypot(tx0 - c.x, tz0 - c.z);
  const lvl = G.game.heat, top = [0, 24, 29, 35, 42, 46][lvl] || 24;
  let tx, tz, target = top;
  if (d < 45 && W().clearLine(c.x, c.z, tx0, tz0)) {
    // low stars: tail you from behind; three stars and up: cut you off and ram
    const vx = pv.vx || 0, vz = pv.vz || 0, sp = Math.hypot(vx, vz);
    if (lvl >= 3) { tx = tx0 + vx * 0.5; tz = tz0 + vz * 0.5; }
    else if (sp > 2) { tx = tx0 - vx / sp * 9; tz = tz0 - vz / sp * 9; target = Math.min(top, sp + (d - 12) * 0.8); }
    else { tx = tx0; tz = tz0; target = Math.min(top, Math.max(0, d - 7)); }
    if (!pl.car) target = d < 10 ? 0 : Math.min(16, d);
    ai.node = null;
  } else {
    if (!ai.node || G.d2(c.x, c.z, ai.node.i * CELL, ai.node.j * CELL) < 64) {
      const cur = ai.node || W().nearestNode(c.x, c.z), goal = W().nearestNode(tx0, tz0);
      if (ai.node) {
        const opts = DIRS.map(([a, b]) => ({ i: cur.i + a, j: cur.j + b })).filter(n => valid(n.i, n.j));
        opts.sort((a, b) => (Math.abs(a.i - goal.i) + Math.abs(a.j - goal.j)) - (Math.abs(b.i - goal.i) + Math.abs(b.j - goal.j)) + (Math.random() - 0.5) * 0.1);
        ai.node = opts[0];
      } else ai.node = cur;
    }
    tx = ai.node.i * CELL; tz = ai.node.j * CELL;
    const nd = Math.hypot(tx - c.x, tz - c.z); if (nd < 26) target = 14;
  }
  const want = Math.atan2(tx - c.x, tz - c.z), diff = G.angDiff(c.h, want);
  const vf = c.vx * Math.sin(c.h) + c.vz * Math.cos(c.h);
  // reverse out when stuck
  ai.stuck = (Math.abs(vf) < 1 && target > 5) ? (ai.stuck || 0) + dt : 0;
  if (ai.stuck > 1.2) ai.rev = 1.1;
  if (ai.rev > 0) { ai.rev -= dt; V().drive(c, { f: -1, s: -Math.sign(diff), hb: false }, dt); return; }
  if (Math.abs(diff) > 1.4 && vf > 8) target = 8;
  const f = G.clamp((target - vf) * 0.5, -1, 1);
  V().drive(c, { f, s: G.clamp(diff * 2.5, -1, 1), hb: Math.abs(diff) > 1.2 && vf > 12 }, dt);
};
})();
