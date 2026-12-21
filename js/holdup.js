// Great Thief Adventure — gas stations, and clerks who don't always hand over the cash.
// Two Gas & Go stations (a canopy over the pumps and a little kiosk with a clerk behind the glass): snacks, drinks,
// or rob the register. Robbing a Quick Stop or a Gas & Go, the clerk reacts: most hand it over (faster with a gun
// pointed at them), some hit the silent alarm (two stars), and some pull a shotgun: the register waits until you
// put them down (fists, a gun, cover helps).
'use strict';
(() => {
const H = G.holdup = { stations: [] };
const W = G.world, A = G.act, V = G.veh, R = G.crime, Wp = G.weapon, g = () => G.game;
const M = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
// ---------- finding room for a station: open ground beside a road ----------
const EDGE = W.CELL * (W.N - 1) + W.ROAD / 2;
const rooms = W.buildings.filter(b => b.walk || b.hollow);   // the walk-in ones aren't in the collision grid
const clear = (x, z, r) => {
  if (!(x - r > W.bounds.x0 + 2 && x + r < W.bounds.x1 - 2 && z - r > W.bounds.z0 + 2 && z + r < EDGE - 1)) return false;
  const near = new Set(); for (const [a, b] of [[0, 0], [-r, -r], [r, -r], [-r, r], [r, r], [0, -r], [0, r], [-r, 0], [r, 0]]) for (const o of W.near(x + a, z + b)) near.add(o);
  for (const o of near) if (o.circle ? G.d2(x, z, o.x, o.z) < (r + o.r) ** 2 : x + r > o.x0 && x - r < o.x1 && z + r > o.z0 && z - r < o.z1) return false;
  return clear2(x, z, r);
};
const clear2 = (x, z, r) => !rooms.some(b => x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1)
  && !W.places.some(p => G.d2(x, z, p.x, p.z) < (r + 4) ** 2)
  && !(W.palms || []).some(t => G.d2(x, z, t.x, t.z) < (r + 1) ** 2) && !(W.trees || []).some(t => G.d2(x, z, t.x, t.z) < (r + 1) ** 2);
const onRoad = (x, z) => { const c = W.CELL, h = W.ROAD / 2; const dx = Math.abs(x - Math.round(x / c) * c), dz = Math.abs(z - Math.round(z / c) * c); return x > -h && z > -h && x < EDGE && z < EDGE && (dx < h || dz < h); };
const find = () => {
  const out = [];
  for (let x = W.bounds.x0 + 10; x < W.bounds.x1 - 10 && out.length < 2; x += 4) for (let z = W.bounds.z0 + 10; z < EDGE - 8 && out.length < 2; z += 4) {
    if (out.some(o => G.d2(o.x, o.z, x, z) < 320 * 320) || onRoad(x, z) || !clear(x, z, 8.5)) continue;
    // which way is the road? the pumps face it
    let best = null;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let t = 9; t < 16; t++) if (onRoad(x + dx * t, z + dz * t)) { if (!best || t < best.t) best = { t, dx, dz }; break; }
    if (best) out.push({ x, z, h: Math.atan2(best.dx, best.dz) });
  }
  return out;
};
// ---------- the station ----------
const signTex = (() => {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const c = cv.getContext('2d');
  c.fillStyle = '#e63946'; c.fillRect(0, 0, 256, 64); c.fillStyle = '#ffffff'; c.font = '900 40px Barlow, sans-serif'; c.textAlign = 'center'; c.fillText('GAS & GO', 128, 47);
  return new THREE.CanvasTexture(cv);
})();
const build = ({ x, z, h }) => {
  const grp = new THREE.Group(); grp.position.set(x, 0, z); grp.rotation.y = h; G.scene.add(grp);
  const fx = Math.sin(h), fz = Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h);   // forward (to the road) and right
  const at = (lx, lz) => [x + rx * lx + fx * lz, z + rz * lx + fz * lz];
  const solid = (lx, lz, w, d, hh) => { const [cx, cz] = at(lx, lz), sw = Math.abs(rx) > 0.5 ? w : d, sd = Math.abs(rx) > 0.5 ? d : w; W.addSolid(cx - sw / 2, cz - sd / 2, cx + sw / 2, cz + sd / 2, hh); };
  const box = (w, hh, d, m, lx, y, lz) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), m); o.position.set(lx, y, lz); o.castShadow = true; o.receiveShadow = true; grp.add(o); return o; };
  const white = M('#f4f2ec'), red = M('#e63946'), grey = M('#8d9096'), dark = M('#2b2d33');
  box(17, 0.04, 16, M('#a7a9ad'), 0, 0.02, 0);                      // the forecourt
  // the canopy over two pump islands, toward the road
  const roof = [box(11, 0.5, 7, white, 0, 4.75, 3), box(11.1, 0.28, 7.1, red, 0, 4.4, 3)];
  const glow = box(10.4, 0.04, 6.4, M('#ffffff', { emissive: 0xfff6dc, emissiveIntensity: 0.4 }), 0, 4.48, 3); roof.push(glow);
  const [rcx, rcz] = at(0, 3);
  for (const [px, pz] of [[-4.8, 0.2], [4.8, 0.2], [-4.8, 5.8], [4.8, 5.8]]) { box(0.32, 4.5, 0.32, grey, px, 2.25, pz); solid(px, pz, 0.4, 0.4, 4.5); }
  for (const px of [-2.4, 2.4]) {
    box(1.1, 0.18, 3.2, grey, px, 0.09, 3); solid(px, 3, 1.1, 3.2, 1.7);
    for (const pz of [2.2, 3.8]) { box(0.6, 1.55, 0.45, red, px, 0.95, pz); box(0.5, 0.35, 0.47, white, px, 1.45, pz); box(0.3, 0.16, 0.48, M('#111111', { emissive: 0x33ff66, emissiveIntensity: 0.6 }), px, 1.47, pz); }
  }
  // the kiosk at the back: walls, a glass front, the sign, a counter and the clerk behind it
  const KZ = -4.2;
  box(7, 3.2, 0.2, white, 0, 1.6, KZ - 2.2); box(0.2, 3.2, 4.4, white, -3.4, 1.6, KZ); box(0.2, 3.2, 4.4, white, 3.4, 1.6, KZ); box(7.2, 0.25, 4.8, red, 0, 3.3, KZ);
  box(4.6, 2.2, 0.08, new THREE.MeshPhongMaterial({ color: 0x9fc6e0, transparent: true, opacity: 0.3, shininess: 90, specular: 0xffffff, depthWrite: false }), -0.9, 1.3, KZ + 2.2);
  box(1.4, 0.6, 0.1, dark, 2.5, 0.3, KZ + 2.2); box(6.8, 0.2, 0.1, white, 0, 2.5, KZ + 2.2);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(4, 1), new THREE.MeshBasicMaterial({ map: signTex })); sign.position.set(0, 3.9, KZ + 2.35); grp.add(sign);
  box(3.4, 1, 0.7, M('#6d4c41'), -1, 0.5, KZ + 0.6);                // the counter
  for (const sx of [-2.6, 2.2]) box(0.9, 1.8, 0.4, M('#3a86ff'), sx, 0.9, KZ - 1.8);   // shelves
  solid(0, KZ, 7, 4.6, 3.3);
  const clerk = A.hero({ npc: true, shirt: '#e63946', pants: '#2b2d42', body: '#e63946', cap: '#e63946' });
  clerk.root.position.set(-1, 0, KZ - 0.2); grp.add(clerk.root);
  // where you walk up to: the glass door, front right of the kiosk
  const [dx, dz] = at(2.2, KZ + 3.4);
  const place = { type: 'gas', name: 'Gas & Go', label: 'shop or rob', x: dx, z: dz, r: 2.2, till: [350, 900], station: true };
  W.places.push(place);
  const [ox, oz] = at(-1, KZ - 0.2), [fx2, fz2] = at(0, KZ + 2.9);   // behind the counter; out front when it turns ugly
  H.stations.push({ grp, place, clerk, glow, roof, rcx, rcz, ox, oz, fx: fx2, fz: fz2, h });
};
for (const s of find()) build(s);
// the station menu: snacks and drinks, or the register
const SNACK = [['Candy bar', 3, 0, { hunger: 15 }], ['Beef jerky', 6, 0, { hunger: 25 }], ['Energy drink', 4, 0, { thirst: 30, sleep: 15 }], ['Bottled water', 2, 0, { thirst: 35 }]];
G.shops.custom.gas = (pl, out) => {
  for (const f of SNACK) out.push(G.shops.eat(f));
  out.push({ name: 'Rob the register', desc: Wp.out ? 'With a gun out the clerk is quicker to hand it over' : 'The clerk might not go quietly', price: 'Rob', danger: true, act: () => { G.shops.close(); R.start(pl); } });
};
// ---------- the clerk's reaction when you rob a register ----------
const UNIFORM = { npc: true, shirt: '#e63946', pants: '#2b2d42', body: '#e63946', cap: '#e63946' };
const start0 = R.start;
R.start = (pl) => {
  start0(pl);
  const j = R.job; if (!j || j.bank || j.heist || j.place !== pl) return;
  const G2 = g(), armed = Wp.out && !!Wp.cur, r = Math.random(), fightP = armed ? 0.25 : 0.5;
  if (r < fightP) {
    // out from behind the counter with a shotgun
    const st = H.stations.find(s => s.place === pl), p = G.player;
    const sx = st ? st.fx : pl.x + (pl.x - p.x) * 0.2, sz = st ? st.fz : pl.z + (pl.z - p.z) * 0.2;
    if (st) st.clerk.root.visible = false;
    const c = A.spawnPed(sx, sz, { look: UNIFORM }); c.keep = true; c.held = true; c.walk = 0; c.clerk = true;
    j.clerk = c; j.fight = true; c.gunT = 0.9; c.m.armed = true; c.m.root.add(shotgun); shotgun.visible = true;
    const sk = []; c.m.root.traverse(o => { if (o.isSkinnedMesh) sk.push(...o.skeleton.bones); }); c.hands = [sk.find(b => b.name === 'hand_r'), sk.find(b => b.name === 'hand_l')];
    G2.toast('The clerk pulled a shotgun! Take them down'); G.audio.tone(110, 0.25, 'sawtooth', 0.06, -30);
  } else if (r < fightP + 0.15) {
    G2.setHeat(Math.max(G2.heat, 2)); R.alarm(); G2.toast('The clerk hit the silent alarm!');
  } else {
    if (armed) j.dur *= 0.6;
    G2.toast(armed ? 'Hands shaking, the clerk empties the register' : 'The clerk hands over the cash');
  }
};
// the clerk's pump shotgun: a dark barrel and a wooden stock, carried in both hands
const shotgun = (() => {
  const g = new THREE.Group(), steel = M('#1d1f23'), wood = M('#6b4226');
  const part = (w, h, d, m, z, y = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(0, y, z); g.add(o); };
  part(0.05, 0.05, 0.62, steel, 0.42, 0.02); part(0.06, 0.04, 0.5, steel, 0.38, -0.03); part(0.07, 0.07, 0.16, wood, 0.32, -0.035);
  part(0.06, 0.09, 0.22, steel, 0.06); part(0.06, 0.1, 0.32, wood, -0.2, -0.04);
  g.visible = false; return g;
})();
const hp = new THREE.Vector3(), lp = new THREE.Vector3();
const holdShotgun = (c) => {
  const [hR, hL] = c.hands || []; if (!hR || !hL) { shotgun.position.set(0.18, 1.25, 0.3); shotgun.rotation.set(0, 0, 0); return; }
  c.m.root.updateMatrixWorld(true); hR.getWorldPosition(hp); hL.getWorldPosition(lp);
  if (lp.distanceTo(hp) < 0.12) lp.set(hp.x + Math.sin(c.h), hp.y, hp.z + Math.cos(c.h));   // one hand off it: point it ahead
  shotgun.position.copy(c.m.root.worldToLocal(hp.clone())); shotgun.lookAt(lp);   // the barrel (+z) toward the front hand
};
// the shotgun: a loud blast, a wide spread, and cover stops it
const tracer = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.9 }));
tracer.visible = false; tracer.frustumCulled = false; G.scene.add(tracer); let tracerT = 0;
const blast = (c) => {
  const p = G.player; c.h = Math.atan2(p.x - c.x, p.z - c.z); if (c.m.anim) c.m.anim.once('rifleFire', 1);
  const blocked = G.combat && G.combat.blocks(c.x, c.z), hit = !blocked && Math.random() < 0.5 && W.clearLine(c.x, c.z, p.x, p.z);
  const ex = hit ? p.x : p.x + (Math.random() - 0.5) * 2.5, ez = hit ? p.z : p.z + (Math.random() - 0.5) * 2.5;
  const a = tracer.geometry.attributes.position; a.setXYZ(0, c.x, 1.3, c.z); a.setXYZ(1, ex, 1.1, ez); a.needsUpdate = true; tracer.visible = true; tracerT = 0.07;
  if (G.audio.on) { G.audio.burst(0.3, 500, 0.45, 0.7); G.audio.tone(70, 0.2, 'square', 0.06, -30); }
  G.shake = Math.max(G.shake, 0.25);
  if (hit) { g().hurt(7, 'shot'); V.fx.puff(p.x, 1.2, p.z, 0x9e0f22, 0, 0.45, 0.6); } else V.fx.puff(ex, 0.4, ez, 0xcfc6b8, 0, 0.5, 0.7);
};
const dropGun = (c) => { shotgun.visible = false; if (shotgun.parent) shotgun.parent.remove(shotgun); V.fx.debris && V.fx.debris(c.x, 0.3, c.z, '#1d1f23', 2, 1); };
let prevT = 0;
const tick = () => {
  requestAnimationFrame(tick);
  const dt = G.clamp(G.time - prevT, 0, 0.2); prevT = G.time; const G2 = g();
  if (!G2.started || G2.paused) return;
  if (tracerT > 0) { tracerT -= dt; if (tracerT <= 0) tracer.visible = false; }
  // the canopy lights up at night; the clerk behind the glass breathes when you're close
  const n = G.tod.night || 0, cam = G.camera.position;
  for (const s of H.stations) {
    s.glow.material.emissiveIntensity = 0.2 + n * 1.4;
    // the camera rising over you under the canopy would only see its roof: lift it out of the way
    const over = cam.y > 4.2 && G.d2(cam.x, cam.z, s.rcx, s.rcz) < 11 * 11 && G.d2(G.player.x, G.player.z, s.rcx, s.rcz) < 12 * 12;
    for (const o of s.roof) o.visible = !over;
    const near = G.d2(s.ox, s.oz, cam.x, cam.z) < 60 * 60; s.grp.visible = G.d2(s.ox, s.oz, cam.x, cam.z) < 260 * 260;
    if (near && s.clerk.root.visible && s.clerk.anim) s.clerk.anim.mixer.update(dt);
  }
  // a fight over the register
  const j = R.job;
  for (const s of H.stations) if (!s.clerk.root.visible && (!j || !j.clerk || j.place !== s.place)) { if (!s.downT) s.downT = G.time; if (G.time - s.downT > 120) { s.clerk.root.visible = true; s.downT = 0; } }
  if (!j || !j.clerk) return;
  const c = j.clerk;
  if (j.fight) {
    if (c.down > 0 || !A.peds.includes(c)) {
      j.fight = false; c.down = 40; c.held = false; c.m.armed = false; dropGun(c); G2.toast('The clerk is down. Empty the register!'); return;
    }
    j.t = Math.max(0, j.t - dt);   // the register waits
    c.gunT -= dt; if (c.gunT <= 0) { c.gunT = 1.3 + Math.random() * 0.6; blast(c); }
    holdShotgun(c);
  }
};
requestAnimationFrame(tick);
// when the job's over, let the clerk go
const upd = R.update;
R.update = (dt) => { const before = R.job, out = upd(dt); if (before && before.clerk && R.job !== before) { const c = before.clerk; c.keep = false; c.held = false; c.m.armed = false; dropGun(c); if (c.down <= 0) { c.flee = 6; c.fx = G.player.x; c.fz = G.player.z; } } return out; };
})();
