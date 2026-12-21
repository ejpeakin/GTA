// Great Thief Adventure — things that fly: the C-17 parked at Palmera Bay Airport, which you can steal and fly,
// and the police helicopter that joins a five-star chase (it hunts you from the air, shoots, and can be shot down).
'use strict';
(() => {
const FL = G.flight = { on: false, heli: null };
const W = G.world, V = G.veh, A = G.act, g = () => G.game, $ = id => document.getElementById(id);
const AP = W.airport, P = AP && AP.plane;

// ---------- how tall things are: buildings and solids on a 6 m grid (for crashing into, and for the chopper to fly over) ----------
const HC = 6, B = W.bounds, hw = Math.ceil((B.x1 - B.x0) / HC), hh = Math.ceil((B.z1 - B.z0) / HC), hmap = new Float32Array(hw * hh);
const fill = (x0, z0, x1, z1, h) => {
  const i0 = Math.max(0, Math.floor((x0 - B.x0) / HC)), i1 = Math.min(hw - 1, Math.floor((x1 - B.x0) / HC));
  const j0 = Math.max(0, Math.floor((z0 - B.z0) / HC)), j1 = Math.min(hh - 1, Math.floor((z1 - B.z0) / HC));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) hmap[j * hw + i] = Math.max(hmap[j * hw + i], h);
};
for (const b of W.buildings) if (b.h) fill(b.x0 + 1, b.z0 + 1, b.x1 - 1, b.z1 - 1, b.h + (b.hollow ? 0 : 1));
for (const o of W.solids) if (o.h > 3 && !(AP && AP.planeSolids && AP.planeSolids.includes(o))) fill(o.x0, o.z0, o.x1, o.z1, o.h);
FL.heightAt = (x, z) => { const i = Math.floor((x - B.x0) / HC), j = Math.floor((z - B.z0) / HC); return i < 0 || j < 0 || i >= hw || j >= hh ? 0 : hmap[j * hw + i]; };
const maxAround = (x, z, r) => { let m = 0; for (let dx = -r; dx <= r; dx += HC) for (let dz = -r; dz <= r; dz += HC) m = Math.max(m, FL.heightAt(x + dx, z + dz)); return m; };
const inRoom = (x, z) => [G.palace, G.boutique, G.showroom, G.bar, G.bank].some(r => r && r.inside(x, z));

// ======================================================================================
// the C-17: walk up to it and tap E. W/S throttle, A/D turn, Space climb, Shift dive.
// ======================================================================================
const F = { x: 0, y: 0, z: 0, h: 0, pitch: 0, roll: 0, v: 0, thr: 0, ground: true, away: false, lost: 0, sink: 0, helpT: 0 };
const TOP = 78, LIFT = 36, STALL = 30;
const solidsOn = (on) => { for (const o of AP.planeSolids || []) if (on) [o.x0, o.z0, o.x1, o.z1] = o.home; else { o.x0 = o.x1 = -1e5; o.z0 = o.z1 = -1e5; } };
const place = () => { const o = P.obj; o.position.set(F.x, F.y + 0.15 + W.GEAR - F.sink, F.z); o.rotation.set(-F.pitch, F.h, F.roll, 'YXZ'); if (P.gear) P.gear.visible = F.ground || F.y < 40; };   // wheels tuck up once it climbs
const home = () => { Object.assign(F, { x: P.x, y: 0, z: P.z, h: P.h, pitch: 0, roll: 0, v: 0, thr: 0, ground: true, away: false, lost: 0, sink: 0 }); P.obj.visible = true; place(); solidsOn(true); };
if (P && P.obj) home();
// close enough to climb aboard: within a few metres of the fuselage (nose toward +z: from 22 m ahead of the middle to 36 m behind)
const nearDoor = (x, z) => {
  if (!P || !P.obj || !P.obj.visible || F.lost) return false;
  const rx = x - F.x, rz = z - F.z, fx = Math.sin(F.h), fz = Math.cos(F.h), al = rx * fx + rz * fz, lat = Math.abs(rx * fz - rz * fx);
  return al > -36 && al < 22 && lat < 9 && F.ground;
};
FL.near = () => { const p = G.player; return !FL.on && !p.car && nearDoor(p.x, p.z); };
FL.board = () => {
  if (!FL.near()) return false;
  const p = G.player; FL.on = true; F.away = true; solidsOn(false);
  p.m.root.visible = false; p.vx = p.vz = 0; p.jy = 0; p.jv = 0; G.audio.sfx('door'); G.game.snapCam();
  if (!F.stolen) { F.stolen = true; g().big('Stolen: C-17', 'W/S throttle · A/D turn · Space climb · Shift dive'); g().setHeat(Math.max(g().heat, 3)); g().charge('plane'); }
  else g().toast('W/S throttle · A/D turn · Space climb · Shift dive');
  return true;
};
const getOut = (x, z) => {
  const p = G.player; FL.on = false; p.x = x; p.z = z; p.vx = p.vz = 0; p.h = F.h; W.collide(p, 0.4); p.m.root.visible = true; G.game.snapCam();
  $('flyhud').style.display = 'none'; G.audio.engine(0, 0, false);
};
// tap E: climb out when stopped on the ground; up in the air there is no way out but down
FL.tapE = () => {
  if (!FL.on) return;
  if (!F.ground) { g().toast('Too high to jump out: land it first'); return; }
  if (F.v > 4) { g().toast('Stop the plane first (hold S)'); return; }
  const sx = Math.cos(F.h), sz = -Math.sin(F.h);   // down the crew steps, just ahead of the nose on the left (clear of wings and engines)
  getOut(F.x + sx * 6 + Math.sin(F.h) * 27, F.z + sz * 6 + Math.cos(F.h) * 27); G.audio.sfx('door');
};
const crash = (why) => {
  const p = G.player; F.lost = 1; FL.on = false; F.v = 0; F.why = why;
  const wet = !W.seaAt(F.x, F.z).land && F.y < 2;
  for (let k = 0; k < 4; k++) V.fx.boom(F.x + Math.sin(F.h) * (k * 9 - 12), F.z + Math.cos(F.h) * (k * 9 - 12));
  P.obj.visible = false; F.lostT = 45;
  getOut(F.x, F.z); p.down = 3;
  for (const c of V.list) if (G.d2(c.x, c.z, F.x, F.z) < 900) { c.health = 0; if (!c.burn) c.burn = 3.5; }
  g().hurt(999, 'blast'); if (why) g().toast(why);
  if (wet) for (let n = 0; n < 12; n++) V.fx.puff(F.x + (Math.random() - 0.5) * 30, 0.6, F.z + (Math.random() - 0.5) * 30, 0xffffff, 0, 4, 2);
};
// put it down gently in the water and it sinks; you swim out
const ditch = () => {
  F.lost = 1; F.lostT = 40; F.sinking = true; FL.on = false;
  getOut(F.x + Math.cos(F.h) * 8, F.z - Math.sin(F.h) * 8);
  g().big('Ditched', 'Swim for it'); for (let n = 0; n < 10; n++) V.fx.puff(F.x + (Math.random() - 0.5) * 24, 0.6, F.z + (Math.random() - 0.5) * 24, 0xffffff, 0, 3.5, 1.5);
};
FL.drive = (dt) => {
  const p = G.player, ctl = g().over > 0 ? { f: 0, s: 0, hb: false, sprint: false } : G.ctrl();
  // throttle creeps up and down with W and S; S at idle is the brakes
  F.thr = G.clamp(F.thr + ctl.f * dt * 0.45, 0, 1);
  const up = ctl.hb ? 1 : 0, dn = ctl.sprint ? 1 : 0;
  const tv = F.thr * TOP; F.v += tv > F.v ? Math.min(tv - F.v, (3 + F.thr * 11) * dt) : -Math.min(F.v - tv, 3 * dt);
  if (F.ground) {
    if (ctl.f < 0 && F.thr < 0.02) F.v = Math.max(0, F.v - dt * 14);   // brakes
    F.h += ctl.s * dt * 0.9 * G.clamp(F.v / 10, 0, 1) * (F.v > 25 ? 0.5 : 1);
    F.roll = G.lerp(F.roll, 0, Math.min(1, dt * 4));
    // rotate and lift off past take-off speed with Space held
    F.pitch = F.v > LIFT && up ? Math.min(0.28, F.pitch + dt * 0.35) : Math.max(0, F.pitch - dt * 0.5);
    if (F.pitch > 0.06 && F.v > LIFT) { F.ground = false; F.y = 0.2; }
    // rolling off the island's concrete into the sea
    if (!W.seaAt(F.x, F.z).land) { ditch(); return; }
  } else {
    F.roll = G.lerp(F.roll, -ctl.s * 0.65, Math.min(1, dt * 1.6));
    F.h += Math.sin(-F.roll) * dt * 0.85 * G.clamp(F.v / 40, 0.4, 1);
    F.pitch = G.clamp(F.pitch + (up - dn) * dt * 0.5, -0.5, 0.38);
    if (!up && !dn) F.pitch = G.lerp(F.pitch, 0, Math.min(1, dt * 0.35));
    F.v -= Math.sin(F.pitch) * 9.8 * dt * 0.6;   // climbing costs speed, diving gains it
    let vy = F.v * Math.sin(F.pitch);
    if (F.v < 46) vy -= (46 - Math.max(F.v, STALL)) * 0.3;   // slower means less lift: throttle back to come down
    if (F.v < STALL) { vy -= (STALL - F.v) * 0.9; if (!F.stallWarn) { F.stallWarn = true; g().toast('Stall! Throttle up and drop the nose'); } } else F.stallWarn = false;
    if (F.y > 280) vy = Math.min(vy, 0);   // the ceiling
    // just above the ground a level plane floats down gently (ground effect): landings are forgiving
    if (F.y < 10 && F.pitch > -0.3 && Math.abs(F.roll) < 0.3) vy = Math.max(vy, -3.5);
    F.y += vy * dt;
    // hitting anything tall, at the middle, the nose or a wingtip
    const fx = Math.sin(F.h), fz = Math.cos(F.h), rx = Math.cos(F.h), rz = -Math.sin(F.h);
    for (const [a, l, wy] of [[0, 0, 0], [20, 0, 0], [-4, 20, 6], [-4, -20, 6]]) {   // the wings sit high, about 6 m up
      const x = F.x + fx * a + rx * l, z = F.z + fz * a + rz * l, top = FL.heightAt(x, z);
      if (top > 2 && F.y + wy < top - 1) { crash('You flew into a building'); return; }
    }
    // touching down: gently and level on land, or gently on the water, or it's a fireball
    if (F.y <= 0) {
      const hard = vy < -9 || Math.abs(F.roll) > 0.4 || F.pitch < -0.3;
      if (!W.seaAt(F.x, F.z).land) { if (hard) crash('You hit the water too hard'); else { F.y = 0; ditch(); } return; }
      if (hard) { crash('Crash landing'); return; }
      F.y = 0; F.ground = true; F.pitch = Math.max(0, F.pitch); F.v *= 0.9; G.shake = 0.4; G.audio.sfx('thud'); g().toast('Touchdown');
    }
  }
  F.v = Math.max(0, F.v);
  F.x += Math.sin(F.h) * Math.cos(F.pitch) * F.v * dt; F.z += Math.cos(F.h) * Math.cos(F.pitch) * F.v * dt;
  // on the ground the island's buildings stop you dead (a slow bump) or wreck the plane (a fast one)
  if (F.ground) { const top = FL.heightAt(F.x + Math.sin(F.h) * 20, F.z + Math.cos(F.h) * 20); if (top > 2) { if (F.v > 12) { crash('You ploughed into a building'); return; } F.x -= Math.sin(F.h) * F.v * dt; F.z -= Math.cos(F.h) * F.v * dt; F.v = 0; } }
  // the sea goes on past the island, but not for ever
  const L = 900; if (F.x < B.x0 - L || F.x > B.x1 + L || F.z < B.z0 - L || F.z > B.z1 + L) { F.h += Math.PI * dt * 0.5; if (!F.edgeWarn) { F.edgeWarn = true; g().toast('Turning back for the island'); } } else F.edgeWarn = false;
  place();
  p.x = F.x; p.z = F.z; p.h = F.h;
  G.audio.engine(G.clamp(F.v / TOP, 0, 1) * 1.1 + F.thr * 0.2, F.thr, true);
  const hud = $('flyhud'); hud.style.display = 'block';
  const t = `${F.ground ? 'ON THE GROUND' : 'ALT ' + Math.round(F.y * 3.28) + ' ft'} · ${Math.round(F.v * 2.237)} mph · throttle ${Math.round(F.thr * 100)}%${!F.ground ? '' : F.v < LIFT ? ' · take off at ' + Math.round(LIFT * 2.237) + ' mph' : ' · hold Space to lift off'}`;
  if (hud.textContent !== t) hud.textContent = t;
};
FL.hint = () => FL.near() ? '<kbd>E</kbd> steal the C-17' : (FL.on && F.ground && F.v < 4 ? '<kbd>E</kbd> climb out' : '');
// the chase camera: well behind and above (it's a big plane); the mouse can swing it round
FL.camera = (camera, dt, cam) => {
  const yaw = F.h + cam.drag, back = 62 + F.v * 0.12, up = 18 + (F.ground ? 0 : F.pitch * 20);
  const tx = F.x - Math.sin(yaw) * back, tz = F.z - Math.cos(yaw) * back, ty = Math.max(F.y + up, FL.heightAt(tx, tz) + 3, 3);
  if (cam.snap) camera.position.set(tx, ty, tz); else { const k = Math.min(1, dt * 3); camera.position.set(G.lerp(camera.position.x, tx, k), G.lerp(camera.position.y, ty, k), G.lerp(camera.position.z, tz, k)); }
  camera.lookAt(F.x + Math.sin(F.h) * 20, F.y + 8, F.z + Math.cos(F.h) * 20);
  cam.snap = false; if (!dragging()) cam.drag *= Math.pow(0.3, dt);
  // see much further up high (the clock puts the fog back once you're down)
  const fog = G.scene.fog; fog.near = Math.max(fog.near, 150 + F.y * 1.6); fog.far = Math.max(fog.far, 520 + F.y * 3.2);
};
const dragging = () => !!document.pointerLockElement;

// ======================================================================================
// the police helicopter: five stars brings it in. It keeps you in sight from above (no hiding round a corner),
// a marksman takes shots at you, and enough bullets (or one rocket) bring it down.
// ======================================================================================
const heliMesh = (() => {
  const root = new THREE.Group(), tilt = new THREE.Group(); root.add(tilt);
  const L = c => new THREE.MeshLambertMaterial({ color: c });
  const box = (w, h, d, m, x, y, z, par = tilt) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; par.add(o); return o; };
  const navy = L('#1d2f5c'), white = L('#f2f4f7'), dark = L('#1b1d22'), glass = new THREE.MeshLambertMaterial({ color: '#2c3e50', emissive: 0x0d1620 });
  // body: a rounded-ish cabin from stacked boxes, navy below and white above, glass at the nose
  box(2.4, 1.3, 4.6, navy, 0, 0.65, 0); box(2.2, 1.2, 4.2, white, 0, 1.85, -0.1); box(2.0, 1.0, 1.4, glass, 0, 1.55, 2.55);
  box(1.6, 0.7, 1.0, glass, 0, 0.75, 2.55); box(1.4, 0.6, 2.2, dark, 0, 2.7, -0.6);
  // tail boom, fin and the little tail wing
  box(0.55, 0.6, 6, navy, 0, 1.75, -5.2); box(0.18, 1.9, 1.1, navy, 0, 2.6, -8.1); box(2.4, 0.12, 0.7, white, 0, 1.9, -7.4);
  // skids
  for (const s of [-1, 1]) { box(0.14, 0.14, 4.6, dark, s * 1.25, -0.55, 0.2); for (const z of [-1, 1.3]) box(0.1, 0.65, 0.1, dark, s * 1.1, -0.2, z); }
  // POLICE down each side
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const c2 = cv.getContext('2d');
  c2.fillStyle = '#f2f4f7'; c2.fillRect(0, 0, 256, 64); c2.fillStyle = '#1d2f5c'; c2.font = '900 46px Impact, "Arial Black", sans-serif'; c2.textAlign = 'center'; c2.textBaseline = 'middle'; c2.fillText('POLICE', 128, 34);
  const lt = new THREE.CanvasTexture(cv), lm = new THREE.MeshLambertMaterial({ map: lt });
  for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.65), lm); o.position.set(s * 1.12, 1.85, -0.4); o.rotation.y = s * Math.PI / 2; tilt.add(o); }
  // rotor: two long blades and a faint disc when they spin
  const rotor = new THREE.Group(); rotor.position.set(0, 3.15, -0.4); tilt.add(rotor);
  box(0.3, 0.3, 0.5, dark, 0, -0.15, 0, rotor); box(13, 0.06, 0.38, dark, 0, 0.05, 0, rotor); box(0.38, 0.06, 13, dark, 0, 0.05, 0, rotor);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(6.5, 28), new THREE.MeshBasicMaterial({ color: 0x222222, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }));
  disc.rotation.x = -Math.PI / 2; disc.position.y = 0.06; rotor.add(disc);
  const tail = new THREE.Group(); tail.position.set(0.18, 2.7, -8.2); tilt.add(tail);
  box(0.05, 2.0, 0.2, dark, 0.06, 0, 0, tail); box(0.05, 0.2, 2.0, dark, 0.06, 0, 0, tail);
  // red and blue lights, flashing
  const red = new THREE.MeshBasicMaterial({ color: 0xff2020 }), blue = new THREE.MeshBasicMaterial({ color: 0x2060ff });
  box(0.3, 0.2, 0.3, red, -0.9, 0.0, 1.6); box(0.3, 0.2, 0.3, blue, 0.9, 0.0, 1.6); box(0.25, 0.25, 0.25, red, 0, 3.6, -8.1);
  // the searchlight: a cone of light down to you, and the bright spot where it lands
  const beamM = new THREE.MeshBasicMaterial({ color: 0xfff6d8, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 5.5, 1, 20, 1, true), beamM); beam.geometry.translate(0, -0.5, 0); G.scene.add(beam);
  const spotM = new THREE.MeshBasicMaterial({ color: 0xfff2c8, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false });
  const spot = new THREE.Mesh(new THREE.CircleGeometry(5.5, 28), spotM); spot.rotation.x = -Math.PI / 2; G.scene.add(spot);
  root.visible = beam.visible = spot.visible = false; G.scene.add(root);
  return { root, tilt, rotor, tail, disc, red, blue, beam, beamM, spot, spotM };
})();
const tracerM = new THREE.LineBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0.9 });
const tracer = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), tracerM); tracer.frustumCulled = false; tracer.visible = false; G.scene.add(tracer);
let tracerT = 0, heliWait = 0;
const spawnHeli = () => {
  const p = G.player, a = Math.random() * Math.PI * 2;
  FL.heli = { x: p.x + Math.sin(a) * 260, z: p.z + Math.cos(a) * 260, y: 70, h: a + Math.PI, vx: 0, vz: 0, hp: 60, orbit: a, shootT: 4, state: 'chase', spin: 0, sees: false };
  heliMesh.root.visible = true; g().toast('Police chopper inbound');
};
const heliGone = () => { FL.heli = null; heliMesh.root.visible = heliMesh.beam.visible = heliMesh.spot.visible = false; };
// the player's guns: does a shot along this line hit the chopper (seen from above), and where
FL.heliHit = (x, z, dx, dz, end) => {
  const H = FL.heli; if (!H || H.state === 'down') return null;
  const rx = H.x - x, rz = H.z - z, al = rx * dx + rz * dz, lat = Math.abs(rx * dz - rz * dx);
  return al > 1 && al < end && lat < 4 ? { d: al, y: H.y + 1.5 } : null;
};
FL.heliAim = () => FL.heli && FL.heli.state !== 'down' ? FL.heli : null;
FL.heliDamage = (n) => {
  const H = FL.heli; if (!H || H.state === 'down') return;
  H.hp -= n; V.fx.puff(H.x, H.y + 1, H.z, 0xffcf70, 0, 0.6, 0.5); g().crime('cop');
  if (H.hp <= 0) { H.state = 'down'; H.vy = 0; g().charge('heli'); g().big('Chopper down!', 'Another one will come while you\'re at five stars'); if (g().addXp) g().addXp(60, 'Chopper down'); }
};
const heliShoot = (H) => {
  const p = G.player, car = p.car, tx = p.x, tz = p.z, ty = FL.on ? F.y + 6 : car ? 1.2 : 1.1;
  const hit = Math.random() < (car ? 0.5 : 0.45);
  const ox = hit ? 0 : (Math.random() - 0.5) * 6, oz = hit ? 0 : (Math.random() - 0.5) * 6;
  tracer.geometry.attributes.position.setXYZ(0, H.x, H.y - 0.3, H.z); tracer.geometry.attributes.position.setXYZ(1, tx + ox, ty, tz + oz); tracer.geometry.attributes.position.needsUpdate = true;
  tracer.visible = true; tracerT = 0.08;
  if (G.audio.on) { G.audio.burst(0.12, 900, 0.18, 1.5); G.audio.tone(140, 0.12, 'square', 0.05, -60); }
  if (!hit) { V.fx.puff(tx + ox, 0.3, tz + oz, 0xcfc6b8, 0, 0.5, 0.8); return; }
  if (FL.on) { F.hp = (F.hp || 100) - 3; if (F.hp <= 0) { F.hp = 100; crash('The chopper shot you down'); } }
  else if (car) { V.damage(car, 3.2); V.fx.puff(tx, 1.2, tz, 0xffcf70, 0, 0.4, 0.5); }
  else if (G.combat && G.combat.blocks(H.x, H.z, 0.7)) V.fx.puff(tx + Math.sin(p.h) * 0.6, 1.3, tz + Math.cos(p.h) * 0.6, 0xcfc6b8, 0, 0.4, 0.8);   // ducked in cover
  else { g().hurt(5.5, 'shot'); G.shake = Math.max(G.shake, 0.3); V.fx.puff(tx, 1.2, tz, 0x9e0f22, 0, 0.4, 0.6); }
};
const updateHeli = (dt) => {
  const p = G.player, gm = g(), M = heliMesh;
  if (!FL.heli) { heliWait -= dt; if (gm.heat >= 5 && heliWait <= 0 && gm.over <= 0) spawnHeli(); return; }
  const H = FL.heli;
  if (gm.heat < 5 && H.state === 'chase') { H.state = 'leave'; H.leaveA = Math.atan2(H.x - p.x, H.z - p.z); }
  let ax = 0, az = 0, wantY = H.y;
  if (H.state === 'down') {
    // smoking, spinning, falling: a fireball where it lands
    H.vy = (H.vy || 0) - 9.8 * dt; H.y += H.vy * dt; H.h += dt * 5; H.vx *= 0.99; H.vz *= 0.99;
    if (Math.random() < dt * 30) V.fx.puff(H.x, H.y + 1, H.z, Math.random() < 0.4 ? 0xff7a1a : 0x2e2e2e, Math.random() < 0.4 ? 1 : 0, 2, 1);
    const top = FL.heightAt(H.x, H.z);
    if (H.y <= Math.max(0, top)) {
      V.fx.boom(H.x, H.z); A.scare(H.x, H.z, 40);
      for (const c of V.list) if (!c.dead && G.d2(c.x, c.z, H.x, H.z) < 100) { c.health = 0; if (!c.burn) c.burn = 3; }
      if (!p.car && !FL.on && G.d2(p.x, p.z, H.x, H.z) < 80) { gm.hurt(45, 'blast'); p.down = 1.6; }
      heliGone(); heliWait = 35; return;
    }
  } else {
    let tx, tz;
    if (H.state === 'leave') { tx = H.x + Math.sin(H.leaveA) * 100; tz = H.z + Math.cos(H.leaveA) * 100; wantY = 110; if (G.d2(H.x, H.z, p.x, p.z) > 400 * 400) { heliGone(); heliWait = 0; return; } }
    else { H.orbit += dt * 0.25; const r = FL.on ? 70 : 26; tx = p.x + Math.sin(H.orbit) * r; tz = p.z + Math.cos(H.orbit) * r; wantY = Math.max(34, FL.on ? F.y + 15 : 0, maxAround(H.x, H.z, 18) + 16); }
    const dx = tx - H.x, dz = tz - H.z, d = Math.hypot(dx, dz) || 1, top = FL.on ? 95 : 44, want = Math.min(top, d * 0.9);
    ax = (dx / d * want - H.vx) * 1.6; az = (dz / d * want - H.vz) * 1.6;
    const am = Math.hypot(ax, az), AMAX = 16; if (am > AMAX) { ax *= AMAX / am; az *= AMAX / am; }
    H.vx += ax * dt; H.vz += az * dt;
    H.y = G.lerp(H.y, wantY, Math.min(1, dt * 0.9));
    // nose toward where it's going when fast, toward you when hovering
    const face = Math.hypot(H.vx, H.vz) > 12 ? Math.atan2(H.vx, H.vz) : Math.atan2(p.x - H.x, p.z - H.z);
    H.h += G.angDiff(H.h, face) * Math.min(1, dt * 1.5);
  }
  H.x += H.vx * dt; H.z += H.vz * dt;
  // does it have eyes on you: close enough, and you're not hiding indoors
  const hd = Math.hypot(p.x - H.x, p.z - H.z);
  H.sees = H.state === 'chase' && hd < 150 && !inRoom(p.x, p.z);
  if (H.sees) gm.unseen = 0;   // no shaking a chopper by ducking round a corner
  if (H.sees && gm.over <= 0 && hd < 95) { H.shootT -= dt; if (H.shootT <= 0) { H.shootT = 1.8 + Math.random() * 1.6; heliShoot(H); } }
  // the mesh: lean into the acceleration, spin the rotors, flash the lights, point the searchlight at you
  M.root.position.set(H.x, H.y, H.z); M.root.rotation.y = H.h;
  const fx = Math.sin(H.h), fz = Math.cos(H.h), fwd = ax * fx + az * fz, side = ax * fz - az * fx;
  M.tilt.rotation.x = G.lerp(M.tilt.rotation.x, G.clamp(fwd * 0.025, -0.35, 0.35), Math.min(1, dt * 3));
  M.tilt.rotation.z = G.lerp(M.tilt.rotation.z, G.clamp(-side * 0.025, -0.35, 0.35), Math.min(1, dt * 3));
  M.rotor.rotation.y += dt * 28; M.tail.rotation.x += dt * 40;
  const fl = Math.sin(G.time * 9) > 0; M.red.color.setHex(fl ? 0xff2020 : 0x3a0606); M.blue.color.setHex(fl ? 0x0a1440 : 0x2060ff);
  const lit = H.sees, night = G.tod.night || 0;
  M.beam.visible = M.spot.visible = lit;
  if (lit) {
    const sx = p.x, sz = p.z, sy = FL.on ? F.y : 0.2, len = Math.hypot(sx - H.x, sy - H.y, sz - H.z);
    M.beam.position.set(H.x, H.y - 0.3, H.z); M.beam.scale.set(1, len, 1);
    M.beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3(sx - H.x, sy - H.y, sz - H.z).normalize());
    M.beamM.opacity = 0.03 + night * 0.1; M.spotM.opacity = 0.05 + night * 0.35;
    M.spot.position.set(sx, sy + 0.25, sz); M.spot.visible = !FL.on || F.ground;
  }
  // the rotor's thump, quietly
  if (G.audio.on && G.time - (H.thumpT || 0) > 0.11) { H.thumpT = G.time; const k = G.clamp(1 - hd / 220, 0, 1); if (k > 0.02) G.audio.tone(55, 0.06, 'sine', 0.12 * k); }
};

