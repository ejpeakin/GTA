// Great Thief Adventure — combat: a weapon wheel, lock-on aim, cover and fists.
// Weapon wheel: hold Tab (L1 on a controller; a quick tap still switches to the next gun). Time slows while it's
//   open; point with the mouse or a stick, or press a number, and let go to pick. "Fists" puts the gun away.
// Lock-on: hold the right mouse button (L2) with a gun out to lock onto the nearest target in front of you.
// Cover: C (R3) next to a wall to duck behind it. Ducked, shots from the other side of the wall miss and the
//   police lose sight of you more easily. Aim or shoot to pop up; move to leave cover.
// Fists: V or the left mouse button with no gun out (R1 on a controller). Some people hit back.
// At four stars and up, cops on foot shoot back (not hard, but take cover).
'use strict';
(() => {
const C = G.combat = { cover: null, lock: null, wheel: false };
const W = G.world, A = G.act, V = G.veh, Wp = G.weapon, g = () => G.game, $ = id => document.getElementById(id);
const P = () => G.player;
// ---------- cover ----------
// the nearest wall within reach: probe all round for something tall
const solidAt = (x, z) => W.near(x, z).some(o => !o.circle && !o.walk && (o.h == null || o.h > 1.0) && x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1)
  || W.buildings.some(b => !b.walk && !b.hollow && x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1);
const findWall = (p) => {
  let best = null;
  for (let k = 0; k < 16; k++) {
    const a = k / 16 * Math.PI * 2, dx = Math.sin(a), dz = Math.cos(a);
    for (let t = 0.3; t <= 1.7; t += 0.1) if (solidAt(p.x + dx * t, p.z + dz * t)) { if (!best || t < best.t) best = { t, dx, dz, a }; break; }
  }
  return best;
};
C.inCover = () => !!C.cover;
C.ducked = () => !!C.cover && !C.popped;
// would a shot from (x, z) hit the wall you're ducked behind? chance: how much of the time it does
C.blocks = (x, z, chance = 1) => {
  if (!C.ducked()) return false;
  const p = P(), c = C.cover, sx = x - p.x, sz = z - p.z;
  return sx * c.dx + sz * c.dz > 0 && Math.random() < chance;   // the shooter is on the wall's side of you
};
const takeCover = () => {
  const p = P();
  if (p.car || p.swim || p.down > 0 || G.flight.on) return;
  if (C.cover) { leaveCover(); return; }
  const w = findWall(p); if (!w) { g().toast('No cover here. Get next to a wall'); return; }
  const back = w.t - 0.42; p.x += w.dx * back; p.z += w.dz * back; p.vx = p.vz = 0;
  C.cover = { dx: w.dx, dz: w.dz, x: p.x, z: p.z }; p.crouch = true; p.h = Math.atan2(-w.dx, -w.dz);   // your back to the wall
  G.audio.sfx('thud', 0.3);
};
const leaveCover = () => { C.cover = null; C.popped = false; P().crouch = false; };
// ---------- lock-on ----------
const valid = (t, gun) => {
  const p = P(); if (!t) return false;
  if (t.isPed ? (t.o.down > 0 || !A.peds.includes(t.o)) : (t.o.dead || !V.list.includes(t.o))) return false;
  const d = Math.hypot(t.o.x - p.x, t.o.z - p.z); return d < gun.range * 1.15 && W.clearLine(p.x, p.z, t.o.x, t.o.z);
};
const acquire = (gun) => {
  const p = P(), yaw = G.mouseLook ? G.camYaw : p.h, fx = Math.sin(yaw), fz = Math.cos(yaw), wanted = g().heat > 0;
  let best = null, bs = 1e9;
  const cand = (o, isPed) => {
    const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz); if (d < 1 || d > gun.range) return;
    const cos = (dx * fx + dz * fz) / d; if (cos < 0.5) return;   // within 60 degrees of where you face
    if (!W.clearLine(p.x, p.z, o.x, o.z)) return;
    const s = d * (1.6 - cos) * (wanted && (o.cop || (o.ai && o.ai.cop)) ? 0.5 : 1); if (s < bs) { bs = s; best = { o, isPed }; }
  };
  for (const q of A.peds) if (q.down <= 0) cand(q, true);
  for (const c of V.list) if (!c.dead && c !== p.car) cand(c, false);
  return best;
};
Wp.lockAim = (gun) => {
  if (!C.lock || !valid(C.lock, gun)) return null;
  const p = P(), o = C.lock.o;
  return { h: Math.atan2(o.x - p.x, o.z - p.z), best: { x: o.x, z: o.z, w: C.lock.isPed ? 1 : 2, o } };
};
const ringC = document.createElement('canvas'); ringC.width = ringC.height = 64;
{ const c = ringC.getContext('2d'); c.strokeStyle = '#ff3b30'; c.lineWidth = 5; c.beginPath(); c.arc(32, 32, 24, 0, 7); c.stroke(); c.fillStyle = '#ff3b30'; for (const a of [0, 1, 2, 3]) { c.save(); c.translate(32, 32); c.rotate(a * Math.PI / 2); c.fillRect(-3, -31, 6, 10); c.restore(); } }
const ring = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(ringC), depthTest: false, transparent: true }));
ring.scale.set(1.1, 1.1, 1); ring.renderOrder = 7; ring.visible = false; G.scene.add(ring);
// ---------- the weapon wheel ----------
const wheel = $('wheel');
let slots = [], pick = 0, tabT = 0, tabWas = false, mx = 0, my = 0;
const buildWheel = () => {
  const own = Wp.owned(); slots = [{ id: null, name: 'Fists' }, ...own.map(gn => ({ id: gn.id, name: gn.name, ammo: Wp.rounds(gn.id) }))];
  wheel.querySelector('.ring').innerHTML = '';
  slots.forEach((s, i) => {
    const a = i / slots.length * Math.PI * 2 - Math.PI / 2, el = document.createElement('div');
    el.className = 'slot'; el.style.left = `calc(50% + ${Math.cos(a) * 170}px)`; el.style.top = `calc(50% + ${Math.sin(a) * 170}px)`;
    el.innerHTML = `<b>${s.name}</b><small>${s.id ? s.ammo + ' rounds' : 'Punch with ' + G.padText('<kbd>V</kbd>')}</small><i>${i === 0 ? '' : i}</i>`;
    wheel.querySelector('.ring').appendChild(el);
  });
  pick = Math.max(0, slots.findIndex(s => s.id === (Wp.out ? Wp.cur : null))); mx = my = 0; mark();
};
const mark = () => { [...wheel.querySelectorAll('.slot')].forEach((e, i) => e.classList.toggle('on', i === pick)); wheel.querySelector('.name').textContent = slots[pick] ? slots[pick].name : ''; };
const openWheel = () => { if (C.wheel) return; C.wheel = true; buildWheel(); wheel.classList.add('on'); g().slow = 0.25; };
const closeWheel = (choose) => {
  if (!C.wheel) return; C.wheel = false; wheel.classList.remove('on'); if (g().over <= 0) g().slow = 1;
  if (!choose) return;
  const s = slots[pick]; if (!s) return;
  if (!s.id) { if (Wp.out) { Wp.out = false; G.audio.sfx('door'); } }
  else Wp.select(s.id);
};
addEventListener('mousemove', e => {
  if (!C.wheel) return;
  mx = G.clamp(mx + e.movementX, -120, 120); my = G.clamp(my + e.movementY, -120, 120);
  if (Math.hypot(mx, my) > 30) aimWheel(mx, my);
});
const aimWheel = (x, y) => { const a = Math.atan2(y, x) + Math.PI / 2, n = slots.length; pick = ((Math.round(a / (Math.PI * 2) * n) % n) + n) % n; mark(); };
// ---------- fists ----------
let punchT = 0, punchAlt = false;
const punch = C.punch = () => {
  const p = P(), G2 = g();
  if (p.car || p.swim || p.down > 0 || G2.over > 0 || G.flight.on || punchT > 0 || (Wp.out && Wp.cur)) return;
  if (C.cover) leaveCover();
  punchT = 0.5; punchAlt = !punchAlt;
  // turn toward whoever's close in front
  let tgt = null, bd = 2.6 * 2.6;
  for (const q of A.peds) { if (q.down > 0 || (q.held && !q.clerk && !q.fight)) continue; /* held: a cutscene's, except a clerk or a brawler */ const dx = q.x - p.x, dz = q.z - p.z, d2 = dx * dx + dz * dz; if (d2 < bd && (dx * Math.sin(p.h) + dz * Math.cos(p.h)) / Math.sqrt(d2 || 1) > -0.2) { bd = d2; tgt = q; } }
  if (tgt) p.h = Math.atan2(tgt.x - p.x, tgt.z - p.z);
  if (p.m.anim) p.m.anim.once(punchAlt ? 'jab' : 'punch', 1.5);
  G.audio.tone(180, 0.06, 'sine', 0.05, -60);
  setTimeout(() => {
    if (!tgt || tgt.down > 0 || !A.peds.includes(tgt) || G.d2(tgt.x, tgt.z, p.x, p.z) > 1.6 * 1.6) return;
    const d = Math.hypot(tgt.x - p.x, tgt.z - p.z) || 1;
    tgt.down = tgt.cop ? 2 : 2.8; tgt.vx = (tgt.x - p.x) / d * 3.5; tgt.vz = (tgt.z - p.z) / d * 3.5; tgt.held = false; tgt.fightT = 0; if (tgt.fight) tgt.fight = 0;
    G.audio.sfx('thud'); G.shake = Math.max(G.shake, 0.15);
    if (tgt.cop) G2.crime('cop'); else G2.crime('ped', tgt);
    if (!tgt.cop && !tgt.mugger && !tgt.fight && Math.random() < 0.3) tgt.fight = 1;   // this one gets up swinging
    else if (!tgt.cop) A.scare(tgt.x, tgt.z, 12);
  }, 170);
};
// people who hit back: walk up and throw punches for a while
const brawl = (q, dt) => {
  const p = P();
  if (q.down > 0) { q.held = false; return; }
  q.fightT = (q.fightT || 0) + dt;
  if (q.fightT > 14 || p.car || g().over > 0 || G.d2(q.x, q.z, p.x, p.z) > 30 * 30) { q.fight = 0; q.held = false; q.flee = 3; q.fx = p.x; q.fz = p.z; return; }
  q.held = true; const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz) || 1; q.h = Math.atan2(dx, dz);
  if (d > 0.95) { q.walk = 3.2; q.x += dx / d * 3.2 * dt; q.z += dz / d * 3.2 * dt; W.collide(q, 0.35); }
  else {
    q.walk = 0; q.swing = (q.swing || 0.4) - dt;
    if (q.swing <= 0) {
      q.swing = 1.1; if (q.m.anim) q.m.anim.once(Math.random() < 0.5 ? 'jab' : 'punch', 1.3);
      setTimeout(() => { if (q.down <= 0 && G.d2(q.x, q.z, p.x, p.z) < 1.5 * 1.5 && p.down <= 0) { g().hurt(4, 'punch'); G.audio.sfx('thud', 0.6); G.shake = Math.max(G.shake, 0.2); } }, 220);
    }
  }
};
// ---------- cops shooting back at four stars and up ----------
const lineMat = new THREE.LineBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0.9 });
const tracer = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), lineMat); tracer.visible = false; tracer.frustumCulled = false; G.scene.add(tracer);
let tracerT = 0;
const copShoot = (q) => {
  const p = P(), car = p.car, tx = car ? car.x : p.x, tz = car ? car.z : p.z;
  q.h = Math.atan2(tx - q.x, tz - q.z); if (q.m.anim) q.m.anim.once('rifleFire', 1);
  const moving = Math.hypot(p.vx || 0, p.vz || 0) > 6, blocked = !car && C.blocks(q.x, q.z);
  const hit = !blocked && Math.random() < (car ? 0.4 : moving ? 0.15 : 0.33);
  const ox = hit ? 0 : (Math.random() - 0.5) * 3, oz = hit ? 0 : (Math.random() - 0.5) * 3;
  const ex = blocked ? p.x + C.cover.dx * 0.45 : tx + ox, ez = blocked ? p.z + C.cover.dz * 0.45 : tz + oz;
  const a = tracer.geometry.attributes.position; a.setXYZ(0, q.x, 1.35, q.z); a.setXYZ(1, ex, 1.1, ez); a.needsUpdate = true; tracer.visible = true; tracerT = 0.06;
  if (G.audio.on) { G.audio.burst(0.1, 1100, 0.14, 1.5); G.audio.tone(220, 0.08, 'square', 0.03, -80); }
  if (blocked) { V.fx.puff(ex, 1.2, ez, 0xcfc6b8, 0, 0.35, 0.8); return; }
  if (!hit) { V.fx.puff(ex, 0.3, ez, 0xcfc6b8, 0, 0.35, 0.6); return; }
  if (car) V.damage(car, 2.2);
  else { g().hurt(3.5, 'shot'); G.shake = Math.max(G.shake, 0.25); V.fx.puff(tx, 1.2, tz, 0x9e0f22, 0, 0.35, 0.6); }
};
// ---------- every step (called from the game loop just before the guns, js/game.js) ----------
C.step = (dt) => {
  const G2 = g(), p = P();
  if (!G2.started) return;
  // the wheel works in slow motion, so read Tab even while the game crawls; never while paused or in a menu
  const tab = !G2.paused && !G.shops.open && G2.over <= 0 && !p.car && !p.swim && !G.flight.on && G.down('Tab');
  const now = performance.now() / 1000;   // real time: the wheel slows the game down
  if (tab && !tabWas) tabT = now;
  if (tab && now - tabT > 0.22 && !C.wheel && Wp.has()) openWheel();
  if (!tab && tabWas) { if (C.wheel) closeWheel(true); else if (now - tabT <= 0.22 && Wp.has()) Wp.next(); }
  tabWas = tab; G.pressed.Tab = false;
  if (C.wheel) {
    if (!tab) closeWheel(false);
    const pd = G.pad; if (pd && pd.active) { const sx = Math.abs(pd.rx) > Math.abs(pd.lx) ? pd.rx : pd.lx, sy = Math.abs(pd.rx) > Math.abs(pd.lx) ? pd.ry : pd.ly; if (Math.hypot(sx, sy) > 0.5) aimWheel(sx, sy); }
    for (let n = 0; n < 10; n++) if (G.hit('Digit' + n) && slots[n]) { pick = n; mark(); }
    G.keys.KeyW = G.keys.KeyA = G.keys.KeyS = G.keys.KeyD = false;
  }
  if (G2.paused) return;
  punchT -= dt;
  // fists: V, or the left mouse button with no gun out
  if (!C.wheel && (G.hit('KeyV') || (Wp.held && !(Wp.out && Wp.cur) && !p.car))) { Wp.held = false; punch(); }
  if (G.hit('KeyC')) takeCover();
  // in cover: stay put unless you move off; pop up to aim or shoot
  if (C.cover) {
    const moving = G.down('KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft') || (G.pad && G.pad.active && Math.hypot(G.pad.lx, G.pad.ly) > 0.5);
    if (p.car || p.swim || p.down > 0 || G2.over > 0 || moving || G.d2(p.x, p.z, C.cover.x, C.cover.z) > 1.2) leaveCover();
    else { C.popped = Wp.out && (Wp.aimHeld || (G.pad && G.pad.aim) || Wp.held || (G.pad && G.pad.fire)); p.crouch = !C.popped; }
  }
  // lock-on while aim is held with a gun out
  const gun = Wp.out && Wp.cur && Wp.byId[Wp.cur], aiming = !!gun && !p.car && !p.swim && (Wp.aimHeld || (G.pad && G.pad.aim));
  if (aiming) { if (!C.lock || !valid(C.lock, gun)) C.lock = acquire(gun); } else C.lock = null;
  Wp.lockH = C.lock ? Math.atan2(C.lock.o.x - p.x, C.lock.o.z - p.z) : null;
  ring.visible = !!C.lock; if (C.lock) ring.position.set(C.lock.o.x, C.lock.isPed ? 1.15 : 1.0, C.lock.o.z);
  // brawlers and cop gunfire
  for (const q of A.peds) if (q.fight) brawl(q, dt);
  if (G2.heat >= 4 && G2.over <= 0) for (const q of A.peds) {
    if (!q.cop || q.down > 0 || q.out) continue;
    const d2 = G.d2(q.x, q.z, p.car ? p.car.x : p.x, p.car ? p.car.z : p.z); if (d2 > 30 * 30 || d2 < 2.5 * 2.5) continue;
    q.gunT = (q.gunT == null ? 0.8 + Math.random() * 1.2 : q.gunT) - dt;
    if (q.gunT <= 0) { q.gunT = 1.6 + Math.random() * 1.1; if (W.clearLine(q.x, q.z, p.x, p.z)) copShoot(q); }
  }
  if (tracerT > 0) { tracerT -= dt; if (tracerT <= 0) tracer.visible = false; }
  // what you can do here, on the hint line
  const hint = $('chint');
  const tip = C.cover ? (Wp.out ? 'In cover · aim or shoot to pop up · move to leave' : 'In cover · move to leave') : C.lock ? 'Locked on' : '';
  if (hint.textContent !== tip) hint.textContent = G.padText(tip); hint.style.display = tip ? 'block' : 'none';
};
})();
