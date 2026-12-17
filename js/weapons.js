// Great Thief Adventure — the Bren gun: buy it at Bay Arms in The Hood, Q to draw it, hold the mouse button or Space to fire.
// Cartoon rules: a hit knocks people flat and they get back up, cars take damage, and the cops don't like it.
'use strict';
(() => {
const Wp = G.weapon = { out: false, mag: 0, cool: 0, reload: 0, held: false, crimeT: 0, MAG: 30, RANGE: 42 };
const W = G.world, V = G.veh, A = G.act, $ = id => document.getElementById(id);
let gun = null, flash = null, light = null;
const tracers = [];

const build = () => {
  const M = G.brenModel, grp = new THREE.Group();
  for (const q of M.parts) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(q.p.map(v => v / 1000), 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(q.n.map(v => v / 100), 3));
    g.setIndex(q.i);
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: q.c })); m.castShadow = true; grp.add(m);
  }
  const mz = M.muzzle.map(v => v / 1000);
  flash = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), new THREE.MeshBasicMaterial({ color: 0xffd35a, transparent: true, opacity: 0.95, depthWrite: false }));
  flash.scale.set(1, 1, 2.2); flash.position.set(mz[0], mz[1], mz[2] + 0.12); flash.visible = false; grp.add(flash);
  light = new THREE.PointLight(0xffb347, 0, 9); light.position.copy(flash.position); grp.add(light);
  Wp.muzzle = new THREE.Vector3(mz[0], mz[1], mz[2] + 0.05);
  // held at chest height in the right hand, barrel forward
  grp.position.set(0.3, 1.13, 0.42); grp.visible = false;
  return grp;
};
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
const sound = () => {
  const au = G.audio; if (!au.on) return;
  au.burst(0.13, 700 + Math.random() * 300, 0.32, 0.7); au.tone(140, 0.07, 'square', 0.08, -90);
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

const fire = () => {
  Wp.shotT = G.time;
  const p = G.player, g = G.game;
  let h = p.h;
  // gentle auto-aim: snap to the closest person or car in a narrow cone
  let best = null, bs = 1e9;
  const cand = (x, z, w) => {
    const [al, lat] = onLine(p.x, p.z, Math.sin(h), Math.cos(h), x, z);
    if (al < 1 || al > Wp.RANGE || lat > al * 0.16 + 0.5) return;
    const s = al + lat * 6; if (s < bs) { bs = s; best = { x, z, w }; }
  };
  for (const q of A.peds) if (q.down <= 0) cand(q.x, q.z, 1);
  for (const c of V.list) if (!c.dead && c !== p.car) cand(c.x, c.z, 2);
  if (best && wallDist(p.x, p.z, ...(() => { const d = Math.hypot(best.x - p.x, best.z - p.z) || 1; return [(best.x - p.x) / d, (best.z - p.z) / d]; })(), Wp.RANGE) >= Math.hypot(best.x - p.x, best.z - p.z) - 1)
    h = Math.atan2(best.x - p.x, best.z - p.z);
  h += (Math.random() - 0.5) * 0.035;
  const dx = Math.sin(h), dz = Math.cos(h);
  let end = wallDist(p.x, p.z, dx, dz, Wp.RANGE), hitPed = null, hitCar = null;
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
  // effects
  gun.updateMatrixWorld(true);
  const from = gun.localToWorld(Wp.muzzle.clone()), to = new THREE.Vector3(p.x + dx * end, hitPed ? 1.2 : from.y - 0.1, p.z + dz * end);
  tracer(from, to); sound();
  flash.visible = true; flash.rotation.z = Math.random() * 3; light.intensity = 2.2; Wp.flashT = 0.05;
  G.shake = Math.max(G.shake, 0.12);
  if (end < Wp.RANGE - 0.5 && !hitPed) V.fx.puff(to.x, to.y, to.z, hitCar ? 0xffcf70 : 0xcfc6b8, 0, 0.35, 0.6);
  // what got hit
  const blame = kind => { if (Wp.crimeT <= 0) { g.crime(kind); Wp.crimeT = 2.5; } };
  if (hitPed) {
    hitPed.down = hitPed.cop ? 3 : 4.5; hitPed.vx = dx * 4; hitPed.vz = dz * 4; hitPed.flee = 0;
    G.audio.sfx('thud'); V.fx.puff(hitPed.x, 1.1, hitPed.z, 0xffffff, 0, 0.5, 1);
    blame(hitPed.cop ? 'cop' : 'ped'); A.scare(hitPed.x, hitPed.z, 25);
  } else if (hitCar) {
    V.damage(hitCar, 2.2);
    if (hitCar.type === 'armored') G.crime.hitTruck(hitCar);
    if (hitCar.ai && hitCar.ai.cop) blame('cop'); else if (hitCar.ai) hitCar.ai.panic = 3;
  }
  // gunfire scares everyone close by, and anyone who sees it calls it in
  A.scare(p.x, p.z, 30);
  const near = (x, z) => G.d2(x, z, p.x, p.z) < 900;
  if (g.heat < 1 && (A.peds.some(q => !q.cop && q.down <= 0 && near(q.x, q.z)) || V.list.some(c => c.ai && !c.ai.cop && !c.dead && near(c.x, c.z)))) g.setHeat(1);
};

Wp.has = () => !!G.game.bren;
Wp.give = () => { const g = G.game; g.bren = true; g.ammo = (g.ammo || 0) + 90; if (!Wp.mag) { const n = Math.min(Wp.MAG, g.ammo); Wp.mag = n; g.ammo -= n; } };
Wp.addAmmo = n => { G.game.ammo = (G.game.ammo || 0) + n; };
Wp.toggle = () => {
  if (!Wp.has()) { G.game.toast('No gun. Bay Arms in The Hood sells one'); return; }
  Wp.out = !Wp.out; G.audio.sfx('door');
  if (Wp.out && !Wp.mag && !G.game.ammo) G.game.toast('Out of ammo. Bay Arms sells more');
};

// fire with the mouse while the pointer is captured
const cv = () => G.renderer && G.renderer.domElement;
addEventListener('pointerdown', e => { if (e.button === 0 && cv() && document.pointerLockElement === cv()) Wp.held = true; });
addEventListener('pointerup', () => { Wp.held = false; });
addEventListener('blur', () => { Wp.held = false; });

Wp.update = (dt) => {
  const p = G.player, g = G.game;
  if (!gun) {
    gun = build(); p.m.body.add(gun);   // the hero places it in his hands every frame (p.m.holdGun)
  }
  if (G.hit('KeyQ') && !p.car && g.over <= 0) { if (p.swim) g.toast('You can\'t use the gun while swimming'); else Wp.toggle(); }
  const ready = Wp.out && !p.car && !p.swim && p.down <= 0 && g.over <= 0;
  gun.visible = Wp.out && !p.swim;
  if (gun.visible && !p.car && p.m.holdGun) p.m.holdGun(gun);
  Wp.cool -= dt; Wp.crimeT -= dt;
  if (Wp.flashT > 0) { Wp.flashT -= dt; if (Wp.flashT <= 0) { flash.visible = false; light.intensity = 0; } }
  for (const t of tracers) if (t.life > 0) { t.life -= dt; t.line.material.opacity = Math.max(0, t.life / 0.07) * 0.9; if (t.life <= 0) t.line.visible = false; }
  if (Wp.reload > 0) {
    Wp.reload -= dt;
    if (Wp.reload <= 0) { const n = Math.min(Wp.MAG, g.ammo || 0); Wp.mag = n; g.ammo -= n; }
  }
  if (ready) {
    // face where the camera looks, arms up holding the gun
    if (G.mouseLook) p.h += G.angDiff(p.h, G.camYaw) * Math.min(1, dt * 14);
    const m = p.m; m.armR.rotation.set(-1.05, 0, 0.12); m.armL.rotation.set(-1.3, 0, 0.75);
    const trigger = Wp.held || G.down('Space');
    if (trigger && Wp.cool <= 0 && Wp.reload <= 0) {
      if (Wp.mag > 0) { Wp.mag--; Wp.cool = 0.11; fire(); if (!Wp.mag && g.ammo > 0) Wp.reload = 2; }
      else if (g.ammo > 0) Wp.reload = 2;
      else { Wp.cool = 0.4; G.audio.tone(900, 0.03, 'square', 0.05); }
    }
  } else { p.m.armR.rotation.z = 0; p.m.armL.rotation.z = 0; }
  const el = $('ammo');
  if (Wp.out && !p.car && !p.swim) { el.style.display = ''; el.firstChild.nodeValue = Wp.reload > 0 ? 'Reloading' : Wp.mag; el.lastChild.textContent = Wp.reload > 0 ? 'Bren' : `Bren · ${g.ammo || 0} spare`; }
  else el.style.display = 'none';
};
})();