FL.update = (dt) => {
  updateHeli(dt);
  if (tracerT > 0) { tracerT -= dt; if (tracerT <= 0) tracer.visible = false; }
  if (!P || !P.obj) return;
  // a ditched plane slips under; a lost one is back on its stand a while later (when you're not looking at the spot)
  if (F.sinking) { F.sink += dt * 2; place(); if (F.sink > 22) { F.sinking = false; P.obj.visible = false; } }
  if (F.lost) { F.lostT -= dt; const p = G.player; if (F.lostT <= 0 && G.d2(p.x, p.z, P.x, P.z) > 250 * 250) { F.sinking = false; home(); } }
  // a parked plane left away from its stand goes home once you're far off (the airport tows it back)
  else if (!FL.on && F.away && F.ground) { const p = G.player; if (G.d2(p.x, p.z, F.x, F.z) > 400 * 400 && G.d2(p.x, p.z, P.x, P.z) > 300 * 300) home(); }
};
FL.reset = () => { if (FL.on) { FL.on = false; $('flyhud').style.display = 'none'; G.player.m.root.visible = true; } if (FL.heli && FL.heli.state === 'chase') { FL.heli.state = 'leave'; FL.heli.leaveA = Math.random() * 6.28; } };
FL.debug = { F, home };
})();
