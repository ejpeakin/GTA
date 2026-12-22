// Great Thief Adventure — a livelier city: joggers among the walkers, people at café tables, sunbathers and
// friends on the beach (by day, when it's dry), street-food carts you can buy from, and things that happen on
// the street: a mugging you can stop, and the police chasing a getaway car you can help stop.
'use strict';
(() => {
const L = G.life = { ev: null };
const W = G.world, A = G.act, V = G.veh, g = () => G.game;
const day = () => G.tod.hour > 7.5 && G.tod.hour < 19.5, wet = () => G.weather && G.weather.rain > 0.25;
// ---------- where things can go ----------
const EDGE = W.CELL * (W.N - 1) + W.ROAD / 2 + 1;
const onRoad = (x, z) => {
  const c = W.CELL, h = W.ROAD / 2 + 0.8, dx = Math.abs(x - Math.round(x / c) * c), dz = Math.abs(z - Math.round(z / c) * c);
  return z < EDGE && x < EDGE && x > -W.ROAD && z > -W.ROAD && (dx < h || dz < h);
};
const free = (x, z, r) => !onRoad(x, z) && x > W.bounds.x0 + 3 && x < W.bounds.x1 - 3 && z > W.bounds.z0 + 3 && z < W.bounds.z1 - 3
  && !W.near(x, z).some(o => o.circle ? G.d2(x, z, o.x, o.z) < (o.r + r) ** 2 : x > o.x0 - r && x < o.x1 + r && z > o.z0 - r && z < o.z1 + r)
  && !W.buildings.some(b => x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r)
  && !W.places.some(p => G.d2(x, z, p.x, p.z) < (p.r + r + 1) ** 2);
// ---------- people who stay put: sitting, lying down or standing about ----------
const AX = { x: new THREE.Vector3(1, 0, 0), z: new THREE.Vector3(0, 0, 1) };
const SIT = [['thigh_l', 'x', -1.4], ['thigh_r', 'x', -1.4], ['calf_l', 'x', 1.45], ['calf_r', 'x', 1.45], ['upperarm_l', 'x', 0.45], ['upperarm_r', 'x', 0.45]];
const RECLINE = [['thigh_l', 'x', -0.6], ['thigh_r', 'x', -0.6], ['upperarm_l', 'x', 0.25], ['upperarm_r', 'x', 0.25]];   // tipped back 0.97: legs flat, back leaning
const COLS = ['#ff6b5b', '#ffd166', '#06d6a0', '#118ab2', '#f78fb3', '#8338ec', '#fb8500', '#3a86ff', '#ef476f', '#7fb069', '#e9c46a', '#c77dff', '#4ecdc4'];
const look = (r = Math.random) => { const c = COLS[Math.floor(r() * COLS.length)]; return { npc: true, shirt: c, pants: r() < 0.5 ? c : '#2b2d42', body: c }; };
const figure = (lk, pose) => {
  const m = A.hero(lk); m.root.matrixAutoUpdate = true;
  m.anim.play('idle', 1, 0); m.anim.mixer.update(0.01 + Math.random());
  if (pose) { const b = Object.fromEntries(m.torso.skeleton.bones.map(n => [n.name, n])); for (const [n, ax, a] of pose) if (b[n]) b[n].rotateOnAxis(AX[ax], a); }
  return m;
};
const still = [];   // { m, x, z, when(), live (idle animation) }
const put = (m, x, y, z, h, rx, when, live) => { m.root.position.set(x, y, z); m.root.rotation.set(rx || 0, h, 0, 'YXZ'); if (m.blob) { m.blob.visible = !rx; m.blob.position.y = 0.04 - y; } /* seated: the shadow stays on the ground; lying back: none */ m.root.visible = false; G.scene.add(m.root); still.push({ m, x, z, when, live }); };
// ---------- café tables ----------
const M = (c) => new THREE.MeshLambertMaterial({ color: c });
const TOP = new THREE.CylinderGeometry(0.48, 0.48, 0.05, 14), POLE = new THREE.CylinderGeometry(0.04, 0.04, 0.72, 6), FOOT = new THREE.CylinderGeometry(0.25, 0.28, 0.04, 10);
const SEAT = new THREE.BoxGeometry(0.42, 0.05, 0.42), BACK = new THREE.BoxGeometry(0.42, 0.42, 0.04), LEG = new THREE.BoxGeometry(0.035, 0.45, 0.035);
const UMB = new THREE.ConeGeometry(1.25, 0.45, 10, 1, true), STICK = new THREE.CylinderGeometry(0.025, 0.025, 2.3, 5);
const mTable = M('#f4f1ea'), mMetal = M('#3d4148'), mChair = M('#2d6a4f'), mUmb = [M('#e63946'), M('#2a9d8f'), M('#f4a261'), M('#457b9d')];
mUmb.forEach(m => { m.side = THREE.DoubleSide; });
const cafes = [];
const table = (x, z, h, k, r) => {
  const grp = new THREE.Group(); grp.position.set(x, 0, z); grp.rotation.y = h;
  const add = (geo, mat, px, py, pz, ry) => { const o = new THREE.Mesh(geo, mat); o.position.set(px, py, pz); if (ry) o.rotation.y = ry; o.castShadow = true; grp.add(o); return o; };
  add(TOP, mTable, 0, 0.74, 0); add(POLE, mMetal, 0, 0.37, 0); add(FOOT, mMetal, 0, 0.02, 0);
  add(STICK, mMetal, 0, 1.15, 0); add(UMB, mUmb[k % 4], 0, 2.2, 0);
  for (const s of [-1, 1]) {
    const cz = s * 0.85;
    add(SEAT, mChair, 0, 0.45, cz); add(BACK, mChair, 0, 0.68, cz + s * 0.2);
    for (const [a, b] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) add(LEG, mMetal, a, 0.225, cz + b);
    if (r() < 0.7) {   // someone sitting here, facing the table
      const m = figure(look(r), SIT), wx = x + Math.sin(h) * cz, wz = z + Math.cos(h) * cz;
      put(m, wx, 0.47 - 0.78, wz, h + (s > 0 ? Math.PI : 0), 0, () => !wet() && G.tod.hour > 7 && G.tod.hour < 23);
    }
  }
  G.scene.add(grp); W.addSolid(x - 0.45, z - 0.45, x + 0.45, z + 0.45, 0.8); cafes.push(grp);
};
const rng = G.rng(777);
{ // the patio at Taco Loco, then a few sidewalk cafés around town
  const taco = W.places.find(p => p.type === 'food');
  if (taco) for (const [dx, dz] of [[-5.5, 2.4], [5.5, 2.4], [-8.5, 4.6], [8.5, 4.6]]) if (free(taco.x + dx, taco.z + dz, 1.3)) table(taco.x + dx, taco.z + dz, 0, cafes.length, rng);
  const sites = [];
  for (let t = 0; t < 400 && sites.length < 6; t++) {
    const b = W.blocks[Math.floor(rng() * W.blocks.length)], side = Math.floor(rng() * 4), k = 0.25 + rng() * 0.5;
    const x = side < 2 ? G.lerp(b.x0, b.x1, k) : side === 2 ? b.x0 + 3.6 : b.x1 - 3.6, z = side >= 2 ? G.lerp(b.z0, b.z1, k) : side === 0 ? b.z0 + 3.6 : b.z1 - 3.6;
    const ux = side < 2 ? 1 : 0, uz = side < 2 ? 0 : 1, a = [x - ux * 1.6, z - uz * 1.6], c = [x + ux * 1.6, z + uz * 1.6];
    if (sites.some(s => G.d2(s[0], s[1], x, z) < 140 * 140) || !free(a[0], a[1], 1.25) || !free(c[0], c[1], 1.25)) continue;
    sites.push([x, z]); const h = side < 2 ? Math.PI / 2 : 0;
    table(a[0], a[1], h, cafes.length, rng); table(c[0], c[1], h, cafes.length, rng);
  }
  L.cafes = cafes.length;
}
// ---------- the beach crowd ----------
const BE = W.beach;
if (BE) {
  const beachOk = () => day() && !(G.weather && (G.weather.kind === 'storm' || G.weather.rain > 0.15));
  for (const s of BE.spots) {
    if (rng() > 0.55) continue;
    if (s.kind === 'towels') {   // one or two lying on the towels, feet toward the sea
      for (let i = 0; i < 2; i++) if (i === 0 || rng() < 0.5) put(figure(look(rng)), s.x - 0.7 + i * 1.5, 0.33, s.z + 2.3, 0, -Math.PI / 2, beachOk);
    } else if (s.kind === 'loungers') {   // reclined on a lounger
      put(figure(look(rng), RECLINE), s.x + (rng() < 0.5 ? -1.1 : 1.1), 0.11, s.z + 1.69, 0, -0.97, beachOk);
    } else {   // friends standing round the cooler
      const a = rng() * 6;
      for (let i = 0; i < 2 + (rng() < 0.4 ? 1 : 0); i++) { const t = a + i * 2.1, x = s.x + 1.25 + Math.sin(t) * 1.2, z = s.z - 0.4 + Math.cos(t) * 1.2; put(figure(look(rng)), x, 0.13, z, Math.atan2(s.x + 1.25 - x, s.z - 0.4 - z), 0, beachOk, true); }
    }
  }
}
// ---------- street-food carts ----------
const CART = [['Hot dog', 5, 5, { hunger: 30 }], ['Soft pretzel', 4, 0, { hunger: 20 }], ['Fresh lemonade', 3, 0, { thirst: 40 }], ['Fruit paleta', 3, 0, { thirst: 20, hunger: 5 }]];
G.shops.custom.vendor = (pl, out) => { for (const f of CART) out.push(G.shops.eat(f)); };
const cart = (x, z, h, name, col) => {
  const grp = new THREE.Group(); grp.position.set(x, 0, z); grp.rotation.y = h;
  const box = (w, hh, d, mat, px, py, pz) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), mat); o.position.set(px, py, pz); o.castShadow = true; grp.add(o); };
  const body = M(col), white = M('#f4f1ea');
  box(1.7, 0.75, 0.85, body, 0, 0.62, 0); box(1.74, 0.08, 0.9, white, 0, 1.02, 0); box(1.7, 0.12, 0.86, white, 0, 0.3, 0);
  for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 12), mMetal); w.rotation.x = Math.PI / 2; w.position.set(s * 0.55, 0.24, 0.46); grp.add(w); }
  const st = new THREE.Mesh(STICK, mMetal); st.position.set(0, 1.9, 0); grp.add(st);
  const u = new THREE.Mesh(new THREE.ConeGeometry(1.35, 0.5, 12, 1, true), M('#ffd166')); u.material.side = THREE.DoubleSide; u.position.set(0, 2.95, 0); grp.add(u);
  G.scene.add(grp); W.addSolid(x - 0.95, z - 0.95, x + 0.95, z + 0.95, 1.1);
  // the vendor behind it, and the spot you buy from in front
  const vx = x - Math.sin(h) * 1.0, vz = z - Math.cos(h) * 1.0;
  put(figure({ npc: true, shirt: '#ffffff', pants: '#2b2d42', body: '#e63946' }), vx, 0, vz, h, 0, () => G.tod.hour > 7 && G.tod.hour < 22 && !(G.weather && G.weather.kind === 'storm'), true);
  W.places.push({ type: 'vendor', name, x: x + Math.sin(h) * 1.6, z: z + Math.cos(h) * 1.6, r: 1.6 });
};
{
  const spots = [];
  if (BE) for (const wx of [200, 660]) spots.push([wx + 5, BE.z0 + 2.5, Math.PI]);
  for (let t = 0; t < 400 && spots.length < 5; t++) {
    const s = W.sidewalkPoint(rng); if (spots.some(q => G.d2(q[0], q[1], s.x, s.z) < 200 * 200)) continue;
    const b = s.b, x = s.x, z = s.z, h = x <= b.x0 + 2 ? -Math.PI / 2 : x >= b.x1 - 2 ? Math.PI / 2 : z <= b.z0 + 2 ? Math.PI : 0;
    const cx = x - Math.sin(h) * 1.4, cz = z - Math.cos(h) * 1.4;   // pushed back from the kerb, facing the street
    if (free(cx, cz, 1.4) && free(cx - Math.sin(h) * 1.0, cz - Math.cos(h) * 1.0, 0.5)) spots.push([cx, cz, h]);
  }
  const names = ['Bay Dogs cart', 'Paleta Pete', 'Downtown Dogs', 'Lemon Drop stand', 'Corner Cart'];
  spots.forEach(([x, z, h], i) => { if (i < 2 || free(x, z, 1.2)) cart(x, z, h, names[i % names.length], ['#e63946', '#2a9d8f', '#3a86ff', '#ffb000', '#8338ec'][i % 5]); });
  L.carts = spots.length;
}
// ---------- joggers ----------
const spawn = A.spawnPed;
A.spawnPed = (x, z, o = {}) => {
  if (o.cop || o.look || !day() || wet() || Math.random() > 0.15) return spawn(x, z, o);
  const c = COLS[Math.floor(Math.random() * COLS.length)], p = spawn(x, z, { ...o, look: { npc: true, shirt: c, pants: '#1c1c22', body: c } });
  p.speed = 3.1 + Math.random() * 0.5; p.jog = true; return p;
};
// ---------- street events ----------
const arrowC = document.createElement('canvas'); arrowC.width = arrowC.height = 64;
{ const c = arrowC.getContext('2d'); c.fillStyle = '#ff3b30'; c.strokeStyle = '#fff'; c.lineWidth = 4; c.beginPath(); c.moveTo(12, 10); c.lineTo(52, 10); c.lineTo(32, 50); c.closePath(); c.fill(); c.stroke(); }
const arrow = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(arrowC), depthTest: false, transparent: true }));
arrow.scale.set(0.9, 0.9, 1); arrow.renderOrder = 6; arrow.visible = false; G.scene.add(arrow);
const MUG = { npc: true, shirt: '#2b2b2b', pants: '#1a1a1a', body: '#2b2b2b', cap: '#111111' };
const pos = () => { const p = G.player; return p.car ? { x: p.car.x, z: p.car.z } : { x: p.x, z: p.z }; };
const reward = (amt, xp, msg, kind) => { const G2 = g(); G2.addMoney(amt); G2.addXp(xp, 'street'); G2.big('Good deed', `${msg} +${G.fmt(amt)}`); G.audio.sfx('job'); G.feed && G.feed.post(kind); G2.save(); };
// a mugging: the thief walks up, shoves the victim down and runs. Knock him down (punch, car, gun) to get the bag back
const mugging = () => {
  const o = pos();
  for (let t = 0; t < 40; t++) {
    const s = W.sidewalkPoint(), d = Math.hypot(s.x - o.x, s.z - o.z);
    if (d < 22 || d > 45 || !W.clearLine(o.x, o.z, s.x, s.z)) continue;
    const v = A.spawnPed(s.x, s.z, { look: look() }), m = A.spawnPed(s.x + (Math.random() - 0.5) * 10, s.z + (Math.random() - 0.5) * 10, { look: MUG });
    v.keep = m.keep = true; v.held = m.held = true; v.walk = 0; m.walk = 2.4; m.mugger = true;
    L.ev = { kind: 'mug', v, m, t: 0, stage: 0 };
    return true;
  }
  return false;
};
// the police chasing a getaway car: ram it, shoot it up or box it in to help
const chase = () => {
  const o = pos();
  for (let t = 0; t < 40; t++) {
    const i = Math.floor(Math.random() * W.N), j = Math.floor(Math.random() * W.N), dir = G.pick([[1, 0], [0, 1], [-1, 0], [0, -1]]);
    if (i + dir[0] < 0 || j + dir[1] < 0 || i + dir[0] >= W.N || j + dir[1] >= W.N) continue;
    const x = i * W.CELL + dir[0] * 24 - dir[1] * W.LANE, z = j * W.CELL + dir[1] * 24 + dir[0] * W.LANE, d = Math.hypot(x - o.x, z - o.z);
    if (d < 60 || d > 130) continue;
    const h = Math.atan2(dir[0], dir[1]), c = V.spawn(G.pick(['muscle', 'sedan', 'sports']), x, z, h, { npc: true });
    c.ai = A.newTrafficAI(i, j, dir); c.ai.cruise = 17; c.ai.panic = 1e9; c.keep = true; c.fleeing = true;
    const cop = V.spawn('police', x - dir[0] * 13, z - dir[1] * 13, h, { npc: true }); cop.keep = true; cop.siren = true;
    cop.ai = { custom: pursue, target: c, trail: [] };
    L.ev = { kind: 'chase', c, cop, t: 0, hp: c.health, helped: 0, slow: 0 };
    return true;
  }
  return false;
};
// the cruiser follows the getaway car's own path (a breadcrumb trail), so it takes the same turns
const pursue = (c, dt) => {
  const ai = c.ai, T = ai.target, tr = ai.trail;
  while (tr.length > 1 && G.d2(c.x, c.z, tr[0].x, tr[0].z) < 36) tr.shift();
  const p = tr[0] || T, d = Math.hypot(T.x - c.x, T.z - c.z);
  const want = Math.atan2(p.x - c.x, p.z - c.z), diff = G.angDiff(c.h, want), vf = c.vx * Math.sin(c.h) + c.vz * Math.cos(c.h);
  let target = d > 16 ? 24 : Math.max(0, V.speed(T) + (d - 9) * 0.9);
  if (Math.abs(diff) > 1.3 && vf > 8) target = 8;
  ai.stuck = Math.abs(vf) < 1 && target > 5 ? (ai.stuck || 0) + dt : 0; if (ai.stuck > 1.2) ai.rev = 1;
  if (ai.rev > 0) { ai.rev -= dt; V.drive(c, { f: -1, s: -Math.sign(diff), hb: false }, dt); return; }
  V.drive(c, { f: G.clamp((target - vf) * 0.5, -1, 1), s: G.clamp(diff * 2.5, -1, 1), hb: false }, dt);
};
const endChase = (e) => {
  for (const c of [e.c, e.cop]) if (V.list.includes(c)) { c.keep = false; c.siren = false; if (!c.dead && c.driver !== 'player') c.ai = c === e.c && e.caught ? null : A.trafficFromCar(c); }
  L.ev = null; arrow.visible = false;
};
const endMug = (e) => { for (const q of [e.v, e.m]) { q.keep = false; q.held = false; } e.m.mugger = false; L.ev = null; arrow.visible = false; };
// hitting the thief isn't a crime
const crime0 = g().crime;
g().crime = (kind, victim) => victim && victim.mugger ? null : crime0(kind, victim);
L.start = (kind) => (kind === 'chase' ? chase() : mugging());
let evT = 75, prevT = 0, lookT = 0;
const tick = () => {
  requestAnimationFrame(tick);
  const dt = G.clamp(G.time - prevT, 0, 0.2); prevT = G.time; const G2 = g();
  if (!G2.started || G2.paused) return;
  const o = pos(), cam = G.camera.position;
  // the still people: shown when they'd be there and you're near; the standing ones breathe
  lookT -= dt;
  if (lookT <= 0) { lookT = 0.4; for (const s of still) s.m.root.visible = G.d2(s.x, s.z, cam.x, cam.z) < 95 * 95 && s.when(); }
  for (const s of still) if (s.live && s.m.root.visible && G.d2(s.x, s.z, cam.x, cam.z) < 45 * 45) s.m.anim.mixer.update(dt);
  for (const c of cafes) c.visible = G.d2(c.position.x, c.position.z, cam.x, cam.z) < 160 * 160;
  // a new street event now and then, when you're free
  const e = L.ev, p = G.player;
  if (!e) {
    evT -= dt;
    if (evT <= 0) { evT = 70 + Math.random() * 80; if (!G2.heat && !G2.job && !G2.race && G2.over <= 0 && !G.flight.on && !p.swim && !G.crime.job && !(G.weather && G.weather.kind === 'storm')) L.start(Math.random() < 0.55 ? 'mug' : 'chase'); }
    return;
  }
  e.t += dt;
  if (e.kind === 'mug') {
    const { v, m } = e;
    if (!A.peds.includes(v) || !A.peds.includes(m)) { endMug(e); return; }
    if (e.stage === 0) {   // walking up to the victim
      const dx = v.x - m.x, dz = v.z - m.z, d = Math.hypot(dx, dz) || 1;
      m.h = Math.atan2(dx, dz); v.h = Math.atan2(-dx, -dz);
      if (d > 0.9) { m.x += dx / d * 2.4 * dt; m.z += dz / d * 2.4 * dt; }
      else {
        e.stage = 1; m.m.anim.once('punch'); m.walk = 0; G.audio.sfx('thud');
        setTimeout(() => {
          if (L.ev !== e) return;
          v.held = false; v.down = 3; v.vx = dx / d * 3; v.vz = dz / d * 3;
          m.held = false; m.flee = 60; e.stage = 2; e.t = 0;
          G2.toast(G.padText('Mugging! Knock the thief down to get the bag back'));
        }, 450);
      }
      if (e.t > 15) endMug(e);
    } else if (e.stage === 2) {   // running from you
      m.flee = 60; m.fx = o.x; m.fz = o.z;
      arrow.visible = true; arrow.position.set(m.x, 2.5 + Math.sin(G.time * 5) * 0.1, m.z);
      if (m.down > 0) { endMug(e); reward(Math.round((120 + Math.random() * 140) / 10) * 10, 25, 'You stopped the thief and returned the bag.', 'hero'); }
      else if (e.t > 45 || G.d2(m.x, m.z, o.x, o.z) > 120 * 120) { endMug(e); m.flee = 8; G2.toast('The thief got away'); }
    }
    return;
  }
  // the chase
  const { c, cop } = e;
  if (!V.list.includes(c) || !V.list.includes(cop)) { endChase(e); return; }
  const tr = cop.ai && cop.ai.trail; if (tr && (!tr.length || G.d2(c.x, c.z, tr[tr.length - 1].x, tr[tr.length - 1].z) > 16)) tr.push({ x: c.x, z: c.z });
  if (e.t > 1 && !e.told && G.d2(c.x, c.z, o.x, o.z) < 90 * 90) { e.told = true; G2.toast('Police chase! Ram the getaway car to help stop it'); }
  arrow.visible = true; arrow.position.set(c.x, 3.2 + Math.sin(G.time * 5) * 0.12, c.z);
  // damage done while you're right there counts as your help
  if (c.health < e.hp) { if (G.d2(c.x, c.z, o.x, o.z) < 30 * 30) e.helped += e.hp - c.health; e.hp = c.health; }
  e.slow = V.speed(c) < 2.5 && e.t > 4 ? e.slow + dt : 0;
  if (c.dead || c.health < 30 || e.slow > 3) {
    e.caught = true; c.ai = null;
    if (e.helped >= 20) reward(300, 30, 'You helped the police stop a getaway car.', 'assist');
    else if (G.d2(c.x, c.z, o.x, o.z) < 80 * 80) G2.toast('The police caught their suspect');
    endChase(e);
  } else if (e.t > 100 || G.d2(c.x, c.z, o.x, o.z) > 240 * 240) endChase(e);
};
requestAnimationFrame(tick);
})();
